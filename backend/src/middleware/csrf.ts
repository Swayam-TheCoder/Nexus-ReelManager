import { NextFunction, Request, Response } from "express";
import { env } from "../config/env";
import { ForbiddenError } from "../utils/errors";
import { generateRandomToken, signValue, timingSafeEqualHex, verifySignedValue } from "../utils/crypto";

export const CSRF_COOKIE_NAME = "nexus_csrf";
export const CSRF_HEADER_NAME = "x-csrf-token";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function issueCsrfToken(res: Response): string {
  const raw = generateRandomToken(24);
  const signed = signValue(raw);

  res.cookie(CSRF_COOKIE_NAME, signed, {
    httpOnly: false, // Readable by frontend JS to send via X-CSRF-Token header (double-submit pattern)
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return signed;
}

export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  // Verify Origin/Referer when present
  const origin = req.headers.origin;
  if (origin) {
    try {
      const allowedOrigin = new URL(env.FRONTEND_URL).origin;
      if (origin !== allowedOrigin) {
        next(new ForbiddenError("Invalid request origin.", "CSRF_ORIGIN_MISMATCH"));
        return;
      }
    } catch {
      next(new ForbiddenError("Origin validation failed.", "CSRF_ORIGIN_MISMATCH"));
      return;
    }
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.headers[CSRF_HEADER_NAME];

  if (typeof cookieToken !== "string" || typeof headerToken !== "string") {
    next(new ForbiddenError("Missing CSRF token.", "CSRF_TOKEN_MISSING"));
    return;
  }

  const verifiedCookie = verifySignedValue(cookieToken);
  const verifiedHeader = verifySignedValue(headerToken);

  if (!verifiedCookie || !verifiedHeader) {
    next(new ForbiddenError("Invalid CSRF token.", "CSRF_TOKEN_INVALID"));
    return;
  }

  if (!timingSafeEqualHex(verifiedCookie, verifiedHeader)) {
    next(new ForbiddenError("CSRF token mismatch.", "CSRF_TOKEN_MISMATCH"));
    return;
  }

  next();
}
