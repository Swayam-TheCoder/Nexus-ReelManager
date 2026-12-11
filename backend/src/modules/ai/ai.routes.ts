import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { analyzeReelHandler, retryReelAIHandler } from "./ai.controller";
import { analyzeReelBodySchema } from "./ai.workflow";

export const aiRouter = Router();

aiRouter.use(requireAuth);

aiRouter.post("/analyze", validate({ body: analyzeReelBodySchema }), analyzeReelHandler);
aiRouter.post("/retry/:reelId", retryReelAIHandler);
