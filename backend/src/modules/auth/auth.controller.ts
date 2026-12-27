import { NextFunction, Request, Response } from "express";
import passport from "passport";
import { getCrossSiteCookieOptions } from "../../config/cookies";
import { env, features } from "../../config/env";
import { issueCsrfToken } from "../../middleware/csrf";
import { clearSessionCookie, setSessionCookie } from "../../middleware/auth";
import {
  generateRandomToken,
  signValue,
  timingSafeEqualHex,
  verifySignedValue,
} from "../../utils/crypto";
import { AppError, ServiceUnavailableError } from "../../utils/errors";
import {
  authenticateWithGoogleProfile,
  changeUserPassword,
  getAuthProfile,
  GoogleOAuthProfile,
  loginUser,
  logoutSession,
  registerUser,
  requestPasswordReset,
  resendEmailVerification,
  resetPasswordWithToken,
  revokeOtherSessions,
  updateUserProfile,
  verifyEmailOwnership,
  verifyPasswordResetCode,
} from "./auth.service";

const OAUTH_STATE_COOKIE = "nexus_oauth_state";
const OAUTH_RETURN_COOKIE = "nexus_oauth_return";

function getSafeOAuthReturnTo(value: unknown): string {
  if (typeof value !== "string") return "/dashboard";

  try {
    const target = new URL(value, env.FRONTEND_URL);
    const frontend = new URL(env.FRONTEND_URL);

    // Only allow the intended internal confirmation page.
    if (
      target.origin !== frontend.origin ||
      target.pathname !== "/share/confirm"
    ) {
      return "/dashboard";
    }

    return `${target.pathname}${target.search}`;
  } catch {
    return "/dashboard";
  }
}

function getSessionMeta(req: Request) {
  return {
    userAgent: req.headers["user-agent"],
    ipAddress: req.ip,
  };
}

export function getCsrfTokenHandler(req: Request, res: Response): void {
  const csrfToken = issueCsrfToken(res, req);
  res.json({ success: true, data: { csrfToken } });
}

export async function registerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { user, session } = await registerUser(req.body, getSessionMeta(req));
    setSessionCookie(res, session.rawToken, session.expiresAt, req);
    issueCsrfToken(res, req);
    res.status(201).json({
      success: true,
      data: { user },
    });
  } catch (err) {
    next(err);
  }
}

export async function loginHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { user, session } = await loginUser(req.body, getSessionMeta(req));
    setSessionCookie(res, session.rawToken, session.expiresAt, req);
    issueCsrfToken(res, req);
    res.json({
      success: true,
      data: { user },
    });
  } catch (err) {
    next(err);
  }
}

export async function logoutHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (req.sessionId) {
      await logoutSession(req.sessionId);
    }
    clearSessionCookie(res, req);
    issueCsrfToken(res, req);
    res.json({
      success: true,
      data: { message: "Signed out successfully." },
    });
  } catch (err) {
    next(err);
  }
}

export async function meHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const profile = await getAuthProfile(req.authUser!.id);
    res.json({
      success: true,
      data: { user: profile },
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyEmailHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const verifiedAt = await verifyEmailOwnership(
      req.authUser!.id,
      req.body.code,
    );
    res.json({
      success: true,
      data: { emailVerifiedAt: verifiedAt },
    });
  } catch (err) {
    next(err);
  }
}

export async function resendVerificationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await resendEmailVerification(req.authUser!.id);
    res.json({
      success: true,
      data: { message: "Verification code sent to your email address." },
    });
  } catch (err) {
    next(err);
  }
}

export function googleOAuthStartHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!features.googleOAuth) {
    next(
      new ServiceUnavailableError(
        "Google OAuth is not configured on this server.",
        "GOOGLE_OAUTH_NOT_CONFIGURED",
      ),
    );
    return;
  }

  const state = generateRandomToken(24);
  const signedState = signValue(state);

  res.cookie(
    OAUTH_STATE_COOKIE,
    signedState,
    getCrossSiteCookieOptions(req, {
      httpOnly: true,
      path: "/api/auth/google",
      maxAge: 10 * 60 * 1000,
    }),
  );

  const returnTo = getSafeOAuthReturnTo(req.query.returnTo);

  res.cookie(
    OAUTH_RETURN_COOKIE,
    signValue(returnTo),
    getCrossSiteCookieOptions(req, {
      httpOnly: true,
      path: "/api/auth/google",
      maxAge: 10 * 60 * 1000,
    }),
  );

  passport.authenticate("google", {
    scope: ["profile", "email"],
    state,
    session: false,
    prompt: "select_account",
  })(req, res, next);
}

