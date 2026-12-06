"""Database connections for PostgreSQL and explicitly enabled local development."""

import json
import logging
import os
import re
import sqlite3
import uuid
from pathlib import Path
from typing import List, Optional

from psycopg.types.json import Jsonb

logger = logging.getLogger("db_adapter")

SQLITE_PATH = Path(
    "/tmp/local_dev.sqlite" if os.getenv("VERCEL", "").strip() == "1" else "database/local_dev.sqlite"
)


class SQLiteRowWrapper(dict):
    """Dict-like row wrapper matching psycopg dict_row behavior."""
    def __init__(self, data: dict):
        super().__init__(data)
        for column, fallback in (
            ("account_data", {}),
            ("metadata", {}),
            ("moderation_flags", []),
        ):
            if column in self and isinstance(self[column], str):
                try:
                    self[column] = json.loads(self[column])
                except json.JSONDecodeError:
                    self[column] = fallback


class SQLiteCursorWrapper:
    def __init__(self, cursor: sqlite3.Cursor):
        self._cursor = cursor

    def fetchone(self) -> Optional[dict]:
        row = self._cursor.fetchone()
        if row is None:
            return None
        cols = [col[0] for col in self._cursor.description]
        return SQLiteRowWrapper(dict(zip(cols, row)))

    def fetchall(self) -> List[dict]:
        rows = self._cursor.fetchall()
        if not rows:
            return []
        cols = [col[0] for col in self._cursor.description]
        return [SQLiteRowWrapper(dict(zip(cols, r))) for r in rows]

    def __iter__(self):
        for row in self.fetchall():
            yield row

    @property
    def rowcount(self) -> int:
        return self._cursor.rowcount


class SQLiteConnectionWrapper:
    def __init__(self, raw_conn: sqlite3.Connection):
        self._conn = raw_conn
        self._conn.create_function("jsonb_concat", 2, _sqlite_jsonb_concat)

    def execute(self, sql: str, params: tuple = ()) -> SQLiteCursorWrapper:
        # 1. Strip PostgreSQL type casts (e.g., ::user_role, ::account_approval_status, ::text)
        cleaned_sql = re.sub(r'::[a-zA-Z0-9_]+', '', sql)
        # 2. Translate PostgreSQL's current-time function for SQLite
        cleaned_sql = re.sub(r'\bnow\(\)', 'CURRENT_TIMESTAMP', cleaned_sql, flags=re.IGNORECASE)
        # PostgreSQL-only row locks are unnecessary for single-process local SQLite.
        cleaned_sql = re.sub(r'\s+FOR\s+UPDATE\b', '', cleaned_sql, flags=re.IGNORECASE)
        # 3. Preserve PostgreSQL's shallow JSONB object merge semantics.
        cleaned_sql = re.sub(
            r'\baccount_data\s*\|\|\s*%s',
            'jsonb_concat(account_data, %s)',
            cleaned_sql,
        )
        # 4. Replace %s placeholder with ? for SQLite
        cleaned_sql = cleaned_sql.replace('%s', '?')
        # 5. Serialize dict/Jsonb parameters to JSON strings
        clean_params = []
        for p in params:
            if isinstance(p, Jsonb):
                clean_params.append(json.dumps(p.obj))
            elif isinstance(p, dict):
                clean_params.append(json.dumps(p))
            elif callable(getattr(p, 'dumps', None)):
                clean_params.append(p.dumps())
            elif isinstance(p, uuid.UUID):
                clean_params.append(str(p))
            else:
                clean_params.append(p)

        cursor = self._conn.cursor()
        cursor.execute(cleaned_sql, tuple(clean_params))
        return SQLiteCursorWrapper(cursor)

    def commit(self):
        self._conn.commit()

    def rollback(self):
        self._conn.rollback()

    def close(self):
        self._conn.close()

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        try:
            if exc_type:
                self.rollback()
            else:
                self.commit()
        finally:
            self.close()


def _sqlite_jsonb_concat(left: str, right: str) -> str:
    left_value = json.loads(left) if isinstance(left, str) else left
    right_value = json.loads(right) if isinstance(right, str) else right
    if isinstance(left_value, dict) and isinstance(right_value, dict):
        return json.dumps({**left_value, **right_value})
    left_items = left_value if isinstance(left_value, list) else [left_value]
    right_items = right_value if isinstance(right_value, list) else [right_value]
    return json.dumps([*left_items, *right_items])


