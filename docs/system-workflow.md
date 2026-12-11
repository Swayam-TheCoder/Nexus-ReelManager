# System Workflow

## 1. What It Does
Defines the end-to-end knowledge lifecycle in NEXUS: onboarding, Reel capture, context enrichment, AI drafting, human review, personal tagging, library discovery, and distraction-free Focus Mode.

## 2. Why It Exists
Unstructured social bookmarking leads to forgotten saves and endless feed distraction. NEXUS enforces an intentional pipeline from capture to structured review.

## 3. End-to-End Workflow Diagram

```mermaid
flowchart TD
    A["Paste Instagram Reel URL"] --> B["Validate & Normalize Shortcode"]
    B --> C{"Duplicate for User?"}
    C -- Yes --> D["409 DUPLICATE_REEL"]
    C -- No --> E["Fetch Official oEmbed (if token configured) + User Context"]
    E --> F{"Sufficient Context (>=15 chars)?"}
    F -- No --> G["Save as NEEDS_INPUT"]
    G --> H["User Supplies Caption / Transcript / Notes"]
    H --> I["Run AI Structured Analysis"]
    F -- Yes --> I
    I --> J["Save Draft as PENDING_REVIEW"]
    J --> K["User Edits Metadata & Assigns Personal Tags"]
    K --> L{"User Decision"}
    L -- Approve --> M["Status = APPROVED (Enters Library)"]
    L -- Reject --> N["Status = REJECTED"]
    M --> O["Watch in Focus Mode & Track History"]
```

## 4. Frontend Implementation
- `/add` captures URLs and context, rendering immediate feedback if `NEEDS_INPUT` is returned.
- `/review` presents pending items for editing, AI retry, rejection, or approval.
- `/library` displays approved items with search/filters; `/focus/[id]` provides focused playback and note-taking.

## 5. Backend Implementation
- `reels.service.ts` coordinates URL normalization, duplicate checking, and approval transitions.
- `ai.workflow.ts` handles context sufficiency checks and AI retries.

## 6. Database Interactions
- `Reel.status` tracks lifecycle states: `PROCESSING`, `PENDING_REVIEW`, `NEEDS_INPUT`, `APPROVED`, `REJECTED`, `FAILED`.

## 7. API Endpoints
- `POST /api/reels`, `POST /api/ai/analyze`, `POST /api/ai/retry/:reelId`, `GET /api/review`, `POST /api/reels/:id/approve`, `POST /api/reels/:id/reject`.

## 8. Business Logic
- Only `approveReel()` transitions a Reel to `APPROVED` and sets `approvedAt`.
- `listReels()` defaults to `status = APPROVED` so unreviewed drafts never pollute the permanent library.

## 9. Error Handling
- Invalid URLs return `400 INVALID_INSTAGRAM_URL`; duplicates return `409 DUPLICATE_REEL`; AI provider failures transition the Reel to `FAILED` with an actionable `aiError` message rather than losing the saved URL.

## 10. Security Considerations
- Every stage verifies `userId` ownership and CSRF headers on state changes.

## 11. Example
A user pastes `https://www.instagram.com/reel/C8abc123/?igsh=xyz` without caption -> Reel saved as `NEEDS_INPUT` -> user pastes caption -> AI generates `PENDING_REVIEW` draft -> user attaches personal tag `Must Revisit` and approves -> Reel enters `/library`.
