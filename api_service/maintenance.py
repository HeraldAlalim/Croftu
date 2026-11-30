"""Maintenance and retention jobs:
1. Purge request_audit_logs older than RETENTION_DAYS (default 60 days) - F-16
2. Process due account deletion requests (14-day grace period expired) - F-02 GDPR/PH DPA
3. Purge revoked or expired app_sessions older than 7 days
"""
import logging
import os
import time

try:
    from api_service.account_review import database_connection
    from api_service.private_media import delete_private_files_for_user
except ImportError:
    from account_review import database_connection
    from private_media import delete_private_files_for_user

logger = logging.getLogger("maintenance")

AUDIT_LOG_RETENTION_DAYS = int(os.getenv("AUDIT_LOG_RETENTION_DAYS", "60"))

def purge_expired_audit_logs(conn) -> int:
    """Purge request_audit_logs older than configured retention period (GDPR Art. 5(1)(e))."""
    # SQLite uses datetime('now', '-60 days'), PostgreSQL uses now() - interval '60 days'
    if hasattr(conn, "_conn"):
        try:
            cur = conn.execute(
                f"DELETE FROM request_audit_logs WHERE occurred_at < datetime('now', '-{AUDIT_LOG_RETENTION_DAYS} days')"
            )
            return cur.rowcount if hasattr(cur, "rowcount") else 0
        except Exception as e:
            logger.warning(f"Could not purge audit logs (sqlite): {e}")
            return 0

    try:
        cur = conn.execute(
            """DELETE FROM request_audit_logs
                WHERE occurred_at < now() - (%s || ' days')::interval""",
            (str(AUDIT_LOG_RETENTION_DAYS),)
        )
        return cur.rowcount if hasattr(cur, "rowcount") else 0
    except Exception as e:
        logger.warning(f"Could not purge audit logs (pg): {e}")
        return 0

def purge_stale_sessions(conn) -> int:
    """Purge sessions expired or revoked over 7 days ago."""
    cutoff = int(time.time()) - (7 * 24 * 60 * 60)
    try:
        cur = conn.execute(
            "DELETE FROM app_sessions WHERE expires_at < %s OR (revoked_at IS NOT NULL AND revoked_at < %s)",
            (cutoff, cutoff)
        )
        return cur.rowcount if hasattr(cur, "rowcount") else 0
    except Exception as e:
        logger.warning(f"Could not purge stale sessions: {e}")
        return 0

def process_due_deletion_requests(conn) -> int:
    """Anonymise and erase user data for deletion requests whose 14-day grace period has passed."""
    now = int(time.time())
    due_rows = conn.execute(
        "SELECT id, user_id FROM data_deletion_requests WHERE status = 'pending' AND scheduled_for <= %s",
        (now,)
    ).fetchall()
    
    count = 0
    for row in due_rows:
        user_id = row["user_id"]
        # Delete private files
        try:
            delete_private_files_for_user(conn, user_id)
        except Exception as e:
            logger.error(f"Error deleting private files for user {user_id}: {e}")
        
        # Anonymise / wipe app_users record
        anonymised_name = f"Deleted User {str(user_id)[:8]}"
        anonymised_email = f"deleted_{str(user_id)}@users.tastyteasy.invalid"
        anonymised_data = {
            "name": anonymised_name,
            "deleted": True,
            "deletedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(now))
        }
        
        # Invalidate sessions and mark deleted
        conn.execute("DELETE FROM app_sessions WHERE user_id = %s", (user_id,))
        conn.execute(
            """UPDATE app_users 
                  SET account_status = 'deleted',
                      display_name = %s,
                      email = %s,
                      account_data = %s,
                      totp_enabled = false,
                      totp_secret_enc = NULL,
                      updated_at = now()
                WHERE id = %s""",
            (anonymised_name, anonymised_email, anonymised_data, user_id)
        )
        conn.execute(
            "UPDATE data_deletion_requests SET status = 'completed' WHERE id = %s",
            (row["id"],)
        )
        count += 1
    return count

def run_all_maintenance_tasks():
    with database_connection() as conn:
        purged_logs = purge_expired_audit_logs(conn)
        purged_sessions = purge_stale_sessions(conn)
        processed_deletions = process_due_deletion_requests(conn)
        conn.commit()
    logger.info(
        f"Maintenance run complete: purged {purged_logs} audit logs, "
        f"{purged_sessions} sessions, processed {processed_deletions} account deletions."
    )
    return {
        "purged_audit_logs": purged_logs,
        "purged_sessions": purged_sessions,
        "processed_deletions": processed_deletions,
    }

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    res = run_all_maintenance_tasks()
    print("Maintenance output:", res)
