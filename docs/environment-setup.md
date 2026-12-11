# Environment Setup

## 1. Backend Environment (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and configure:

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon pooled PostgreSQL connection string (`?sslmode=require`) |
| `DIRECT_URL` | Yes | Neon direct PostgreSQL connection string for Prisma migrations |
| `PORT` | No | Express server port (default `5000`) |
| `NODE_ENV` | No | `development`, `test`, or `production` |
| `FRONTEND_URL` | Yes | Allowed CORS/CSRF origin (e.g. `http://localhost:3000`) |
| `SESSION_SECRET` | Yes | >= 32-byte cryptographically random secret for HMAC & state signing |
| `GOOGLE_CLIENT_ID` | Optional | Google Cloud OAuth 2.0 Client ID |
| `GOOGLE_CLIENT_SECRET` | Optional | Google Cloud OAuth 2.0 Client Secret |
| `GOOGLE_CALLBACK_URL` | Optional | Callback URL (e.g. `http://localhost:5000/api/auth/google/callback`) |
| `GEMINI_API_KEY` | Optional | Google AI Studio Gemini API key for AI metadata generation |
| `GEMINI_MODEL` | Optional | Gemini model ID (e.g. `gemini-2.5-flash` from Google AI Studio) |
| `EMAIL_PROVIDER_API_KEY` | Optional | Resend API key for verification & password reset emails |
| `EMAIL_FROM` | Optional | Verified sender address (e.g. `NEXUS <noreply@yourdomain.com>`) |
| `INSTAGRAM_OEMBED_ACCESS_TOKEN` | Optional | Meta Graph oEmbed token if approved for official metadata lookups |

## 2. Frontend Environment (`frontend/.env.local`)
Copy `frontend/.env.example` to `frontend/.env.local`:
- `NEXT_PUBLIC_API_URL=http://localhost:5000`

## 3. Third-Party Credential Setup Notes
- **Google AI Studio (Gemini)**: Create a free-tier API key at Google AI Studio and configure `GEMINI_API_KEY` and `GEMINI_MODEL` (for example `gemini-2.5-flash`) in `backend/.env`.
- **Google OAuth**: In Google Cloud Console, create an OAuth 2.0 Web Client and register `http://localhost:5000/api/auth/google/callback` (and your production callback URL) under Authorized redirect URIs.
- **Resend**: Verify your sending domain in Resend for production `EMAIL_FROM` delivery.
- **Git Hygiene**: `.env` and `.env.local` are excluded in `.gitignore`. Never commit real credentials.
