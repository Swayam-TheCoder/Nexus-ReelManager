import { CookieOptions, Request } from "express";
import { env } from "./env";

/**
 * Determines whether cookies should use SameSite=None; Secure for cross-origin HTTPS deployments
 * (e.g. Vercel frontend + separate backend host), while keeping SameSite=Lax over local HTTP
 * so localhost development and Vitest/Supertest integration tests work cleanly.
 */
export function isHttpsCookieContext(req?: Request): boolean {
  if (env.NODE_ENV === "test") {
    return false;
  }
  if (env.NODE_ENV === "production") {
    return true;
  }
  if (!req) {
    return false;
  }
  const forwardedProto = req.headers["x-forwarded-proto"];
  const proto = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto;
  if (req.secure || proto?.split(",")[0]?.trim() === "https") {
    return true;
  }
  const origin = req.headers.origin;
  if (typeof origin === "string" && origin.startsWith("https://")) {
    return true;
  }
  return false;
}

export function getCrossSiteCookieOptions(
  req?: Request,
  overrides: Partial<CookieOptions> = {}
): CookieOptions {
  const crossSiteHttps = isHttpsCookieContext(req);
  return {
    sameSite: crossSiteHttps ? "none" : "lax",
    secure: crossSiteHttps,
    path: "/",
    ...overrides,
  };
}
