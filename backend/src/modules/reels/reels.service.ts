import { Prisma, ReelPriority, ReelStatus } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../../utils/errors";
import { parseInstagramReelUrl } from "../../utils/instagram";
import { analyzeReelContextWithAI } from "../ai/ai.service";
import {
  buildAccessibleContextText,
  checkOfficialEmbedPlayability,
  fetchLegitimateInstagramMetadata,
} from "../ai/instagramMetadata.service";

const reelInclude = {
  category: {
    select: {
      id: true,
      name: true,
      icon: true,
      parentId: true,
    },
  },
  personalTags: {
    include: {
      personalTag: {
        select: {
          id: true,
          name: true,
          color: true,
        },
      },
    },
    orderBy: {
      personalTag: {
        name: "asc" as const,
      },
    },
  },
};

function formatReel<
  T extends {
    personalTags: Array<{ personalTag: { id: string; name: string; color: string | null } }>;
  }
>(reel: T) {
  return {
    ...reel,
    personalTags: reel.personalTags.map((pt) => pt.personalTag),
  };
}

async function assertCategoryOwnership(userId: string, categoryId: string): Promise<void> {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId },
    select: { id: true },
  });
  if (!category) {
    throw new ForbiddenError("Selected category does not belong to your account.");
  }
}

async function assertPersonalTagsOwnership(userId: string, tagIds: string[]): Promise<string[]> {
  const uniqueIds = Array.from(new Set(tagIds));
  if (uniqueIds.length === 0) return [];

  const owned = await prisma.personalTag.findMany({
    where: { id: { in: uniqueIds }, userId },
    select: { id: true },
  });

  if (owned.length !== uniqueIds.length) {
    throw new ForbiddenError(
      "One or more personal tags do not exist or do not belong to your account."
    );
  }

  return uniqueIds;
}

