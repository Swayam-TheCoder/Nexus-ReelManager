import rateLimit from "express-rate-limit";
import { Request } from "express";
import { env } from "../config/env";

const isTest = env.NODE_ENV === "test";

function normalizeEmailKey(req: Request): string {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  return `${req.ip}:${email}`;
}

export const globalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 10000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message: "Too many requests. Please slow down.",
    },
  },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 1000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: normalizeEmailKey,
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message: "Too many authentication attempts. Please try again in 15 minutes.",
    },
  },
});

export const resetCodeRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 1000 : 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: normalizeEmailKey,
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message: "Too many reset code requests. Please try again later.",
    },
  },
});

export const resetCodeVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 1000 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: normalizeEmailKey,
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message: "Too many verification attempts. Please wait before trying again.",
    },
  },
});
