#!/usr/bin/env bash
# ==============================================================================
# TastyTeasy - Automated Ubuntu Server PostgreSQL Setup Script
# ==============================================================================
set -euo pipefail

DB_NAME="${DB_NAME:-tastyteasy}"
DB_USER="${DB_USER:-tastyteasy}"
DB_PASSWORD="${DB_PASSWORD:-$(openssl rand -hex 16 2>/dev/null || date +%s%N | sha256sum | head -c 24)}"
SCHEMA_FILE="$(dirname "$0")/schema.sql"

echo "=== Setting up PostgreSQL for TastyTeasy on Ubuntu ==="

# 1. Check if postgresql is installed
if ! command -v psql &> /dev/null; then
    echo "PostgreSQL not found. Installing postgresql and postgresql-contrib..."
    sudo apt update
    sudo apt install -y postgresql postgresql-contrib
    sudo systemctl enable --now postgresql
fi

# 2. Create Database & User
echo "Configuring database '$DB_NAME' and user '$DB_USER'..."
sudo -u postgres psql -tc "SELECT 1 FROM pg_roles WHERE rolname = '$DB_USER'" | grep -q 1 || \
    sudo -u postgres psql -c "CREATE USER $DB_USER WITH ENCRYPTED PASSWORD '$DB_PASSWORD';"

sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname = '$DB_NAME'" | grep -q 1 || \
    sudo -u postgres psql -c "CREATE DATABASE $DB_NAME OWNER $DB_USER;"

# Grant permissions
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE $DB_NAME TO $DB_USER;"

# 3. Apply Schema
echo "Applying schema from $SCHEMA_FILE..."
PGPASSWORD="$DB_PASSWORD" psql -h localhost -U "$DB_USER" -d "$DB_NAME" -f "$SCHEMA_FILE"

echo ""
echo "=== PostgreSQL Setup Complete! ==="
echo "Connection String: postgresql://$DB_USER:$DB_PASSWORD@localhost:5432/$DB_NAME"
echo "Add this to your .env on the server:"
echo "DATABASE_URL=postgresql://$DB_USER:$DB_PASSWORD@localhost:5432/$DB_NAME"
