#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"
docker compose -f docker-compose.yml exec -T postgres \
  sh -ec 'psql --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" --command="SELECT purge_expired_request_audit_logs();"'
