# Instagram Official Embed

## 1. What It Does
Renders an individual saved Reel using Instagram's official embed iframe (`https://www.instagram.com/reel/<shortcode>/embed/`) so supported public Reels play directly inside NEXUS Focus Mode, while automatically showing an honest fallback notice + "Open on Instagram" button when Instagram disables inline playback (such as licensed/copyrighted audio or private/unavailable Reels).

## 2. Why It Exists
Allows users to watch saved Reels directly inside NEXUS without downloading video files, scraping private content, redirecting away on normal Play clicks, or triggering Instagram's addictive discovery feed.

## 3. Instagram Embed Workflow Diagram

```mermaid
flowchart TD
    A["Focus Mode Loads Reel"] --> B["GET /api/reels/:id/embed-status"]
    B --> C["Backend Inspects Official /reel/:shortcode/embed/"]
    C --> D{"Playable Inline?"}
    D -- Yes --> E["Render Official Instagram Iframe Player"]
    E --> F["User Clicks Play Inside NEXUS (No Redirect)"]
    D -- copyright_blocked / unavailable --> G["Show Clear Fallback Notice + Open on Instagram"]
```

## 4. Frontend Implementation
- `frontend/components/reels/instagram-embed.tsx`:
  - Calls `reelsService.getEmbedStatus(reelId)` when mounted inside Focus Mode.
  - When `playableInline === true`, renders an official `<iframe src="https://www.instagram.com/reel/${shortcode}/embed/">` directly with `allow="autoplay; encrypted-media; picture-in-picture; fullscreen"` and `allowFullScreen`, avoiding `embed.js` DOM mutation conflicts inside React and avoiding its hidden/redirecting wrapper card.
  - Listens for official `instagram.com` `MEASURE` `postMessage` height updates so the single-Reel player fits cleanly without cropping or overflowing.
  - When `playableInline === false` (`copyright_blocked` or `unavailable`), or if the iframe fails/times out in the browser, displays a clear notice explaining why inline playback is unavailable along with **Open on Instagram** and **Retry Embed** buttons.

## 5. Backend Implementation
- `backend/src/modules/ai/instagramMetadata.service.ts`:
  - `fetchLegitimateInstagramMetadata(...)` queries:
    1. Meta's official `instagram_oembed` API when `INSTAGRAM_OEMBED_ACCESS_TOKEN` is configured.
    2. Instagram's official public embed endpoint (`https://www.instagram.com/reel/<shortcode>/embed/captioned/`) to retrieve public caption, creator handle, and thumbnail URL.
    3. Standard public OpenGraph tags (`og:description`, `og:image`) when available without login.
  - `checkOfficialEmbedPlayability(shortcode)` and `parseOfficialEmbedPlayability(html, shortcode)` inspect Instagram's official `/reel/<shortcode>/embed/` response metadata (`copyright_blocked`, `is_video`, `WatchOnInstagram`, error states) to report whether Instagram allows inline iframe playback or restricts the Reel to watching on Instagram.
- Never downloads video/audio binaries, never uses session cookies, never calls private APIs, and never extracts direct `.mp4` URLs to bypass Instagram's player.
- Audio streams and spoken transcripts are not exposed by Instagram's official embed or oEmbed APIs; users can optionally supplement Reels with transcript notes in `/add` or `/review`.

## 6. Database Interactions
- Stores only `instagramUrl`, `shortcode`, and optional official oEmbed `thumbnailUrl` / `authorName`.

## 7. API Endpoints
- `GET /api/reels/:id` supplies `instagramUrl` and `shortcode` to Focus Mode.
- `GET /api/reels/:id/embed-status` verifies Reel ownership and returns `{ embedStatus: { playableInline, status, embedUrl, reason } }`.

## 8. Business Logic
- Only the selected Reel is ever embedded—never Instagram's homepage or Reels feed, and never with auto-advance.

## 9. Error Handling
- `copyright_blocked` or `unavailable` statuses immediately surface the fallback UI instead of showing a misleading preview card that redirects to Instagram when clicked.
- Network/frame timeouts (`10s`) and `onError` events automatically transition cleanly to the fallback UI.

## 10. Security Considerations
- Ownership is enforced on `GET /api/reels/:id/embed-status` (`{ id, userId }`).
- Only origins ending in `.instagram.com` are accepted for `MEASURE` `postMessage` resize events.
- External links open with `rel="noopener noreferrer"` and `target="_blank"`.
- No unauthorized scraping or credentialed Instagram session automation.

## 11. Example
If a saved Reel has public embed playback enabled, clicking Play starts playback inside the NEXUS Focus Mode player without navigating away. If a Reel uses copyright-blocked audio, Focus Mode explains that inline playback is restricted by Instagram and provides the separate "Open on Instagram" button.
