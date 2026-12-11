# System Architecture

## 1. What It Does
NEXUS separates presentation (Next.js App Router) from domain logic and persistence (Express.js REST API + Prisma + Neon PostgreSQL) while integrating external services (Google Gemini API, Google OAuth, Resend, and Instagram official embeds) behind modular interfaces.

## 2. Why It Exists
Keeping frontend and backend cleanly separated enforces strict API boundaries, server-side session validation, secret isolation, and independent scaling without introducing premature infrastructure (no Redis, BullMQ, or microservices in v1).

## 3. System Architecture Diagram

```mermaid
flowchart LR
    U["User Browser (Next.js 15)"] -->|"HTTPS + HttpOnly Cookie + X-CSRF-Token"| API["Express.js REST API"]
    U -->|"Official Embed Script"| IG["Instagram Embed.js"]
    API -->|"Prisma ORM (Pooled)"| DB[("Neon PostgreSQL")]
    API -->|"Structured JSON Output"| GEM["Google Gemini API (@google/genai)"]
    API -->|"OAuth 2.0 + State"| G["Google OAuth"]
    API -->|"Transactional Email"| RES["Resend API"]
    API -.->|"Optional oEmbed Token"| META["Meta Instagram oEmbed"]
```

## 4. Frontend Implementation
- Located in `frontend/` using Next.js 15 App Router, React 19, Tailwind CSS, `next-themes`, React Hook Form, and Zod.
- `frontend/lib/api.ts` handles `credentials: "include"` cookie transport and automatic `X-CSRF-Token` attachment.
- `frontend/services/nexus.service.ts` exposes typed service objects per domain (`authService`, `reelsService`, `aiService`, `reviewService`, `categoriesService`, `personalTagsService`, `historyService`).

## 5. Backend Implementation
- Located in `backend/src/` with modular separation:
  - `config/`: `env.ts` (Zod environment validation), `prisma.ts` (singleton PrismaClient).
  - `middleware/`: `auth.ts`, `csrf.ts`, `rateLimit.ts`, `validate.ts`, `errorHandler.ts`.
  - `modules/`: `auth/`, `reels/`, `categories/`, `personal-tags/`, `ai/`, `history/`.
  - `services/`: `email.service.ts`.
  - `utils/`: `crypto.ts`, `instagram.ts`, `errors.ts`, `params.ts`.

## 6. Database Interactions
- `PrismaClient` connects to Neon PostgreSQL via `DATABASE_URL` (pooled) for runtime queries and `DIRECT_URL` for Prisma schema migrations (`backend/prisma/schema.prisma`).

## 7. API Endpoints
- All endpoints are mounted under `/api/*` in `backend/src/app.ts` with `/api/health` exposing safe non-secret feature availability flags.

## 8. Business Logic
- Controllers extract validated payloads and `req.authUser.id`; services enforce user ownership (`userId` scoping) on every query and mutation.

## 9. Error Handling
- Services throw typed `AppError` subclasses (`BadRequestError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`), normalized into `{ success: false, error: { code, message } }` by `errorHandler.ts`.

## 10. Security Considerations
- Secrets (`SESSION_SECRET`, `GEMINI_API_KEY`, `GOOGLE_CLIENT_SECRET`, `EMAIL_PROVIDER_API_KEY`, `DATABASE_URL`) exist exclusively in `backend/.env` and are never exposed to `frontend/`.

## 11. Example Module Flow
`POST /api/reels` -> `csrfProtection` -> `requireAuth` -> `validate(createReelSchema)` -> `createReelHandler` -> `createReel()` -> Prisma + optional Gemini AI -> JSON response.
