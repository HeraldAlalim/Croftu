#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  printf '%s\n' "Run this script with sudo: sudo ./setup-host.sh" >&2
  exit 1
fi

DEFAULT_SSH_CIDR="192.168.1.0/24"
read -r -p "Trusted LAN CIDR for SSH [${DEFAULT_SSH_CIDR}]: " SSH_CIDR
SSH_CIDR="${SSH_CIDR:-$DEFAULT_SSH_CIDR}"
if ! python3 - "$SSH_CIDR" <<'PY'
import ipaddress
import sys

try:
    ipaddress.ip_network(sys.argv[1], strict=False)
except ValueError:
    raise SystemExit(1)
PY
then
  printf '%s\n' "Invalid network CIDR: $SSH_CIDR" >&2
  exit 1
fi

if [[ -n "${SSH_CONNECTION:-}" ]]; then
  SSH_SOURCE="${SSH_CONNECTION%% *}"
  if ! python3 - "$SSH_CIDR" "$SSH_SOURCE" <<'PY'
import ipaddress
import sys

try:
    raise SystemExit(0 if ipaddress.ip_address(sys.argv[2]) in ipaddress.ip_network(sys.argv[1], strict=False) else 1)
except ValueError:
    raise SystemExit(1)
PY
  then
    printf 'Current SSH source %s is outside %s; refusing to change firewall rules.\n' "$SSH_SOURCE" "$SSH_CIDR" >&2
    exit 1
  fi
fi

apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y ufw fail2ban python3

if command -v ufw >/dev/null 2>&1; then
  printf '\n%s\n' "Current UFW rules:"
  ufw status numbered
  printf '%s\n' "The next step resets all existing UFW rules and replaces them with LAN-only SSH plus explicit HTTP/HTTPS denies."
  read -r -p "Type REPLACE to continue: " CONFIRM_RESET
  if [[ "$CONFIRM_RESET" != "REPLACE" ]]; then
    printf '%s\n' "Firewall configuration cancelled; existing rules were not changed."
    exit 1
  fi
  ufw --force reset
  ufw default deny incoming
  ufw default allow outgoing
  ufw allow from "$SSH_CIDR" to any port 22 proto tcp comment "LAN SSH only"
  ufw deny 80/tcp comment "No direct public HTTP"
  ufw deny 443/tcp comment "No direct public HTTPS"
  ufw logging low
  ufw --force enable
fi

install -d -m 0755 /etc/fail2ban/jail.d
cat > /etc/fail2ban/jail.d/tastyteasy-sshd.local <<'EOF'
[sshd]
enabled = true
backend = systemd
banaction = ufw
maxretry = 5
findtime = 10m
bantime = 1h
EOF
systemctl enable --now fail2ban
systemctl restart fail2ban

printf '\n%s\n' "Host firewall configured. Confirm the SSH rule before closing this session:"
ufw status verbose
fail2ban-client status sshd
printf '%s\n' "No Docker service should publish host ports. Do not configure router port forwarding."
