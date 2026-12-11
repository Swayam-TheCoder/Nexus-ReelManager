import { NextFunction, Request, Response } from "express";
import { getRouteParam } from "../../utils/params";
import { runAIAnalysisForReel } from "./ai.workflow";

export async function analyzeReelHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { reelId, sourceCaption, sourceDescription, sourceTranscript, personalNotes } = req.body;
    const reel = await runAIAnalysisForReel(req.authUser!.id, reelId, {
      sourceCaption,
      sourceDescription,
      sourceTranscript,
      personalNotes,
    });
    res.json({ success: true, data: { reel } });
  } catch (err) {
    next(err);
  }
}

export async function retryReelAIHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reel = await runAIAnalysisForReel(req.authUser!.id, getRouteParam(req, "reelId"));
    res.json({ success: true, data: { reel } });
  } catch (err) {
    next(err);
  }
}
