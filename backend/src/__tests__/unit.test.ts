import { ApiError as GenAIApiError } from "@google/genai";
import { describe, expect, it } from "vitest";
import {
  aiReelMetadataSchema,
  GeminiAnalysisProvider,
  mapGeminiError,
} from "../modules/ai/ai.service";
import { buildAccessibleContextText } from "../modules/ai/instagramMetadata.service";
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

  it("maps Gemini quota, rate limit, invalid API key, model not found, and network errors gracefully", () => {
    const rateLimitErr = mapGeminiError(
      new GenAIApiError({ status: 429, message: "RESOURCE_EXHAUSTED: quota exceeded" })
    );
    expect(rateLimitErr.statusCode).toBe(429);
    expect(rateLimitErr.code).toBe("AI_RATE_LIMITED");

    const invalidKeyErr = mapGeminiError(
      new GenAIApiError({ status: 400, message: "API_KEY_INVALID: API key not valid." })
    );
    expect(invalidKeyErr.statusCode).toBe(503);
    expect(invalidKeyErr.code).toBe("AI_INVALID_API_KEY");

    const notFoundErr = mapGeminiError(
      new GenAIApiError({ status: 404, message: "models/unknown is not found for api version" })
    );
    expect(notFoundErr.statusCode).toBe(503);
    expect(notFoundErr.code).toBe("AI_MODEL_NOT_FOUND");

    const networkErr = mapGeminiError(new TypeError("fetch failed: ECONNREFUSED"));
    expect(networkErr.statusCode).toBe(503);
    expect(networkErr.code).toBe("AI_NETWORK_ERROR");
  });
});
