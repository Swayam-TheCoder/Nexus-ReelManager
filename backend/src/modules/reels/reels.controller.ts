import { NextFunction, Request, Response } from "express";
import { getRouteParam } from "../../utils/params";
import {
  approveReel,
  createReel,
  deleteReel,
  getDashboardData,
  getReelById,
  getReelEmbedStatus,
  getReviewQueue,
  listReels,
  rejectReel,
  updateReel,
} from "./reels.service";

export async function createReelHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reel = await createReel(req.authUser!.id, req.body);
    res.status(201).json({ success: true, data: { reel } });
  } catch (err) {
    next(err);
  }
}

export async function listReelsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await listReels(req.authUser!.id, req.query as never);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function getDashboardHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const dashboard = await getDashboardData(req.authUser!.id);
    res.json({ success: true, data: dashboard });
  } catch (err) {
    next(err);
  }
}

export async function getReelHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reel = await getReelById(req.authUser!.id, getRouteParam(req, "id"));
    res.json({ success: true, data: { reel } });
  } catch (err) {
    next(err);
  }
}

export async function getReelEmbedStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const embedStatus = await getReelEmbedStatus(req.authUser!.id, getRouteParam(req, "id"));
    res.json({ success: true, data: { embedStatus } });
  } catch (err) {
    next(err);
  }
}

export async function updateReelHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reel = await updateReel(req.authUser!.id, getRouteParam(req, "id"), req.body);
    res.json({ success: true, data: { reel } });
  } catch (err) {
    next(err);
  }
}

export async function deleteReelHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await deleteReel(req.authUser!.id, getRouteParam(req, "id"));
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}

export async function getReviewQueueHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reels = await getReviewQueue(req.authUser!.id);
    res.json({ success: true, data: { reels } });
  } catch (err) {
    next(err);
  }
}

export async function approveReelHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reel = await approveReel(req.authUser!.id, getRouteParam(req, "id"), req.body);
    res.json({ success: true, data: { reel } });
  } catch (err) {
    next(err);
  }
}

export async function rejectReelHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reel = await rejectReel(req.authUser!.id, getRouteParam(req, "id"));
    res.json({ success: true, data: { reel } });
  } catch (err) {
    next(err);
  }
}
