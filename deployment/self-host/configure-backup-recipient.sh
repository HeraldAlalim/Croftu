#!/usr/bin/env bash
set -euo pipefail
umask 077

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"
if [[ ! -f .env ]]; then
  printf '%s\n' "Run setup-secrets.sh first." >&2
  exit 1
fi

read -r -p "Imported offline backup public-key fingerprint: " FINGERPRINT
FINGERPRINT="${FINGERPRINT// /}"
if [[ ! "$FINGERPRINT" =~ ^[A-Fa-f0-9]{40,64}$ ]]; then
  printf '%s\n' "Enter the full hexadecimal OpenPGP fingerprint." >&2
  exit 1
fi
if ! gpg --batch --with-colons --list-keys "$FINGERPRINT" | awk -F: '($1 == "pub" || $1 == "sub") && $12 ~ /e/ { found=1 } END { exit !found }'; then
  printf '%s\n' "No imported OpenPGP encryption key was found for that fingerprint." >&2
  exit 1
fi

if grep -q '^BACKUP_GPG_RECIPIENT=' .env; then
  sed -i "s/^BACKUP_GPG_RECIPIENT=.*/BACKUP_GPG_RECIPIENT=$FINGERPRINT/" .env
else
  printf 'BACKUP_GPG_RECIPIENT=%s\n' "$FINGERPRINT" >> .env
fi
chmod 600 .env
printf '%s\n' "Backup recipient configured in .env. Keep the matching private key offline and off this server."