export async function createReel(
  userId: string,
  input: {
    instagramUrl: string;
    sourceCaption?: string | null;
    sourceDescription?: string | null;
    sourceTranscript?: string | null;
    personalNotes?: string | null;
    categoryId?: string | null;
    priority: ReelPriority;
    personalTagIds?: string[];
    skipAI?: boolean;
  }
) {
  const { shortcode, normalizedUrl } = parseInstagramReelUrl(input.instagramUrl);

  const duplicate = await prisma.reel.findUnique({
    where: {
      userId_shortcode: {
        userId,
        shortcode,
      },
    },
    select: { id: true, status: true, title: true },
  });

  if (duplicate) {
    throw new ConflictError(
      "You have already saved this Instagram Reel to your library.",
      "DUPLICATE_REEL",
      { existingReelId: duplicate.id, status: duplicate.status }
    );
  }

  if (input.categoryId) {
    await assertCategoryOwnership(userId, input.categoryId);
  }

  const validTagIds = input.personalTagIds?.length
    ? await assertPersonalTagsOwnership(userId, input.personalTagIds)
    : [];

  // 1. Create initial PROCESSING record
  const createdReel = await prisma.reel.create({
    data: {
      userId,
      instagramUrl: normalizedUrl,
      shortcode,
      status: "PROCESSING",
      priority: input.priority,
      categoryId: input.categoryId ?? null,
      sourceCaption: input.sourceCaption ?? null,
      sourceDescription: input.sourceDescription ?? null,
      sourceTranscript: input.sourceTranscript ?? null,
      personalNotes: input.personalNotes ?? null,
      ...(validTagIds.length > 0
        ? {
            personalTags: {
              create: validTagIds.map((personalTagId) => ({ personalTagId })),
            },
          }
        : {}),
    },
  });

  // 2. Fetch legitimately accessible metadata (official oEmbed, official embed, public OpenGraph; never downloads video)
  const fetchedMeta = await fetchLegitimateInstagramMetadata(normalizedUrl, shortcode);
  const userProvidedCaption = input.sourceCaption?.trim() || null;
  const effectiveCaption = userProvidedCaption ?? fetchedMeta.caption ?? null;

  const { combinedText, hasSufficientContext } = buildAccessibleContextText({
    sourceCaption: effectiveCaption,
    sourceDescription: input.sourceDescription,
    sourceTranscript: input.sourceTranscript,
    personalNotes: input.personalNotes,
    oEmbedTitle: null,
    authorName: fetchedMeta.authorName,
  });

  if (!hasSufficientContext || input.skipAI) {
    const needsInputReel = await prisma.reel.update({
      where: { id: createdReel.id },
      data: {
        authorName: fetchedMeta.authorName,
        thumbnailUrl: fetchedMeta.thumbnailUrl,
        sourceCaption: effectiveCaption,
        status: "NEEDS_INPUT",
        aiError: !hasSufficientContext
          ? fetchedMeta.limitationNote ??
            "Instagram Reel content could not be accessed automatically. Add a caption, description, or transcript so AI can organize it for your review."
          : null,
      },
      include: reelInclude,
    });
    return {
      ...formatReel(needsInputReel),
      ingestionMeta: {
        sourceMethod: fetchedMeta.sourceMethod,
        captionAutoRetrieved: Boolean(fetchedMeta.caption),
        limitationNote: fetchedMeta.limitationNote,
      },
    };
  }

  // 3. Generate AI suggestions using structured JSON output
  const categories = await prisma.category.findMany({
    where: { userId },
    select: { id: true, name: true },
  });

  try {
    const { result, modelUsed } = await analyzeReelContextWithAI({
      instagramUrl: normalizedUrl,
      contextText: combinedText,
      availableCategories: categories.map((c) => c.name),
    });

    const matchedCategory = !input.categoryId
      ? categories.find((c) => c.name.toLowerCase() === result.suggestedCategoryName.toLowerCase())
      : undefined;

    const pendingReviewReel = await prisma.reel.update({
      where: { id: createdReel.id },
      data: {
        authorName: fetchedMeta.authorName,
        thumbnailUrl: fetchedMeta.thumbnailUrl,
        sourceCaption: effectiveCaption,
        title: result.title,
        description: result.description,
        aiSummary: result.aiSummary,
        keyTakeaways: result.keyTakeaways,
        suggestedCategoryName: result.suggestedCategoryName,
        categoryId: input.categoryId ?? matchedCategory?.id ?? null,
        aiModelUsed: modelUsed,
        aiError: null,
        status: "PENDING_REVIEW",
      },
      include: reelInclude,
    });

    return {
      ...formatReel(pendingReviewReel),
      ingestionMeta: {
        sourceMethod: fetchedMeta.sourceMethod,
        captionAutoRetrieved: Boolean(fetchedMeta.caption),
        limitationNote: fetchedMeta.limitationNote,
      },
    };
  } catch (err) {
    const errorCategory = err instanceof AppError ? err.code : "AI_PROVIDER_ERROR";
    const message = err instanceof Error ? err.message : "AI analysis failed.";
    const fallbackReel = await prisma.reel.update({
      where: { id: createdReel.id },
      data: {
        authorName: fetchedMeta.authorName,
        thumbnailUrl: fetchedMeta.thumbnailUrl,
        sourceCaption: effectiveCaption,
        status: "FAILED",
        aiError: `[${errorCategory}] ${message}`.slice(0, 500),
      },
      include: reelInclude,
    });

    return {
      ...formatReel(fallbackReel),
      ingestionMeta: {
        sourceMethod: fetchedMeta.sourceMethod,
        captionAutoRetrieved: Boolean(fetchedMeta.caption),
        limitationNote: fetchedMeta.limitationNote,
      },
    };
  }
}

