import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import {
  authRateLimiter,
  resetCodeRequestLimiter,
  resetCodeVerifyLimiter,
} from "../../middleware/rateLimit";
import { validate } from "../../middleware/validate";
import {
  changePasswordHandler,
  forgotPasswordHandler,
  getCsrfTokenHandler,
  googleOAuthCallbackHandler,
  googleOAuthStartHandler,
  loginHandler,
  logoutHandler,
  meHandler,
  registerHandler,
  resendVerificationHandler,
  resetPasswordHandler,
  revokeOtherSessionsHandler,
  updateProfileHandler,
  verifyEmailHandler,
  verifyResetCodeHandler,
} from "./auth.controller";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
  verifyResetCodeSchema,
} from "./auth.validation";

export const authRouter = Router();

authRouter.get("/csrf", getCsrfTokenHandler);
authRouter.post("/register", authRateLimiter, validate({ body: registerSchema }), registerHandler);
authRouter.post("/login", authRateLimiter, validate({ body: loginSchema }), loginHandler);
authRouter.post("/logout", requireAuth, logoutHandler);
authRouter.get("/me", requireAuth, meHandler);

authRouter.post(
  "/verify-email",
  requireAuth,
  resetCodeVerifyLimiter,
  validate({ body: verifyEmailSchema }),
  verifyEmailHandler
);
authRouter.post(
  "/resend-verification",
  requireAuth,
  resetCodeRequestLimiter,
  resendVerificationHandler
);

authRouter.get("/google", googleOAuthStartHandler);
authRouter.get("/google/callback", googleOAuthCallbackHandler);

authRouter.post(
  "/forgot-password",
  resetCodeRequestLimiter,
  validate({ body: forgotPasswordSchema }),
  forgotPasswordHandler
);
authRouter.post(
  "/verify-reset-code",
  resetCodeVerifyLimiter,
  validate({ body: verifyResetCodeSchema }),
  verifyResetCodeHandler
);
authRouter.post(
  "/reset-password",
  authRateLimiter,
  validate({ body: resetPasswordSchema }),
  resetPasswordHandler
);

authRouter.patch(
  "/profile",
  requireAuth,
  validate({ body: updateProfileSchema }),
  updateProfileHandler
);
authRouter.post(
  "/change-password",
  requireAuth,
  validate({ body: changePasswordSchema }),
  changePasswordHandler
);
authRouter.post("/sessions/revoke-others", requireAuth, revokeOtherSessionsHandler);
