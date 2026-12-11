# AI Review & Approval Workflow

## 1. What It Does
Provides a dedicated Review Queue where users inspect, edit, enrich, reject, or explicitly approve AI-drafted Reel metadata before it enters their permanent library.

## 2. Why It Exists
Preserves human agency: AI assists with organization, but the user makes final decisions on titles, summaries, categories, and personal tags.

## 3. Approval Workflow Diagram

```mermaid
stateDiagram-v2
    [*] --> PROCESSING
    PROCESSING --> NEEDS_INPUT: Insufficient Context
    PROCESSING --> PENDING_REVIEW: AI Draft Ready
    PROCESSING --> FAILED: AI Error
    NEEDS_INPUT --> PENDING_REVIEW: User Adds Context & Analyzes
    FAILED --> PENDING_REVIEW: Retry AI Succeeds
    PENDING_REVIEW --> APPROVED: User Approves (with Edits & Personal Tags)
    NEEDS_INPUT --> APPROVED: User Manually Edits & Approves
    PENDING_REVIEW --> REJECTED: User Rejects
    NEEDS_INPUT --> REJECTED: User Rejects
```

## 4. Frontend Implementation
- `/review` (`frontend/app/review/page.tsx`) lists all `PENDING_REVIEW`, `NEEDS_INPUT`, `PROCESSING`, and `FAILED` Reels with inline editing for title, description, AI summary, key takeaways list, category, priority, personal notes, and `PersonalTagPicker`.

## 5. Backend Implementation
- `getReviewQueue`, `approveReel`, and `rejectReel` in `backend/src/modules/reels/reels.service.ts`.

## 6. Database Interactions
- `approveReel()` runs a transaction updating `ReelPersonalTag` assignments and setting `status = APPROVED` and `approvedAt = now`.

## 7. API Endpoints
- `GET /api/review`
- `POST /api/reels/:id/approve`
- `POST /api/reels/:id/reject`

## 8. Business Logic
- Only `approveReel` transitions a Reel to `APPROVED`.
- Unapproved Reels (`PENDING_REVIEW`, `NEEDS_INPUT`, `FAILED`, `REJECTED`) are excluded from `/library` and dashboard approved counts.

## 9. Error Handling
- Attempting to approve without a title returns `400 VALIDATION_ERROR`.
- Assigning a category or personal tag belonging to another user returns `403 FORBIDDEN`.

## 10. Security Considerations
- User ownership checks run for the Reel, target Category, and all Personal Tags prior to committing.

## 11. Example
A user edits an AI-generated takeaway bullet point, attaches personal tag `Practical`, and clicks **Approve**—moving the Reel immediately into `/library`.
