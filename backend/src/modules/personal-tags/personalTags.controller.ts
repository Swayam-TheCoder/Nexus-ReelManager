import { NextFunction, Request, Response } from "express";
import { getRouteParam } from "../../utils/params";
import {
  assignPersonalTagsToReel,
  createPersonalTag,
  deletePersonalTag,
  listPersonalTags,
  removePersonalTagFromReel,
  updatePersonalTag,
} from "./personalTags.service";

export async function listPersonalTagsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const personalTags = await listPersonalTags(req.authUser!.id);
    res.json({ success: true, data: { personalTags } });
  } catch (err) {
    next(err);
  }
}

export async function createPersonalTagHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const personalTag = await createPersonalTag(req.authUser!.id, req.body);
    res.status(201).json({ success: true, data: { personalTag } });
  } catch (err) {
    next(err);
  }
}

export async function updatePersonalTagHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const personalTag = await updatePersonalTag(
      req.authUser!.id,
      getRouteParam(req, "id"),
      req.body
    );
    res.json({ success: true, data: { personalTag } });
  } catch (err) {
    next(err);
  }
}

export async function deletePersonalTagHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await deletePersonalTag(req.authUser!.id, getRouteParam(req, "id"));
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}

export async function assignPersonalTagsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const assignments = await assignPersonalTagsToReel(
      req.authUser!.id,
      getRouteParam(req, "id"),
      req.body.tagIds
    );
    res.json({
      success: true,
      data: {
        personalTags: assignments.map((a) => a.personalTag),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function removePersonalTagFromReelHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await removePersonalTagFromReel(
      req.authUser!.id,
      getRouteParam(req, "id"),
      getRouteParam(req, "tagId")
    );
    res.json({ success: true, data: { removed: true } });
  } catch (err) {
    next(err);
  }
}
