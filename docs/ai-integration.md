# AI Integration (Google Gemini)

## 1. What It Does
Uses the official Google GenAI SDK (`@google/genai`) through Google AI Studio's free tier with structured JSON schema outputs (`Zod`-validated) to generate Reel titles, short descriptions, summaries, key takeaways, and category suggestions strictly from accessible context.

## 2. Why It Exists
Transforms raw captions, transcripts, and notes into structured learning material at zero paid API cost (using Google AI Studio free tier) while guaranteeing honesty and user control.

## 3. AI Processing Diagram

```mermaid
flowchart TD
    A["Context Sources (oEmbed / Caption / Transcript / Notes)"] --> B["buildAccessibleContextText()"]
    B --> C{"Length >= 15 chars?"}
    C -- No --> D["Mark NEEDS_INPUT (Do Not Fabricate)"]
    C -- Yes --> E["Google Gemini generateContent (JSON responseSchema, Configurable GEMINI_MODEL)"]
    E --> F["aiReelMetadataSchema.parse() (No Tags Field!)"]
    F --> G{"Valid Schema?"}
    G -- Yes --> H["Save Suggestions + Status = PENDING_REVIEW"]
    G -- No / API Error --> I["mapGeminiError() -> Save aiError + Status = FAILED (Retryable)"]
```

## 4. Frontend Implementation
- `/add` and `/review` allow supplying caption, transcript, description, and notes, and clicking **Analyze Context with AI** or **Retry AI**.

## 5. Backend Implementation
- `backend/src/modules/ai/ai.service.ts`:
  - `GeminiAnalysisProvider` uses `GoogleGenAI` from `@google/genai`, reading `env.GEMINI_API_KEY` and `env.GEMINI_MODEL` (neither is ever hardcoded).
  - Requests structured JSON via `config.responseMimeType = "application/json"` and `config.responseSchema` (`Type.OBJECT`).
  - `aiReelMetadataSchema` strictly enforces `title`, `description`, `aiSummary`, `keyTakeaways`, `suggestedCategoryName` with `.strict()` so extra keys (such as `tags`) are rejected.
  - `mapGeminiError()` maps authentication (`401`/`403` -> `AI_AUTH_ERROR`), model errors (`404` / model name format / unsupported -> `AI_MODEL_ERROR`), quota exhaustion (`429` -> `AI_QUOTA_EXCEEDED`), rate limits (`429` -> `AI_RATE_LIMITED`), invalid requests (`400` -> `AI_INVALID_REQUEST`), temporary server errors (`500`/`502`/`503`/`504` -> `AI_TEMPORARY_UNAVAILABLE`), and network failures (`AI_NETWORK_ERROR`) cleanly without leaking secrets.
  - `extractGeminiErrorInfo()` and `logGeminiError()` log sanitized error metadata (`errorName`, `httpStatus`, `message`, `geminiErrorCode`, `details`) to the backend terminal with API keys redacted.
  - Exposes `setAIAnalysisProvider` for modular provider swapping and deterministic testing.
- `backend/src/modules/ai/ai.workflow.ts`: `runAIAnalysisForReel()`.

## 6. Database Interactions
- Updates `Reel` fields: `title`, `description`, `aiSummary`, `keyTakeaways`, `suggestedCategoryName`, `categoryId`, `aiModelUsed`, `aiError`, `status`.

## 7. API Endpoints
- `POST /api/ai/analyze`
- `POST /api/ai/retry/:reelId`

## 8. Business Logic
- **No Tags**: `systemInstruction` and `responseSchema` forbid Gemini from generating or suggesting tags.
- **No Hallucination**: If accessible text is under 15 characters, Gemini is not called and the Reel becomes `NEEDS_INPUT`.
- **No Auto-Approval**: Generated metadata transitions the Reel to `PENDING_REVIEW` until the user explicitly approves it.

## 9. Error Handling
- Missing `GEMINI_API_KEY` or `GEMINI_MODEL` throws `503 AI_NOT_CONFIGURED` / `AI_MODEL_NOT_CONFIGURED`, caught by `runAIAnalysisForReel` and recorded in `aiError` with `status = FAILED`.
- Quota/rate-limit errors (`429`) and network failures preserve the saved Reel and allow one-click **Retry AI** in `/review`.

## 10. Security Considerations
- `GEMINI_API_KEY` resides exclusively in `backend/.env` and is never exposed to frontend code or error responses.
- Strict `.strict()` Zod parsing prevents malformed or unexpected Gemini JSON payloads from reaching PostgreSQL.

## 11. Example
If Gemini suggests `"Productivity & Discipline"`, NEXUS matches it case-insensitively against the user's `Category` table and pre-selects it in the Review Queue.
