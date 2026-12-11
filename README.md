# NEXUS — AI-Powered Personal Reel Knowledge Library

> **Consume knowledge intentionally, not endlessly consume content.**

NEXUS is a full-stack personal knowledge management platform for organizing, understanding, categorizing, and intentionally revisiting Instagram Reels saved for learning and personal development.

---

## Core Principles

- **Zero Video Storage**: Stores only normalized Instagram Reel URLs, shortcodes, and learning metadata — never downloads or stores video files.
- **Honest AI Assistance**: Uses the official Google Gemini SDK (`@google/genai`) via Google AI Studio with structured JSON outputs (`Zod`-validated) to draft titles, descriptions, summaries, key takeaways, and category suggestions strictly from accessible context. Marks Reels `NEEDS_INPUT` rather than fabricating unseen video content.
- **Human-in-the-Loop Approval**: AI never auto-publishes. Users edit and explicitly approve every Reel before it enters the permanent library.
- **100% Personal Tags**: Tags are created, renamed, assigned, and managed exclusively by the user — never generated or assigned by AI.
- **Focus Mode**: Renders a single selected Reel inside Instagram's official embed mechanism alongside summary, key takeaways, and personal notes — no feed, no autoplay queue, no infinite scroll.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons, React Hook Form, Zod, `next-themes` |
| **Backend** | Node.js, Express.js, TypeScript, Zod, Argon2id, Passport.js (`passport-google-oauth20`), Google Gemini SDK (`@google/genai`) |
| **Database** | PostgreSQL (Neon), Prisma ORM |
| **Email** | Resend transactional email API (configurable via `EMAIL_PROVIDER_API_KEY`) |
| **Testing** | Vitest + Supertest |

---

## Project Structure

```text
├── frontend/               # Next.js App Router web application
│   ├── app/                # Landing, Auth, Dashboard, Library, Focus Mode, Settings
│   ├── components/         # UI primitives, AppShell, InstagramEmbed, ReelCard, TagPicker
│   ├── hooks/              # AuthProvider & useAuth
│   ├── lib/                # CSRF-aware API client & utilities
│   ├── services/           # Typed REST API service wrappers
│   └── types/              # Shared TypeScript interfaces
├── backend/                # Express.js REST API & Prisma ORM
│   ├── prisma/             # Prisma schema & PostgreSQL migrations
│   └── src/
│       ├── config/         # Env validation & Prisma singleton
│       ├── middleware/     # Auth, CSRF, rate limiting, validation, error handler
│       ├── modules/        # auth, reels, categories, personal-tags, ai, history
│       ├── services/       # Transactional email service
│       └── utils/          # Argon2id crypto, Instagram URL parser, errors
└── docs/                   # 24-document technical specification & Mermaid diagrams
```

---

## Quick Start

### 1. Prerequisites
- Node.js 20+ (tested on v22.14.0)
- A PostgreSQL / Neon database (`DATABASE_URL` and `DIRECT_URL`)
- Optional external keys:
  - `GEMINI_API_KEY` & `GEMINI_MODEL` (for Google Gemini AI metadata generation via Google AI Studio)
  - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (for Google OAuth)
  - `EMAIL_PROVIDER_API_KEY` (Resend API key for verification & password reset emails)

### 2. Backend Setup

```bash
cd backend
cp .env.example .env
# Fill in DATABASE_URL, DIRECT_URL, SESSION_SECRET, and optional provider keys
npm install
npx prisma generate
npx prisma migrate deploy
npm run dev
```

Backend runs on `http://localhost:5000`.

### 3. Frontend Setup

```bash
cd frontend
cp .env.example .env.local
# Ensure NEXT_PUBLIC_API_URL=http://localhost:5000
npm install
npm run dev
```

Frontend runs on `http://localhost:3000`.

### 4. Verification Commands

```bash
# Backend typecheck, build, and Vitest suite
cd backend
npm run typecheck
npm run build
npm test

# Frontend typecheck, lint, and production build
cd frontend
npm run typecheck
npm run lint
npm run build
```

See [docs/README.md](docs/README.md) for the complete architectural documentation index and implementation checklist.