export async function listReels(
  userId: string,
  query: {
    status: ReelStatus | "ALL";
    search?: string;
    categoryId?: string;
    tagId?: string;
    watched?: "true" | "false";
    priority?: ReelPriority;
    sort: "recent" | "watched" | "priority";
    page: number;
    limit: number;
  }
) {
  const where: Prisma.ReelWhereInput = {
    userId,
    ...(query.status !== "ALL" ? { status: query.status } : {}),
  };

  if (query.categoryId) {
    const childCategories = await prisma.category.findMany({
      where: { userId, parentId: query.categoryId },
      select: { id: true },
    });
    const categoryIds = [query.categoryId, ...childCategories.map((c) => c.id)];
    where.categoryId = { in: categoryIds };
  }

  if (query.tagId) {
    where.personalTags = {
      some: {
        personalTagId: query.tagId,
      },
    };
  }

  if (query.watched !== undefined) {
    where.watched = query.watched === "true";
  }

  if (query.priority) {
    where.priority = query.priority;
  }

  if (query.search) {
    const term = query.search;
    where.OR = [
      { title: { contains: term, mode: "insensitive" } },
      { description: { contains: term, mode: "insensitive" } },
      { aiSummary: { contains: term, mode: "insensitive" } },
      { personalNotes: { contains: term, mode: "insensitive" } },
      { category: { name: { contains: term, mode: "insensitive" } } },
      {
        personalTags: {
          some: {
            personalTag: {
              name: { contains: term, mode: "insensitive" },
            },
          },
        },
      },
    ];
  }

  let orderBy: Prisma.ReelOrderByWithRelationInput[];
  if (query.sort === "watched") {
    orderBy = [{ watchedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }];
  } else if (query.sort === "priority") {
    orderBy = [{ priority: "desc" }, { createdAt: "desc" }];
  } else {
    orderBy = [{ createdAt: "desc" }];
  }

  const skip = (query.page - 1) * query.limit;

  const [total, items] = await Promise.all([
    prisma.reel.count({ where }),
    prisma.reel.findMany({
      where,
      include: reelInclude,
      orderBy,
      skip,
      take: query.limit,
    }),
  ]);

  return {
    reels: items.map(formatReel),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getReelById(userId: string, reelId: string) {
  const reel = await prisma.reel.findFirst({
    where: { id: reelId, userId },
    include: reelInclude,
  });

  if (!reel) {
    throw new NotFoundError("Reel not found.");
  }

  return formatReel(reel);
}

export async function getReelEmbedStatus(userId: string, reelId: string) {
  const reel = await prisma.reel.findFirst({
    where: { id: reelId, userId },
    select: { id: true, shortcode: true },
  });

  if (!reel) {
    throw new NotFoundError("Reel not found.");
  }

  return checkOfficialEmbedPlayability(reel.shortcode);
}

export async function updateReel(
  userId: string,
  reelId: string,
  input: {
    title?: string | null;
    description?: string | null;
    aiSummary?: string | null;
    keyTakeaways?: string[];
    categoryId?: string | null;
    priority?: ReelPriority;
    personalNotes?: string | null;
    sourceCaption?: string | null;
    sourceDescription?: string | null;
    sourceTranscript?: string | null;
  }
) {
  const existing = await prisma.reel.findFirst({
    where: { id: reelId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new NotFoundError("Reel not found.");
  }

  if (input.categoryId) {
    await assertCategoryOwnership(userId, input.categoryId);
  }

  const updated = await prisma.reel.update({
    where: { id: reelId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.aiSummary !== undefined ? { aiSummary: input.aiSummary } : {}),
      ...(input.keyTakeaways !== undefined ? { keyTakeaways: input.keyTakeaways } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(input.personalNotes !== undefined ? { personalNotes: input.personalNotes } : {}),
      ...(input.sourceCaption !== undefined ? { sourceCaption: input.sourceCaption } : {}),
      ...(input.sourceDescription !== undefined
        ? { sourceDescription: input.sourceDescription }
        : {}),
      ...(input.sourceTranscript !== undefined ? { sourceTranscript: input.sourceTranscript } : {}),
    },
    include: reelInclude,
  });

  return formatReel(updated);
}

export async function deleteReel(userId: string, reelId: string): Promise<void> {
  const existing = await prisma.reel.findFirst({
    where: { id: reelId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new NotFoundError("Reel not found.");
  }

  await prisma.reel.delete({ where: { id: reelId } });
}

export async function getReviewQueue(userId: string) {
  const reels = await prisma.reel.findMany({
    where: {
      userId,
      status: {
        in: ["PENDING_REVIEW", "NEEDS_INPUT", "PROCESSING", "FAILED"],
      },
    },
    include: reelInclude,
    orderBy: [{ createdAt: "desc" }],
  });

  return reels.map(formatReel);
}

export async function approveReel(
  userId: string,
  reelId: string,
  input: {
    title: string;
    description?: string | null;
    aiSummary?: string | null;
    keyTakeaways: string[];
    categoryId?: string | null;
    priority: ReelPriority;
    personalNotes?: string | null;
    personalTagIds?: string[];
  }
) {
  const existing = await prisma.reel.findFirst({
    where: { id: reelId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new NotFoundError("Reel not found.");
  }

  if (input.categoryId) {
    await assertCategoryOwnership(userId, input.categoryId);
  }

  const validTagIds =
    input.personalTagIds !== undefined
      ? await assertPersonalTagsOwnership(userId, input.personalTagIds)
      : undefined;

  const approved = await prisma.reel.update({
    where: { id: reelId },
    data: {
      title: input.title,
      description: input.description ?? null,
      aiSummary: input.aiSummary ?? null,
      keyTakeaways: input.keyTakeaways,
      categoryId: input.categoryId ?? null,
      priority: input.priority,
      personalNotes: input.personalNotes ?? null,
      status: "APPROVED",
      approvedAt: new Date(),
      aiError: null,
      ...(validTagIds !== undefined
        ? {
            personalTags: {
              deleteMany: {},
              ...(validTagIds.length > 0
                ? {
                    create: validTagIds.map((personalTagId) => ({ personalTagId })),
                  }
                : {}),
            },
          }
        : {}),
    },
    include: reelInclude,
  });

  return formatReel(approved);
}

export async function rejectReel(userId: string, reelId: string) {
  const existing = await prisma.reel.findFirst({
    where: { id: reelId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new NotFoundError("Reel not found.");
  }

  const rejected = await prisma.reel.update({
    where: { id: reelId },
    data: {
      status: "REJECTED",
    },
    include: reelInclude,
  });

  return formatReel(rejected);
}

export async function getDashboardData(userId: string) {
  const [
    totalSavedReels,
    totalCategories,
    watchedReels,
    pendingReviewReels,
    needsInputReels,
    recentlyAdded,
    recentlyWatched,
    categories,
    uncategorizedCount,
  ] = await Promise.all([
    prisma.reel.count({ where: { userId, status: "APPROVED" } }),
    prisma.category.count({ where: { userId } }),
    prisma.reel.count({ where: { userId, status: "APPROVED", watched: true } }),
    prisma.reel.count({
      where: { userId, status: { in: ["PENDING_REVIEW", "NEEDS_INPUT", "FAILED"] } },
    }),
    prisma.reel.count({ where: { userId, status: "NEEDS_INPUT" } }),
    prisma.reel.findMany({
      where: { userId, status: "APPROVED" },
      include: reelInclude,
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.reel.findMany({
      where: { userId, status: "APPROVED", watched: true },
      include: reelInclude,
      orderBy: { watchedAt: "desc" },
      take: 6,
    }),
    prisma.category.findMany({
      where: { userId },
      select: {
        id: true,
        name: true,
        icon: true,
        _count: {
          select: {
            reels: {
              where: { status: "APPROVED" },
            },
          },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.reel.count({
      where: { userId, status: "APPROVED", categoryId: null },
    }),
  ]);

  const categoryDistribution = categories
    .map((cat) => ({
      id: cat.id,
      name: cat.name,
      icon: cat.icon,
      count: cat._count.reels,
    }))
    .filter((c) => c.count > 0);

  if (uncategorizedCount > 0) {
    categoryDistribution.push({
      id: "uncategorized",
      name: "Uncategorized",
      icon: "Folder",
      count: uncategorizedCount,
    });
  }

  return {
    stats: {
      totalSavedReels,
      totalCategories,
      watchedReels,
      pendingReviewReels,
      needsInputReels,
    },
    recentlyAddedReels: recentlyAdded.map(formatReel),
    recentlyWatchedReels: recentlyWatched.map(formatReel),
    categoryDistribution,
  };
}
