import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { getReviewQueueHandler } from "./reels.controller";

export const reviewRouter = Router();

reviewRouter.use(requireAuth);

reviewRouter.get("/", getReviewQueueHandler);
