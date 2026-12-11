# Search & Filters

## 1. What It Does
Enables fast PostgreSQL-backed search and multi-dimensional filtering across the user's approved Reel library.

## 2. Why It Exists
Makes hundreds or thousands of saved Reels immediately retrievable without requiring a separate vector database in v1.

## 3. Supported Search & Filter Dimensions
- **Full-text case-insensitive search**: `title`, `description`, `aiSummary`, `personalNotes`, `category.name`, and `personalTags.personalTag.name`.
- **Category filter**: Exact match or parent category (automatically includes child categories).
- **Personal tag filter**: Reels assigned a specific `tagId`.
- **Watch status**: All, Watched only (`watched=true`), Unwatched only (`watched=false`).
- **Priority filter**: `HIGH`, `MEDIUM`, `LOW`.
- **Sorting**: Recently Added (`recent`), Recently Watched (`watched`), Priority (`priority`).
- **Pagination**: `page` and `limit` (default 12, max 50).

## 4. Frontend Implementation
- `/library` (`frontend/app/library/page.tsx`) includes a 280ms debounced search bar, Grid/List view toggle, filter dropdowns, pagination controls, and URL query param pre-filtering (`?categoryId=...` / `?tagId=...`).

## 5. Backend Implementation
- `listReels()` in `backend/src/modules/reels/reels.service.ts` builds a `Prisma.ReelWhereInput` scoped to `userId` and validated by `listReelsQuerySchema`.

## 6. Database Interactions
- Uses indexed PostgreSQL queries (`[userId, status]`, `[userId, categoryId]`, `[userId, watched]`, `[userId, createdAt]`, `[userId, watchedAt]`) with `mode: "insensitive"` `ILIKE` matching.

## 7. API Endpoints
- `GET /api/reels?status=APPROVED&search=...&categoryId=...&tagId=...&watched=...&priority=...&sort=...&page=1&limit=12`

## 8. Business Logic
- Defaults `status` to `APPROVED` so rejected or pending drafts never leak into library search results.

## 9. Error Handling
- Invalid query parameters return `400 VALIDATION_ERROR`.

## 10. Security Considerations
- `userId` filter is always applied at the root of the `where` clause before `OR` search conditions.

## 11. Example
Searching `"Deep Thinking"` matches Reels tagged with the personal tag `"Deep Thinking"` as well as Reels whose title or notes contain `"Deep Thinking"`.
