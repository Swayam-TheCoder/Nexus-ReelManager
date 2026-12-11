# Instagram Official Embed

## 1. What It Does
Renders an individual saved Reel using Instagram's official embed mechanism (`blockquote.instagram-media` + `https://www.instagram.com/embed.js`) with an "Open on Instagram" fallback when embedding is unavailable or blocked.

## 2. Why It Exists
Allows users to watch saved Reels without downloading video files, scraping private content, or triggering Instagram's addictive discovery feed.

## 3. Instagram Embed Workflow Diagram

```mermaid
flowchart TD
    A["Focus Mode Loads Reel"] --> B["Render blockquote.instagram-media"]
    B --> C["Load / Process embed.js"]
    C --> D{"Iframe Rendered within 6.5s?"}
    D -- Yes --> E["Display Official Single-Reel Player"]
    D -- No --> F["Show Graceful Fallback Card"]
    F --> G["Open on Instagram / Retry Embed"]
```

## 4. Frontend Implementation
- `frontend/components/reels/instagram-embed.tsx`:
  - Renders `<blockquote class="instagram-media" data-instgrm-permalink="...">`.
  - Dynamically loads `https://www.instagram.com/embed.js` once and invokes `window.instgrm.Embeds.process()`.
  - Polls for the injected iframe and transitions to a fallback card with "Open on Instagram" and "Retry Embed" if blocked by browser tracking protection or private/restricted Reel settings.

## 5. Backend Implementation
- `backend/src/modules/ai/instagramMetadata.service.ts` queries:
  1. Meta's official `instagram_oembed` API when `INSTAGRAM_OEMBED_ACCESS_TOKEN` is configured.
  2. Instagram's official public embed endpoint (`https://www.instagram.com/reel/<shortcode>/embed/captioned/`) to retrieve public caption, creator handle, and thumbnail URL.
  3. Standard public OpenGraph tags (`og:description`, `og:image`) when available without login.
- Never downloads video/audio binaries, never uses session cookies, never calls private APIs, and never extracts unauthorized direct `.mp4` URLs.
- Audio streams and spoken transcripts are not exposed by Instagram's official embed or oEmbed APIs; users can optionally supplement Reels with transcript notes in `/add` or `/review`.

## 6. Database Interactions
- Stores only `instagramUrl`, `shortcode`, and optional official oEmbed `thumbnailUrl` / `authorName`.

## 7. API Endpoints
- `GET /api/reels/:id` supplies `instagramUrl` and `shortcode` to Focus Mode.

## 8. Business Logic
- Only the selected Reel is ever embedded—never Instagram's homepage or Reels feed.

## 9. Error Handling
- Script load failures (`onerror`) or 6.5s timeout automatically reveal the fallback UI without crashing React.

## 10. Security Considerations
- External links open with `rel="noopener noreferrer"` and `target="_blank"`.
- No unauthorized scraping or credentialed Instagram session automation.

## 11. Example
If a user enables strict browser tracker blocking, `InstagramEmbed` cleanly shows the "Open on Instagram" button instead of a blank box.
