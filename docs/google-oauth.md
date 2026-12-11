# Google OAuth & Account Linking

## 1. What It Does
Allows users to register and sign in with their Google account using Passport.js (`passport-google-oauth20`) with cryptographic state protection and safe account linking.

## 2. Why It Exists
Provides frictionless onboarding while strictly preventing CSRF login attacks and unverified account pre-hijacking.

## 3. Google OAuth Workflow Diagram

```mermaid
sequenceDiagram
    participant U as Browser
    participant BE as Express Backend
    participant G as Google OAuth Consent
    participant DB as Neon PostgreSQL

    U->>BE: GET /api/auth/google
    BE->>BE: Generate random state + HMAC-sign
    BE-->>U: Set HttpOnly nexus_oauth_state cookie + 302 to Google
    U->>G: Authenticate & Consent
    G-->>U: 302 /api/auth/google/callback?code=...&state=...
    U->>BE: GET /api/auth/google/callback
    BE->>BE: Timing-safe compare query.state vs signed cookie
    BE->>G: Exchange code for verified Google profile
    BE->>DB: Check AuthAccount / User.emailVerifiedAt
    alt Existing Unverified Password Account
        BE-->>U: 302 /login?error=unverified_account_link_blocked
    else New User or Verified Existing User
        BE->>DB: Create/Link AuthAccount + Create Session
        BE-->>U: Set HttpOnly nexus_session cookie + 302 /dashboard
    end
```

## 4. Frontend Implementation
- `GoogleOAuthButton` (`frontend/components/auth/google-oauth-button.tsx`) appears on `/login` and `/register` and navigates to `GET /api/auth/google`.
- `/login` maps `?error=...` query parameters into clear user-facing alerts.

## 5. Backend Implementation
- `backend/src/modules/auth/auth.passport.ts` configures `GoogleStrategy` when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set.
- `googleOAuthStartHandler` and `googleOAuthCallbackHandler` in `auth.controller.ts` manage the signed `nexus_oauth_state` cookie (`HttpOnly`, `SameSite=Lax`, 10-min TTL).
- `authenticateWithGoogleProfile` in `auth.service.ts` implements linking rules.

## 6. Database Interactions
- Stores provider associations in `AuthAccount(provider: "google", providerAccountId)`.
- New Google users get `emailVerifiedAt = now`, `passwordHash = null`, and 7 default categories seeded in a transaction.

## 7. API Endpoints
- `GET /api/auth/google`
- `GET /api/auth/google/callback`

## 8. Business Logic
1. Requires `profile.emailVerified === true` from Google's signed profile response.
2. If `(google, providerAccountId)` exists -> signs in immediately.
3. If a `User` with the same email exists AND `emailVerifiedAt !== null` -> links `AuthAccount` safely.
4. If a `User` with the same email exists AND `emailVerifiedAt === null` -> blocks silent linking (`UNVERIFIED_ACCOUNT_LINK_BLOCKED`) so an attacker cannot pre-register an unverified email/password account and retain password access after the real owner signs in via Google.

## 9. Error Handling
- Missing/invalid OAuth state redirects to `/login?error=invalid_oauth_state`.
- Missing Google credentials return `503 GOOGLE_OAUTH_NOT_CONFIGURED`.

## 10. Security Considerations
- Never trusts client-supplied profile payloads.
- Validates strict hex-safe timing-equal state comparison (`timingSafeEqualHex`).

## 11. Example
A user who previously verified their email/password account can click "Continue with Google" and automatically link Google to that same library.
