import crypto from "crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app";
import { prisma } from "../config/prisma";
import {
  resetAIAnalysisProvider,
  setAIAnalysisProvider,
} from "../modules/ai/ai.service";
import {
  resetInstagramEmbedPlayabilityChecker,
  resetInstagramMetadataFetcher,
  setInstagramEmbedPlayabilityChecker,
  setInstagramMetadataFetcher,
} from "../modules/ai/instagramMetadata.service";
import { authenticateWithGoogleProfile } from "../modules/auth/auth.service";
import {
  EmailMessage,
  resetEmailTransport,
  setEmailTransport,
} from "../services/email.service";
import { hashToken } from "../utils/crypto";

const app = createApp();
const runId = crypto.randomBytes(4).toString("hex");
const userAEmail = `nexus.test.a.${runId}@example.com`;
const userBEmail = `nexus.test.b.${runId}@example.com`;
const googleOnlyEmail = `nexus.test.g.${runId}@example.com`;

const capturedEmails: EmailMessage[] = [];

function extractFourDigitCode(text: string): string {
  const match = text.match(/\b(\d{4})\b/);
  if (!match) {
    throw new Error(`Could not find 4-digit code in email text: ${text}`);
  }
  return match[1];
}

function readCsrfFromSetCookie(res: request.Response): string | null {
  const setCookie = res.headers["set-cookie"];
  const cookies = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  for (const cookie of cookies) {
    const match = cookie.match(/nexus_csrf=([^;]+)/);
    if (match) {
      return decodeURIComponent(match[1]);
    }
  }
  return null;
}

class BrowserLikeClient {
  public readonly agent = request.agent(app);
  public csrfToken = "";

  async initCsrf(): Promise<string> {
    const res = await this.agent.get("/api/auth/csrf");
    expect(res.status).toBe(200);
    this.csrfToken = res.body.data.csrfToken as string;
    return this.csrfToken;
  }

  private syncCsrf(res: request.Response) {
    const updated = readCsrfFromSetCookie(res);
    if (updated) {
      this.csrfToken = updated;
    }
  }

  async get(path: string) {
    const res = await this.agent.get(path);
    this.syncCsrf(res);
    return res;
  }

  async post(path: string, body?: object) {
    if (!this.csrfToken) await this.initCsrf();
    const req = this.agent.post(path).set("X-CSRF-Token", this.csrfToken);
    const res = body ? await req.send(body) : await req.send();
    this.syncCsrf(res);
    return res;
  }

  async patch(path: string, body: object) {
    if (!this.csrfToken) await this.initCsrf();
    const res = await this.agent
      .patch(path)
      .set("X-CSRF-Token", this.csrfToken)
      .send(body);
    this.syncCsrf(res);
    return res;
  }

  async delete(path: string) {
    if (!this.csrfToken) await this.initCsrf();
    const res = await this.agent.delete(path).set("X-CSRF-Token", this.csrfToken);
    this.syncCsrf(res);
    return res;
  }
}

