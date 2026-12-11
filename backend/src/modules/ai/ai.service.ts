import OpenAI from "openai";
import { z } from "zod";
import { env, features } from "../../config/env";
import { ServiceUnavailableError } from "../../utils/errors";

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

class OpenAIAnalysisProvider implements AIAnalysisProvider {
  public readonly modelName: string;
  private readonly client: OpenAI | null;

  constructor() {
    this.modelName = env.OPENAI_MODEL;
    this.client = features.openAI ? new OpenAI({ apiKey: env.OPENAI_API_KEY }) : null;
  }

  async generateReelMetadata(input: AIAnalyzeInput): Promise<AIReelMetadataOutput> {
    if (!this.client) {
      throw new ServiceUnavailableError(
        "OPENAI_API_KEY is not configured. Configure it in backend/.env to enable AI metadata generation.",
        "AI_NOT_CONFIGURED"
      );
    }

    const categoriesList =
      input.availableCategories.length > 0
        ? input.availableCategories.join(", ")
        : "Mind & Psychology, Knowledge & Learning, Technology & Career, Communication & Personality, Productivity & Discipline, Health & Fitness, Life Lessons & Philosophy";

    const systemPrompt = [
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

    const completion = await this.client.chat.completions.create({
      model: this.modelName,
      temperature: 0.2,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "nexus_reel_metadata",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: [
              "title",
              "description",
              "aiSummary",
              "keyTakeaways",
              "suggestedCategoryName",
            ],
            properties: {
              title: { type: "string" },
              description: { type: "string" },
              aiSummary: { type: "string" },
              keyTakeaways: {
                type: "array",
                items: { type: "string" },
              },
              suggestedCategoryName: { type: "string" },
            },
          },
        },
      },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    const rawContent = completion.choices[0]?.message?.content;
    if (!rawContent) {
      throw new Error("AI provider returned an empty response.");
    }

    const parsedJson = JSON.parse(rawContent) as unknown;
    return aiReelMetadataSchema.parse(parsedJson);
  }
}

let activeProvider: AIAnalysisProvider = new OpenAIAnalysisProvider();

export function setAIAnalysisProvider(provider: AIAnalysisProvider): void {
  activeProvider = provider;
}

export function resetAIAnalysisProvider(): void {
  activeProvider = new OpenAIAnalysisProvider();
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
