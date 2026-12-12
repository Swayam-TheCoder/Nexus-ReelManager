# Focus Mode

## 1. What It Does
Provides a dedicated, distraction-minimized Reel study workspace displaying a single centered official Instagram embed alongside structured AI takeaways, personal tags, editable personal notes, and watch status controls.

## 2. Why It Exists
Watching a saved Reel inside Instagram's app exposes users to endless scrolling and algorithmic recommendations. Focus Mode isolates a single Reel for intentional learning.

## 3. Anti-Scroll Guarantees
1. Renders ONLY the selected Reel's official Instagram embed.
2. Never embeds Instagram's homepage or Reels feed.
3. Never autoplays or auto-loads a "next" Reel.
4. No infinite scroll—users deliberately return to `/library` to select another Reel.

## 4. Frontend Implementation
- `frontend/app/focus/[id]/page.tsx`:
  - Minimal top bar with **Back to Library**, **Mark as Watched**, **Open on Instagram**, and **ThemeToggle**.
  - Left column: `InstagramEmbed` official inline iframe player + separate fallback handling.
  - Right column: Title, Category, Priority, AI Summary, Key Takeaways, `PersonalTagPicker`, and **Personal Notes** editor with Save button.

## 5. Backend Implementation
- Powered by `GET /api/reels/:id`, `GET /api/reels/:id/embed-status`, `PATCH /api/reels/:id` (notes), `PATCH /api/reels/:id/watched`, `POST /api/reels/:id/personal-tags`, `DELETE /api/reels/:id/personal-tags/:tagId`, and `DELETE /api/reels/:id`.

## 6. Database Interactions
- Reads and updates `Reel.personalNotes`, `Reel.watched`, `Reel.watchedAt`, and `ReelPersonalTag`.

## 7. API Endpoints
- `GET /api/reels/:id`
- `GET /api/reels/:id/embed-status`
- `PATCH /api/reels/:id`
- `PATCH /api/reels/:id/watched`

## 8. Business Logic
- Only the owning user (`userId`) can view or edit a Reel in Focus Mode.

## 9. Error Handling
- Missing or unauthorized Reel ID redirects cleanly back to `/library` with a toast notification.

## 10. Security Considerations
- Prevents cross-user Reel access (IDOR) via `{ id, userId }` query filtering.

## 11. Example
A user opens a saved productivity Reel from `/library`, studies the 3 key takeaways, writes personal action steps in **Personal Notes**, saves, and clicks **Mark as Watched**.
