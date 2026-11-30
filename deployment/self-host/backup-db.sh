#!/usr/bin/env bash
set -euo pipefail
umask 077

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"
if [[ ! -f .env ]]; then
  printf '%s\n' "Missing .env; run setup-secrets.sh." >&2
  exit 1
fi
BACKUP_GPG_RECIPIENT="$(awk -F= '$1 == "BACKUP_GPG_RECIPIENT" { print substr($0, index($0, "=") + 1); exit }' .env)"
if [[ ! "$BACKUP_GPG_RECIPIENT" =~ ^[A-Fa-f0-9]{40,64}$ ]]; then
  printf '%s\n' "Run configure-backup-recipient.sh first." >&2
  exit 1
fi
BACKUP_DIR="${BACKUP_DIR:-/var/backups/tastyteasy}"
install -d -m 0700 "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUTPUT="$BACKUP_DIR/tastyteasy-$STAMP.dump.gpg"
TEMP_OUTPUT="$(mktemp "$BACKUP_DIR/.tastyteasy-$STAMP.XXXXXX")"
trap 'rm -f -- "$TEMP_OUTPUT"' EXIT

docker compose -f docker-compose.yml exec -T postgres \
  sh -ec 'PGPASSWORD="$POSTGRES_PASSWORD" pg_dump --host=127.0.0.1 --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" --format=custom' \
  | gpg --batch --trust-model always --recipient "$BACKUP_GPG_RECIPIENT" --encrypt --output "$TEMP_OUTPUT"

chmod 0600 "$TEMP_OUTPUT"
mv -- "$TEMP_OUTPUT" "$OUTPUT"
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'tastyteasy-*.dump.gpg' -mmin +43200 -delete
trap - EXIT
printf 'Encrypted database backup created: %s\n' "$OUTPUT"
