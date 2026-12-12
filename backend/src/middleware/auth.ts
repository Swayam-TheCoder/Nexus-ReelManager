import { NextFunction, Request, Response } from "express";
import { prisma } from "../config/prisma";
import { hashToken } from "../utils/crypto";
import { UnauthorizedError } from "../utils/errors";
import { getCrossSiteCookieOptions } from "../config/cookies";

export const SESSION_COOKIE_NAME = "nexus_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  emailVerifiedAt: Date | null;
  avatarUrl: string | null;
  hasPassword: boolean;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
      sessionId?: string;
    }
  }
}

export function setSessionCookie(
  res: Response,
  rawToken: string,
  expiresAt: Date,
  req?: Request
): void {
  res.cookie(
    SESSION_COOKIE_NAME,
    rawToken,
    getCrossSiteCookieOptions(req, {
      httpOnly: true,
      expires: expiresAt,
    })
  );
}

export function clearSessionCookie(res: Response, req?: Request): void {
  res.clearCookie(
    SESSION_COOKIE_NAME,
    getCrossSiteCookieOptions(req, {
      httpOnly: true,
    })
  );
}

async function resolveSession(req: Request): Promise<void> {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof rawToken !== "string" || rawToken.length < 16) {
    return;
  }

  const tokenHash = hashToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { sessionTokenHash: tokenHash },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          emailVerifiedAt: true,
          avatarUrl: true,
          passwordHash: true,
        },
      },
    },
  });

  if (!session) {
    return;
  }

  if (session.expiresAt <= new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return;
  }

  req.sessionId = session.id;
  req.authUser = {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    emailVerifiedAt: session.user.emailVerifiedAt,
    avatarUrl: session.user.avatarUrl,
    hasPassword: Boolean(session.user.passwordHash),
  };
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await resolveSession(req);
    if (!req.authUser || !req.sessionId) {
      next(new UnauthorizedError("Please sign in to continue.", "UNAUTHORIZED"));
      return;
    }
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await resolveSession(req);
    next();
  } catch (err) {
    next(err);
  }
}
