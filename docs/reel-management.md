# Reel Management

## 1. What It Does
Handles Instagram Reel URL validation, tracking parameter stripping, shortcode normalization, per-user duplicate detection, metadata persistence, CRUD operations, and priority management.

## 2. Why It Exists
Prevents duplicate saves, eliminates tracking noise (`?igsh=...`), and guarantees that no video binaries are ever downloaded or stored.

## 3. Add Reel Workflow Diagram

```mermaid
flowchart TD
    A["POST /api/reels {instagramUrl, ...}"] --> B["parseInstagramReelUrl()"]
    B --> C{"Valid Host & Shortcode?"}
    C -- No --> D["400 INVALID_INSTAGRAM_URL"]
    C -- Yes --> E["Check Unique (userId, shortcode)"]
    E --> F{"Exists?"}
    F -- Yes --> G["409 DUPLICATE_REEL"]
    F -- No --> H["Create Reel (status = PROCESSING)"]
    H --> I["Fetch Official oEmbed (if configured)"]
    I --> J{"Sufficient Context?"}
    J -- No --> K["Update status = NEEDS_INPUT"]
    J -- Yes --> L["Run Gemini Structured Analysis -> PENDING_REVIEW"]
```

## 4. Frontend Implementation
- `/add` (`frontend/app/add/page.tsx`) provides the capture form with optional context fields, category selector, priority selector, and personal tag picker.
- `/dashboard` includes a Quick Add Reel input bar.

## 5. Backend Implementation
- `backend/src/utils/instagram.ts`: `parseInstagramReelUrl()` normalizes `/reel/<id>`, `/reels/<id>`, `/p/<id>`, and `/<user>/reel/<id>` into `https://www.instagram.com/reel/<shortcode>/`.
- `backend/src/modules/ai/instagramMetadata.service.ts`: `fetchLegitimateInstagramMetadata()` retrieves accessible metadata in priority order:
  1. Official Meta Graph `instagram_oembed` API (if `INSTAGRAM_OEMBED_ACCESS_TOKEN` is set)
  2. Instagram's official public embed page (`https://www.instagram.com/reel/<shortcode>/embed/captioned/`), extracting caption, creator handle, and thumbnail without cookies or video downloads
  3. Public OpenGraph `<meta>` fallback (`og:description`, `og:image`) without bypassing login walls
- `backend/src/modules/reels/reels.service.ts`: `createReel`, `listReels`, `getReelById`, `updateReel`, `deleteReel`, `getDashboardData`.

### Supported Retrieval Capabilities vs. Limitations
- **Retrievable automatically (public embeddable Reels)**: Caption, creator handle (`authorName`), and thumbnail URL (`thumbnailUrl`).
- **Not retrievable via supported official mechanisms**: Spoken audio streams, video binaries, spoken transcripts/subtitles, and captions of private/login-gated/embed-disabled Reels. When caption/context is unavailable, the Reel transitions to `NEEDS_INPUT` with an explanation and optional manual fallback.

## 6. Database Interactions
- Stores `Reel` rows in PostgreSQL with `@@unique([userId, shortcode])`.
- Does not store video binaries, S3 keys, or scraped private media URLs.

## 7. API Endpoints
- `POST /api/reels`
- `GET /api/reels`
- `GET /api/reels/dashboard`
- `GET /api/reels/:id`
- `PATCH /api/reels/:id`
- `DELETE /api/reels/:id`

## 8. Business Logic
- Supports `LOW`, `MEDIUM`, and `HIGH` priorities.
- `getReelById`, `updateReel`, and `deleteReel` filter strictly by `{ id, userId }`.

## 9. Error Handling
- Invalid URLs return `400 INVALID_INSTAGRAM_URL` or `INVALID_INSTAGRAM_SHORTCODE`.
- Duplicate saves for the same user return `409 DUPLICATE_REEL` with `{ existingReelId, status }`.

## 10. Security Considerations
- Strict `userId` isolation prevents IDOR access across accounts.
- `categoryId` and `personalTagIds` are ownership-verified before linking.

## 11. Example
`https://m.instagram.com/creator/reel/C8AbCdEf123/?igsh=abc` normalizes to `https://www.instagram.com/reel/C8AbCdEf123/` with shortcode `C8AbCdEf123`.
