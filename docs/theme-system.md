# Theme System (Dark & Light Mode)

## 1. What It Does
Supports seamless Dark Mode, Light Mode, and System-preference theme switching across every NEXUS page with zero flash of unstyled content (FOUC).

## 2. Why It Exists
Focused reading and evening study require comfortable dark surfaces, while daytime workflows benefit from crisp light surfaces.

## 3. How It Works
- `next-themes` (`ThemeProvider` in `frontend/components/theme-provider.tsx`) applies the `.dark` class onto `<html>` before hydration using `defaultTheme="system"`, `enableSystem`, and `suppressHydrationWarning`.
- `frontend/app/globals.css` defines HSL design tokens (`--background`, `--foreground`, `--card`, `--primary`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`) for `:root` and `.dark`.

## 4. Frontend Implementation
- `ThemeToggle` (`frontend/components/theme-toggle.tsx`) cycles `System -> Dark -> Light` and persists preference in `localStorage` via `next-themes`.
- `/settings` offers explicit Light, Dark, and System theme cards.
- Every page (Landing, Auth, AppShell, Focus Mode) uses semantic Tailwind tokens (`bg-background`, `bg-card`, `text-foreground`, `border-border`).

## 5. Backend Implementation
- Theme preference is purely client-side so it applies instantaneously prior to API hydration.

## 6. Database Interactions
- None required.

## 7. API Endpoints
- None required.

## 8. Business Logic
- `ThemeToggle` waits for `mounted === true` before rendering theme-specific labels to guarantee hydration safety.

## 9. Error Handling
- Falls back gracefully to system media preference (`prefers-color-scheme`) if storage is unavailable.

## 10. Security Considerations
- No untrusted CSS injection; tokens are statically compiled in `globals.css`.

## 11. Example
Users can toggle dark/light mode directly inside Focus Mode's minimal header without leaving the Reel player.
