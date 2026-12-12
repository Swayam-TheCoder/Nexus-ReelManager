import { prisma } from "../../config/prisma";
import {
  generateFourDigitCode,
  generateRandomToken,
  hashPassword,
  hashScopedCode,
  hashToken,
  timingSafeEqualHex,
  verifyPassword,
} from "../../utils/crypto";
import {
  BadRequestError,
  ConflictError,
  UnauthorizedError,
} from "../../utils/errors";
import {
  sendEmailVerificationCodeEmail,
  sendPasswordChangedNotificationEmail,
  sendPasswordResetCodeEmail,
} from "../../services/email.service";
import { seedDefaultCategoriesForUser } from "../categories/categories.defaults";
import { SESSION_TTL_MS } from "../../middleware/auth";

const RESET_CODE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const EMAIL_VERIFY_TTL_MS = 10 * 60 * 1000; // 10 minutes
const RESET_AUTH_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CODE_ATTEMPTS = 5;

export interface SessionMeta {
  userAgent?: string;
  ipAddress?: string;
}

export interface CreatedSessionResult {
  rawToken: string;
  expiresAt: Date;
}

export async function createSession(
  userId: string,
  meta: SessionMeta = {}
): Promise<CreatedSessionResult> {
  const rawToken = generateRandomToken(32);
  const sessionTokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.session.create({
    data: {
      userId,
      sessionTokenHash,
      expiresAt,
      userAgent: meta.userAgent?.slice(0, 255),
      ipAddress: meta.ipAddress?.slice(0, 64),
    },
  });

  return { rawToken, expiresAt };
}

export async function registerUser(
  input: { name: string; email: string; password: string },
  meta: SessionMeta = {}
) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw new ConflictError("An account with this email address already exists.", "EMAIL_IN_USE");
  }

  const passwordHash = await hashPassword(input.password);
  const verificationCode = generateFourDigitCode();

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        emailVerifiedAt: null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerifiedAt: true,
        avatarUrl: true,
        createdAt: true,
      },
    });

    await seedDefaultCategoriesForUser(tx, created.id);

    const codeHash = hashScopedCode(verificationCode, created.id, "email_verify");
    await tx.emailVerificationCode.create({
      data: {
        userId: created.id,
        codeHash,
        expiresAt: new Date(Date.now() + EMAIL_VERIFY_TTL_MS),
      },
    });

    return created;
  });

  await sendEmailVerificationCodeEmail(user.email, user.name, verificationCode).catch(() => undefined);

  const session = await createSession(user.id, meta);
  return { user: { ...user, hasPassword: true }, session };
}

export async function resendEmailVerification(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, emailVerifiedAt: true },
  });

  if (!user) {
    throw new UnauthorizedError("User not found.");
  }

  if (user.emailVerifiedAt) {
    throw new BadRequestError("Email address is already verified.", "ALREADY_VERIFIED");
  }

  const code = generateFourDigitCode();
  const codeHash = hashScopedCode(code, user.id, "email_verify");

  await prisma.$transaction(async (tx) => {
    await tx.emailVerificationCode.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    await tx.emailVerificationCode.create({
      data: {
        userId: user.id,
        codeHash,
        expiresAt: new Date(Date.now() + EMAIL_VERIFY_TTL_MS),
      },
    });
  });

  await sendEmailVerificationCodeEmail(user.email, user.name, code);
}