describe("NEXUS End-to-End API Integration", () => {
  beforeAll(async () => {
    // Wake Neon serverless compute if auto-suspended before running tests
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        await prisma.$queryRaw`SELECT 1`;
        break;
      } catch (err) {
        if (attempt === 2) throw err;
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }

    setEmailTransport({
      async send(msg) {
        capturedEmails.push(msg);
      },
    });

    setAIAnalysisProvider({
      modelName: "gemini-test-model",
      async generateReelMetadata(input) {
        return {
          title: "Intentional Focus Systems",
          description: "Structured takeaways from the provided Reel context.",
          aiSummary: `Grounded summary derived from context (${input.contextText.slice(0, 40)}...).`,
          keyTakeaways: [
            "Focus on single-tasking blocks",
            "Review notes weekly",
          ],
          suggestedCategoryName: "Productivity & Discipline",
        };
      },
    });

    setInstagramMetadataFetcher(async () => ({
      authorName: null,
      thumbnailUrl: null,
      caption: null,
      sourceMethod: "unavailable",
      accessible: false,
      limitationNote: "Test stub: unavailable Reel metadata.",
    }));

    setInstagramEmbedPlayabilityChecker(async (shortcode) => ({
      playableInline: shortcode !== "BlockedTest123",
      status: shortcode === "BlockedTest123" ? "copyright_blocked" : "playable",
      embedUrl: `https://www.instagram.com/reel/${shortcode}/embed/`,
      reason:
        shortcode === "BlockedTest123"
          ? "Instagram disabled inline embedded playback for this Reel."
          : null,
    }));
  });

  afterAll(async () => {
    resetEmailTransport();
    resetAIAnalysisProvider();
    resetInstagramMetadataFetcher();
    resetInstagramEmbedPlayabilityChecker();
    await prisma.user.deleteMany({
      where: {
        email: {
          in: [userAEmail, userBEmail, googleOnlyEmail],
        },
      },
    });
    await prisma.$disconnect();
  });

  it("enforces CSRF, registers user A, seeds 7 categories, verifies email, logs in & logs out", async () => {
    const client = new BrowserLikeClient();

    // 1. CSRF check: POST without X-CSRF-Token must fail with 403
    const noCsrfRes = await client.agent.post("/api/auth/register").send({
      name: "Test User A",
      email: userAEmail,
      password: "Password123",
      confirmPassword: "Password123",
    });
    expect(noCsrfRes.status).toBe(403);
    expect(noCsrfRes.body.error.code).toBe("CSRF_TOKEN_MISSING");

    // 2. Register with valid CSRF
    await client.initCsrf();
    const regRes = await client.post("/api/auth/register", {
      name: "Test User A",
      email: userAEmail,
      password: "Password123",
      confirmPassword: "Password123",
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.email).toBe(userAEmail);
    expect(regRes.body.data.user.emailVerifiedAt).toBeNull();

    // Check 7 default categories seeded
    const catsRes = await client.get("/api/categories");
    expect(catsRes.status).toBe(200);
    expect(catsRes.body.data.categories).toHaveLength(7);

    // Duplicate registration fails with 409
    const dupRes = await client.post("/api/auth/register", {
      name: "Test User A",
      email: userAEmail,
      password: "Password123",
      confirmPassword: "Password123",
    });
    expect(dupRes.status).toBe(409);

    // Verify email ownership using captured 4-digit code
    const verifyMsg = capturedEmails.find(
      (m) => m.to === userAEmail && m.subject.includes("Verify")
    );
    expect(verifyMsg).toBeDefined();
    const verifyCode = extractFourDigitCode(verifyMsg!.text);

    const verifyEmailRes = await client.post("/api/auth/verify-email", {
      code: verifyCode,
    });
    expect(verifyEmailRes.status).toBe(200);
    expect(verifyEmailRes.body.data.emailVerifiedAt).toBeTruthy();

    // Logout invalidates session
    const logoutRes = await client.post("/api/auth/logout");
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await client.get("/api/auth/me");
    expect(meAfterLogout.status).toBe(401);

    // Login with missing or invalid CSRF token is rejected with 403
    const loginMissingCsrf = await request(app).post("/api/auth/login").send({
      email: userAEmail,
      password: "Password123",
    });
    expect(loginMissingCsrf.status).toBe(403);
    expect(loginMissingCsrf.body.error.code).toBe("CSRF_TOKEN_MISSING");

    const loginInvalidCsrf = await client.agent
      .post("/api/auth/login")
      .set("X-CSRF-Token", "invalid-token-value")
      .send({
        email: userAEmail,
        password: "Password123",
      });
    expect(loginInvalidCsrf.status).toBe(403);
    expect(loginInvalidCsrf.body.error.code).toBe("CSRF_TOKEN_INVALID");

    // Login with wrong password returns generic 401 (after CSRF passes)
    const badLogin = await client.post("/api/auth/login", {
      email: userAEmail,
      password: "WrongPassword999",
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.message).toBe("Invalid email or password.");

    // Login with valid credentials + valid CSRF sets session, rotates CSRF header, and persists session
    const goodLogin = await client.post("/api/auth/login", {
      email: userAEmail,
      password: "Password123",
    });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.headers["x-csrf-token"]).toBeTruthy();

    const meAfterLogin = await client.get("/api/auth/me");
    expect(meAfterLogin.status).toBe(200);
    expect(meAfterLogin.body.data.user.email).toBe(userAEmail);
  });

  it("enforces 4-digit password reset security (expiry, 5 attempts, single-use, session revocation)", async () => {
    const client = new BrowserLikeClient();
    await client.initCsrf();

    // Sign in user A to create an active session that must be revoked on password reset
    const loginRes = await client.post("/api/auth/login", {
      email: userAEmail,
      password: "Password123",
    });
    expect(loginRes.status).toBe(200);

    // Forgot password returns generic message for unknown email too
    const unknownForgot = await client.post("/api/auth/forgot-password", {
      email: "nonexistent@example.com",
    });
    expect(unknownForgot.status).toBe(200);

    // Request reset code for user A
    const beforeCount = capturedEmails.length;
    const forgotRes = await client.post("/api/auth/forgot-password", {
      email: userAEmail,
    });
    expect(forgotRes.status).toBe(200);
    expect(JSON.stringify(forgotRes.body)).not.toMatch(/\b\d{4}\b/);

    const resetEmail1 = capturedEmails[beforeCount];
    expect(resetEmail1.subject).toContain("Password Reset");
    expect(resetEmail1.text).toContain("5 minutes");
    expect(resetEmail1.text).toContain("Do not share");
    const code1 = extractFourDigitCode(resetEmail1.text);

    // Requesting a second code invalidates code1
    await client.post("/api/auth/forgot-password", { email: userAEmail });
    const resetEmail2 = capturedEmails[capturedEmails.length - 1];
    const code2 = extractFourDigitCode(resetEmail2.text);

    if (code1 !== code2) {
      const oldCodeRes = await client.post("/api/auth/verify-reset-code", {
        email: userAEmail,
        code: code1,
      });
      expect(oldCodeRes.status).toBe(400);
    }

    // Wrong code attempt limit (5 attempts locks out code)
    const wrongCode = code2 === "0000" ? "9999" : "0000";
    for (let i = 0; i < 5; i++) {
      const attemptRes = await client.post("/api/auth/verify-reset-code", {
        email: userAEmail,
        code: wrongCode,
      });
      expect(attemptRes.status).toBe(400);
    }

    // Even the real code2 is now locked after 5 failed attempts
    const lockedRes = await client.post("/api/auth/verify-reset-code", {
      email: userAEmail,
      code: code2,
    });
    expect(lockedRes.status).toBe(400);

    // Issue a fresh code3 and verify it succeeds
    await client.post("/api/auth/forgot-password", { email: userAEmail });
    const code3 = extractFourDigitCode(capturedEmails[capturedEmails.length - 1].text);

    const verifyRes = await client.post("/api/auth/verify-reset-code", {
      email: userAEmail,
      code: code3,
    });
    expect(verifyRes.status).toBe(200);
    const resetToken = verifyRes.body.data.resetToken as string;
    expect(resetToken).toBeTruthy();

    // Code3 cannot be reused
    const reuseCodeRes = await client.post("/api/auth/verify-reset-code", {
      email: userAEmail,
      code: code3,
    });
    expect(reuseCodeRes.status).toBe(400);

    // Reset password using single-use resetToken
    const resetPwdRes = await client.post("/api/auth/reset-password", {
      resetToken,
      newPassword: "NewPassword456",
      confirmNewPassword: "NewPassword456",
    });
    expect(resetPwdRes.status).toBe(200);

    // Previous session was revoked!
    const meAfterReset = await client.get("/api/auth/me");
    expect(meAfterReset.status).toBe(401);

    // resetToken cannot be reused
    const reuseTokenRes = await client.post("/api/auth/reset-password", {
      resetToken,
      newPassword: "AnotherPassword789",
      confirmNewPassword: "AnotherPassword789",
    });
    expect(reuseTokenRes.status).toBe(401);

    // Notification email sent
    const changedNotice = capturedEmails.find(
      (m) => m.to === userAEmail && m.subject.includes("password was changed")
    );
    expect(changedNotice).toBeDefined();

    // Test expired code rejection directly via DB expiry check
    await client.post("/api/auth/forgot-password", { email: userAEmail });
    const code4 = extractFourDigitCode(capturedEmails[capturedEmails.length - 1].text);
    const userA = await prisma.user.findUniqueOrThrow({ where: { email: userAEmail } });
    await prisma.passwordResetCode.updateMany({
      where: { userId: userA.id, usedAt: null },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const expiredRes = await client.post("/api/auth/verify-reset-code", {
      email: userAEmail,
      code: code4,
    });
    expect(expiredRes.status).toBe(400);
  });

  it("handles Google OAuth state validation, safe account linking, and unverified link protection", async () => {
    // Mismatched OAuth state redirects with invalid_oauth_state
    const badCallback = await request(app).get(
      "/api/auth/google/callback?state=forged&code=fake"
    );
    expect(badCallback.status).toBe(302);
    expect(badCallback.headers.location).toContain("error=");

    // Create new Google-only user
    const gRes = await authenticateWithGoogleProfile({
      providerAccountId: `google-sub-${runId}`,
      email: googleOnlyEmail,
      emailVerified: true,
      name: "Google Learner",
      avatarUrl: null,
    });
    expect(gRes.user.email).toBe(googleOnlyEmail);
    expect(gRes.user.hasPassword).toBe(false);

    // Link Google safely to verified User A
    const linkedRes = await authenticateWithGoogleProfile({
      providerAccountId: `google-sub-a-${runId}`,
      email: userAEmail,
      emailVerified: true,
      name: "Test User A",
      avatarUrl: null,
    });
    expect(linkedRes.user.email).toBe(userAEmail);
    const sessionCheck = await prisma.session.findUnique({
      where: { sessionTokenHash: hashToken(linkedRes.session.rawToken) },
    });
    expect(sessionCheck).not.toBeNull();

    // Register unverified User B and verify Google refuses silent linking
    const clientB = new BrowserLikeClient();
    await clientB.initCsrf();
    const regB = await clientB.post("/api/auth/register", {
      name: "Test User B",
      email: userBEmail,
      password: "Password123",
      confirmPassword: "Password123",
    });
    expect(regB.status).toBe(201);

    await expect(
      authenticateWithGoogleProfile({
        providerAccountId: `google-sub-b-${runId}`,
        email: userBEmail,
        emailVerified: true,
        name: "Test User B",
        avatarUrl: null,
      })
    ).rejects.toMatchObject({ code: "UNVERIFIED_ACCOUNT_LINK_BLOCKED" });
  });

  it("executes full Reel lifecycle, duplicate detection, AI review, personal tags, search, history, and strict IDOR isolation", async () => {
    const clientA = new BrowserLikeClient();
    await clientA.initCsrf();
    const loginA = await clientA.post("/api/auth/login", {
      email: userAEmail,
      password: "NewPassword456",
    });
    expect(loginA.status).toBe(200);

    const clientB = new BrowserLikeClient();
    await clientB.initCsrf();
    const loginB = await clientB.post("/api/auth/login", {
      email: userBEmail,
      password: "Password123",
    });
    expect(loginB.status).toBe(200);

    // 1. Create custom child category for User A
    const catsRes = await clientA.get("/api/categories");
    expect(catsRes.status).toBe(200);
    const catsA = catsRes.body.data.categories as Array<{
      id: string;
      name: string;
    }>;
    const prodCat = catsA.find((c) => c.name === "Productivity & Discipline")!;

    const childCatRes = await clientA.post("/api/categories", {
      name: "Deep Work Systems",
      description: "Focus protocols",
      icon: "Target",
      parentId: prodCat.id,
    });
    expect(childCatRes.status).toBe(201);
    const childCatId = childCatRes.body.data.category.id as string;

    // 2. Create and rename personal tag for User A (AI never creates tags)
    const tagRes = await clientA.post("/api/personal-tags", {
      name: "Must Revisit",
      color: "#6366f1",
    });
    expect(tagRes.status).toBe(201);
    const tagAId = tagRes.body.data.personalTag.id as string;

    const renameTagRes = await clientA.patch(`/api/personal-tags/${tagAId}`, {
      name: "Deep Thinking",
    });
    expect(renameTagRes.status).toBe(200);
    expect(renameTagRes.body.data.personalTag.name).toBe("Deep Thinking");

    // 3. Submit Reel without context -> NEEDS_INPUT (no hallucination)
    const createNoCtxRes = await clientA.post("/api/reels", {
      instagramUrl: `https://www.instagram.com/reel/NexusTest${runId}/?igsh=tracking123`,
      priority: "HIGH",
    });
    expect(createNoCtxRes.status).toBe(201);
    expect(createNoCtxRes.body.data.reel.status).toBe("NEEDS_INPUT");
    const reelAId = createNoCtxRes.body.data.reel.id as string;

    // Duplicate URL detection per user
    const dupReelRes = await clientA.post("/api/reels", {
      instagramUrl: `https://instagram.com/reels/NexusTest${runId}/`,
    });
    expect(dupReelRes.status).toBe(409);
    expect(dupReelRes.body.error.code).toBe("DUPLICATE_REEL");

    // 4. Analyze with user-provided context -> PENDING_REVIEW
    const analyzeRes = await clientA.post("/api/ai/analyze", {
      reelId: reelAId,
      sourceCaption: "How 90-minute focus blocks eliminate attention residue.",
      sourceTranscript: "Set a timer for 90 minutes and keep your phone in another room.",
    });
    expect(analyzeRes.status).toBe(200);
    expect(analyzeRes.body.data.reel.status).toBe("PENDING_REVIEW");
    expect(analyzeRes.body.data.reel.title).toBe("Intentional Focus Systems");

    // Pending reel must NOT appear in approved library yet
    const libBeforeApprove = await clientA.get("/api/reels");
    expect(libBeforeApprove.body.data.reels).toHaveLength(0);

    // Review queue shows it
    const reviewQueueRes = await clientA.get("/api/review");
    expect(reviewQueueRes.body.data.reels).toHaveLength(1);

    // 5. Explicit user approval with edited values & manual personal tag assignment
    const approveRes = await clientA.post(`/api/reels/${reelAId}/approve`, {
      title: "90-Minute Focus Protocol",
      description: "Practical guide to deep work sessions.",
      aiSummary: "Eliminate context switching with single-task 90-minute blocks.",
      keyTakeaways: ["Phone in another room", "90-minute timer"],
      categoryId: childCatId,
      priority: "HIGH",
      personalNotes: "Apply this tomorrow morning at 8 AM.",
      personalTagIds: [tagAId],
    });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.reel.status).toBe("APPROVED");
    expect(approveRes.body.data.reel.personalTags).toHaveLength(1);

    // 6. Search by personal tag name & parent category filter
    const searchRes = await clientA.get("/api/reels?search=Deep%20Thinking");
    expect(searchRes.body.data.reels).toHaveLength(1);

    const parentFilterRes = await clientA.get(`/api/reels?categoryId=${prodCat.id}`);
    expect(parentFilterRes.body.data.reels).toHaveLength(1);

    // 7. Toggle watched status & check history
    const watchRes = await clientA.patch(`/api/reels/${reelAId}/watched`, {
      watched: true,
    });
    expect(watchRes.status).toBe(200);
    expect(watchRes.body.data.reel.watched).toBe(true);
    expect(watchRes.body.data.reel.watchedAt).toBeTruthy();

    const historyRes = await clientA.get("/api/history");
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data.progress.watchedCount).toBe(1);
    expect(historyRes.body.data.progress.completionRate).toBe(100);

    // 8. Focus Mode official embed status check & IDOR isolation
    const embedStatusRes = await clientA.get(`/api/reels/${reelAId}/embed-status`);
    expect(embedStatusRes.status).toBe(200);
    expect(embedStatusRes.body.data.embedStatus.playableInline).toBe(true);
    expect(embedStatusRes.body.data.embedStatus.status).toBe("playable");
    expect(embedStatusRes.body.data.embedStatus.embedUrl).toContain("/embed/");

    // IDOR isolation: User B cannot view User A's reel, embed status, or assign User A's tag
    const bGetA = await clientB.get(`/api/reels/${reelAId}`);
    expect(bGetA.status).toBe(404);

    const bEmbedStatusA = await clientB.get(`/api/reels/${reelAId}/embed-status`);
    expect(bEmbedStatusA.status).toBe(404);

    const bReelCreate = await clientB.post("/api/reels", {
      instagramUrl: `https://www.instagram.com/reel/NexusTest${runId}/`,
      sourceCaption: "User B can save the same public Reel independently.",
    });
    expect(bReelCreate.status).toBe(201);
    const reelBId = bReelCreate.body.data.reel.id as string;

    const bCrossTag = await clientB.post(`/api/reels/${reelBId}/personal-tags`, {
      tagIds: [tagAId],
    });
    expect(bCrossTag.status).toBe(403);

    // Reject flow on User B's reel
    const rejectRes = await clientB.post(`/api/reels/${reelBId}/reject`);
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.reel.status).toBe("REJECTED");
  });

  it("enforces strict CORS preflight, error-response CORS headers, and X-CSRF-Token exposure", async () => {
    const allowedOrigin = "https://nexus-reel-manager.vercel.app";
    const localOrigin = "http://localhost:3000";

    // 1. OPTIONS preflight for allowed Vercel origin
    const preflightVercel = await request(app)
      .options("/api/auth/login")
      .set("Origin", allowedOrigin)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "Content-Type, X-CSRF-Token");

    expect(preflightVercel.status).toBe(204);
    expect(preflightVercel.headers["access-control-allow-origin"]).toBe(allowedOrigin);
    expect(preflightVercel.headers["access-control-allow-credentials"]).toBe("true");
    expect(preflightVercel.headers["access-control-allow-headers"]).toContain("X-CSRF-Token");

    // 2. OPTIONS preflight for localhost development origin
    const preflightLocal = await request(app)
      .options("/api/reels")
      .set("Origin", localOrigin)
      .set("Access-Control-Request-Method", "GET");

    expect(preflightLocal.status).toBe(204);
    expect(preflightLocal.headers["access-control-allow-origin"]).toBe(localOrigin);
    expect(preflightLocal.headers["access-control-allow-credentials"]).toBe("true");

    // 3. Disallowed origin is rejected cleanly without Access-Control-Allow-Origin: *
    const blockedRes = await request(app)
      .get("/api/health")
      .set("Origin", "https://malicious.example.com");

    expect(blockedRes.status).toBe(403);
    expect(blockedRes.headers["access-control-allow-origin"]).toBeUndefined();
    expect(blockedRes.body.error.code).toBe("CORS_ORIGIN_BLOCKED");

    // 4. Error responses (401, 403, 404) still return CORS headers for allowed origins
    const unauthRes = await request(app)
      .get("/api/auth/me")
      .set("Origin", allowedOrigin);
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.headers["access-control-allow-origin"]).toBe(allowedOrigin);
    expect(unauthRes.headers["access-control-allow-credentials"]).toBe("true");

    const notFoundRes = await request(app)
      .get("/api/nonexistent-endpoint")
      .set("Origin", allowedOrigin);
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.headers["access-control-allow-origin"]).toBe(allowedOrigin);
    expect(notFoundRes.headers["access-control-allow-credentials"]).toBe("true");

    // 5. CSRF endpoint exposes X-CSRF-Token header for cross-origin sync
    const csrfRes = await request(app)
      .get("/api/auth/csrf")
      .set("Origin", allowedOrigin);
    expect(csrfRes.status).toBe(200);
    expect(csrfRes.headers["access-control-allow-origin"]).toBe(allowedOrigin);
    expect(csrfRes.headers["access-control-expose-headers"]).toContain("X-CSRF-Token");
    expect(csrfRes.headers["x-csrf-token"]).toBe(csrfRes.body.data.csrfToken);
  });
});
