import { z } from "zod";
import { prisma } from "../../config/prisma";
import { AppError, BadRequestError, NotFoundError } from "../../utils/errors";
import { analyzeReelContextWithAI } from "./ai.service";
import {
  buildAccessibleContextText,
  fetchLegitimateInstagramMetadata,
  LegitimateInstagramMetadata,
} from "./instagramMetadata.service";

export const analyzeReelBodySchema = z.object({
  reelId: z.string().trim().min(1),
  sourceCaption: z.string().trim().max(4000).optional().nullable(),
  sourceDescription: z.string().trim().max(4000).optional().nullable(),
  sourceTranscript: z.string().trim().max(12000).optional().nullable(),
  personalNotes: z.string().trim().max(5000).optional().nullable(),
});

export async function runAIAnalysisForReel(
  userId: string,
  reelId: string,
  contextOverride?: {
    sourceCaption?: string | null;
    sourceDescription?: string | null;
    sourceTranscript?: string | null;
    personalNotes?: string | null;
  }
) {
  const reel = await prisma.reel.findFirst({
    where: { id: reelId, userId },
  });

  if (!reel) {
    throw new NotFoundError("Reel not found.");
  }

  let nextCaption =
    contextOverride?.sourceCaption !== undefined
      ? contextOverride.sourceCaption?.trim() || null
      : reel.sourceCaption;
  const nextDescription =
    contextOverride?.sourceDescription !== undefined
      ? contextOverride.sourceDescription?.trim() || null
      : reel.sourceDescription;
  const nextTranscript =
    contextOverride?.sourceTranscript !== undefined
      ? contextOverride.sourceTranscript?.trim() || null
      : reel.sourceTranscript;
  const nextNotes =
    contextOverride?.personalNotes !== undefined
      ? contextOverride.personalNotes?.trim() || null
      : reel.personalNotes;

  let nextAuthorName = reel.authorName;
  let nextThumbnailUrl = reel.thumbnailUrl;
  let fetchedMeta: LegitimateInstagramMetadata | null = null;

  let context = buildAccessibleContextText({
    sourceCaption: nextCaption,
    sourceDescription: nextDescription,
    sourceTranscript: nextTranscript,
    personalNotes: nextNotes,
    oEmbedTitle: null,
    authorName: nextAuthorName,
  });

  // If the stored/submitted context is insufficient (e.g. an older NEEDS_INPUT Reel or retry),
  // automatically attempt legitimate Instagram embed/oEmbed retrieval before giving up.
  if (!context.hasSufficientContext) {
    fetchedMeta = await fetchLegitimateInstagramMetadata(reel.instagramUrl, reel.shortcode);
    if (fetchedMeta.authorName && !nextAuthorName) {
      nextAuthorName = fetchedMeta.authorName;
    }
    if (fetchedMeta.thumbnailUrl && !nextThumbnailUrl) {
      nextThumbnailUrl = fetchedMeta.thumbnailUrl;
    }
    if (fetchedMeta.caption && (!nextCaption || fetchedMeta.caption.length > nextCaption.length)) {
      nextCaption = fetchedMeta.caption;
    }

    context = buildAccessibleContextText({
      sourceCaption: nextCaption,
      sourceDescription: nextDescription,
      sourceTranscript: nextTranscript,
      personalNotes: nextNotes,
      oEmbedTitle: null,
      authorName: nextAuthorName,
    });
  }

  if (!context.hasSufficientContext) {
    const updated = await prisma.reel.update({
      where: { id: reel.id },
      data: {
        authorName: nextAuthorName,
        thumbnailUrl: nextThumbnailUrl,
        sourceCaption: nextCaption,
        sourceDescription: nextDescription,
        sourceTranscript: nextTranscript,
        personalNotes: nextNotes,
        status: "NEEDS_INPUT",
        aiError:
          fetchedMeta?.limitationNote ??
          "Instagram content could not be accessed automatically. Please provide a caption, description, or transcript to generate AI insights.",
      },
      include: {
        category: true,
        personalTags: { include: { personalTag: true } },
      },
    });
    return {
      ...updated,
      personalTags: updated.personalTags.map((pt) => pt.personalTag),
      ...(fetchedMeta
        ? {
            ingestionMeta: {
              sourceMethod: fetchedMeta.sourceMethod,
              captionAutoRetrieved: Boolean(fetchedMeta.caption),
              limitationNote: fetchedMeta.limitationNote,
            },
          }
        : {}),
    };
  }

  await prisma.reel.update({
    where: { id: reel.id },
    data: {
      authorName: nextAuthorName,
      thumbnailUrl: nextThumbnailUrl,
      sourceCaption: nextCaption,
      sourceDescription: nextDescription,
      sourceTranscript: nextTranscript,
      personalNotes: nextNotes,
      status: "PROCESSING",
      aiError: null,
    },
  });

  const categories = await prisma.category.findMany({
    where: { userId },
    select: { id: true, name: true },
  });

  try {
    const { result, modelUsed } = await analyzeReelContextWithAI({
      instagramUrl: reel.instagramUrl,
      contextText: context.combinedText,
      availableCategories: categories.map((c) => c.name),
    });

    const matchedCategory = categories.find(
      (c) => c.name.toLowerCase() === result.suggestedCategoryName.toLowerCase()
    );

    const updated = await prisma.reel.update({
      where: { id: reel.id },
      data: {
        title: result.title,
        description: result.description,
        aiSummary: result.aiSummary,
        keyTakeaways: result.keyTakeaways,
        suggestedCategoryName: result.suggestedCategoryName,
        categoryId: matchedCategory?.id ?? reel.categoryId,
        aiModelUsed: modelUsed,
        aiError: null,
        status: reel.status === "APPROVED" ? "APPROVED" : "PENDING_REVIEW",
      },
      include: {
        category: true,
        personalTags: { include: { personalTag: true } },
      },
    });

    return {
      ...updated,
      personalTags: updated.personalTags.map((pt) => pt.personalTag),
      ...(fetchedMeta
        ? {
            ingestionMeta: {
              sourceMethod: fetchedMeta.sourceMethod,
              captionAutoRetrieved: Boolean(fetchedMeta.caption),
              limitationNote: fetchedMeta.limitationNote,
            },
          }
        : {}),
    };
  } catch (err) {
    const errorCategory = err instanceof AppError ? err.code : "AI_PROVIDER_ERROR";
    const message =
      err instanceof Error ? err.message : "AI metadata generation failed unexpectedly.";
    const formattedAiError = `[${errorCategory}] ${message}`;
    const failed = await prisma.reel.update({
      where: { id: reel.id },
      data: {
        status: reel.status === "APPROVED" ? "APPROVED" : "FAILED",
        aiError: formattedAiError.slice(0, 500),
      },
      include: {
        category: true,
        personalTags: { include: { personalTag: true } },
      },
    });

    if (err instanceof BadRequestError) {
      throw err;
    }

    return Object.assign(
      {
        ...failed,
        personalTags: failed.personalTags.map((pt) => pt.personalTag),
        ...(fetchedMeta
          ? {
              ingestionMeta: {
                sourceMethod: fetchedMeta.sourceMethod,
                captionAutoRetrieved: Boolean(fetchedMeta.caption),
                limitationNote: fetchedMeta.limitationNote,
              },
            }
          : {}),
      },
      { errorCategory }
    );
  }
}
