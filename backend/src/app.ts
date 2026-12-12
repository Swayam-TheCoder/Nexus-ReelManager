import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import passport from "passport";
import { env, features } from "./config/env";
import { csrfProtection } from "./middleware/csrf";
import { errorHandler } from "./middleware/errorHandler";
import { globalRateLimiter } from "./middleware/rateLimit";
import { aiRouter } from "./modules/ai/ai.routes";
import { configurePassport } from "./modules/auth/auth.passport";
import { authRouter } from "./modules/auth/auth.routes";
import { categoriesRouter } from "./modules/categories/categories.routes";
import { historyRouter } from "./modules/history/history.routes";
import { personalTagsRouter } from "./modules/personal-tags/personalTags.routes";
import { reelsRouter } from "./modules/reels/reels.routes";
import { reviewRouter } from "./modules/reels/review.routes";
import { NotFoundError } from "./utils/errors";

import { corsOptions, isAllowedOrigin } from "./config/cors";
import { prisma } from "./config/prisma";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );


  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (
      req.method === "OPTIONS" &&
      req.headers["access-control-request-private-network"] === "true" &&
      (!origin || isAllowedOrigin(origin))
    ) {
      res.setHeader("Access-Control-Allow-Private-Network", "true");
    }
    next();
  });

  app.use(cors(corsOptions));
  app.options("*", cors(corsOptions));


  app.use(globalRateLimiter);
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  configurePassport();
  app.use(passport.initialize());

  app.get("/api/health", async (req, res) => {
    let database: "ok" | "error" | "skipped" = "skipped";
    if (req.query.db === "true") {
      try {
        await prisma.$queryRaw`SELECT 1`;
        database = "ok";
      } catch {
        database = "error";
        res.status(503).json({
          success: false,
          error: {
            code: "DATABASE_UNAVAILABLE",
            message: "Database connectivity check failed.",
          },
        });
        return;
      }
    }

    res.json({
      success: true,
      data: {
        status: "ok",
        service: "nexus-backend",
        ...(database !== "skipped" ? { database } : {}),
        features: {
          googleOAuth: features.googleOAuth,
          gemini: features.gemini,
          email: features.email,
          instagramOEmbed: features.instagramOEmbed,
        },
      },
    });
  });

  app.use("/api", csrfProtection);

  app.use("/api/auth", authRouter);
  app.use("/api/reels", reelsRouter);
  app.use("/api/review", reviewRouter);
  app.use("/api/ai", aiRouter);
  app.use("/api/categories", categoriesRouter);
  app.use("/api/personal-tags", personalTagsRouter);
  app.use("/api/history", historyRouter);

  app.use((_req, _res, next) => {
    next(new NotFoundError("API endpoint not found."));
  });

  app.use(errorHandler);

  return app;
}
