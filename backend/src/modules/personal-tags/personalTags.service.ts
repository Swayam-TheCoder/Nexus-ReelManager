import { prisma } from "../../config/prisma";
import { ConflictError, ForbiddenError, NotFoundError } from "../../utils/errors";

export async function listPersonalTags(userId: string) {
  return prisma.personalTag.findMany({
    where: { userId },
    orderBy: { name: "asc" },
    include: {
      _count: {
        select: {
          reels: true,
        },
      },
    },
  });
}

export async function createPersonalTag(
  userId: string,
  input: { name: string; color?: string | null }
) {
  const existing = await prisma.personalTag.findFirst({
    where: { userId, name: { equals: input.name, mode: "insensitive" } },
    select: { id: true },
  });

  if (existing) {
    throw new ConflictError("You already have a personal tag with this name.", "TAG_EXISTS");
  }

  return prisma.personalTag.create({
    data: {
      userId,
      name: input.name,
      color: input.color ?? null,
    },
    include: {
      _count: {
        select: { reels: true },
      },
    },
  });
}

export async function updatePersonalTag(
  userId: string,
  tagId: string,
  input: { name?: string; color?: string | null }
) {
  const existing = await prisma.personalTag.findFirst({
    where: { id: tagId, userId },
  });

  if (!existing) {
    throw new NotFoundError("Personal tag not found.");
  }

  if (input.name && input.name.toLowerCase() !== existing.name.toLowerCase()) {
    const duplicate = await prisma.personalTag.findFirst({
      where: {
        userId,
        name: { equals: input.name, mode: "insensitive" },
        NOT: { id: tagId },
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new ConflictError("You already have a personal tag with this name.", "TAG_EXISTS");
    }
  }

  return prisma.personalTag.update({
    where: { id: tagId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
    },
    include: {
      _count: {
        select: { reels: true },
      },
    },
  });
}

export async function deletePersonalTag(userId: string, tagId: string): Promise<void> {
  const existing = await prisma.personalTag.findFirst({
    where: { id: tagId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new NotFoundError("Personal tag not found.");
  }

  await prisma.personalTag.delete({ where: { id: tagId } });
}

export async function assignPersonalTagsToReel(
  userId: string,
  reelId: string,
  tagIds: string[]
) {
  const reel = await prisma.reel.findFirst({
    where: { id: reelId, userId },
    select: { id: true },
  });

  if (!reel) {
    throw new NotFoundError("Reel not found.");
  }

  const uniqueTagIds = Array.from(new Set(tagIds));
  const ownedTags = await prisma.personalTag.findMany({
    where: {
      id: { in: uniqueTagIds },
      userId,
    },
    select: { id: true },
  });

  if (ownedTags.length !== uniqueTagIds.length) {
    throw new ForbiddenError(
      "One or more personal tags do not exist or do not belong to your account.",
      "INVALID_PERSONAL_TAG_OWNERSHIP"
    );
  }

  await prisma.reelPersonalTag.createMany({
    data: uniqueTagIds.map((personalTagId) => ({
      reelId,
      personalTagId,
    })),
    skipDuplicates: true,
  });

  return prisma.reelPersonalTag.findMany({
    where: { reelId },
    include: {
      personalTag: true,
    },
    orderBy: { personalTag: { name: "asc" } },
  });
}

export async function removePersonalTagFromReel(
  userId: string,
  reelId: string,
  tagId: string
): Promise<void> {
  const reel = await prisma.reel.findFirst({
    where: { id: reelId, userId },
    select: { id: true },
  });

  if (!reel) {
    throw new NotFoundError("Reel not found.");
  }

  const tag = await prisma.personalTag.findFirst({
    where: { id: tagId, userId },
    select: { id: true },
  });

  if (!tag) {
    throw new NotFoundError("Personal tag not found.");
  }

  await prisma.reelPersonalTag.deleteMany({
    where: { reelId, personalTagId: tagId },
  });
}
