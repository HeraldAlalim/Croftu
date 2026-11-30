# 04 – Backend

[← Index](README.md)

## Services
| Service | Path | Port (container) | Purpose |
|---|---|---|---|
| **API** | `api_service/` | 8000 (replicated: `api-1`, `api-2`) | Auth, accounts, moderation, uploads, reviews stub, shop verification, Connect WebSocket, QR/PDF endpoints |
| **QR service** | `qr_service/` | 8000 (host 8001 in dev) | QR PNG/SVG/PDF, scan redirect, scan counts |

API modules: `main.py` (app, middleware, upload, QR), `auth_core.py` (hashing, JWT, cookies, limiter),
`account_review.py` (auth + accounts + moderation router), `connect_service.py` (WebSocket matchmaking).

## REST endpoints (API)
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/healthz` | – | Liveness |
| GET | `/readyz` | – | Readiness (database/session schema, Redis, and no unverified legacy moderators; used by Caddy health checks) |
| POST | `/api/auth/register` | – | Create account, sets cookie |
| POST | `/api/auth/login` | – | Login, sets cookie |
| POST | `/api/auth/logout` | – | Clear cookie |
| GET | `/api/auth/me` | user | Current account |
| POST | `/api/auth/heartbeat` | user | Record authenticated activity for presence metrics |
| POST | `/api/auth/change-password` | user | Change password; bumps `token_version` (revokes sessions) |
| POST | `/api/accounts/sync` | user | Merge profile data |
| PATCH | `/api/accounts/me` | user | Update own account (protected fields stripped) |
| GET | `/api/accounts/public` | – | Approved owner shops (public directory) |
| POST | `/api/accounts/check-username` | – | Username availability |
| GET | `/api/moderation/accounts` | moderator | List User/Owner accounts |
| PUT | `/api/moderation/accounts/{email}` | moderator | Edit account data |
| PATCH | `/api/moderation/accounts/{email}/review` | moderator | Approve/decline + audit log |
| GET | `/api/moderation/active-users` | moderator | Distinct authenticated users with activity in the last two minutes |
| POST | `/api/upload-image` | user | Base64 image upload |
| POST | `/api/reviews` | user | Review submission (**stub – not persisted**) |
| POST | `/api/shop-verifications` | user | Shop verification (**stub – not persisted**) |
| GET | `/api/qr/{shop_email}` | – | QR PNG |
| GET | `/api/qr-pdf/{shop_email}` | – | Printable QR PDF |
| WS | `/api/connect/ws` | – | Anonymous chat; exact origin allowlist, connection/message rate limits, and 64 KiB server frame cap |
| GET | `/uploads/...` | – | Static uploaded images |

**QR service:** `GET /qr/{email}` (PNG/SVG), `/qr-data/{email}`, `/qr-pdf/{email}`, `/scan/{email}` (307 redirect to `PUBLIC_APP_URL/#/social?shop=…`, counts the scan), `/analytics/{email}`, `POST /shops`, `POST /api/shops/{id}/rebuild-qr`, `/healthz`.

## Middleware
- **CORS** from explicit `CORS_ORIGINS` (credentials allowed); wildcard origins are rejected. Production defaults to same-origin-only if no origins are configured.
- **Rate limiting** per IP, per minute, with an atomic Redis sliding window: authentication 5, resource-heavy endpoints 10, reviews 5, uploads 20, username probes 20, and other API traffic 100. Uploads also have a per-user limit of 20/min. Returns `429` + `Retry-After`.
- **Security headers**: nosniff, X-Frame-Options DENY, strict-origin referrer policy, Permissions-Policy, HSTS, and a restrictive CSP compatible with Google Fonts and remote HTTPS images; production Caddy applies the CSP to the SPA.
- **Request bodies**: enforces a 1 MiB maximum for standard requests and 2× `MAX_UPLOAD_BYTES` for image uploads, including chunked requests without `Content-Length`; Caddy separately caps proxied bodies at 8 MiB.
- **Session transport**: HttpOnly, SameSite=Strict cookies; Secure is enabled in production. Protected API endpoints authenticate from the cookie, not a bearer header.
- **CSRF**: write requests under `/api/` require an exact `Origin` match from `CORS_ORIGINS`; requests with a missing or untrusted origin are rejected.
- **Production startup**: requires HTTPS CORS origins, a 64-character JWT secret, secure cookies, authenticated Redis, and a reachable Redis instance. Database/Redis readiness is checked before Caddy routes traffic to an API.
- **Device sessions**: PostgreSQL-backed `app_sessions` limits an account to five active sessions; a sixth login returns HTTP 409. A heartbeat runs every 45 seconds for signed-in clients.
- **Database fallback**: SQLite is available only with `APP_ENV=development`; outside that environment, PostgreSQL errors are surfaced instead of falling back.

Existing PostgreSQL installations must apply `database/migrations/002_session_registry.sql` and `database/migrations/003_secure_moderator_provisioning.sql` before deploying. Fresh installations get the session table from `database/schema.sql`; production removes moderator rights from unverified legacy accounts.

## Connect (anonymous chat)
- WebSocket `/api/connect/ws`; each socket gets an id and an alias ("Incognito Inker", etc.).
- Client events: `match:join_queue`, `match:cancel`, `chat:message`, `chat:leave`. Server events: `match:searching`, `match:found`, `peer:disconnected`.
- Matching: optional ZIP; same ZIP prefix (3 chars) pairs immediately, otherwise users become "open" after 1.5 s. A ticker retries every second while anyone waits. "Next" avoids re-matching the same peer.
- Message cap 2000 chars. No identities are shared.
- **State is in process memory** (`QUEUE`, `ROOMS`, `SOCKETS`) — see [Known Gaps](08-known-gaps-and-roadmap.md).

## Image upload pipeline
base64 → size check (≤5 MB) → `verify()` → format whitelist (JPEG/PNG/WebP) → EXIF rotate → thumbnail ≤4096 px → **re-encode (strips EXIF/GPS and appended data)** → save as `<uuid>.<ext>` → return `/uploads/images/<file>`. Decompression-bomb guard at 25 MP.
