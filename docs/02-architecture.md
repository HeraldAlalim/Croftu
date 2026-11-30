# 02 – Architecture

[← Index](README.md)

```mermaid
flowchart LR
    B[Browser - React SPA] -->|HTTPS| C[Caddy :443]
    C -->|static| D[(dist/ build)]
    C -->|/api/* round-robin + health checks| A1[api-1 FastAPI]
    C --> A2[api-2 FastAPI]
    A1 & A2 --> P[(PostgreSQL 16)]
    A1 & A2 --> R[(Redis 7)]
    A1 & A2 --> U[(uploads volume)]
    Q[qr service FastAPI] --> R
    B -. QR scan .-> Q
    B <-->|WebSocket /api/connect/ws| A1
```

> The `dist/` static route is the **target** design; the current `Caddyfile` only proxies the API. See [Known Gaps](08-known-gaps-and-roadmap.md).

Compose services: `postgres`, `redis`, `api-1`, `api-2`, `qr`, and in production `caddy`.
In production only Caddy publishes ports (80/443); API, Postgres and Redis stay on the private Docker network.

## Request flow (login)
1. SPA calls `POST /api/auth/login` (`credentials: 'include'`) at the configured API origin.
2. API verifies the Argon2id hash and sets a `tt_session` HttpOnly, Secure-in-production, SameSite=Strict cookie (12 h TTL).
3. Each account can hold up to five active server-side sessions. A sixth login is rejected until a session is signed out or expires. The API registry is shared through PostgreSQL across replicas.
4. Later calls carry the cookie; `verified_identity` decodes the JWT, loads the user from Postgres, checks `token_version` (revocation), the session registry, and `deletedAt`.
5. Authenticated clients send a heartbeat every 45 seconds; moderators see the number of distinct signed-in users active in the last two minutes.
6. The frontend also caches the user object in `localStorage` for fast first paint, then revalidates via `/api/auth/me`.
7. Write requests require an exact configured `Origin`; production APIs refuse to start without secure-cookie, long JWT-secret, authenticated Redis, and HTTPS CORS settings.

SQLite is permitted only when `APP_ENV=development`; PostgreSQL connection failures in other environments fail closed. Never enable SQLite fallback in production.

## Deployment units
| Unit | Source | Notes |
|---|---|---|
| SPA | `src/` → `dist/` | Static files |
| API ×2 | `api_service/` | Stateless except Connect chat state |
| QR service | `qr_service/` | Scan counts in memory |
| PostgreSQL | `database/schema.sql` | Primary data store |
| Redis | – | Rate limits (disposable) |
| Caddy | `Caddyfile` | TLS, gzip, headers, load balancing |
