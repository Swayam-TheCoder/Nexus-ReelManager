# 4-Digit Password Recovery

## 1. What It Does
Implements a hardened 3-step password recovery flow: Forgot Password -> Verify 4-Digit Email Code -> Reset Password with single-use authorization token.

## 2. Why It Exists
A 4-digit numeric code has only 10,000 combinations, so strict cryptographic hashing, short expiry, attempt limits, prior-code invalidation, rate limiting, and session revocation are mandatory.

## 3. Password Reset Workflow Diagram

```mermaid
sequenceDiagram
    participant U as User
    participant BE as Express Auth API
    participant DB as Neon PostgreSQL
    participant EM as Resend Email

    U->>BE: POST /api/auth/forgot-password {email}
    BE->>DB: Invalidate prior PasswordResetCodes
    BE->>DB: Store HMAC(password_reset:userId:code) with 5m TTL
    BE->>EM: Send branded 4-digit code + warning
    BE-->>U: Generic 200 response (no code exposed)
    U->>BE: POST /api/auth/verify-reset-code {email, code}
    BE->>DB: Check TTL, attempts < 5, timing-safe HMAC match
    BE->>DB: Mark code usedAt + Issue 10m single-use PasswordResetAuthorization
    BE-->>U: { resetToken }
    U->>BE: POST /api/auth/reset-password {resetToken, newPassword}
    BE->>DB: Atomically consume authorization, update Argon2id hash, revoke ALL Sessions
    BE->>EM: Send password-changed security notice
```

## 4. Frontend Implementation
- `/forgot-password`: collects email and navigates to `/verify-code?email=...`.
- `/verify-code`: `FourDigitCodeInput` provides 4 separate digit boxes, auto-focus advance, backspace navigation, paste support, resend action, and a live 5-minute countdown timer.
- `/reset-password`: submits `resetToken` + new password matching policy.

## 5. Backend Implementation
- `requestPasswordReset`, `verifyPasswordResetCode`, `resetPasswordWithToken` in `auth.service.ts`.
- `sendPasswordResetCodeEmail` and `sendPasswordChangedNotificationEmail` in `email.service.ts`.

## 6. Database Interactions
- `PasswordResetCode`: `codeHash`, `expiresAt` (+5 min), `attempts` (max 5), `usedAt`.
- `PasswordResetAuthorization`: `tokenHash` (SHA-256), `expiresAt` (+10 min), `usedAt`.

## 7. API Endpoints
- `POST /api/auth/forgot-password` (rate-limited by IP + email: 5 req / 15 min)
- `POST /api/auth/verify-reset-code` (rate-limited: 10 req / 15 min)
- `POST /api/auth/reset-password`

## 8. Business Logic
- Issuing a new code marks all previous unused reset codes for that user as used.
- Every failed verification increments `attempts`; at 5 failed attempts the code is permanently invalidated (`usedAt = now`).
- `PasswordResetAuthorization` is consumed atomically (`updateMany` where `usedAt: null`) and cannot be used to authenticate normal sessions.
- Resetting the password revokes every active `Session` row for that user.

## 9. Error Handling
- Unknown emails on `/forgot-password` return the exact same `200` message as registered emails.
- Expired, locked, or mismatched codes return `400 INVALID_RESET_CODE`.

## 10. Security Considerations
- 4-digit codes are generated with `crypto.randomInt(0, 10000)` and are NEVER logged or returned in API responses.
- Codes are HMAC-SHA256 hashed scoped to `password_reset:${userId}:${code}` using `SESSION_SECRET`.

## 11. Example
Entering 5 wrong guesses locks out the active 4-digit code immediately, forcing the user to request a newly issued code.
