# Error Handling

## 1. What It Does
Standardizes validation, authentication, domain, Prisma, and unexpected errors into predictable JSON payloads without leaking stack traces or secrets.

## 2. Why It Exists
Clients need actionable messages (e.g., duplicate Reel detection or validation field errors) while production environments must hide internal database or stack details.

## 3. Backend Implementation
- `backend/src/utils/errors.ts` defines `AppError` and subclasses:
  - `BadRequestError` (`400`)
  - `UnauthorizedError` (`401`)
  - `ForbiddenError` (`403`)
  - `NotFoundError` (`404`)
  - `ConflictError` (`409`)
  - `TooManyRequestsError` (`429`)
  - `ServiceUnavailableError` (`503`)
- `backend/src/middleware/errorHandler.ts` handles:
  - `AppError` instances -> structured `{ success: false, error: { code, message, details } }`
  - `ZodError` -> `400 VALIDATION_ERROR` with `flatten().fieldErrors`
  - `PrismaClientKnownRequestError` -> `P2002` (`409 CONFLICT`), `P2025` (`404 NOT_FOUND`)
  - Unhandled errors -> generic `500 INTERNAL_ERROR`

## 4. Frontend Implementation
- `frontend/lib/api.ts` throws `ApiError(message, status, code, details)`.
- Forms and pages surface `ApiError.message` via inline alerts (`role="alert"`) and toast notifications (`useToast`).

## 5. Security Considerations
- Login and forgot-password endpoints return generic error/success responses so account existence cannot be enumerated.
- Unhandled exceptions never return stack traces or environment secrets in HTTP responses.
