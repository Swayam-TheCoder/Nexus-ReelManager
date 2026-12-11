# Database Design

## 1. What It Does
Models all NEXUS users, OAuth links, server-side sessions, email/password verification codes, hierarchical categories, Reels, and user-owned personal tags in PostgreSQL via Prisma ORM.

## 2. Why It Exists
Ensures ACID integrity, user-scoped uniqueness (`[userId, shortcode]`, `[userId, name]`), cascade cleanup, and fast indexed search/filtering without external caches or vector databases.

## 3. Entity Relationship Diagram

```mermaid
erDiagram
    User ||--o{ AuthAccount : has
    User ||--o{ Session : owns
    User ||--o{ EmailVerificationCode : requests
    User ||--o{ PasswordResetCode : requests
    User ||--o{ PasswordResetAuthorization : receives
    User ||--o{ Category : organizes
    User ||--o{ Reel : saves
    User ||--o{ PersonalTag : creates
    Category ||--o{ Category : parent_of
    Category ||--o{ Reel : categorizes
    Reel ||--o{ ReelPersonalTag : tagged_with
    PersonalTag ||--o{ ReelPersonalTag : applied_to
```

## 4. Frontend Implementation
- Frontend types in `frontend/types/nexus.ts` mirror the sanitized API representations of `UserProfile`, `Category`, `Reel`, and `PersonalTag`.

## 5. Backend Implementation
- Schema defined in `backend/prisma/schema.prisma`.
- Singleton `PrismaClient` in `backend/src/config/prisma.ts`.
- Initial migration generated in `backend/prisma/migrations/20261211122358_init/migration.sql`.

## 6. Database Interactions
- Uses Neon `DATABASE_URL` (pooled) for application queries and `DIRECT_URL` for `prisma migrate`.
- Enums:
  - `ReelStatus`: `PROCESSING`, `PENDING_REVIEW`, `NEEDS_INPUT`, `APPROVED`, `REJECTED`, `FAILED`
  - `ReelPriority`: `LOW`, `MEDIUM`, `HIGH`
- Key Constraints & Indexes:
  - `User.email` unique
  - `AuthAccount(provider, providerAccountId)` unique
  - `Session.sessionTokenHash` unique + indexed `(userId)`, `(expiresAt)`
  - `Category(userId, name)` unique + self-relation `CategoryHierarchy` (`onDelete: SetNull`)
  - `Reel(userId, shortcode)` unique + indexes on `(userId, status)`, `(userId, categoryId)`, `(userId, watched)`, `(userId, createdAt)`, `(userId, watchedAt)`
  - `PersonalTag(userId, name)` unique
  - `ReelPersonalTag(reelId, personalTagId)` unique

## 7. API Endpoints
- Database records are exposed strictly through authenticated REST routes in `backend/src/modules/*`.

## 8. Business Logic
- Deleting a `Category` clears child `parentId` references and sets `Reel.categoryId = null` inside a transaction so Reels are never lost.
- Deleting a `User` cascades to all owned sessions, codes, categories, reels, and personal tags.

## 9. Error Handling
- Prisma `P2002` (unique violation) maps to `409 CONFLICT` and `P2025` (missing record) maps to `404 NOT_FOUND` in `errorHandler.ts`.

## 10. Security Considerations
- Plaintext passwords, session tokens, verification codes, and reset authorization tokens are NEVER stored in PostgreSQL—only Argon2id hashes or SHA-256/HMAC-SHA256 digests.

## 11. Example
Two distinct users can both save `https://www.instagram.com/reel/XYZ123/`, because uniqueness is scoped to `@@unique([userId, shortcode])`, while the same user saving it twice triggers a duplicate conflict.
