# Authentication

## 1. What It Does
Provides email/password registration, email ownership verification, password login, logout, profile updates, and password changes using Argon2id password hashing and HTTP-only database sessions.

## 2. Why It Exists
Protects user knowledge libraries with strong credential hygiene, brute-force resistance, and explicit email ownership verification before account linking.

## 3. Authentication Workflow Diagram

```mermaid
sequenceDiagram
    participant U as User Browser
    participant FE as Next.js Frontend
    participant BE as Express Auth API
    participant DB as Neon PostgreSQL
    participant EM as Email Service

    U->>FE: Submit Register Form
    FE->>BE: GET /api/auth/csrf
    BE-->>FE: nexus_csrf cookie + token
    FE->>BE: POST /api/auth/register (X-CSRF-Token)
    BE->>BE: Zod validate + Argon2id hash
    BE->>DB: Create User + 7 Default Categories + EmailVerificationCode
    BE->>EM: Send 4-digit ownership code
    BE->>DB: Create Session
    BE-->>FE: Set HttpOnly nexus_session cookie + User (201)
    U->>FE: Enter 4-digit code at /verify-email
    FE->>BE: POST /api/auth/verify-email
    BE->>DB: Validate HMAC code + Set emailVerifiedAt
```

## 4. Frontend Implementation
- Pages: `/register`, `/login`, `/verify-email`, `/profile`, `/settings`.
- `AuthProvider` (`frontend/hooks/use-auth.tsx`) fetches `/api/auth/me` and `AuthGuard` redirects unauthenticated visitors to `/login` while displaying a verification banner if `emailVerifiedAt === null`.

## 5. Backend Implementation
- `backend/src/modules/auth/auth.validation.ts` enforces email format and password policy (8–128 chars, lowercase, uppercase, digit).
- `backend/src/modules/auth/auth.service.ts` implements `registerUser`, `verifyEmailOwnership`, `resendEmailVerification`, `loginUser`, `logoutSession`, `updateUserProfile`, `changeUserPassword`.
- `backend/src/utils/crypto.ts` hashes passwords with Argon2id (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 1`).

## 6. Database Interactions
- Creates `User`, seeds 7 default `Category` rows via `seedDefaultCategoriesForUser`, stores `EmailVerificationCode` (`codeHash`, 10-min TTL, max 5 attempts), and persists `Session`.

## 7. API Endpoints
- `GET /api/auth/csrf`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `POST /api/auth/verify-email`
- `POST /api/auth/resend-verification`
- `PATCH /api/auth/profile`
- `POST /api/auth/change-password`

## 8. Business Logic
- Registration returns `409 EMAIL_IN_USE` for duplicate emails.
- Login performs constant-time/dummy work when an email is missing or passwordless and always returns `"Invalid email or password."` (`401`) to prevent account enumeration.

## 9. Error Handling
- Zod validation failures return `400 VALIDATION_ERROR` with field-level details.
- Auth routes are guarded by `authRateLimiter` (IP + normalized email key).

## 10. Security Considerations
- Passwords are never logged or returned in API payloads.
- Changing password revokes all other active sessions for that user.

## 11. Example
Registering creates an account with `emailVerifiedAt: null`, immediately seeds 7 learning categories, and sends a 4-digit code to verify email ownership.
