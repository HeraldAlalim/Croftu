"""TastyTeasy - Emergency Account Password Recovery Tool.
Allows resetting a lost password for any User, Shop Owner, or Moderator
WITHOUT deleting or modifying any other account, shop, or order data.
Supports PostgreSQL and local SQLite development database.
"""
import os
import sys
import getpass
from pathlib import Path
from argon2 import PasswordHasher

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

hasher = PasswordHasher()

def get_connection():
    database_url = os.getenv("DATABASE_URL")
    password = os.getenv("PGPASSWORD") or os.getenv("POSTGRES_PASSWORD")
    if database_url or password:
        try:
            import psycopg
            from psycopg.rows import dict_row
            if database_url:
                return "postgres", psycopg.connect(database_url, row_factory=dict_row)
            return "postgres", psycopg.connect(
                host=os.getenv("PGHOST", "localhost"),
                dbname=os.getenv("PGDATABASE", "tastyteasy"),
                user=os.getenv("PGUSER", "tastyteasy"),
                password=password,
                port=int(os.getenv("PGPORT", "5432")),
                row_factory=dict_row
            )
        except Exception as e:
            if os.getenv("APP_ENV", "").strip().lower() != "development":
                raise e

    # Fallback to local SQLite development database
    sqlite_path = Path("database/local_dev.sqlite")
    if sqlite_path.exists():
        import sqlite3
        conn = sqlite3.connect(str(sqlite_path))
        conn.row_factory = sqlite3.Row
        return "sqlite", conn

    raise RuntimeError("No database reachable (PostgreSQL or database/local_dev.sqlite).")

def recover():
    print("=" * 60)
    print("  TastyTeasy - Safe Account Password Recovery Tool")
    print("  (Protects all existing shops, orders, and data)")
    print("=" * 60)

    try:
        db_type, conn = get_connection()
        print(f"Connected to database ({db_type.upper()}).")
    except Exception as e:
        print(f"\n❌ Error connecting to database: {e}")
        sys.exit(1)

    with conn:
        cur = conn.cursor()
        cur.execute("SELECT username, email, role, approval_status FROM app_users ORDER BY role, username;")
        users = cur.fetchall()

        if not users:
            print("\n⚠️ No accounts found in the database.")
            return

        print("\nExisting Accounts in Database:")
        print(f" {'#':<3} {'Username':<18} {'Role':<8} {'Email':<25}")
        print("-" * 58)
        for idx, u in enumerate(users, start=1):
            print(f" {idx:<3} {u['username']:<18} {u['role']:<8} {u['email']:<25}")

        print("-" * 58)
        target = input("\nEnter username or email of the account to reset: ").strip().lower()
        if not target:
            print("Operation cancelled.")
            return

        placeholder = "%s" if db_type == "postgres" else "?"
        cur.execute(
            f"SELECT id, username, email, role FROM app_users WHERE lower(username) = {placeholder} OR lower(email) = {placeholder};",
            (target, target)
        )
        account = cur.fetchone()

        if not account:
            print(f"❌ Account '{target}' not found.")
            return

        print(f"\nTarget Account: {account['username']} ({account['email']}) - Role: {account['role']}")
        new_password = getpass.getpass("Enter NEW password (min 8 chars): ").strip()
        
        if len(new_password) < 8:
            print("❌ Password must be at least 8 characters long.")
            return

        confirm_password = getpass.getpass("Confirm NEW password: ").strip()
        if new_password != confirm_password:
            print("❌ Passwords do not match.")
            return

        new_hash = hasher.hash(new_password)

        if db_type == "postgres":
            cur.execute(
                """UPDATE app_users 
                      SET password_hash = %s,
                          token_version = token_version + 1,
                          updated_at = now()
                    WHERE id = %s
                RETURNING username, email, role;""",
                (new_hash, account["id"])
            )
            updated = cur.fetchone()
        else:
            cur.execute(
                """UPDATE app_users 
                      SET password_hash = ?,
                          token_version = token_version + 1,
                          updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?;""",
                (new_hash, account["id"])
            )
            updated = account
        conn.commit()

        print("\n" + "=" * 60)
        print(f"✅ Success! Password has been updated for: {updated['username']}")
        print(f"   Role: {updated['role']} | Email: {updated['email']}")
        print("   Old sessions on other devices have been invalidated.")
        print("   All shops, orders, listings, and other accounts remain safe!")
        print("=" * 60 + "\n")

if __name__ == "__main__":
    recover()
