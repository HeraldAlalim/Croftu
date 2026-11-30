# Private-network self-host deployment

This is an **additional deployment profile**. It does not replace the root development or existing production Compose files. It runs the current React build, FastAPI account API, QR service, PostgreSQL, Redis, Caddy, and `cloudflared` without publishing any container ports to the Ubuntu host.

## Important architecture limits

- The current account system still requires usernames and email addresses. Community submissions are tied to that account's UUID; this package does **not** make the existing login system anonymous or remove existing email data.
- New `/api/community/posts` endpoints enforce pending-first moderation in PostgreSQL. Existing frontend posts/listings still use browser storage until the frontend is migrated to these API endpoints. Do not treat this API addition as moderation coverage for localStorage content.
- Account deletion/suspension is a reversible status field, while post takedowns are soft-deletes. Moderation actions are audited.
- Raw request IP and user-agent logging is disabled by default. If enabled, it stores sensitive data for a maximum of 30 days; that is a configurable technical retention period, **not a determination of what the law requires**. Get qualified local legal/privacy advice before enabling it or describing it as legal compliance.
- Cloudflare Tunnel removes inbound router/host port forwarding; it does not make a public hostname private. Public hostnames remain publicly reachable through Cloudflare unless an Access policy blocks them. Configure Cloudflare WAF/rate controls and Zero Trust Access for administrative routes as appropriate.
- Rate limits mitigate abusive request volume at the app. They cannot guarantee immunity from DDoS or outages.

## 1. Prepare the Ubuntu host

Install the repository at `/opt/tastyteasy` on the Ubuntu server and use a local console or an SSH connection from the trusted LAN. Before running the firewall script, confirm the server's actual LAN subnet; the prompt defaults to `192.168.1.0/24` only as an example:

```bash
cd deployment/self-host
sudo bash setup-host.sh
```

The script restricts TCP/22 to the selected LAN CIDR, denies inbound TCP/80 and TCP/443, enables UFW, and enables Fail2ban for SSH. It refuses to change the firewall if the current SSH source is outside the selected CIDR. Keep the current session open while verifying SSH from a second LAN session. Do not add router port forwards.

Install Docker Engine and the Docker Compose v2 plugin using Ubuntu's current official Docker installation instructions. The deployment uses Docker Compose and host `npm`/Node only to build the static frontend.

## 2. Create a Cloudflare Tunnel and local secrets

In Cloudflare Zero Trust, create a remotely managed tunnel and configure a public hostname for the app. Set the tunnel origin service to:

```text
http://caddy:8080
```

The tunnel container and Caddy share the internal `frontend-net`; `cloudflared` alone also joins `tunnel-egress` for its outbound connection. Do not configure a local `cloudflared` ingress file pointing to `localhost`; `localhost` inside the tunnel container is not Caddy.

From `deployment/self-host`, create the private environment file:

```bash
bash setup-secrets.sh
```

Enter the exact public app hostname and tunnel token when prompted. Token entry is hidden. The script generates fresh PostgreSQL, Redis, and JWT secrets and writes `.env` with mode `0600`. The generated file is git-ignored. Back it up in an encrypted secret store; never commit, print, or paste it into chat.

In Cloudflare, confirm the tunnel is healthy and the hostname points to the tunnel. Enable the Cloudflare security controls available on your plan. Use Cloudflare Access policies for moderator/admin-only areas where feasible; a Tunnel alone does not make a public hostname private.

## 3. Build and deploy

Build the frontend from the repository root, then validate and start this isolated Compose project:

```bash
cd ../..
npm ci
npm run build
cd deployment/self-host
docker compose -f docker-compose.yml config --quiet
docker compose -f docker-compose.yml up -d --build
docker compose -f docker-compose.yml ps
```

No `ports:` are configured. PostgreSQL and Redis are attached only to `db-net`, which is marked `internal: true`. The frontend and backend networks are also internal; only `cloudflared` has a separate outbound network. Caddy is unprivileged on container port 8080. The container resource ceilings are per service and can be adjusted for available RAM/CPU.

### Existing PostgreSQL data

For an empty data volume, the Postgres entrypoint applies the schema and migrations `002` through `005` once on initial database creation. The API connects as the limited `tastyteasy_app` role; the separate `tastyteasy` database owner credentials are not passed to the API container. The runtime role cannot update/delete moderation or request audit entries.

For an existing database/volume, init scripts do not run again. First take and verify a backup. Apply the missing migrations in order using an administrator connection:

1. `database/migrations/002_session_registry.sql`
2. `database/migrations/003_secure_moderator_provisioning.sql`
3. `database/migrations/004_community_moderation_and_access_logs.sql`
4. `database/migrations/005_runtime_app_role.sql`

Migration `003` intentionally demotes unverified legacy moderator accounts and revokes their sessions. Review trusted moderators and the migration's result before applying it; only re-promote people whose identities you have verified. Do not delete or recreate a database volume to force migration execution.

For a database already managed by this self-host profile, `bash migrate-existing-db.sh` can apply the four migrations after an explicit confirmation. Ensure `.env` contains the credentials for that existing database; newly generated credentials do not change passwords inside an already initialized data volume.

The `cloudflared` and Caddy health checks should report healthy after the tunnel is connected and the API/database are ready. Verify externally:

```bash
curl -fsS "https://$(grep '^APP_DOMAIN=' .env | cut -d= -f2)/healthz"
```

Confirm the server/router has no 80/443 port forwarding and that the server's public IP cannot connect directly to ports 80, 443, 5432, or 6379. Test authentication, moderation, backup, and restore before launch.