export async function verifyEmailOwnership(userId: string, code: string): Promise<Date> {
  const record = await prisma.emailVerificationCode.findFirst({
    where: {
      userId,
      usedAt: null,
    },
    orderBy: { createdAt: "desc" },
  });

  if (!record || record.expiresAt <= new Date() || record.attempts >= MAX_CODE_ATTEMPTS) {
    if (record && !record.usedAt) {
      await prisma.emailVerificationCode.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });
    }
    throw new BadRequestError("Invalid or expired verification code.", "INVALID_VERIFICATION_CODE");
  }

  const candidateHash = hashScopedCode(code, userId, "email_verify");
  const isValid = timingSafeEqualHex(candidateHash, record.codeHash);

  if (!isValid) {
    const nextAttempts = record.attempts + 1;
    await prisma.emailVerificationCode.update({
      where: { id: record.id },
      data: {
        attempts: nextAttempts,
        ...(nextAttempts >= MAX_CODE_ATTEMPTS ? { usedAt: new Date() } : {}),
      },
    });
    throw new BadRequestError("Invalid or expired verification code.", "INVALID_VERIFICATION_CODE");
  }

  const verifiedAt = new Date();
  await prisma.$transaction([
    prisma.emailVerificationCode.update({
      where: { id: record.id },
      data: { usedAt: verifiedAt },
    }),
    prisma.user.update({
      where: { id: userId },
      data: { emailVerifiedAt: verifiedAt },
    }),
  ]);

  return verifiedAt;
}

export async function loginUser(
  input: { email: string; password: string },
  meta: SessionMeta = {}
) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      name: true,
      email: true,
      passwordHash: true,
      emailVerifiedAt: true,
      avatarUrl: true,
      createdAt: true,
    },
  });

  if (!user || !user.passwordHash) {
    // Perform a dummy Argon2 verification or constant-time pause to avoid timing leakage.
    await hashPassword(input.password).catch(() => undefined);
    throw new UnauthorizedError("Invalid email or password.", "INVALID_CREDENTIALS");
  }

  const isPasswordValid = await verifyPassword(user.passwordHash, input.password);
  if (!isPasswordValid) {
    throw new UnauthorizedError("Invalid email or password.", "INVALID_CREDENTIALS");
  }

  const session = await createSession(user.id, meta);

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerifiedAt: user.emailVerifiedAt,
      avatarUrl: user.avatarUrl,
      hasPassword: true,
    },
    session,
  };
}

export async function logoutSession(sessionId: string): Promise<void> {
  await prisma.session.delete({ where: { id: sessionId } }).catch(() => undefined);
}

export async function getAuthProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerifiedAt: true,
      avatarUrl: true,
      passwordHash: true,
      createdAt: true,
      authAccounts: {
        select: {
          provider: true,
          createdAt: true,
        },
      },
      _count: {
        select: {
          sessions: {
            where: { expiresAt: { gt: new Date() } },
          },
        },
      },
    },
  });

  if (!user) {
    throw new UnauthorizedError("User not found.");
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerifiedAt: user.emailVerifiedAt,
    avatarUrl: user.avatarUrl,
    hasPassword: Boolean(user.passwordHash),
    createdAt: user.createdAt,
    providers: user.authAccounts.map((a) => a.provider),
    activeSessionsCount: user._count.sessions,
  };
}

export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true },
  });

  if (!user) {
    // Always succeed silently to prevent account enumeration.
    return;
  }

  const code = generateFourDigitCode();
  const codeHash = hashScopedCode(code, user.id, "password_reset");
  const expiresAt = new Date(Date.now() + RESET_CODE_TTL_MS);

  await prisma.$transaction(async (tx) => {
    await tx.passwordResetCode.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    await tx.passwordResetCode.create({
      data: {
        userId: user.id,
        codeHash,
        expiresAt,
      },
    });
  });

  await sendPasswordResetCodeEmail(user.email, user.name, code);
}

