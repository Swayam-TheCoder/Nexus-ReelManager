# Deployment Guide

## 1. Architecture Overview
- **Database**: Neon PostgreSQL (serverless Postgres with pooled `DATABASE_URL` and direct `DIRECT_URL`).
- **Backend**: Any Node.js 20+ host (Render, Railway, Fly.io, Cloud Run).
- **Frontend**: Vercel or any Node.js host supporting Next.js App Router.

## 2. Pre-Deployment Checklist
1. Set `NODE_ENV=production` on the backend so session and CSRF cookies enforce `Secure` over HTTPS.
2. Set `FRONTEND_URL` on the backend to your exact production HTTPS origin (e.g. `https://nexus.yourdomain.com`) for CORS and CSRF `Origin` validation.
3. Set `NEXT_PUBLIC_API_URL` on the frontend to your production backend HTTPS URL.
   > **Cookie Note**: If frontend and backend are hosted on different root domains, `SameSite=Lax` cookies require sharing a parent site (e.g., `app.yourdomain.com` and `api.yourdomain.com`) or proxying `/api` through Next.js rewrites so cookies remain first-party.
4. Generate a strong `SESSION_SECRET` (`openssl rand -hex 32`).
5. Update `GOOGLE_CALLBACK_URL` in both `.env` and Google Cloud Console to `https://api.yourdomain.com/api/auth/google/callback`.

## 3. Build & Migration Commands
Backend:
```bash
npm ci
npx prisma generate
npx prisma migrate deploy
npm run build
npm start
```

Frontend:
```bash
npm ci
npm run build
npm start
```
