#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd -- "$SCRIPT_DIR/../.." && pwd)"
cd "$SCRIPT_DIR"

if [[ ! -f .env ]]; then
  printf '%s\n' "Missing .env; run setup-secrets.sh and confirm it contains the existing database credentials." >&2
  exit 1
fi

printf '%s\n' "This applies migration 003, which demotes unverified legacy moderators and revokes their sessions."
printf '%s\n' "Take and verify a database backup, and review affected moderator accounts before continuing."
read -r -p "Type APPLY to apply migrations 002 through 005: " CONFIRM
if [[ "$CONFIRM" != "APPLY" ]]; then
  printf '%s\n' "Migration cancelled."
  exit 1
fi

docker compose -f docker-compose.yml up -d postgres
for migration in \
  002_session_registry.sql \
  003_secure_moderator_provisioning.sql \
  004_community_moderation_and_access_logs.sql \
  005_runtime_app_role.sql
do
  printf 'Applying %s\n' "$migration"
  docker compose -f docker-compose.yml exec -T postgres \
    sh -ec 'psql --set ON_ERROR_STOP=1 --username="$POSTGRES_USER" --dbname="$POSTGRES_DB"' \
    < "$REPO_ROOT/database/migrations/$migration"
done
printf '%s\n' "Migrations applied. Verify moderator access and API health before reopening traffic."