export async function verifyPasswordResetCode(
  email: string,
  code: string
): Promise<{ resetToken: string; expiresAt: Date }> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (!user) {
    throw new BadRequestError("Invalid or expired verification code.", "INVALID_RESET_CODE");
  }

  const record = await prisma.passwordResetCode.findFirst({
    where: {
      userId: user.id,
      usedAt: null,
    },
    orderBy: { createdAt: "desc" },
  });

  if (!record || record.expiresAt <= new Date() || record.attempts >= MAX_CODE_ATTEMPTS) {
    if (record && !record.usedAt) {
      await prisma.passwordResetCode.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });
    }
    throw new BadRequestError("Invalid or expired verification code.", "INVALID_RESET_CODE");
  }

  const candidateHash = hashScopedCode(code, user.id, "password_reset");
  const isValid = timingSafeEqualHex(candidateHash, record.codeHash);

  if (!isValid) {
    const nextAttempts = record.attempts + 1;
    await prisma.passwordResetCode.update({
      where: { id: record.id },
      data: {
        attempts: nextAttempts,
        ...(nextAttempts >= MAX_CODE_ATTEMPTS ? { usedAt: new Date() } : {}),
      },
    });
    throw new BadRequestError("Invalid or expired verification code.", "INVALID_RESET_CODE");
  }

  const resetToken = generateRandomToken(32);
  const tokenHash = hashToken(resetToken);
  const expiresAt = new Date(Date.now() + RESET_AUTH_TTL_MS);

  await prisma.$transaction(async (tx) => {
    await tx.passwordResetCode.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });

    await tx.passwordResetAuthorization.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    await tx.passwordResetAuthorization.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });
  });

  return { resetToken, expiresAt };
}

export async function resetPasswordWithToken(
  resetToken: string,
  newPassword: string
): Promise<void> {
  const tokenHash = hashToken(resetToken);
  const authRecord = await prisma.passwordResetAuthorization.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: { id: true, name: true, email: true, emailVerifiedAt: true },
      },
    },
  });

  if (!authRecord || authRecord.usedAt || authRecord.expiresAt <= new Date()) {
    throw new UnauthorizedError(
      "Password reset authorization is invalid or has expired.",
      "INVALID_RESET_AUTHORIZATION"
    );
  }

  const newPasswordHash = await hashPassword(newPassword);
  const now = new Date();

  await prisma.$transaction(
    async (tx) => {
      // Enforce single-use atomically by checking usedAt: null in updateMany
      const updatedAuth = await tx.passwordResetAuthorization.updateMany({
        where: { id: authRecord.id, usedAt: null },
        data: { usedAt: now },
      });

      if (updatedAuth.count !== 1) {
        throw new UnauthorizedError(
          "Password reset authorization has already been used.",
          "RESET_AUTHORIZATION_USED"
        );
      }

      await Promise.all([
        tx.passwordResetCode.updateMany({
          where: { userId: authRecord.userId, usedAt: null },
          data: { usedAt: now },
        }),
        tx.passwordResetAuthorization.updateMany({
          where: { userId: authRecord.userId, usedAt: null },
          data: { usedAt: now },
        }),
        tx.user.update({
          where: { id: authRecord.userId },
          data: {
            passwordHash: newPasswordHash,
            emailVerifiedAt: authRecord.user.emailVerifiedAt ?? now,
          },
        }),
        // Revoke all existing sessions on password reset
        tx.session.deleteMany({
          where: { userId: authRecord.userId },
        }),
      ]);
    },
    { maxWait: 10000, timeout: 20000 }
  );

  await sendPasswordChangedNotificationEmail(authRecord.user.email, authRecord.user.name).catch(
    () => undefined
  );
}

export interface GoogleOAuthProfile {
  providerAccountId: string;
  email: string;
  emailVerified: boolean;
  name: string;
  avatarUrl: string | null;
}