export function googleOAuthCallbackHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!features.googleOAuth) {
    res.redirect(`${env.FRONTEND_URL}/login?error=google_not_configured`);
    return;
  }

  const queryState = typeof req.query.state === "string" ? req.query.state : "";
  const cookieStateRaw = req.cookies?.[OAUTH_STATE_COOKIE];

  res.clearCookie(
    OAUTH_STATE_COOKIE,
    getCrossSiteCookieOptions(req, {
      httpOnly: true,
      path: "/api/auth/google",
    }),
  );

  const returnCookieRaw = req.cookies?.[OAUTH_RETURN_COOKIE];

  const verifiedReturnTo =
    typeof returnCookieRaw === "string"
      ? verifySignedValue(returnCookieRaw)
      : null;

  res.clearCookie(
    OAUTH_RETURN_COOKIE,
    getCrossSiteCookieOptions(req, {
      httpOnly: true,
      path: "/api/auth/google",
    }),
  );

  const verifiedCookieState =
    typeof cookieStateRaw === "string"
      ? verifySignedValue(cookieStateRaw)
      : null;

  if (
    !queryState ||
    !verifiedCookieState ||
    !timingSafeEqualHex(
      Buffer.from(queryState).toString("hex"),
      Buffer.from(verifiedCookieState).toString("hex"),
    )
  ) {
    res.redirect(`${env.FRONTEND_URL}/login?error=invalid_oauth_state`);
    return;
  }

  passport.authenticate(
    "google",
    { session: false },
    async (err: unknown, profile: GoogleOAuthProfile | false) => {
      if (err || !profile) {
        res.redirect(`${env.FRONTEND_URL}/login?error=google_auth_failed`);
        return;
      }

      try {
        const { session } = await authenticateWithGoogleProfile(
          profile,
          getSessionMeta(req),
        );
        setSessionCookie(res, session.rawToken, session.expiresAt, req);
        issueCsrfToken(res, req);
        
        const returnTo = getSafeOAuthReturnTo(verifiedReturnTo);
        res.redirect(`${env.FRONTEND_URL}${returnTo}`);
        
      } catch (authErr) {
        const errorCode =
          authErr instanceof AppError
            ? authErr.code.toLowerCase()
            : "google_auth_failed";
        res.redirect(
          `${env.FRONTEND_URL}/login?error=${encodeURIComponent(errorCode)}`,
        );
      }
    },
  )(req, res, next);
}

export async function forgotPasswordHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await requestPasswordReset(req.body.email);
    res.json({
      success: true,
      data: {
        message:
          "If an account exists for that email address, a 4-digit verification code has been sent.",
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyResetCodeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await verifyPasswordResetCode(req.body.email, req.body.code);
    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPasswordHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await resetPasswordWithToken(req.body.resetToken, req.body.newPassword);
    clearSessionCookie(res, req);
    res.json({
      success: true,
      data: {
        message:
          "Your password has been reset. Please sign in with your new password.",
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateProfileHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await updateUserProfile(req.authUser!.id, req.body.name);
    res.json({
      success: true,
      data: { user },
    });
  } catch (err) {
    next(err);
  }
}

export async function changePasswordHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await changeUserPassword(req.authUser!.id, req.sessionId!, req.body);
    res.json({
      success: true,
      data: {
        message: "Password updated and other active sessions signed out.",
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function revokeOtherSessionsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const revokedCount = await revokeOtherSessions(
      req.authUser!.id,
      req.sessionId!,
    );
    res.json({
      success: true,
      data: { revokedCount },
    });
  } catch (err) {
    next(err);
  }
}
