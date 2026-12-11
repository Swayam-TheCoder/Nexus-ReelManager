# Watched History

## 1. What It Does
Tracks which approved Reels a user has completed watching, records `watchedAt` timestamps in PostgreSQL, computes completion rates, and allows toggling watched/unwatched status.

## 2. Why It Exists
Helps learners measure progress through saved knowledge instead of endlessly accumulating unread bookmarks.

## 3. How It Works
- Marking a Reel watched sets `watched = true` and `watchedAt = new Date()`.
- Marking it unwatched sets `watched = false` and `watchedAt = null`.
- `GET /api/history` aggregates total approved count, watched count, unwatched count, completion percentage, and watched Reels sorted by `watchedAt DESC`.

## 4. Frontend Implementation
- `/history` (`frontend/app/history/page.tsx`) displays the learning progress bar and chronological list of watched Reels with "Mark Unwatched" and "Focus Mode" actions.
- `/dashboard` displays the "Recently Watched" panel and total watched count.
- `/focus/[id]` and `ReelCard` offer one-click watched toggling.

## 5. Backend Implementation
- `backend/src/modules/history/history.service.ts` (`getWatchedHistory`, `toggleReelWatched`).
- `backend/src/modules/history/history.controller.ts`.

## 6. Database Interactions
- Queries `Reel` indexed by `[userId, watched]` and `[userId, watchedAt]`.

## 7. API Endpoints
- `GET /api/history`
- `PATCH /api/reels/:id/watched` with `{ "watched": true | false }`

## 8. Business Logic
- Only `APPROVED` Reels count toward the library completion percentage in `/api/history`.

## 9. Error Handling
- Invalid boolean payload returns `400 VALIDATION_ERROR`; unauthorized/missing Reel ID returns `404 NOT_FOUND`.

## 10. Security Considerations
- Scoped strictly by `userId`.

## 11. Example
Watching 2 out of 4 approved Reels reports `watchedCount: 2`, `unwatchedCount: 2`, and `completionRate: 50`.
