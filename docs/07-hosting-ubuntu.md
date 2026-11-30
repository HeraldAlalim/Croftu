# 07 – Ubuntu Hosting Plan

[← Index](README.md)

**Strategy:** one Ubuntu 24.04 LTS VM, everything in Docker Compose behind Caddy (automatic Let's Encrypt). A single domain serves both the SPA and `/api`, so cookies stay same-origin. Start small and scale vertically; Postgres/Redis can move to managed services later.

For a home server that must expose no router or host ports, use the separate [Cloudflare Tunnel deployment profile](../deployment/self-host/README.md) instead of the root production Compose override described below.

## 1. Sizing
| Stage | Spec |
|---|---|
| Launch / pilot | 2 vCPU, 4 GB RAM, 40–80 GB SSD |
| Growth | 4 vCPU, 8 GB RAM, separate volume for uploads/DB |

## 2. Server preparation
```bash
# Base hardening
sudo apt update && sudo apt -y upgrade
sudo adduser deploy && sudo usermod -aG sudo deploy
# SSH keys only: set PasswordAuthentication no, PermitRootLogin no in /etc/ssh/sshd_config
sudo systemctl restart ssh

# Firewall - only SSH + web
sudo ufw default deny incoming && sudo ufw default allow outgoing
sudo ufw allow OpenSSH && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp
sudo ufw enable

# Brute-force protection + auto security updates
sudo apt -y install fail2ban unattended-upgrades

# Docker Engine + Compose v2 (>= 2.24 needed for the `!reset` tag in the prod file)
sudo apt -y install ca-certificates curl
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker deploy
```
Docker-published ports can bypass UFW. The base Compose file binds development API/QR ports to loopback only; the production override removes those ports and publishes only Caddy. Never publish 5432 or 6379.

## 3. DNS
Point an `A` record (and `AAAA` if IPv6) for `yourdomain.com` at the server before first start so Caddy can obtain a certificate.

## 4. Deploy
```bash
sudo mkdir -p /opt/tastyteasy && sudo chown deploy: /opt/tastyteasy
cd /opt/tastyteasy
git clone <repo-url> .
cp .env.server.example .env      # replace every placeholder; chmod 600 .env

# build the SPA (on the server, or build in CI and rsync dist/)
docker run --rm -v "$PWD":/app -w /app node:22-alpine sh -c "npm ci && npm run build"

# start the stack
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
curl -fsS https://yourdomain.com/healthz
```

For an existing PostgreSQL database, apply `database/migrations/002_session_registry.sql` and `database/migrations/003_secure_moderator_provisioning.sql` before deploying. The first adds the shared session registry and removes the insecure legacy moderator seed; the second removes moderator privileges from accounts created through the old unverified-email registration path and revokes their sessions. Review affected accounts and re-promote only trusted moderators after the migration. Keep `APP_ENV=production`; SQLite fallback is development-only and must not be enabled on the server.
The production Compose override enables secure cookies and removes API/QR database and Redis ports from the public host. Set `CORS_ORIGINS` to the exact HTTPS website origin and generate `JWT_SECRET` with `openssl rand -hex 32`; both API replicas must use the same value.

## Before public launch: upstream DDoS protection

The API and QR service enforce Redis-backed per-client rate limits, and Caddy applies request-size limits and timeouts. These are application safeguards; they cannot absorb a volumetric attack or traffic that saturates the server/network before reaching the application. Before accepting public traffic, put the site behind a provider with managed network and HTTP DDoS protection (for example, a CDN/WAF service), proxy the site's web traffic through it, and configure the server firewall to accept ports 80/443 only from that provider's published proxy ranges. Keep SSH restricted to a trusted address or VPN. Do not treat a DNS record pointing at a CDN, by itself, as origin protection; verify the origin cannot be reached directly. Provider setup, plan limits, and response procedures must be verified for the chosen host and provider.

To bootstrap the first moderator, register a normal account, verify the person out of band, then promote that exact account from a trusted PostgreSQL administrator session. Public registration cannot grant `Dev`:
```sql
UPDATE app_users
   SET role = 'Dev'::user_role,
       approval_status = 'approved'::account_approval_status,
       is_verified = true,
       token_version = token_version + 1,
       updated_at = now()
 WHERE lower(username) = lower('verified_username')
   AND account_data->>'deletedAt' IS NULL
RETURNING username, email;
```
Confirm the returned account is the intended moderator. Existing moderators can then create additional moderators through the protected dashboard.

## 5. Routing (single domain)
The included `Caddyfile` serves the SPA and proxies the API on `API_DOMAIN`. Set the DNS record, `API_DOMAIN`, `PUBLIC_APP_URL`, and `CORS_ORIGINS` to the real HTTPS website origin. Caddy uses `/readyz` to route only to API instances whose database and Redis are reachable:
Keep the included `Caddyfile` intact so its security headers, proxy timeouts, size cap, SPA routing, WebSocket handling, and QR routes remain enabled. The Compose configuration mounts `dist/` read-only.

## 6. Operations
| Concern | Plan |
|---|---|
| **Updates** | `git pull && docker compose ... up -d --build`; rebuild `dist/` when the frontend changes. Restart `api-1`, then `api-2` (Caddy health checks route around the restarting one). |
| **Logs** | `docker compose logs -f`; set `json-file` `max-size: 10m`, `max-file: 5` in Docker `daemon.json`. |
| **Monitoring** | UptimeRobot/Better Stack on `/healthz`; Caddy routes only to APIs passing `/readyz`. Optional Prometheus + node-exporter or netdata. Alert on disk > 80 %, RAM, cert expiry. |
| **Backups** | Cron 02:00: `docker compose exec -T postgres pg_dump -U tastyteasy -Fc tastyteasy > /backups/db-$(date +%F).dump`, plus rsync of the `uploads` volume off-site. |
| **Secrets** | `.env` mode 600, never committed; rotate `JWT_SECRET` (logs everyone out) and DB passwords periodically or after a leak. |
| **Migrations** | See [Database](05-database.md#migrations). |
| **Rollback** | Tag releases; `git checkout <tag>` and re-run compose; restore a DB dump if a migration was destructive. |

## 7. Alternative: bare metal / systemd
`database/setup_ubuntu_db.sh` installs PostgreSQL and applies the schema. Then install Redis, create a Python venv for `api_service`, run Uvicorn under `systemd` (two instances with `--proxy-headers`), and use Caddy or Nginx for TLS. Docker is recommended because the repo's prod config, health checks and hardening are built for it.

## 8. Scaling path
1. Vertical scale (more RAM/CPU).
2. Move Postgres to a managed instance or dedicated VM; move uploads to S3-compatible storage.
3. Move Connect state (queue/rooms) to Redis pub/sub so any replica can serve any user.
4. Add a CDN in front of static assets and uploads.
