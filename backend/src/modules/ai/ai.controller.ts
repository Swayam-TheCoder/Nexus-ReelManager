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
    const result = await runAIAnalysisForReel(req.authUser!.id, reelId, {
      sourceCaption,
      sourceDescription,
      sourceTranscript,
      personalNotes,
    });
    const { errorCategory, ...reel } = result as typeof result & { errorCategory?: string };
    res.json({
      success: true,
      data: {
        reel,
        ...(errorCategory ? { errorCategory } : {}),
      },
    });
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
    const result = await runAIAnalysisForReel(req.authUser!.id, getRouteParam(req, "reelId"));
    const { errorCategory, ...reel } = result as typeof result & { errorCategory?: string };
    res.json({
      success: true,
      data: {
        reel,
        ...(errorCategory ? { errorCategory } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
}
