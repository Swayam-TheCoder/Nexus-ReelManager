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

/**
 * Maps Google Gemini SDK / HTTP / network failures into safe, user-friendly
 * NEXUS application errors without exposing API keys or raw internals.
 */
export function mapGeminiError(err: unknown): AppError {
  if (err instanceof AppError) {
    return err;
  }

  const status =
    err instanceof GenAIApiError
      ? err.status
      : typeof (err as { status?: unknown })?.status === "number"
      ? (err as { status: number }).status
      : undefined;

  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();

  if (
    status === 429 ||
    lower.includes("quota") ||
    lower.includes("resource_exhausted") ||
    lower.includes("rate limit") ||
    lower.includes("too many requests")
  ) {
    return new TooManyRequestsError(
      "Gemini API free-tier quota or rate limit was reached. Please wait a moment and retry.",
      "AI_RATE_LIMITED"
    );
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("invalid api key") ||
    lower.includes("permission_denied") ||
    lower.includes("unauthenticated")
  ) {
    return new ServiceUnavailableError(
      "Gemini API authentication failed. Please verify GEMINI_API_KEY in backend/.env.",
      "AI_INVALID_API_KEY"
    );
  }

  if (
    status === 404 ||
    lower.includes("model not found") ||
    lower.includes("is not found for api version")
  ) {
    return new ServiceUnavailableError(
      "The configured GEMINI_MODEL was not found or is unsupported. Please verify GEMINI_MODEL in backend/.env.",
      "AI_MODEL_NOT_FOUND"
    );
  }

  if (
    lower.includes("fetch failed") ||
    lower.includes("econnrefused") ||
    lower.includes("enotfound") ||
    lower.includes("etimedout") ||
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
        throw new ServiceUnavailableError(
          "Gemini API returned malformed structured output that failed schema validation.",
          "AI_INVALID_OUTPUT"
        );
      }
      throw mapGeminiError(err);
    }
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