def init_sqlite_db(path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path))
    cur = conn.cursor()

    cur.execute("""
    CREATE TABLE IF NOT EXISTS app_users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        display_name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'User',
        account_status TEXT NOT NULL DEFAULT 'active'
            CHECK (account_status IN ('active', 'suspended', 'banned', 'deleted')),
        approval_status TEXT NOT NULL DEFAULT 'pending',
        account_data TEXT NOT NULL DEFAULT '{}',
        profile_photo_url TEXT,
        is_verified INTEGER NOT NULL DEFAULT 0,
        token_version INTEGER NOT NULL DEFAULT 1,
        totp_enabled INTEGER NOT NULL DEFAULT 0,
        totp_secret_enc TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    """)
    user_columns = {row[1] for row in cur.execute("PRAGMA table_info(app_users)").fetchall()}
    if "account_status" not in user_columns:
        cur.execute(
            """ALTER TABLE app_users ADD COLUMN account_status TEXT NOT NULL DEFAULT 'active'
               CHECK (account_status IN ('active', 'suspended', 'banned', 'deleted'))"""
        )
    if "totp_enabled" not in user_columns:
        cur.execute("ALTER TABLE app_users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0")
    if "totp_secret_enc" not in user_columns:
        cur.execute("ALTER TABLE app_users ADD COLUMN totp_secret_enc TEXT")

    cur.execute("""
    CREATE TABLE IF NOT EXISTS uploaded_images (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        image_url TEXT NOT NULL,
        filename TEXT NOT NULL,
        mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
        size_bytes INTEGER NOT NULL DEFAULT 0,
        category TEXT NOT NULL DEFAULT 'general',
        is_private INTEGER NOT NULL DEFAULT 0,
        storage_key TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS data_deletion_requests (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        requested_at INTEGER NOT NULL,
        scheduled_for INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS shops (
        id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        cover_photo_url TEXT,
        share_slug TEXT NOT NULL UNIQUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS shop_verifications (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL UNIQUE,
        offering_types TEXT NOT NULL DEFAULT '[]',
        social_media_link TEXT NOT NULL DEFAULT '',
        verification_images TEXT NOT NULL DEFAULT '[]',
        business_intro TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'Submitted',
        submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        reviewed_at TIMESTAMP
    );
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS role_audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        actor_id TEXT NOT NULL,
        subject_id TEXT NOT NULL,
        action TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS reviews (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        reviewer_id TEXT NOT NULL,
        order_id TEXT,
        rating INTEGER NOT NULL,
        comment TEXT NOT NULL DEFAULT '',
        proof_object_key TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'PENDING_VERIFICATION',
        verified_purchase INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        approved_at TIMESTAMP
    );
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS app_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL,
        last_seen_at INTEGER NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        revoked_at INTEGER
    );
    """)
    cur.execute("""
    CREATE TABLE IF NOT EXISTS community_posts (
        id TEXT PRIMARY KEY,
        author_id TEXT NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
        content_type TEXT NOT NULL CHECK (content_type IN ('post', 'food', 'product', 'service')),
        title TEXT NOT NULL,
        body TEXT NOT NULL DEFAULT '',
        metadata TEXT NOT NULL DEFAULT '{}',
        status TEXT NOT NULL DEFAULT 'pending'
            CHECK (status IN ('pending', 'approved', 'rejected', 'removed')),
        moderation_flags TEXT NOT NULL DEFAULT '[]',
        moderated_by TEXT,
        moderated_at TIMESTAMP,
        moderation_reason TEXT NOT NULL DEFAULT '',
        deleted_by TEXT,
        deleted_at TIMESTAMP,
        removal_reason TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    """)
    cur.execute("""
    CREATE TABLE IF NOT EXISTS moderation_audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        actor_id TEXT NOT NULL,
        target_type TEXT NOT NULL CHECK (target_type IN ('account', 'community_post')),
        target_id TEXT NOT NULL,
        action TEXT NOT NULL,
        reason TEXT NOT NULL DEFAULT '',
        metadata TEXT NOT NULL DEFAULT '{}',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    """)
    cur.execute("""
    CREATE TABLE IF NOT EXISTS request_audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        client_ip TEXT NOT NULL,
        http_method TEXT NOT NULL,
        route_template TEXT NOT NULL DEFAULT '',
        user_agent TEXT NOT NULL DEFAULT '',
        http_status INTEGER,
        occurred_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    """)
    cur.execute("""
    CREATE INDEX IF NOT EXISTS idx_app_sessions_user_expiry
        ON app_sessions (user_id, expires_at, revoked_at);
    """)
    cur.execute("""
    CREATE INDEX IF NOT EXISTS idx_app_sessions_recent
        ON app_sessions (last_seen_at, expires_at);
    """)

    conn.commit()
    conn.close()

