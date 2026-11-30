# 05 – Database (PostgreSQL 16)

[← Index](README.md)

Schema file: `database/schema.sql` (idempotent; auto-applied by the Postgres container on first start, or by `setup_ubuntu_db.sh` on bare metal). `enterprise.sql` only ensures the `pgcrypto` extension; `reset_testing_data.sql` is for test resets only (never run in production).

```mermaid
erDiagram
    app_users ||--o| shops : owns
    shops ||--o| shop_verifications : has
    shops ||--o{ reviews : receives
    shops ||--o{ inventory_items : stocks
    shops ||--o{ orders : takes
    orders ||--o{ order_events : logs
    app_users ||--o{ reviews : writes
    app_users ||--o{ uploaded_images : uploads
    app_users ||--o{ role_audit_log : "actor / subject"
    app_users ||--o{ audit_logs : actor
```

| Table | Purpose / key columns |
|---|---|
| `app_users` | `id` UUID, `username`, `email` (both unique, case-insensitive indexes), `password_hash` (Argon2id), `role` enum (`User/Owner/Dev`), `approval_status` enum (`pending/approved/declined`), `account_data` JSONB, `is_verified`, `token_version` (session revocation) |
| `shops` | One per owner (`owner_id` unique), `share_slug` unique, cover photo |
| `shop_verifications` | Offering types, social link, verification images, intro, status `Submitted/Approved/Rejected` |
| `role_audit_log` | Moderator actions on accounts |
| `uploaded_images` | Image metadata (user, url, mime, size, category) |
| `reviews` | Rating 1–5, comment, proof key, status `PENDING_VERIFICATION/APPROVED/REJECTED/ESCALATED`, `verified_purchase` |
| `audit_logs` | Generic audit trail with JSONB metadata |
| `inventory_items` | Stock per shop (`stock_number ≥ 0`) |
| `orders` / `order_events` | Orders and lifecycle events |

Indexes cover username/email lookups, role+status, shop lookups, review/order status, and audit queries.

> [!NOTE]
> `reviews`, `orders`, `order_events`, `inventory_items`, `uploaded_images`, `shop_verifications` and `audit_logs` are defined but **not yet read/written by the API**.

## Redis
DB 0: API rate limits. DB 1: QR service. AOF persistence; password required in production. Data is disposable.

## Backup and recovery
- Daily `pg_dump` (custom format), 14 daily + 8 weekly retention, copied off-server.
- Back up the `uploads` volume (rsync/restic) and `.env` (encrypted).
- Test a restore monthly.
- Postgres and uploads are the data that matters.

## Migrations
`schema.sql` runs only on an empty volume. For changes add numbered SQL files (`database/migrations/002_*.sql`) and apply with `psql`, or adopt Alembic.