## 4. Backend API and moderation

The migration adds `community_posts`, `moderation_audit_logs`, `request_audit_logs`, and `app_users.account_status`. The API adds:

- `POST /api/community/posts`: authenticated submissions are always created with `status=pending`.
- `GET /api/community/posts`: public callers see only approved, non-deleted content; creators can also see their own submissions; moderators can review the queue.
- `GET /api/community/posts/{uuid}`: pending/rejected/removed posts return 404 to anyone except the author or moderator.
- `PATCH /api/moderation/community/posts/{uuid}`: moderator approval/rejection; rejection requires a reason.
- `DELETE /api/community/posts/{uuid}`: owner soft-takedown with audit reason.
- `PATCH /api/moderation/accounts/{uuid}/status`: moderator account activation/suspension/ban/deletion. Disabling an account revokes all sessions. Moderator accounts cannot be changed through this endpoint.

Keyword matching is a **triage flag**, not a comprehensive profanity or safety filter. Configure the comma-separated `MODERATION_KEYWORDS` in `.env` for the site's language and review policy. All submitted content remains pending until an authorized moderator approves it; the keyword list does not decide publication.

The current React client is not yet migrated to these endpoints. That migration is necessary before these protections cover its actual community posts and listings.

## 5. Request audit data and legal/privacy review

The schema can store IP address, HTTP method, route template, user agent, response status, and timestamp without an account foreign key. Logging is deliberately disabled by default to minimize personal-data collection.

Only after a privacy/legal review, enable it in the generated `.env`:

```text
REQUEST_AUDIT_LOGGING=true
```

Then recreate the API container. Do not log request bodies, query strings, passwords, cookies, or authorization headers. The request logging middleware uses the trusted client address forwarded through Caddy and skips `/healthz` and `/readyz`.

Schedule retention cleanup daily:

```cron
25 3 * * * cd /opt/tastyteasy/deployment/self-host && /bin/bash purge-request-logs.sh
```

The SQL function deletes records older than 30 days. Confirm retention period, lawful basis, notice, access controls, disclosure and incident procedures with qualified local counsel. Keeping request logs does not itself establish compliance with a cybercrime, privacy, consumer, or other law.

## 6. Encrypted backups

Use an OpenPGP key whose private key is generated and retained **off this server**. On a trusted administrator workstation:

```bash
gpg --quick-generate-key "TastyTeasy Offline Backup Recovery" ed25519 cert 0
BACKUP_FINGERPRINT="$(gpg --with-colons --list-keys 'TastyTeasy Offline Backup Recovery' | awk -F: '$1 == "fpr" { print $10; exit }')"
test -n "$BACKUP_FINGERPRINT"
gpg --quick-add-key "$BACKUP_FINGERPRINT" cv25519 encr 0
gpg --armor --export "$BACKUP_FINGERPRINT" > tastyteasy-backup-public.asc
```

Keep the private key and revocation certificate on encrypted offline media. Copy only the public-key file to the server, import it, then configure its fingerprint:

```bash
gpg --import tastyteasy-backup-public.asc
cd /opt/tastyteasy/deployment/self-host
bash configure-backup-recipient.sh
```

Create a root-only backup directory and test one backup:

```bash
sudo install -d -m 0700 -o root -g root /var/backups/tastyteasy
sudo /bin/bash /opt/tastyteasy/deployment/self-host/backup-db.sh
```

The script streams `pg_dump` directly into GPG public-key encryption, writes only the encrypted archive, and deletes encrypted archives older than 30 days. No plaintext dump is written to disk. Use a root cron entry for daily backups:

```cron
0 2 * * * /bin/bash /opt/tastyteasy/deployment/self-host/backup-db.sh >> /var/log/tastyteasy-backup.log 2>&1
```

Copy encrypted backups off the server and test restoration periodically using an isolated database. Back up the uploads volume separately; the database archive does not contain uploaded media. An off-host backup is not useful until restore has been tested.

## 7. Incident response

For suspected account compromise, leaked credentials, malware, or abusive traffic:

1. From Cloudflare Zero Trust, disable or rotate the affected tunnel token and apply an Access block/maintenance rule if needed. The tunnel is outbound-only; do not open router ports during the incident.
2. Preserve host, Docker, Cloudflare, and database logs under restricted access. Do not delete volumes or rebuild over evidence before taking a safe snapshot.
3. Isolate the host from LAN access if malware is suspected. Rotate the JWT secret, PostgreSQL password, Redis password, Cloudflare tunnel token, and any affected moderator credentials from a trusted clean device; changing JWT secrets invalidates sessions.
4. Restore to an isolated host/database from a verified encrypted backup and verify the application before routing the public hostname back to it. Test that the matching GPG private key remains available offline.
5. Document timestamps, systems, decisions, and affected data. Obtain qualified security and legal/privacy advice to determine notification and reporting duties; this checklist does not determine legal deadlines.

## 8. Operational checklist

- Keep `.env`, the Cloudflare token, DB credentials, JWT secret, and backup private key out of Git and logs; rotate exposed credentials immediately.
- Review container image updates and digests, rebuild promptly for security updates, and inspect `docker compose ps`/logs.
- Alert on host disk, memory, CPU, tunnel health, backup failures, and certificate/hostname health. Cloudflare Tunnel terminates public TLS at Cloudflare; Caddy speaks HTTP only on the private Docker network.
- Apply database migrations deliberately and back up before them.
- This repository does not implement all account deletion/data-subject workflows, a comprehensive privacy notice/consent mechanism, or legal incident response. Obtain legal advice appropriate to the operator's location and audience.
