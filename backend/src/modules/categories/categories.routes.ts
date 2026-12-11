import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  createCategoryHandler,
  deleteCategoryHandler,
  listCategoriesHandler,
  updateCategoryHandler,
} from "./categories.controller";
import { createCategorySchema, updateCategorySchema } from "./categories.validation";

export const categoriesRouter = Router();

categoriesRouter.use(requireAuth);

categoriesRouter.get("/", listCategoriesHandler);
categoriesRouter.post("/", validate({ body: createCategorySchema }), createCategoryHandler);
categoriesRouter.patch("/:id", validate({ body: updateCategorySchema }), updateCategoryHandler);
categoriesRouter.delete("/:id", deleteCategoryHandler);
