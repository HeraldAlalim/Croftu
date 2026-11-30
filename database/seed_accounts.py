"""Create one explicitly requested, non-privileged local development account."""
import os
import re
import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from api_service.auth_core import hash_password, password_problem

def get_connection():
    database_url = os.getenv("DATABASE_URL")
    if database_url:
        return psycopg.connect(database_url, row_factory=dict_row)
    
    return psycopg.connect(
        host=os.getenv("PGHOST", "postgres"),
        dbname=os.getenv("PGDATABASE", "tastyteasy"),
        user=os.getenv("PGUSER", "tastyteasy"),
        password=os.getenv("PGPASSWORD") or os.getenv("POSTGRES_PASSWORD"),
        port=int(os.getenv("PGPORT", "5432")),
        row_factory=dict_row
    )

def seed():
    if os.getenv("APP_ENV", "").strip().lower() != "development":
        raise RuntimeError("Account seeding is permitted only when APP_ENV=development.")
    if os.getenv("DEV_SEED_ACCOUNTS", "").strip().lower() != "true":
        raise RuntimeError("Set DEV_SEED_ACCOUNTS=true to explicitly enable local account seeding.")

    username = os.getenv("DEV_SEED_USERNAME", "").strip().lower()
    email = os.getenv("DEV_SEED_EMAIL", "").strip().casefold()
    password = os.getenv("DEV_SEED_PASSWORD", "")
    display_name = os.getenv("DEV_SEED_NAME", username).strip()
    if not re.fullmatch(r"[a-z0-9][a-z0-9._-]{1,78}[a-z0-9]", username):
        raise ValueError("DEV_SEED_USERNAME must be a valid 3–80 character username.")
    if not email or "@" not in email or not password:
        raise ValueError("Set DEV_SEED_EMAIL and DEV_SEED_PASSWORD for the development account.")
    problem = password_problem(password, username)
    if problem:
        raise ValueError(problem)

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """INSERT INTO app_users
                       (username, email, password_hash, display_name, role, approval_status, account_data)
                   VALUES (%s, %s, %s, %s, 'User', 'approved', %s)
                   ON CONFLICT DO NOTHING
                   RETURNING id""",
                (username, email, hash_password(password), display_name, Jsonb({"name": display_name, "username": username})),
            )
            if not cur.fetchone():
                raise RuntimeError("The development username or email is already in use.")
        conn.commit()
    print(f"Created non-privileged development account {username} ({email}).")

if __name__ == "__main__":
    seed()
