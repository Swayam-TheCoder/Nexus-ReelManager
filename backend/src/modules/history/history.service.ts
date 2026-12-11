import { prisma } from "../../config/prisma";
import { NotFoundError } from "../../utils/errors";

export async function getWatchedHistory(userId: string) {
  const [totalApproved, watchedReels] = await Promise.all([
    prisma.reel.count({
      where: { userId, status: "APPROVED" },
    }),
    prisma.reel.findMany({
      where: {
        userId,
        status: "APPROVED",
        watched: true,
      },
      include: {
        category: {
          select: { id: true, name: true, icon: true },
        },
        personalTags: {
          include: {
            personalTag: {
              select: { id: true, name: true, color: true },
            },
          },
        },
      },
      orderBy: [{ watchedAt: "desc" }, { updatedAt: "desc" }],
    }),
  ]);

  const watchedCount = watchedReels.length;
  const completionRate =
    totalApproved > 0 ? Math.round((watchedCount / totalApproved) * 100) : 0;

  return {
    progress: {
      totalApproved,
      watchedCount,
      unwatchedCount: Math.max(0, totalApproved - watchedCount),
      completionRate,
    },
    reels: watchedReels.map((r) => ({
      ...r,
      personalTags: r.personalTags.map((pt) => pt.personalTag),
    })),
  };
}

export async function toggleReelWatched(
  userId: string,
  reelId: string,
  watched: boolean
) {
  const existing = await prisma.reel.findFirst({
    where: { id: reelId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new NotFoundError("Reel not found.");
  }

  const updated = await prisma.reel.update({
    where: { id: reelId },
    data: {
      watched,
      watchedAt: watched ? new Date() : null,
    },
    include: {
      category: {
        select: { id: true, name: true, icon: true },
      },
      personalTags: {
        include: {
          personalTag: {
            select: { id: true, name: true, color: true },
          },
        },
      },
    },
  });

  return {
    ...updated,
    personalTags: updated.personalTags.map((pt) => pt.personalTag),
  };
}
