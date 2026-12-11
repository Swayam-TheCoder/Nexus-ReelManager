# AI Integration

## 1. What It Does
Uses the official OpenAI SDK with structured JSON schema outputs (`Zod`-validated) to generate Reel titles, short descriptions, summaries, key takeaways, and category suggestions strictly from accessible context.

## 2. Why It Exists
Transforms raw captions, transcripts, and notes into structured learning material while guaranteeing honesty and user control.

## 3. AI Processing Diagram

```mermaid
flowchart TD
    A["Context Sources (oEmbed / Caption / Transcript / Notes)"] --> B["buildAccessibleContextText()"]
    B --> C{"Length >= 15 chars?"}
    C -- No --> D["Mark NEEDS_INPUT (Do Not Fabricate)"]
    C -- Yes --> E["OpenAI Chat Completions (JSON Schema, Configurable OPENAI_MODEL)"]
    E --> F["aiReelMetadataSchema.parse() (No Tags Field!)"]
    F --> G{"Valid Schema?"}
    G -- Yes --> H["Save Suggestions + Status = PENDING_REVIEW"]
    G -- No / API Error --> I["Save aiError + Status = FAILED (Retryable)"]
```

## 4. Frontend Implementation
- `/add` and `/review` allow supplying caption, transcript, description, and notes, and clicking **Analyze Context with AI** or **Retry AI**.

## 5. Backend Implementation
- `backend/src/modules/ai/ai.service.ts`:
  - Uses `OpenAI` SDK (`env.OPENAI_API_KEY`, `env.OPENAI_MODEL`, default `gpt-4o-mini`).
  - `aiReelMetadataSchema` strictly enforces `title`, `description`, `aiSummary`, `keyTakeaways`, `suggestedCategoryName` with `.strict()` so extra keys (such as `tags`) are rejected.
  - Exposes `setAIAnalysisProvider` for modular provider swapping and deterministic testing.
- `backend/src/modules/ai/ai.workflow.ts`: `runAIAnalysisForReel()`.

## 6. Database Interactions
- Updates `Reel` fields: `title`, `description`, `aiSummary`, `keyTakeaways`, `suggestedCategoryName`, `categoryId`, `aiModelUsed`, `aiError`, `status`.

## 7. API Endpoints
- `POST /api/ai/analyze`
- `POST /api/ai/retry/:reelId`

## 8. Business Logic
- **No Tags**: System prompt and JSON schema forbid AI from generating or suggesting tags.
- **No Hallucination**: If accessible text is under 15 characters, AI is not called and the Reel becomes `NEEDS_INPUT`.

## 9. Error Handling
- Missing `OPENAI_API_KEY` throws `503 AI_NOT_CONFIGURED` cleanly caught by `runAIAnalysisForReel` and recorded in `aiError` with `status = FAILED`.

## 10. Security Considerations
- Strict `.strict()` Zod parsing prevents malformed or unexpected AI JSON payloads from reaching PostgreSQL.

## 11. Example
If OpenAI suggests `"Productivity & Discipline"`, NEXUS matches it case-insensitively against the user's `Category` table and pre-selects it in the Review Queue.
