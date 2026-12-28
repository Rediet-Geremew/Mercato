# Auth Service Component Documentation

- **Component:** `auth` (`mercato-auth`)
- **Port:** `8001` (internal Docker network, proxied via `/api/auth/` on the gateway)
- **Owner:** Rediet
- **Primary Implementation:** `server/services/authService.ts`
- **Entrypoint:** `server/entrypoints/auth.ts`
- **Tests:** `tests/auth.test.ts`

> **Shared dependency note:** `server/internalAuth.ts` is a shared inter-service utility (`x-internal-service-key` validation) used by Catalogue, Order, Payment, Notification, and `server/httpClients.ts`. It is not exclusive to the Auth Service.

## Provided Interfaces

### TypeScript Interface (`IAuthService`)

| Member | Signature | Description |
| --- | --- | --- |
| `router` | `Router` | Express router mounted at `/api/auth`. |
| `verifyToken` | `(token: string) => UserRecord \| null` | Verifies an HS256 JWT signature, algorithm, expiration, and active user record in SQLite. |
| `requireAuth` | `(req: AuthenticatedRequest, res: Response, next: NextFunction) => void` | Extracts and validates a `Bearer` token, attaches `req.user`, or responds with localized `401`. |
| `requireAdmin` | `(req: AuthenticatedRequest, res: Response, next: NextFunction) => void` | Chains `requireAuth` and verifies `req.user.role === 'admin'`, otherwise responds with localized `403`. |

`AuthenticatedRequest` extends Express `Request` with an optional `user?: UserRecord` field.

### HTTP Endpoints (Mounted at `/api/auth`)

| Method | Path | Auth | Request Body | Responses |
| --- | --- | --- | --- | --- |
| `GET` | `/bootstrap-status` | Public | — | `200` `{ adminClaimed, envPasscodeConfigured, requiresAdminSetup }` |
| `POST` | `/setup-admin` | Public (first admin only; gated by `ADMIN_PASSCODE` if set) | `{ fullName?, email, password, passcode? }` | `201` `{ user, token }`, `400`, `403`, `409` |
| `POST` | `/register` | Public | `{ fullName, email, password }` | `201` `{ user, token }`, `400`, `409` |
| `POST` | `/login` | Public | `{ email, password }` | `200` `{ user, token }`, `400`, `401` |
| `GET` | `/me` | Bearer JWT | — | `200` `{ user }`, `401` |

`role` in public registration requests is ignored; registered users always receive the `customer` role. Responses never include `password_hash`.

## Required Interfaces and Dependencies

- **`SqliteStore` (`server/db.ts`):** Uses the `users` table (`id`, `email`, `full_name`, `password_hash`, `role`, `created_at`) and `runTransaction` for atomic first-admin claiming.
- **`localizedError` (`server/locale.ts`):** Returns Amharic (`am`, default) or English (`en`) error messages based on the `Accept-Language` header.
- **Node built-in `node:crypto`:** Zero external auth packages required.
- **Environment Variables:**
  - `JWT_SECRET` (optional in local dev; random per-process fallback if unset — set a persistent secret in production/Compose).
  - `ADMIN_PASSCODE` (optional; when set, `POST /setup-admin` requires a matching `passcode` field).
  - `SQLITE_PATH` and `PORT` (used by `server/entrypoints/auth.ts`).

## Security Design

- **Password hashing:** `crypto.scryptSync` with a random 16-byte per-user salt stored as `scrypt$<saltHex>$<hashHex>`. Verification uses `crypto.timingSafeEqual`.
- **JWT tokens:** HS256-signed tokens with `sub`, `email`, `role`, `iat`, and `exp` (12-hour TTL). Verification enforces `alg === 'HS256'`, constant-time signature comparison, expiration checking, and a live database lookup so deleted accounts cannot authenticate.
- **First-admin bootstrap:** `POST /setup-admin` runs inside a SQLite transaction to prevent concurrent requests from creating multiple initial admin accounts. Admin passwords require at least 8 characters (customer passwords require at least 6).
- **Generic login errors:** Failed login attempts return the same message for unknown emails and wrong passwords.

## Running Tests

```bash
npx tsx --test tests/auth.test.ts
```
