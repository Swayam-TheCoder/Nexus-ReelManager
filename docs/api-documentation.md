# REST API Documentation

All API responses use a consistent envelope:
- Success: `{ "success": true, "data": { ... } }`
- Error: `{ "success": false, "error": { "code": "...", "message": "...", "details"?: ... } }`

All mutating requests (`POST`, `PATCH`, `PUT`, `DELETE`) require the `nexus_csrf` cookie paired with a matching `X-CSRF-Token` header obtained from `GET /api/auth/csrf` (or returned via cookie on auth mutations). Protected routes require the `HttpOnly` `nexus_session` cookie.

## Health
- `GET /api/health` — Returns service health and boolean feature availability flags.

## Authentication (`/api/auth`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/auth/csrf` | Public | Issues signed CSRF cookie & token |
| POST | `/api/auth/register` | Public | Registers user, seeds 7 categories, sends email verification code |
| POST | `/api/auth/login` | Public | Authenticates email + Argon2id password, sets session cookie |
| POST | `/api/auth/logout` | Required | Deletes server session and clears cookie |
| GET | `/api/auth/me` | Required | Returns current user profile, providers, active session count |
| POST | `/api/auth/verify-email` | Required | Verifies 4-digit email ownership code |
| POST | `/api/auth/resend-verification` | Required | Resends 4-digit email verification code |
| GET | `/api/auth/google` | Public | Initiates Google OAuth 2.0 flow with signed `state` cookie |
| GET | `/api/auth/google/callback` | Public | Validates `state` & Google profile, establishes session |
| POST | `/api/auth/forgot-password` | Public | Sends 4-digit reset code (always generic `200` response) |
| POST | `/api/auth/verify-reset-code` | Public | Verifies 4-digit code, returns single-use `resetToken` |
| POST | `/api/auth/reset-password` | Public | Resets password, revokes all sessions, sends notice |
| PATCH | `/api/auth/profile` | Required | Updates user's display name |
| POST | `/api/auth/change-password` | Required | Changes or sets password and revokes other sessions |
| POST | `/api/auth/sessions/revoke-others` | Required | Signs out all other active sessions |

## Reels (`/api/reels`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/reels/dashboard` | Required | Returns counts, category distribution, recently added & watched |
| POST | `/api/reels` | Required | Validates/normalizes URL, checks duplicates, runs oEmbed/AI |
| GET | `/api/reels` | Required | Searches, filters, sorts, and paginates Reels (default `APPROVED`) |
| GET | `/api/reels/:id` | Required | Fetches single Reel owned by user |
| GET | `/api/reels/:id/embed-status` | Required | Checks official Instagram inline embed playability (`playable` \| `copyright_blocked` \| `unavailable`) |
| PATCH | `/api/reels/:id` | Required | Updates Reel fields and personal notes |
| DELETE | `/api/reels/:id` | Required | Permanently deletes Reel |
| POST | `/api/reels/:id/approve` | Required | Approves edited metadata + tags into permanent library |
| POST | `/api/reels/:id/reject` | Required | Marks Reel `REJECTED` |
| PATCH | `/api/reels/:id/watched` | Required | Sets `{ watched: boolean }` and `watchedAt` |
| POST | `/api/reels/:id/personal-tags` | Required | Assigns `{ tagIds: string[] }` owned by user |
| DELETE | `/api/reels/:id/personal-tags/:tagId` | Required | Removes personal tag assignment |

## AI & Review (`/api/ai`, `/api/review`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/review` | Required | Lists `PENDING_REVIEW`, `NEEDS_INPUT`, `PROCESSING`, `FAILED` Reels |
| POST | `/api/ai/analyze` | Required | Updates accessible context & runs Gemini structured analysis |
| POST | `/api/ai/retry/:reelId` | Required | Retries AI analysis using stored context |

## Categories (`/api/categories`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/categories` | Required | Lists user's categories with parent & approved Reel count |
| POST | `/api/categories` | Required | Creates category (`name`, `description`, `icon`, `parentId`) |
| PATCH | `/api/categories/:id` | Required | Updates category with cycle protection |
| DELETE | `/api/categories/:id` | Required | Deletes category and unassigns Reels safely |

## Personal Tags (`/api/personal-tags`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/personal-tags` | Required | Lists user's personal tags and usage counts |
| POST | `/api/personal-tags` | Required | Creates personal tag (`name`, optional hex `color`) |
| PATCH | `/api/personal-tags/:id` | Required | Renames or recolors personal tag |
| DELETE | `/api/personal-tags/:id` | Required | Deletes personal tag |

## Watched History (`/api/history`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/history` | Required | Returns learning completion metrics and watched Reels |
