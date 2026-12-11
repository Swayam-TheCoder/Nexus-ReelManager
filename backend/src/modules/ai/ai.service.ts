import { ApiError as GenAIApiError, GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import { env } from "../../config/env";
import {
  AppError,
  ServiceUnavailableError,
  TooManyRequestsError,
} from "../../utils/errors";

/**
 * Strictly validated AI metadata output schema.
 * IMPORTANT: Intentionally omits any tag field — tags are user-managed only.
 */
export const aiReelMetadataSchema = z
  .object({
    title: z.string().trim().min(3).max(140),
    description: z.string().trim().min(10).max(400),
    aiSummary: z.string().trim().min(20).max(1500),
    keyTakeaways: z.array(z.string().trim().min(3).max(260)).min(1).max(7),
    suggestedCategoryName: z.string().trim().min(1).max(80),
  })
  .strict();

export type AIReelMetadataOutput = z.infer<typeof aiReelMetadataSchema>;

export interface AIAnalyzeInput {
  instagramUrl: string;
  contextText: string;
  availableCategories: string[];
}

export interface AIAnalysisProvider {
  readonly modelName: string;
  generateReelMetadata(input: AIAnalyzeInput): Promise<AIReelMetadataOutput>;
}

export interface ExtractedGeminiError {
  errorName: string;
  httpStatus: number | undefined;
  message: string;
  geminiErrorCode: string | number | undefined;
  details: unknown;
}

export interface ModelAvailabilityResult {
  configured: boolean;
  modelName: string;
  available: boolean;
  supportsGenerateContent: boolean;
  availableGenerateModels: string[];
  reason?: string;
}

/**
 * Redacts API keys or sensitive query tokens before logging or returning text.
 */
export function redactSecrets(text: string): string {
  let sanitized = text;
  if (env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 0) {
    sanitized = sanitized.split(env.GEMINI_API_KEY.trim()).join("[REDACTED_GEMINI_KEY]");
  }
  sanitized = sanitized.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED_API_KEY]");
  sanitized = sanitized.replace(/([?&]key=)[^&\s"']+/gi, "$1[REDACTED]");
  return sanitized;
}

/**
 * Extracts structured metadata from @google/genai ApiError or standard JS/network errors.
 */
export function extractGeminiErrorInfo(err: unknown): ExtractedGeminiError {
  const errObj = err as {
    name?: unknown;
    status?: unknown;
    code?: unknown;
    message?: unknown;
    details?: unknown;
    errorDetails?: unknown;
    cause?: { message?: unknown; code?: unknown };
  };

  const errorName =
    err instanceof Error ? err.name : typeof errObj?.name === "string" ? errObj.name : "UnknownError";

  let httpStatus: number | undefined =
    err instanceof GenAIApiError
      ? err.status
      : typeof errObj?.status === "number"
      ? errObj.status
      : undefined;

  const rawMessage = err instanceof Error ? err.message : String(err);
  let cleanMessage = rawMessage;
  let geminiErrorCode: string | number | undefined =
    typeof errObj?.code === "string" || typeof errObj?.code === "number" ? errObj.code : undefined;
  let details: unknown = errObj?.errorDetails ?? errObj?.details;

  // @google/genai ApiError often embeds the Google REST JSON payload inside error.message
  const jsonStart = rawMessage.indexOf("{");
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(rawMessage.slice(jsonStart)) as {
        error?: {
          code?: number;
          message?: string;
          status?: string;
          details?: unknown;
        };
      };
      if (parsed?.error) {
        if (typeof parsed.error.code === "number" && httpStatus === undefined) {
          httpStatus = parsed.error.code;
        }
        if (typeof parsed.error.message === "string") {
          cleanMessage = parsed.error.message;
        }
        if (parsed.error.status) {
          geminiErrorCode = parsed.error.status;
        } else if (parsed.error.code !== undefined && geminiErrorCode === undefined) {
          geminiErrorCode = parsed.error.code;
        }
        if (parsed.error.details !== undefined) {
          details = parsed.error.details;
        }
      }
    } catch {
      // Keep rawMessage when not JSON
    }
  }

  if (!details && errObj?.cause?.message) {
    details = redactSecrets(String(errObj.cause.message));
  }

  return {
    errorName,
    httpStatus,
    message: redactSecrets(cleanMessage),
    geminiErrorCode,
    details:
      typeof details === "string"
        ? redactSecrets(details)
        : details !== undefined
        ? JSON.parse(redactSecrets(JSON.stringify(details)))
        : undefined,
  };
}

