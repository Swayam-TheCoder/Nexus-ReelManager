# Personal Tags

## 1. What It Does
Provides strictly user-controlled personal labels (`Must Revisit`, `Important`, `Practical`, `Deep Thinking`, etc.) that users create, rename, delete, and manually assign across Reels.

## 2. Why It Exists
Personal learning intent differs from broad topic categories. Personal tags reflect *why* and *when* a user wants to revisit a Reel—and keeping them 100% manual prevents AI noise.

## 3. Non-AI Guarantee
- No AI prompt, Zod schema, or background job can create, suggest, or assign tags.
- `aiReelMetadataSchema` explicitly uses `.strict()` with no tag properties.

## 4. Frontend Implementation
- `/tags` (`frontend/app/tags/page.tsx`) for full CRUD with hex color accents and usage counts.
- `PersonalTagPicker` (`frontend/components/reels/personal-tag-picker.tsx`) embedded in `/add`, `/review`, and `/focus/[id]`.

## 5. Backend Implementation
- `backend/src/modules/personal-tags/personalTags.service.ts` implements CRUD and Reel assignment/removal.

## 6. Database Interactions
- `PersonalTag(userId, name)` unique per user; joined to `Reel` via `ReelPersonalTag(reelId, personalTagId)`.

## 7. API Endpoints
- `GET /api/personal-tags`
- `POST /api/personal-tags`
- `PATCH /api/personal-tags/:id`
- `DELETE /api/personal-tags/:id`
- `POST /api/reels/:id/personal-tags`
- `DELETE /api/reels/:id/personal-tags/:tagId`

## 8. Business Logic
- Assigning tags checks ownership of BOTH the `Reel` and every `PersonalTag` ID in the request.

## 9. Error Handling
- Duplicate tag names per user return `409 TAG_EXISTS`.
- Cross-user tag assignment returns `403 INVALID_PERSONAL_TAG_OWNERSHIP`.

## 10. Security Considerations
- Complete user isolation guarantees personal tags are never visible or assignable across accounts.

## 11. Example
A user creates `"Must Revisit"` in `/tags`, assigns it to three high-value Reels in `/review` and `/focus/[id]`, and filters `/library?tagId=...`.
