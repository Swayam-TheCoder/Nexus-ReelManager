import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  createPersonalTagHandler,
  deletePersonalTagHandler,
  listPersonalTagsHandler,
  updatePersonalTagHandler,
} from "./personalTags.controller";
import { createPersonalTagSchema, updatePersonalTagSchema } from "./personalTags.validation";

export const personalTagsRouter = Router();

personalTagsRouter.use(requireAuth);

personalTagsRouter.get("/", listPersonalTagsHandler);
personalTagsRouter.post("/", validate({ body: createPersonalTagSchema }), createPersonalTagHandler);
personalTagsRouter.patch(
  "/:id",
  validate({ body: updatePersonalTagSchema }),
  updatePersonalTagHandler
);
personalTagsRouter.delete("/:id", deletePersonalTagHandler);
