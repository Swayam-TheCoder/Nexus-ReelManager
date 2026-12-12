import { ApiError as GenAIApiError } from "@google/genai";
import { Request } from "express";
import { describe, expect, it } from "vitest";
import { getCrossSiteCookieOptions } from "../config/cookies";
import { isAllowedOrigin } from "../config/cors";
import {
  aiReelMetadataSchema,
  extractGeminiErrorInfo,
  GeminiAnalysisProvider,
  mapGeminiError,
  redactSecrets,
} from "../modules/ai/ai.service";
import {
  buildAccessibleContextText,
  decodeHtmlEntities,
  parseOfficialEmbedHtml,
  parseOfficialEmbedPlayability,
  parsePublicOpenGraphHtml,
} from "../modules/ai/instagramMetadata.service";
import {
  generateFourDigitCode,
  hashPassword,
  hashScopedCode,
  signValue,
  timingSafeEqualHex,
  verifyPassword,
  verifySignedValue,
} from "../utils/crypto";
import { parseInstagramReelUrl } from "../utils/instagram";

describe("Instagram URL Parser & Normalizer", () => {
  it("normalizes /reel/ URLs and strips tracking query parameters", () => {
    const res = parseInstagramReelUrl(
      "https://www.instagram.com/reel/C8AbCdEf123/?igsh=MzRlODBiNWFlZA=="
    );
    expect(res.shortcode).toBe("C8AbCdEf123");
    expect(res.normalizedUrl).toBe("https://www.instagram.com/reel/C8AbCdEf123/");
  });

  it("supports /reels/ and /<user>/reel/<shortcode> formats", () => {
    const r1 = parseInstagramReelUrl("https://instagram.com/reels/XYZ_987-abc/");
    expect(r1.shortcode).toBe("XYZ_987-abc");

    const r2 = parseInstagramReelUrl("https://m.instagram.com/creatorname/reel/AbCd12345/");
    expect(r2.shortcode).toBe("AbCd12345");
    expect(r2.normalizedUrl).toBe("https://www.instagram.com/reel/AbCd12345/");
  });

  it("rejects non-Instagram hosts and invalid paths", () => {
    expect(() => parseInstagramReelUrl("https://youtube.com/shorts/12345")).toThrow();
    expect(() => parseInstagramReelUrl("https://www.instagram.com/explore/")).toThrow();
    expect(() => parseInstagramReelUrl("not-a-url")).toThrow();
  });
});

describe("Crypto & Security Primitives", () => {
  it("hashes and verifies passwords with Argon2id", async () => {
    const hash = await hashPassword("StrongPass123");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(hash, "StrongPass123")).toBe(true);
    expect(await verifyPassword(hash, "WrongPass123")).toBe(false);
  });

  it("generates zero-padded 4-digit codes and scoped HMAC hashes", () => {
    for (let i = 0; i < 20; i++) {
      const code = generateFourDigitCode();
      expect(code).toMatch(/^\d{4}$/);
    }

    const h1 = hashScopedCode("0429", "user-1", "password_reset");
    const h2 = hashScopedCode("0429", "user-1", "email_verify");
    const h3 = hashScopedCode("0429", "user-2", "password_reset");

    expect(h1).not.toBe(h2);
    expect(h1).not.toBe(h3);
    expect(timingSafeEqualHex(h1, h1)).toBe(true);
    expect(timingSafeEqualHex(h1, h2)).toBe(false);
  });

  it("signs and verifies tampered values safely", () => {
    const signed = signValue("state-nonce-123");
    expect(verifySignedValue(signed)).toBe("state-nonce-123");
    expect(verifySignedValue(`${signed}tamper`)).toBeNull();
  });
});

