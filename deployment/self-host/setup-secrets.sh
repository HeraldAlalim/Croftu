#!/usr/bin/env bash
set -euo pipefail
umask 077

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if [[ -e .env || -L .env ]]; then
  printf '%s\n' "Refusing to overwrite existing $SCRIPT_DIR/.env. Back it up and remove it intentionally before rerunning."
  exit 1
fi
if ! command -v openssl >/dev/null 2>&1; then
  printf '%s\n' "openssl is required to generate application secrets." >&2
  exit 1
fi

read -r -p "Public app hostname (for example, app.example.com): " APP_DOMAIN
if [[ ! "$APP_DOMAIN" =~ ^([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$ ]]; then
  printf '%s\n' "Enter a valid hostname without scheme, path, port, or wildcard." >&2
  exit 1
fi

read -r -s -p "Cloudflare Tunnel token (input hidden): " TUNNEL_TOKEN
printf '\n'
if [[ -z "$TUNNEL_TOKEN" || "$TUNNEL_TOKEN" == *$'\n'* ]]; then
  printf '%s\n' "A non-empty tunnel token is required." >&2
  exit 1
fi

POSTGRES_PASSWORD="$(openssl rand -hex 32)"
POSTGRES_APP_PASSWORD="$(openssl rand -hex 32)"
REDIS_PASSWORD="$(openssl rand -hex 32)"
JWT_SECRET="$(openssl rand -hex 32)"

{
  printf 'APP_DOMAIN=%s\n' "$APP_DOMAIN"
  printf "TUNNEL_TOKEN='%s'\n" "$TUNNEL_TOKEN"
  printf 'POSTGRES_DB=tastyteasy\n'
  printf 'POSTGRES_USER=tastyteasy\n'
  printf 'POSTGRES_PASSWORD=%s\n' "$POSTGRES_PASSWORD"
  printf 'POSTGRES_APP_USER=tastyteasy_app\n'
  printf 'POSTGRES_APP_PASSWORD=%s\n' "$POSTGRES_APP_PASSWORD"
  printf 'REDIS_PASSWORD=%s\n' "$REDIS_PASSWORD"
  printf 'JWT_SECRET=%s\n' "$JWT_SECRET"
  printf 'GENERAL_API_RATE_LIMIT=60\n'
  printf 'MAX_UPLOAD_BYTES=5242880\n'
  printf 'MODERATION_KEYWORDS=scam,fraud,doxx,threat\n'
  printf 'REQUEST_AUDIT_LOGGING=false\n'
} > .env
chmod 600 .env
unset TUNNEL_TOKEN POSTGRES_PASSWORD POSTGRES_APP_PASSWORD REDIS_PASSWORD JWT_SECRET

printf 'Created %s/.env with mode 600 and generated unique database, Redis, and JWT secrets.\n' "$SCRIPT_DIR"
printf '%s\n' "Back up .env in an encrypted offline secret store. Never commit or paste it into chat."
