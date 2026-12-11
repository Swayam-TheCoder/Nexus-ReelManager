import { NextFunction, Request, Response } from "express";
import { getRouteParam } from "../../utils/params";
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from "./categories.service";

export async function listCategoriesHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const categories = await listCategories(req.authUser!.id);
    res.json({ success: true, data: { categories } });
  } catch (err) {
    next(err);
  }
}

export async function createCategoryHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const category = await createCategory(req.authUser!.id, req.body);
    res.status(201).json({ success: true, data: { category } });
  } catch (err) {
    next(err);
  }
}

export async function updateCategoryHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const category = await updateCategory(req.authUser!.id, getRouteParam(req, "id"), req.body);
    res.json({ success: true, data: { category } });
  } catch (err) {
    next(err);
  }
}

export async function deleteCategoryHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await deleteCategory(req.authUser!.id, getRouteParam(req, "id"));
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}