describe("AI Output Schema & Context Sufficiency", () => {
  it("validates strict AI metadata output without allowing tags", () => {
    const valid = aiReelMetadataSchema.parse({
      title: "Deep Work Attention Loops",
      description: "How uninterrupted 90-minute focus blocks rewire cognitive stamina.",
      aiSummary:
        "This Reel explains why context switching imposes attention residue and proposes 90-minute ultradian study blocks.",
      keyTakeaways: [
        "Eliminate phone notifications before starting",
        "Batch shallow tasks after deep work",
      ],
      suggestedCategoryName: "Productivity & Discipline",
    });

    expect(valid.title).toBe("Deep Work Attention Loops");
    expect("tags" in valid).toBe(false);

    expect(() =>
      aiReelMetadataSchema.parse({
        title: "Test Title",
        description: "Short valid description text.",
        aiSummary: "A sufficiently long summary string for validation checks.",
        keyTakeaways: ["Key point 1"],
        suggestedCategoryName: "Knowledge & Learning",
        tags: ["ai-tag-forbidden"],
      })
    ).toThrow();
  });

  it("detects insufficient vs sufficient Reel context accurately", () => {
    const empty = buildAccessibleContextText({ sourceCaption: "hi" });
    expect(empty.hasSufficientContext).toBe(false);

    const sufficient = buildAccessibleContextText({
      sourceCaption: "Three principles for deliberate practice in software engineering.",
    });
    expect(sufficient.hasSufficientContext).toBe(true);
    expect(sufficient.combinedText).toContain("deliberate practice");
  });

  it("extracts creator, caption, and thumbnail cleanly from official embed and OpenGraph HTML", () => {
    const embedHtml = `
      <span class="UsernameText">shahfahid.dev</span>
      <div class="Caption">
        <a class="CaptionUsername" href="https://www.instagram.com/shahfahid.dev/">shahfahid.dev</a><br /><br />
        Can you solve LeetCode&#039;s Pancake Sorting problem? &#x1f95e;<br /><br />Learn sorting using flips!
        <div class="CaptionComments">Comments</div>
      </div>
      <img class="EmbeddedMediaImage" src="https://scontent.cdninstagram.com/thumb.jpg?a=1&amp;b=2" />
    `;
    const parsedEmbed = parseOfficialEmbedHtml(embedHtml);
    expect(parsedEmbed.authorName).toBe("shahfahid.dev");
    expect(parsedEmbed.caption).toContain("Can you solve LeetCode's Pancake Sorting problem?");
    expect(parsedEmbed.caption).toContain("Learn sorting using flips!");
    expect(parsedEmbed.caption).not.toContain("Comments");
    expect(parsedEmbed.thumbnailUrl).toBe("https://scontent.cdninstagram.com/thumb.jpg?a=1&b=2");

    const ogHtml = `
      <meta property="og:description" content='1,200 likes, 4 comments - creator on Dec 10: "Deep work beats shallow multitasking."' />
      <meta property="og:image" content="https://scontent.cdninstagram.com/og.jpg?x=1&amp;y=2" />
    `;
    const parsedOg = parsePublicOpenGraphHtml(ogHtml);
    expect(parsedOg.caption).toBe("Deep work beats shallow multitasking.");
    expect(parsedOg.thumbnailUrl).toBe("https://scontent.cdninstagram.com/og.jpg?x=1&y=2");
    expect(decodeHtmlEntities("A &amp; B &#039;C&#039;")).toBe("A & B 'C'");
  });

  it("requires GEMINI_API_KEY and GEMINI_MODEL without hardcoding defaults", async () => {
    const noKeyProvider = new GeminiAnalysisProvider("", "gemini-2.5-flash");
    await expect(
      noKeyProvider.generateReelMetadata({
        instagramUrl: "https://www.instagram.com/reel/AbCd12345/",
        contextText: "Caption: Focus deeply on one problem at a time.",
        availableCategories: ["Productivity & Discipline"],
      })
    ).rejects.toMatchObject({ code: "AI_NOT_CONFIGURED" });

    const noModelProvider = new GeminiAnalysisProvider("fake-key-for-unit-test", "");
    await expect(
      noModelProvider.generateReelMetadata({
        instagramUrl: "https://www.instagram.com/reel/AbCd12345/",
        contextText: "Caption: Focus deeply on one problem at a time.",
        availableCategories: ["Productivity & Discipline"],
      })
    ).rejects.toMatchObject({ code: "AI_MODEL_NOT_CONFIGURED" });
  });

  it("extracts structured Gemini error info, redacts secrets, and distinguishes all error categories", () => {
    const rawMsg =
      '{"error":{"code":400,"message":"* GenerateContentRequest.model: unexpected model name format","status":"INVALID_ARGUMENT"}}';
    const extracted = extractGeminiErrorInfo(
      new GenAIApiError({ status: 400, message: rawMsg })
    );
    expect(extracted.errorName).toBe("ApiError");
    expect(extracted.httpStatus).toBe(400);
    expect(extracted.geminiErrorCode).toBe("INVALID_ARGUMENT");
    expect(extracted.message).toContain("unexpected model name format");

    expect(
      redactSecrets("Request failed at https://example.com?key=AIzaSyDummyKeyValue1234567890")
    ).not.toContain("AIzaSyDummyKeyValue1234567890");

    const quotaErr = mapGeminiError(
      new GenAIApiError({ status: 429, message: "RESOURCE_EXHAUSTED: quota exceeded" })
    );
    expect(quotaErr.statusCode).toBe(429);
    expect(quotaErr.code).toBe("AI_QUOTA_EXCEEDED");

    const rateLimitErr = mapGeminiError(
      new GenAIApiError({ status: 429, message: "Too many requests: rate limit per minute" })
    );
    expect(rateLimitErr.statusCode).toBe(429);
    expect(rateLimitErr.code).toBe("AI_RATE_LIMITED");

    const authErr = mapGeminiError(
      new GenAIApiError({ status: 403, message: "PERMISSION_DENIED: API key not valid." })
    );
    expect(authErr.statusCode).toBe(503);
    expect(authErr.code).toBe("AI_AUTH_ERROR");

    const modelFormatErr = mapGeminiError(
      new GenAIApiError({ status: 400, message: rawMsg })
    );
    expect(modelFormatErr.statusCode).toBe(503);
    expect(modelFormatErr.code).toBe("AI_MODEL_ERROR");

    const notFoundErr = mapGeminiError(
      new GenAIApiError({ status: 404, message: "models/unknown is not found for api version" })
    );
    expect(notFoundErr.statusCode).toBe(503);
    expect(notFoundErr.code).toBe("AI_MODEL_ERROR");

    const invalidReqErr = mapGeminiError(
      new GenAIApiError({ status: 400, message: '{"error":{"code":400,"message":"Bad prompt payload","status":"INVALID_ARGUMENT"}}' })
    );
    expect(invalidReqErr.statusCode).toBe(503);
    expect(invalidReqErr.code).toBe("AI_INVALID_REQUEST");

    const tempErr = mapGeminiError(
      new GenAIApiError({ status: 503, message: '{"error":{"code":503,"message":"The model is overloaded","status":"UNAVAILABLE"}}' })
    );
    expect(tempErr.statusCode).toBe(503);
    expect(tempErr.code).toBe("AI_TEMPORARY_UNAVAILABLE");

    const networkErr = mapGeminiError(new TypeError("fetch failed: ECONNREFUSED"));
    expect(networkErr.statusCode).toBe(503);
    expect(networkErr.code).toBe("AI_NETWORK_ERROR");
  });

  it("classifies official Instagram embed HTML playability accurately", () => {
    const playableHtml = `
      <div class="Embed" data-media-type="GraphVideo">
        <script>{"contextJSON":"{\\"copyright_blocked\\":false,\\"is_video\\":true}"}</script>
      </div>
    `;
    const playable = parseOfficialEmbedPlayability(playableHtml, "Dgy0INHoLYP");
    expect(playable.playableInline).toBe(true);
    expect(playable.status).toBe("playable");
    expect(playable.embedUrl).toBe("https://www.instagram.com/reel/Dgy0INHoLYP/embed/");
    expect(playable.reason).toBeNull();

    const copyrightBlockedHtml = `
      <div class="Embed">
        <a class="EmbeddedMedia" href="https://www.instagram.com/reel/DguqbA3znUc/">
          <span class="WatchOnInstagram">Watch on Instagram</span>
        </a>
        <script>{"contextJSON":"{\\"copyright_blocked\\":true,\\"is_video\\":true}"}</script>
      </div>
    `;
    const blocked = parseOfficialEmbedPlayability(copyrightBlockedHtml, "DguqbA3znUc");
    expect(blocked.playableInline).toBe(false);
    expect(blocked.status).toBe("copyright_blocked");
    expect(blocked.reason).toContain("Open on Instagram");

    const brokenHtml = `<div class="EmbedBrokenMedia"><script>{"PolarisEmbedSimple":{}}</script></div>`;
    const unavailable = parseOfficialEmbedPlayability(brokenHtml, "Missing123");
    expect(unavailable.playableInline).toBe(false);
    expect(unavailable.status).toBe("unavailable");
    expect(unavailable.reason).toBeTruthy();
  });
});

