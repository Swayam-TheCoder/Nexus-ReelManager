# Session & CSRF Management

## 1. What It Does
Manages server-side PostgreSQL sessions via `HttpOnly` cookies paired with double-submit signed CSRF protection and strict CORS origin checks.

## 2. Why It Exists
Prevents XSS token theft (no tokens in `localStorage`) and cross-site request forgery across state-changing REST calls.

## 3. Session Lifecycle
1. On login, registration, or OAuth callback, `createSession()` generates 32 random bytes (`rawToken`), stores `SHA-256(rawToken)` in `Session.sessionTokenHash` with a 7-day TTL, and sets the `nexus_session` cookie (`httpOnly: true`, `sameSite: "lax"`, `secure: NODE_ENV === "production"`).
2. `requireAuth` hashes the incoming cookie and verifies the `Session` exists and `expiresAt > now`.
3. On logout or password reset, the `Session` row(s) are deleted from PostgreSQL and the cookie is cleared.

## 4. Frontend Implementation
- `frontend/lib/api.ts` sends `credentials: "include"` on every request, reads `nexus_csrf` from `document.cookie` (or fetches `GET /api/auth/csrf`), and attaches `X-CSRF-Token` on `POST`, `PATCH`, `PUT`, `DELETE`.

## 5. Backend Implementation
- `backend/src/middleware/auth.ts`: `requireAuth`, `optionalAuth`, `setSessionCookie`, `clearSessionCookie`.
- `backend/src/middleware/csrf.ts`: `issueCsrfToken`, `csrfProtection`.

## 6. Database Interactions
- `Session` table indexed on `userId` and `expiresAt`.

## 7. API Endpoints
- `GET /api/auth/csrf`
- `POST /api/auth/logout`
- `POST /api/auth/sessions/revoke-others`

## 8. Business Logic
- `csrfProtection` validates both:
  1. `Origin` header equals `FRONTEND_URL` origin (when `Origin` is present).
  2. Signed `nexus_csrf` cookie equals signed `X-CSRF-Token` header via `timingSafeEqualHex`.
- `revokeOtherSessions` deletes all `Session` rows for `userId` except `req.sessionId`.

## 9. Error Handling
- Missing/invalid session returns `401 UNAUTHORIZED`.
- Missing/mismatched CSRF returns `403 CSRF_TOKEN_MISSING` / `CSRF_TOKEN_INVALID` / `CSRF_ORIGIN_MISMATCH`.

## 10. Security Considerations
- `timingSafeEqualHex` validates strict even-length hex strings to avoid Node `Buffer.from(..., 'hex')` truncation edge cases.

## 11. Example
Calling `POST /api/auth/sessions/revoke-others` in `/settings` logs out all other devices immediately while preserving the current browser session.
