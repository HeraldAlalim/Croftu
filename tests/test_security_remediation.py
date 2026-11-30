"""
TastyTeasy Post-Remediation Verification & Defense Benchmark Suite
Covers F-01, F-03, F-04, F-05, F-06, F-10, F-12, F-16
"""

import os
import sys
import uuid
import time
import io
import unittest
from pathlib import Path
from PIL import Image

# Ensure repo root and api_service are on path
REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)
API_DIR = os.path.join(REPO_ROOT, "api_service")
if API_DIR not in sys.path:
    sys.path.insert(0, API_DIR)

# Set environment for testing
os.environ["APP_ENV"] = "development"
os.environ["SECRET_KEY"] = "test-secret-key-must-be-at-least-32-chars-long!"
os.environ["DATA_ENCRYPTION_KEY"] = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=" # 32 zero bytes in base64
os.environ["DATABASE_URL"] = ""

from fastapi import HTTPException
from api_service import auth_core
from api_service import field_crypto
from api_service import private_media
from api_service import account_review
from api_service import maintenance
from api_service.account_review import database_connection

class TestSecurityRemediation(unittest.TestCase):

    # --------------------------------------------------------------------------
    # F-01: Identifier Confusion & UUID Isolation
    # --------------------------------------------------------------------------
    def test_f01_uuid_strict_isolation(self):
        """Verify that account queries strictly match by UUID and reject username spoofing."""
        test_uuid = str(uuid.uuid4())

        # Verify that username_problem strictly rejects raw UUID strings as usernames
        problem = auth_core.username_problem(test_uuid)
        self.assertIsNotNone(problem, "username_problem must reject raw UUID format to avoid ID confusion.")
        self.assertEqual(problem, "That username is not allowed.")

        # Test find_account behavior
        with database_connection() as conn:
            account = account_review.find_account(conn, test_uuid)
            self.assertIsNone(account)

    # --------------------------------------------------------------------------
    # F-04: API-Level Approval & Active Status Guard
    # --------------------------------------------------------------------------
    def test_f04_non_approved_guard(self):
        """Verify approved_identity blocks unapproved, pending, or inactive accounts."""
        pending_account = {
            "id": str(uuid.uuid4()),
            "username": "pending_merchant",
            "approval_status": "pending",
            "account_status": "active",
        }
        declined_account = {
            "id": str(uuid.uuid4()),
            "username": "declined_merchant",
            "approval_status": "declined",
            "account_status": "active",
        }
        suspended_account = {
            "id": str(uuid.uuid4()),
            "username": "suspended_user",
            "approval_status": "approved",
            "account_status": "suspended",
        }
        approved_account = {
            "id": str(uuid.uuid4()),
            "username": "valid_approved",
            "approval_status": "approved",
            "account_status": "active",
        }

        # Pending must raise 403
        with self.assertRaises(HTTPException) as cm_pending:
            account_review.approved_identity(pending_account)
        self.assertEqual(cm_pending.exception.status_code, 403)

        # Declined must raise 403
        with self.assertRaises(HTTPException) as cm_declined:
            account_review.approved_identity(declined_account)
        self.assertEqual(cm_declined.exception.status_code, 403)

        # Suspended must raise 403
        with self.assertRaises(HTTPException) as cm_suspended:
            account_review.approved_identity(suspended_account)
        self.assertEqual(cm_suspended.exception.status_code, 403)

        # Approved must pass without exception
        passed = account_review.approved_identity(approved_account)
        self.assertEqual(passed["username"], "valid_approved")

    # --------------------------------------------------------------------------
    # F-06: Constant-Time Login Parity & Anti-Enumeration
    # --------------------------------------------------------------------------
    def test_f06_constant_time_login_burn(self):
        """Verify burn_password_check executes Argon2 verify on DUMMY_HASH."""
        start = time.perf_counter()
        auth_core.burn_password_check("dummy_password_12345!")
        elapsed = time.perf_counter() - start

        self.assertGreater(elapsed, 0.005,
                           f"burn_password_check took {elapsed:.4f}s, expected measurable Argon2 cycle burn.")

    # --------------------------------------------------------------------------
    # F-05: Per-Account Rate Limiting & Exponential Lockout
    # --------------------------------------------------------------------------
    def test_f05_exponential_lockout(self):
        """Verify login lockout back-off triggers after threshold failures."""
        test_id = f"test-user-{uuid.uuid4()}"

        # 0 failures -> 0 lockout
        self.assertEqual(auth_core.login_locked_seconds(test_id), 0)

        # Record failures up to threshold
        for _ in range(auth_core.LOCKOUT_FREE_ATTEMPTS - 1):
            auth_core.register_login_failure(test_id)
        self.assertEqual(auth_core.login_locked_seconds(test_id), 0)

        # Threshold failure triggers lockout
        auth_core.register_login_failure(test_id)
        lock_secs = auth_core.login_locked_seconds(test_id)
        self.assertGreater(lock_secs, 0, "Account should be locked after threshold failures.")

        # Clear failures unlocks account
        auth_core.clear_login_failures(test_id)
        self.assertEqual(auth_core.login_locked_seconds(test_id), 0,
                         "Clearing login failures must immediately reset lockout.")

    # --------------------------------------------------------------------------
    # F-10: PII Field-Level AES-256-GCM Encryption
    # --------------------------------------------------------------------------
    def test_f10_field_crypto_aes_gcm(self):
        """Verify AES-256-GCM encryption with unique IVs, AAD binding, and tamper resistance."""
        plain_phone = "+63 917 123 4567"
        context = "account_phone:user-uuid-1234"

        cipher1 = field_crypto.encrypt_field(plain_phone, context=context)
        cipher2 = field_crypto.encrypt_field(plain_phone, context=context)

        # Ciphertext must start with enc:v1:
        self.assertTrue(cipher1.startswith("enc:v1:"), "Ciphertext must follow enc:v1: envelope format.")
        # Unique nonces -> distinct ciphertexts
        self.assertNotEqual(cipher1, cipher2, "AES-256-GCM with unique IVs must produce distinct ciphertexts.")

        # Decrypt succeeds with correct context
        decrypted = field_crypto.decrypt_field(cipher1, context=context)
        self.assertEqual(decrypted, plain_phone)

        # Decrypt returns None if context (AAD) is mismatched
        self.assertIsNone(field_crypto.decrypt_field(cipher1, context="account_phone:tampered-id"))

        # Decrypt returns None if ciphertext is tampered
        tampered = cipher1[:-4] + "AAAA"
        self.assertIsNone(field_crypto.decrypt_field(tampered, context=context))

        # Direct decrypt_bytes raises DecryptionError
        raw_cipher = field_crypto.encrypt_bytes(b"test", "ctx")
        with self.assertRaises(field_crypto.DecryptionError):
            field_crypto.decrypt_bytes(raw_cipher, "wrong-ctx")

    # --------------------------------------------------------------------------
    # F-03: Media Access Control & Encrypted Private Storage
    # --------------------------------------------------------------------------
    def test_f03_private_media_encryption(self):
        """Verify private media upload encryption at rest."""
        img = Image.new("RGB", (10, 10), color="blue")
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        sample_png_bytes = buf.getvalue()

        user_id = str(uuid.uuid4())
        with database_connection() as conn:
            stored_info = private_media.store_private_image(
                conn=conn,
                user_id=user_id,
                category="verification",
                raw=sample_png_bytes,
            )
            conn.commit()

            file_id = stored_info["id"]
            storage_path = private_media.PRIVATE_DIR / f"{file_id}.bin"
            self.assertTrue(storage_path.exists(), "Encrypted private file must exist on disk.")

            # Raw content on disk must NOT contain raw PNG header
            raw_on_disk = storage_path.read_bytes()
            self.assertNotEqual(raw_on_disk[:8], sample_png_bytes[:8],
                                "Private file on disk must be AES encrypted, not raw image.")

            # Read via read_private_image
            row = conn.execute("SELECT * FROM uploaded_images WHERE id = %s", (file_id,)).fetchone()
            decrypted_bytes, mime = private_media.read_private_image(row)
            self.assertEqual(decrypted_bytes, sample_png_bytes)
            self.assertEqual(mime, "image/png")

            # Clean up
            deleted_count = private_media.delete_private_files_for_user(conn, user_id)
            conn.commit()
            self.assertEqual(deleted_count, 1)
            self.assertFalse(storage_path.exists(), "Storage file must be deleted upon user purge.")

    # --------------------------------------------------------------------------
    # F-12: TOTP Two-Factor Authentication
    # --------------------------------------------------------------------------
    def test_f12_totp_2fa_workflow(self):
        """Verify TOTP secret generation, provisioning URI, and code verification."""
        secret = auth_core.new_totp_secret()
        self.assertGreaterEqual(len(secret), 26, "Base32 secret should be at least 26 chars.")

        uri = auth_core.totp_uri(secret, "testuser")
        self.assertTrue(uri.startswith("otpauth://totp/TastyTeasy:testuser?secret="))

        user_id = str(uuid.uuid4())
        counter = int(time.time() // auth_core.TOTP_STEP)
        code = auth_core._totp_code(secret, counter)
        self.assertEqual(len(code), 6, "TOTP token must be 6 digits.")

        # Verify token succeeds
        self.assertTrue(auth_core.verify_totp(secret, code, user_id), "Valid TOTP code must pass verification.")

        # Replay must fail (anti-replay protection)
        self.assertFalse(auth_core.verify_totp(secret, code, user_id), "Replayed TOTP code must fail.")

        # Invalid token fails
        self.assertFalse(auth_core.verify_totp(secret, "000000", user_id), "Bogus TOTP code must fail.")

    # --------------------------------------------------------------------------
    # F-16: Maintenance Purge & Retention
    # --------------------------------------------------------------------------
    def test_f16_maintenance_retention(self):
        """Verify maintenance script purges logs older than 60 days."""
        with database_connection() as conn:
            # Insert artificial stale audit log in request_audit_logs
            conn.execute(
                """
                INSERT INTO request_audit_logs (client_ip, http_method, route_template, user_agent, http_status, occurred_at)
                VALUES (%s, %s, %s, %s, %s, datetime('now', '-65 days'))
                """,
                ("127.0.0.1", "GET", "/api/test", "TestAgent", 200),
            )
            conn.commit()

            # Run purge
            deleted = maintenance.purge_expired_audit_logs(conn)
            conn.commit()
            self.assertGreaterEqual(deleted, 1, "Maintenance purge should delete audit logs older than 60 days.")

if __name__ == "__main__":
    unittest.main()
