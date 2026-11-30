# 06 – Security & Configuration

[← Index](README.md)

## Security model
| Area | Control |
|---|---|
| Passwords | Argon2id, policy check, timing-equalizer hash |
| Sessions | HS256 JWT, 12 h, HttpOnly/SameSite=Strict cookie, Secure in production; `token_version` revocation on password change; five active devices |
| Secrets | Production refuses to start with a missing/short `JWT_SECRET` (minimum 64 characters) or insecure cookie configuration |
| Roles | Server-side checks; public registration cannot assign `Dev`; moderator creation requires an existing `Dev` account |
| Mass assignment | `clean_account_data` strips role/approval/verification fields from user edits |
| Input | Pydantic models, strict request-size cap including chunked bodies, HTML-escaping (`sanitize`) |
| Uploads | Whitelist, re-encode, size + pixel caps, random filenames, non-root container user |
| Abuse | Atomic Redis rate limits (5/min authentication, 60/min general in production); production requires authenticated, reachable Redis; WebSocket origin, connection, message-size, and message-rate limits |
| CSRF/CORS | Exact configured origin required on API write requests; production accepts HTTPS origins only |
| Headers | CSP, HSTS in production, nosniff, frame denial, strict-origin referrer policy, and no-store API responses |
| Transport | Automatic HTTPS and one-year HSTS via Caddy; read/write/idle timeouts and request-body cap |
| Containers | Non-root API, read-only root filesystem, dropped Linux capabilities, `no-new-privileges`, private DB/Redis network, APIs not published |
| API discovery | Interactive OpenAPI/Swagger documentation is disabled in production |

## Zero-open-port Cloudflare Tunnel profile

The root production Compose files publish Caddy on 80/443. For a home Ubuntu server that must not accept inbound router/host ports, use the separate [Cloudflare Tunnel self-host profile](../deployment/self-host/README.md) instead. It has no published ports and isolates Postgres/Redis on an internal-only Docker network. Cloudflare terminates public TLS; Caddy receives traffic over the private Docker network.

That profile adds pending-first community moderation APIs and account-status controls. The current React community flows still use browser storage and need migration to those APIs before server-side moderation covers existing site content. Request-IP logging remains off by default and requires a separate privacy/legal decision.

## Configuration
Copy `.env.server.example` to `.env` next to the compose files (`chmod 600`).

| Variable | Purpose |
|---|---|
| `POSTGRES_DB/USER/PASSWORD` | DB credentials (compose creates the DB); generate passwords with `openssl rand -hex 32` |
| `DATABASE_URL` | Used when running without compose (bare metal) |
| `REDIS_PASSWORD` | Required in prod compose; generated secret of at least 32 characters |
| `JWT_SECRET` | `openssl rand -hex 32` (64-character output; identical in both API containers) |
| `API_DOMAIN` | Public domain for Caddy / TLS |
| `CORS_ORIGINS` | Allowed browser origins |
| `PUBLIC_APP_URL` | Base URL embedded in QR codes |
| `QR_SERVICE_URL` | Public URL of the QR service |
| `MAX_UPLOAD_BYTES` | Default 5 MB |
| `COOKIE_SECURE` | Must be `true` in production; enforced by the production Compose override |
| `VITE_API_BASE_URL` | Build-time; leave empty for same origin |