/**
 * Logs original Gemini error details to the backend terminal without leaking secrets.
 */
export function logGeminiError(info: ExtractedGeminiError, modelName: string): void {
  console.error("[NEXUS][GeminiAI] Generation failed", {
    model: modelName || "(unset)",
    errorName: info.errorName,
    httpStatus: info.httpStatus ?? null,
    message: info.message,
    geminiErrorCode: info.geminiErrorCode ?? null,
    ...(info.details !== undefined ? { details: info.details } : {}),
  });
}

/**
 * Maps Google Gemini SDK / HTTP / network failures into safe, user-friendly
 * NEXUS application errors distinguishing auth, model, quota, rate limit,
 * invalid request, temporary server failure, and network errors.
 */
export function mapGeminiError(err: unknown): AppError {
  if (err instanceof AppError) {
    return err;
  }

  const info = extractGeminiErrorInfo(err);
  const status = info.httpStatus;
  const codeUpper = String(info.geminiErrorCode ?? "").toUpperCase();
  const lower = info.message.toLowerCase();

  // 1. Authentication & permission errors
  if (
    status === 401 ||
    status === 403 ||
    codeUpper === "UNAUTHENTICATED" ||
    codeUpper === "PERMISSION_DENIED" ||
    codeUpper === "API_KEY_INVALID" ||
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("invalid api key") ||
    lower.includes("permission_denied") ||
    lower.includes("unauthenticated")
  ) {
    return new ServiceUnavailableError(
      "Gemini API authentication failed. Please verify GEMINI_API_KEY in backend/.env.",
      "AI_AUTH_ERROR"
    );
  }

  // 2. Quota vs Rate limit errors (429 / RESOURCE_EXHAUSTED)
  if (
    status === 429 ||
    codeUpper === "RESOURCE_EXHAUSTED" ||
    codeUpper === "RATE_LIMIT_EXCEEDED" ||
    lower.includes("quota") ||
    lower.includes("resource_exhausted") ||
    lower.includes("rate limit") ||
    lower.includes("too many requests")
  ) {
    const isQuotaExhausted =
      lower.includes("quota") ||
      lower.includes("billing") ||
      lower.includes("limit: 0") ||
      lower.includes("daily");

    if (isQuotaExhausted) {
      return new TooManyRequestsError(
        "Gemini API quota has been exceeded for this project or free-tier limit. Check your Google AI Studio quota.",
        "AI_QUOTA_EXCEEDED"
      );
    }

    return new TooManyRequestsError(
      "Gemini API rate limit reached. Please wait a moment and retry.",
      "AI_RATE_LIMITED"
    );
  }

  // 3. Model errors (404 / unexpected model name format / unsupported model)
  if (
    status === 404 ||
    codeUpper === "NOT_FOUND" ||
    lower.includes("unexpected model name format") ||
    lower.includes("model not found") ||
    lower.includes("is not found for api version") ||
    lower.includes("not supported for generatecontent")
  ) {
    return new ServiceUnavailableError(
      "Configured GEMINI_MODEL is invalid or unavailable for content generation. Verify GEMINI_MODEL in backend/.env.",
      "AI_MODEL_ERROR"
    );
  }

  // 4. Invalid request errors (400 / INVALID_ARGUMENT / safety / schema)
  if (status === 400 || codeUpper === "INVALID_ARGUMENT" || codeUpper === "FAILED_PRECONDITION") {
    return new ServiceUnavailableError(
      "Gemini rejected the AI request as invalid. Please review the Reel context or model configuration.",
      "AI_INVALID_REQUEST"
    );
  }

  // 5. Temporary server failures (500, 502, 503, 504)
  if (
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    codeUpper === "INTERNAL" ||
    codeUpper === "UNAVAILABLE" ||
    codeUpper === "DEADLINE_EXCEEDED" ||
    lower.includes("overloaded") ||
    lower.includes("service unavailable")
  ) {
    return new ServiceUnavailableError(
      "Gemini AI service is temporarily unavailable. Please retry in a few moments.",
      "AI_TEMPORARY_UNAVAILABLE"
    );
  }

  // 6. Network failures
  if (
    lower.includes("fetch failed") ||
    lower.includes("econnrefused") ||
    lower.includes("enotfound") ||
    lower.includes("etimedout") ||
    lower.includes("econnreset") ||
    lower.includes("network") ||
    lower.includes("aborted")
  ) {
    return new ServiceUnavailableError(
      "Unable to reach the Gemini API due to a network error. Please retry shortly.",
      "AI_NETWORK_ERROR"
    );
  }

  return new ServiceUnavailableError(
    "Gemini AI metadata generation failed. Please review the Reel context or retry.",
    "AI_PROVIDER_ERROR"
  );
}

