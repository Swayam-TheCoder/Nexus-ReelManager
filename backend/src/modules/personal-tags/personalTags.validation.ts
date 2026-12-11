import { z } from "zod";

export const createPersonalTagSchema = z.object({
  name: z.string().trim().min(1, "Tag name is required.").max(40),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a valid hex color (e.g. #6366f1).")
    .optional()
    .nullable(),
});

export const updatePersonalTagSchema = z.object({
  name: z.string().trim().min(1, "Tag name is required.").max(40).optional(),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a valid hex color.")
    .optional()
    .nullable(),
});

export const assignPersonalTagsSchema = z.object({
  tagIds: z.array(z.string().trim().min(1)).min(1, "Select at least one personal tag."),
});
