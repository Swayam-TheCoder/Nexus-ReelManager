import { NextFunction, Request, Response } from "express";
import { getRouteParam } from "../../utils/params";
import { getWatchedHistory, toggleReelWatched } from "./history.service";

export async function getHistoryHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const history = await getWatchedHistory(req.authUser!.id);
    res.json({ success: true, data: history });
  } catch (err) {
    next(err);
  }
}

export async function toggleWatchedHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reel = await toggleReelWatched(
      req.authUser!.id,
      getRouteParam(req, "id"),
      req.body.watched
    );
    res.json({ success: true, data: { reel } });
  } catch (err) {
    next(err);
  }
}
