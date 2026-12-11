import { z } from "zod";

export const createReelSchema = z.object({
  instagramUrl: z.string().trim().min(1, "Instagram Reel URL is required.").max(500),
  sourceCaption: z.string().trim().max(4000).optional().nullable(),
  sourceDescription: z.string().trim().max(4000).optional().nullable(),
  sourceTranscript: z.string().trim().max(12000).optional().nullable(),
  personalNotes: z.string().trim().max(5000).optional().nullable(),
  categoryId: z.string().trim().min(1).optional().nullable(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  personalTagIds: z.array(z.string().trim().min(1)).optional(),
  skipAI: z.boolean().optional().default(false),
});

export const updateReelSchema = z.object({
  title: z.string().trim().min(1).max(160).optional().nullable(),
  description: z.string().trim().max(1000).optional().nullable(),
  aiSummary: z.string().trim().max(3000).optional().nullable(),
  keyTakeaways: z.array(z.string().trim().min(1).max(300)).max(10).optional(),
  categoryId: z.string().trim().min(1).optional().nullable(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  personalNotes: z.string().trim().max(10000).optional().nullable(),
  sourceCaption: z.string().trim().max(4000).optional().nullable(),
  sourceDescription: z.string().trim().max(4000).optional().nullable(),
  sourceTranscript: z.string().trim().max(12000).optional().nullable(),
});

export const approveReelSchema = z.object({
  title: z.string().trim().min(1, "Title is required to approve a Reel.").max(160),
  description: z.string().trim().max(1000).optional().nullable(),
  aiSummary: z.string().trim().max(3000).optional().nullable(),
  keyTakeaways: z.array(z.string().trim().min(1).max(300)).max(10).default([]),
  categoryId: z.string().trim().min(1).optional().nullable(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  personalNotes: z.string().trim().max(10000).optional().nullable(),
  personalTagIds: z.array(z.string().trim().min(1)).optional(),
});

export const listReelsQuerySchema = z.object({
  status: z
    .enum(["PROCESSING", "PENDING_REVIEW", "NEEDS_INPUT", "APPROVED", "REJECTED", "FAILED", "ALL"])
    .optional()
    .default("APPROVED"),
  search: z.string().trim().max(200).optional(),
  categoryId: z.string().trim().optional(),
  tagId: z.string().trim().optional(),
  watched: z.enum(["true", "false"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  sort: z.enum(["recent", "watched", "priority"]).optional().default("recent"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const toggleWatchedSchema = z.object({
  watched: z.boolean(),
});