export async function authenticateWithGoogleProfile(
  profile: GoogleOAuthProfile,
  meta: SessionMeta = {}
) {
  if (!profile.emailVerified || !profile.email) {
    throw new UnauthorizedError(
      "Google account email must be verified before signing in.",
      "GOOGLE_EMAIL_UNVERIFIED"
    );
  }

  const normalizedEmail = profile.email.trim().toLowerCase();

  const existingAccount = await prisma.authAccount.findUnique({
    where: {
      provider_providerAccountId: {
        provider: "google",
        providerAccountId: profile.providerAccountId,
      },
    },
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

  if (existingAccount) {
    const session = await createSession(existingAccount.user.id, meta);
    return {
      user: {
        id: existingAccount.user.id,
        name: existingAccount.user.name,
        email: existingAccount.user.email,
        emailVerifiedAt: existingAccount.user.emailVerifiedAt,
        avatarUrl: existingAccount.user.avatarUrl,
        hasPassword: Boolean(existingAccount.user.passwordHash),
      },
      session,
    };
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerifiedAt: true,
      avatarUrl: true,
      passwordHash: true,
    },
  });

  if (existingUser) {
    // Security rule: Never silently link Google to an unverified password account!
    if (!existingUser.emailVerifiedAt) {
      throw new ConflictError(
        "An unverified password account already exists for this email. Please sign in and verify email ownership before linking Google.",
        "UNVERIFIED_ACCOUNT_LINK_BLOCKED"
      );
    }

    const linkedUser = await prisma.$transaction(async (tx) => {
      await tx.authAccount.create({
        data: {
          userId: existingUser.id,
          provider: "google",
          providerAccountId: profile.providerAccountId,
        },
      });

      if (!existingUser.avatarUrl && profile.avatarUrl) {
        return tx.user.update({
          where: { id: existingUser.id },
          data: { avatarUrl: profile.avatarUrl },
          select: {
            id: true,
            name: true,
            email: true,
            emailVerifiedAt: true,
            avatarUrl: true,
            passwordHash: true,
          },
        });
      }

      return existingUser;
    });

    const session = await createSession(linkedUser.id, meta);
    return {
      user: {
        id: linkedUser.id,
        name: linkedUser.name,
        email: linkedUser.email,
        emailVerifiedAt: linkedUser.emailVerifiedAt,
        avatarUrl: linkedUser.avatarUrl,
        hasPassword: Boolean(linkedUser.passwordHash),
      },
      session,
    };
  }

  const createdUser = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: profile.name || normalizedEmail.split("@")[0],
        email: normalizedEmail,
        passwordHash: null,
        emailVerifiedAt: new Date(),
        avatarUrl: profile.avatarUrl,
      },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerifiedAt: true,
        avatarUrl: true,
      },
    });

    await tx.authAccount.create({
      data: {
        userId: user.id,
        provider: "google",
        providerAccountId: profile.providerAccountId,
      },
    });

    await seedDefaultCategoriesForUser(tx, user.id);

    return user;
  });

  const session = await createSession(createdUser.id, meta);
  return {
    user: {
      ...createdUser,
      hasPassword: false,
    },
    session,
  };
}

export async function updateUserProfile(userId: string, name: string) {
  return prisma.user.update({
    where: { id: userId },
    data: { name },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerifiedAt: true,
      avatarUrl: true,
    },
  });
}

export async function changeUserPassword(
  userId: string,
  currentSessionId: string,
  input: { currentPassword?: string; newPassword: string }
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, passwordHash: true },
  });

  if (!user) {
    throw new UnauthorizedError("User not found.");
  }

  if (user.passwordHash) {
    if (!input.currentPassword) {
      throw new BadRequestError("Current password is required.", "CURRENT_PASSWORD_REQUIRED");
    }
    const valid = await verifyPassword(user.passwordHash, input.currentPassword);
    if (!valid) {
      throw new UnauthorizedError("Current password is incorrect.", "INVALID_CURRENT_PASSWORD");
    }
  }

  const newHash = await hashPassword(input.newPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newHash },
    }),
    prisma.session.deleteMany({
      where: {
        userId: user.id,
        NOT: { id: currentSessionId },
      },
    }),
  ]);

  await sendPasswordChangedNotificationEmail(user.email, user.name).catch(() => undefined);
}

export async function revokeOtherSessions(userId: string, currentSessionId: string): Promise<number> {
  const result = await prisma.session.deleteMany({
    where: {
      userId,
      NOT: { id: currentSessionId },
    },
  });
  return result.count;
}
