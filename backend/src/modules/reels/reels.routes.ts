import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  assignPersonalTagsHandler,
  removePersonalTagFromReelHandler,
} from "../personal-tags/personalTags.controller";
import { assignPersonalTagsSchema } from "../personal-tags/personalTags.validation";
import { toggleWatchedHandler } from "../history/history.controller";
import {
  approveReelHandler,
  createReelHandler,
  deleteReelHandler,
  getDashboardHandler,
  getReelEmbedStatusHandler,
  getReelHandler,
  listReelsHandler,
  rejectReelHandler,
  updateReelHandler,
} from "./reels.controller";
import {
  approveReelSchema,
  createReelSchema,
  listReelsQuerySchema,
  toggleWatchedSchema,
  updateReelSchema,
} from "./reels.validation";

export const reelsRouter = Router();

reelsRouter.use(requireAuth);

reelsRouter.get("/dashboard", getDashboardHandler);
reelsRouter.post("/", validate({ body: createReelSchema }), createReelHandler);
reelsRouter.get("/", validate({ query: listReelsQuerySchema }), listReelsHandler);
reelsRouter.get("/:id/embed-status", getReelEmbedStatusHandler);
reelsRouter.get("/:id", getReelHandler);
reelsRouter.patch("/:id", validate({ body: updateReelSchema }), updateReelHandler);
reelsRouter.delete("/:id", deleteReelHandler);

reelsRouter.post("/:id/approve", validate({ body: approveReelSchema }), approveReelHandler);
reelsRouter.post("/:id/reject", rejectReelHandler);
reelsRouter.patch("/:id/watched", validate({ body: toggleWatchedSchema }), toggleWatchedHandler);

reelsRouter.post(
  "/:id/personal-tags",
  validate({ body: assignPersonalTagsSchema }),
  assignPersonalTagsHandler
);
reelsRouter.delete("/:id/personal-tags/:tagId", removePersonalTagFromReelHandler);
