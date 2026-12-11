import { z } from "zod";
import { prisma } from "../../config/prisma";
import { AppError, BadRequestError, NotFoundError } from "../../utils/errors";
import { analyzeReelContextWithAI } from "./ai.service";
import { buildAccessibleContextText } from "./instagramMetadata.service";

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

  const nextCaption =
    contextOverride?.sourceCaption !== undefined ? contextOverride.sourceCaption : reel.sourceCaption;
  const nextDescription =
    contextOverride?.sourceDescription !== undefined
      ? contextOverride.sourceDescription
      : reel.sourceDescription;
  const nextTranscript =
    contextOverride?.sourceTranscript !== undefined
      ? contextOverride.sourceTranscript
      : reel.sourceTranscript;
  const nextNotes =
    contextOverride?.personalNotes !== undefined ? contextOverride.personalNotes : reel.personalNotes;

  const { combinedText, hasSufficientContext } = buildAccessibleContextText({
    sourceCaption: nextCaption,
    sourceDescription: nextDescription,
    sourceTranscript: nextTranscript,
    personalNotes: nextNotes,
    oEmbedTitle: null,
    authorName: reel.authorName,
  });

  if (!hasSufficientContext) {
    const updated = await prisma.reel.update({
      where: { id: reel.id },
      data: {
        sourceCaption: nextCaption,
        sourceDescription: nextDescription,
        sourceTranscript: nextTranscript,
        personalNotes: nextNotes,
        status: "NEEDS_INPUT",
        aiError:
          "Instagram content could not be accessed automatically. Please provide a caption, description, or transcript to generate AI insights.",
      },
      include: {
        category: true,
        personalTags: { include: { personalTag: true } },
      },
    });
    return updated;
  }

  await prisma.reel.update({
    where: { id: reel.id },
    data: {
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
      contextText: combinedText,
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

    return updated;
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

    return Object.assign(failed, { errorCategory });
  }
}