describe("CORS & Cross-Site Cookie Helpers", () => {
  it("allows configured production and development origins and rejects unknown origins", () => {
    expect(isAllowedOrigin("https://nexus-reel-manager.vercel.app")).toBe(true);
    expect(isAllowedOrigin("http://localhost:3000")).toBe(true);
    expect(isAllowedOrigin("https://evil.example.com")).toBe(false);
    expect(isAllowedOrigin("not-a-valid-origin")).toBe(false);
  });

  it("uses SameSite=Lax and Secure=false in test environment for Supertest HTTP compatibility", () => {
    const mockHttpReq = { secure: false, headers: {} } as unknown as Request;
    const opts = getCrossSiteCookieOptions(mockHttpReq, { httpOnly: true });
    expect(opts.sameSite).toBe("lax");
    expect(opts.secure).toBe(false);
    expect(opts.httpOnly).toBe(true);
    expect(opts.path).toBe("/");
  });

  it("uses SameSite=None and Secure=true for HTTPS forwarded requests or HTTPS cross-site origins", async () => {
    const originalNodeEnv = process.env.NODE_ENV;
    const { env } = await import("../config/env");
    const prevEnv = env.NODE_ENV;
    try {
      (env as { NODE_ENV: string }).NODE_ENV = "development";
      const httpsOriginReq = {
        secure: false,
        headers: { origin: "https://nexus-reel-manager.vercel.app" },
      } as unknown as Request;
      const mixedOpts = getCrossSiteCookieOptions(httpsOriginReq, { httpOnly: false });
      expect(mixedOpts.sameSite).toBe("none");
      expect(mixedOpts.secure).toBe(true);

      const localOriginReq = {
        secure: false,
        headers: { origin: "http://localhost:3000" },
      } as unknown as Request;
      const localOpts = getCrossSiteCookieOptions(localOriginReq, { httpOnly: true });
      expect(localOpts.sameSite).toBe("lax");
      expect(localOpts.secure).toBe(false);
    } finally {
      (env as { NODE_ENV: string }).NODE_ENV = prevEnv;
      process.env.NODE_ENV = originalNodeEnv;
    }
  });
});