export class GeminiAnalysisProvider implements AIAnalysisProvider {
  public readonly modelName: string;
  private readonly apiKey: string;
  private readonly client: GoogleGenAI | null;

  constructor(apiKey = env.GEMINI_API_KEY, modelName = env.GEMINI_MODEL) {
    this.apiKey = apiKey.trim();
    this.modelName = modelName.trim();
    this.client = this.apiKey ? new GoogleGenAI({ apiKey: this.apiKey }) : null;
  }

  async verifyModelAvailability(): Promise<ModelAvailabilityResult> {
    if (!this.client || !this.apiKey) {
      return {
        configured: false,
        modelName: this.modelName,
        available: false,
        supportsGenerateContent: false,
        availableGenerateModels: [],
        reason: "GEMINI_API_KEY is not configured.",
      };
    }

    if (!this.modelName) {
      return {
        configured: false,
        modelName: "",
        available: false,
        supportsGenerateContent: false,
        availableGenerateModels: [],
        reason: "GEMINI_MODEL is not configured.",
      };
    }

    try {
      const pager = await this.client.models.list();
      const generateModels: string[] = [];
      let matchedActions: string[] | null = null;
      const normalizedTarget = this.modelName.replace(/^models\//, "");

      for await (const m of pager) {
        const shortName = (m.name || "").replace(/^models\//, "");
        const actions = m.supportedActions ?? [];
        if (actions.includes("generateContent")) {
          generateModels.push(shortName);
        }
        if (shortName === normalizedTarget || m.name === this.modelName) {
          matchedActions = actions;
        }
      }

      if (!matchedActions) {
        return {
          configured: true,
          modelName: this.modelName,
          available: false,
          supportsGenerateContent: false,
          availableGenerateModels: generateModels,
          reason: `Model "${this.modelName}" was not found in the available models for this API key.`,
        };
      }

      const supportsGenerateContent = matchedActions.includes("generateContent");
      return {
        configured: true,
        modelName: this.modelName,
        available: true,
        supportsGenerateContent,
        availableGenerateModels: generateModels,
        ...(supportsGenerateContent
          ? {}
          : {
              reason: `Model "${this.modelName}" exists but does not support generateContent.`,
            }),
      };
    } catch (err) {
      const info = extractGeminiErrorInfo(err);
      logGeminiError(info, this.modelName);
      throw mapGeminiError(err);
    }
  }

  async generateReelMetadata(input: AIAnalyzeInput): Promise<AIReelMetadataOutput> {
    if (!this.client || !this.apiKey) {
      throw new ServiceUnavailableError(
        "GEMINI_API_KEY is not configured. Add it in backend/.env to enable Gemini AI metadata generation.",
        "AI_NOT_CONFIGURED"
      );
    }

    if (!this.modelName) {
      throw new ServiceUnavailableError(
        "GEMINI_MODEL is not configured. Specify a Gemini model in backend/.env.",
        "AI_MODEL_NOT_CONFIGURED"
      );
    }

    const categoriesList =
      input.availableCategories.length > 0
        ? input.availableCategories.join(", ")
        : "Mind & Psychology, Knowledge & Learning, Technology & Career, Communication & Personality, Productivity & Discipline, Health & Fitness, Life Lessons & Philosophy";

    const systemInstruction = [
      "You are NEXUS, a precise personal knowledge organization assistant.",
      "Your job is to structure accessible Instagram Reel text context (captions, descriptions, transcripts, user notes) into clean learning metadata.",
      "STRICT RULES:",
      "1. Base your output ONLY on the accessible context provided by the user or official metadata. Never claim you watched the video or heard audio that was not provided.",
      "2. Never invent statistics, quotes, or claims not grounded in the provided context.",
      "3. Choose `suggestedCategoryName` from the user's available categories list whenever a good match exists.",
      "4. NEVER generate, suggest, or include tags anywhere in the output. Tags are strictly user-created.",
      "5. Return ONLY a valid JSON object matching the exact schema keys: title, description, aiSummary, keyTakeaways, suggestedCategoryName.",
    ].join("\n");

    const userPrompt = [
      `Reel URL: ${input.instagramUrl}`,
      `Available user categories: ${categoriesList}`,
      "",
      "Accessible context:",
      input.contextText,
      "",
      "Return a JSON object with:",
      "- title: concise, clear learning title (3-140 chars)",
      "- description: 1-2 sentence overview (10-400 chars)",
      "- aiSummary: structured, insightful knowledge summary grounded strictly in the provided text (20-1500 chars)",
      "- keyTakeaways: array of 2-5 concise actionable takeaways (each 3-260 chars)",
      "- suggestedCategoryName: best matching category name from the available list",
    ].join("\n");

    const maxAttempts = 3;
    let lastError: unknown;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await this.client.models.generateContent({
          model: this.modelName,
          contents: userPrompt,
          config: {
            systemInstruction,
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              required: [
                "title",
                "description",
                "aiSummary",
                "keyTakeaways",
                "suggestedCategoryName",
              ],
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                aiSummary: { type: Type.STRING },
                keyTakeaways: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                suggestedCategoryName: { type: Type.STRING },
              },
            },
          },
        });

        const rawContent = response.text;
        if (!rawContent) {
          throw new ServiceUnavailableError(
            "Gemini API returned an empty response.",
            "AI_EMPTY_RESPONSE"
          );
        }

        const parsedJson = JSON.parse(rawContent) as unknown;
        return aiReelMetadataSchema.parse(parsedJson);
      } catch (err) {
        if (err instanceof z.ZodError || err instanceof SyntaxError) {
          console.error("[NEXUS][GeminiAI] Output validation failed", {
            model: this.modelName,
            errorName: err.name,
            message: err.message,
          });
          throw new ServiceUnavailableError(
            "Gemini API returned malformed structured output that failed schema validation.",
            "AI_INVALID_OUTPUT"
          );
        }

        lastError = err;
        const info = extractGeminiErrorInfo(err);
        const mapped = mapGeminiError(err);

        // Retry only on transient server unavailability (500/502/503/504)
        if (mapped.code === "AI_TEMPORARY_UNAVAILABLE" && attempt < maxAttempts) {
          console.warn(
            `[NEXUS][GeminiAI] Transient error (attempt ${attempt}/${maxAttempts}), retrying...`,
            {
              model: this.modelName,
              httpStatus: info.httpStatus ?? null,
              geminiErrorCode: info.geminiErrorCode ?? null,
            }
          );
          await new Promise((resolve) => setTimeout(resolve, attempt * 1200));
          continue;
        }

        logGeminiError(info, this.modelName);
        throw mapped;
      }
    }

    throw mapGeminiError(lastError);
  }
}

let activeProvider: AIAnalysisProvider = new GeminiAnalysisProvider();

export function setAIAnalysisProvider(provider: AIAnalysisProvider): void {
  activeProvider = provider;
}

export function resetAIAnalysisProvider(): void {
  activeProvider = new GeminiAnalysisProvider();
}

export async function analyzeReelContextWithAI(
  input: AIAnalyzeInput
): Promise<{ result: AIReelMetadataOutput; modelUsed: string }> {
  const rawResult = await activeProvider.generateReelMetadata(input);
  const validated = aiReelMetadataSchema.parse(rawResult);
  return {
    result: validated,
    modelUsed: activeProvider.modelName,
  };
}
