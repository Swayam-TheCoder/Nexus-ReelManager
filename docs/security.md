# Security Architecture

## 1. What It Does
Enforces defense-in-depth across authentication, session transport, CSRF, rate limiting, input/AI validation, and multi-tenant data isolation.

## 2. Why It Exists
A personal knowledge library stores private notes, learning habits, and authentication credentials—requiring strict isolation and protection against common web vulnerabilities.

## 3. Security Controls Matrix
- **Password Hashing**: Argon2id (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 1`) via `argon2` (`backend/src/utils/crypto.ts`).
- **Session Storage**: 32-byte random token; only SHA-256 hash persisted in PostgreSQL `Session`; transmitted via `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookie. Zero tokens in `localStorage`.
- **CSRF Protection**: `Origin` validation against `FRONTEND_URL` + signed double-submit cookie (`nexus_csrf`) compared against `X-CSRF-Token` using strict hex-validated `timingSafeEqualHex`.
- **CORS**: Restricted strictly to `env.FRONTEND_URL` with `credentials: true`.
- **HTTP Headers**: `helmet()` configured in `backend/src/app.ts`.
- **Rate Limiting**: `express-rate-limit` for global API (`300/15m`), auth (`20/15m`), reset code requests (`5/15m` keyed by IP + email), and reset code verification (`10/15m`).
- **4-Digit Code Hardening**: `crypto.randomInt`, scoped HMAC-SHA256 hash (`purpose:userId:code`), 5-min expiry, max 5 failed attempts, prior code invalidation, single-use `PasswordResetAuthorization`, session revocation on reset, and zero code logging.
- **OAuth Hardening**: Cryptographic signed `nexus_oauth_state` cookie validated timing-safely; requires verified Google email; blocks silent linking to unverified email/password accounts.
- **IDOR Prevention**: Every database query filters by `userId: req.authUser.id`; cross-user tag or category assignment is explicitly rejected (`403`/`404`).
- **AI Output Validation**: `aiReelMetadataSchema.strict()` validates all Google Gemini JSON responses before persistence.

## 4. Verification
Verified in `backend/src/__tests__/unit.test.ts` and `backend/src/__tests__/integration.test.ts` (CSRF enforcement, tampered hex signature rejection, 5-attempt lockout, expired code rejection, token reuse rejection, session revocation, unverified OAuth link blocking, and cross-user IDOR blocking).
