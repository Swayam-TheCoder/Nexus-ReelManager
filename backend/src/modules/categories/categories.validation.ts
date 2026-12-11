import { z } from "zod";

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required.").max(60),
  description: z.string().trim().max(240).optional().nullable(),
  icon: z.string().trim().min(1).max(40).default("Folder"),
  parentId: z.string().trim().min(1).optional().nullable(),
});

export const updateCategorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required.").max(60).optional(),
  description: z.string().trim().max(240).optional().nullable(),
  icon: z.string().trim().min(1).max(40).optional(),
  parentId: z.string().trim().min(1).optional().nullable(),
});