def get_resilient_db_connection():
    """Connect to PostgreSQL; SQLite is available only in explicit development mode."""
    database_url = os.getenv("DATABASE_URL")
    try:
        import psycopg
        from psycopg.rows import dict_row

        if database_url:
            return psycopg.connect(database_url, row_factory=dict_row, connect_timeout=2)

        parameters = {
            "host": os.getenv("PGHOST", "localhost"),
            "dbname": os.getenv("PGDATABASE", "tastyteasy"),
            "user": os.getenv("PGUSER", "tastyteasy"),
            "port": int(os.getenv("PGPORT", "5432")),
            "connect_timeout": 2,
        }
        password = os.getenv("PGPASSWORD") or os.getenv("POSTGRES_PASSWORD")
        if password:
            parameters["password"] = password
        return psycopg.connect(**parameters, row_factory=dict_row)
    except Exception as error:
        app_env = os.getenv("APP_ENV", "").strip().lower()
        is_vercel_preview = os.getenv("VERCEL", "").strip() == "1" and app_env != "production" and not database_url
        if app_env != "development" and not is_vercel_preview:
            raise RuntimeError(
                "PostgreSQL is unavailable; SQLite fallback is disabled outside APP_ENV=development."
            ) from error

        logger.warning("PostgreSQL unavailable; using the explicitly enabled development SQLite database.")
        init_sqlite_db(SQLITE_PATH)
        conn = sqlite3.connect(str(SQLITE_PATH), timeout=10)
        return SQLiteConnectionWrapper(conn)


def seed_demo_accounts(conn) -> None:
    """Seed demo accounts idempotently when SEED_DEMO_ACCOUNTS=true."""
    if os.getenv("SEED_DEMO_ACCOUNTS", "").strip().lower() != "true":
        return

    if __package__:
        from api_service.auth_core import hash_password
    else:
        from auth_core import hash_password

    demo_accounts = [
        (
            "demo_user",
            "demo_user@local.tastyteasy",
            "UserPass!2026",
            "Demo User",
            "User",
            "approved",
            {"name": "Demo User", "username": "demo_user"},
        ),
        (
            "demo_owner",
            "demo_owner@local.tastyteasy",
            "OwnerPass!2026",
            "Demo Shop Owner",
            "Owner",
            "approved",
            {
                "name": "Demo Shop Owner",
                "username": "demo_owner",
                "shop": {
                    "name": "Demo Shop",
                    "offerings": [
                        {
                            "id": "demo-item-1",
                            "name": "Adobo Rice Bowl",
                            "title": "Adobo Rice Bowl",
                            "category": "Food",
                            "subcategory": "Lunch",
                            "type": "Food",
                            "price": 180,
                            "active": True,
                        },
                        {
                            "id": "demo-item-2",
                            "name": "Handcrafted Tote Bag",
                            "title": "Handcrafted Tote Bag",
                            "category": "Product",
                            "subcategory": "Bags",
                            "type": "Product",
                            "price": 350,
                            "active": True,
                        },
                    ],
                },
            },
        ),
        (
            "demo_dev",
            "demo_dev@local.tastyteasy",
            "DevPass!2026",
            "Demo Moderator",
            "Dev",
            "approved",
            {"name": "Demo Moderator", "username": "demo_dev"},
        ),
    ]

    for username, email, password, display_name, role, approval_status, account_data in demo_accounts:
        existing = conn.execute(
            "SELECT id, account_data FROM app_users WHERE lower(username) = lower(%s) OR lower(email) = lower(%s)",
            (username, email),
        ).fetchone()
        if existing:
            if username == "demo_owner":
                existing_data = existing[1] if isinstance(existing, tuple) else existing.get("account_data")
                existing_offerings = (existing_data or {}).get("shop", {}).get("offerings") if isinstance(existing_data, dict) else None
                if isinstance(existing_offerings, list) and any(not isinstance(o, dict) for o in existing_offerings):
                    conn.execute(
                        "UPDATE app_users SET account_data = %s WHERE id = %s",
                        (Jsonb(account_data), existing[0] if isinstance(existing, tuple) else existing["id"]),
                    )
            continue
        user_id = uuid.uuid4()
        pwd_hash = hash_password(password)
        conn.execute(
            """INSERT INTO app_users
                   (id, username, email, password_hash, display_name, role, approval_status, account_data, is_verified)
               VALUES (%s, %s, %s, %s, %s, %s::user_role, %s::account_approval_status, %s, true)""",
            (user_id, username, email, pwd_hash, display_name, role, approval_status, Jsonb(account_data)),
        )
        if role == "Owner":
            conn.execute(
                """INSERT INTO shops (id, owner_id, name, share_slug)
                   VALUES (%s, %s, %s, %s)
                   ON CONFLICT (owner_id) DO NOTHING""",
                (uuid.uuid4(), user_id, "Demo Shop", username),
            )
    logger.info("Demo accounts checked/seeded.")


def init_postgres_schema() -> None:
    """Idempotently initialize PostgreSQL tables and migrations when DATABASE_URL is configured."""
    database_url = os.getenv("DATABASE_URL", "").strip()
    if not database_url:
        return
    import psycopg

    db_dir = Path(__file__).resolve().parent.parent / "database"
    sql_files = [
        db_dir / "schema.sql",
        db_dir / "migrations" / "004_community_moderation_and_access_logs.sql",
    ]
    with psycopg.connect(database_url, autocommit=True, connect_timeout=10) as conn:
        for sql_file in sql_files:
            if sql_file.is_file():
                conn.execute(sql_file.read_text(encoding="utf-8"))
        seed_demo_accounts(conn)
    logger.info("PostgreSQL schema initialized.")
