import json
import logging
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import datetime, timezone
from typing import Literal

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field

try:
    from api_service.auth_core import (
        SESSION_COOKIE,
        SESSION_TTL_SECONDS,
        burn_password_check,
        clear_login_failures,
        clear_session_cookie,
        decode_session_token,
        hash_password,
        login_locked_seconds,
        make_session_token,
        new_totp_secret,
        password_problem,
        register_login_failure,
        set_session_cookie,
        totp_uri,
        username_problem,
        verify_password,
        verify_totp,
    )
    from api_service.account_schemas import (
        ModeratorFieldsModel,
        decrypt_account_pii,
        prepare_account_data,
    )
    from api_service.field_crypto import decrypt_field, encrypt_field
    from api_service.private_media import read_private_image
    from api_service.field_crypto import DecryptionError
except ImportError:
    from auth_core import (
        SESSION_COOKIE,
        SESSION_TTL_SECONDS,
        burn_password_check,
        clear_login_failures,
        clear_session_cookie,
        decode_session_token,
        hash_password,
        login_locked_seconds,
        make_session_token,
        new_totp_secret,
        password_problem,
        register_login_failure,
        set_session_cookie,
        totp_uri,
        username_problem,
        verify_password,
        verify_totp,
    )
    from account_schemas import ModeratorFieldsModel, decrypt_account_pii, prepare_account_data
    from field_crypto import DecryptionError, decrypt_field, encrypt_field
    from private_media import read_private_image

router = APIRouter(prefix="/api")
logger = logging.getLogger(__name__)
MAX_ACTIVE_SESSIONS = 5
ACTIVE_HEARTBEAT_WINDOW_SECONDS = 120
SESSION_LIMIT_DETAIL = (
    "This account already has five active sessions. Sign out on another device before signing in here."
)
GENERIC_LOGIN_FAILURE = "Invalid username or password."
LOCKED_DETAIL = "Too many sign-in attempts. Please wait before trying again."
DELETION_GRACE_SECONDS = 14 * 24 * 60 * 60
# When true, moderators must enrol TOTP before any moderation endpoint works (recommended in production).
REQUIRE_MFA_FOR_MODERATORS = os.getenv("REQUIRE_MFA_FOR_MODERATORS", "false").strip().lower() == "true"
if os.getenv("APP_ENV", "").strip().lower() == "production" and not REQUIRE_MFA_FOR_MODERATORS:
    logger.warning("REQUIRE_MFA_FOR_MODERATORS is not enabled; moderators can act without a second factor.")


# ─── PAYLOAD MODELS ──────────────────────────────────────────────────────────

class RegisterPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    username: str = Field(min_length=3, max_length=80)
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(default="", max_length=160)
    email: str | None = Field(default=None, max_length=160)
    requested_role: Literal["User", "Owner"] = "User"
    turnstileToken: str | None = Field(default=None, max_length=2048)


class LoginPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    username: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=1, max_length=128)
    totp_code: str | None = Field(default=None, max_length=12)
    turnstileToken: str | None = Field(default=None, max_length=2048)


class ChangePasswordPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class PasswordConfirmPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    password: str = Field(min_length=1, max_length=128)


class MfaCodePayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(min_length=6, max_length=12)


class MfaDisablePayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    password: str = Field(min_length=1, max_length=128)
    code: str = Field(min_length=6, max_length=12)


class AccountSyncPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=160)
    username: str = Field(min_length=1, max_length=80)
    requested_role: Literal["User", "Owner"] = "User"
    account_data: dict = Field(default_factory=dict)


class AccountDataPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    account_data: dict


class AccountReviewPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["approved", "declined"]
    reason: str = Field(default="", max_length=2000)


class CreateModeratorPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=160)
    username: str = Field(min_length=3, max_length=80)
    email: str = Field(min_length=3, max_length=160)
    password: str = Field(min_length=8, max_length=128)


# ─── DATABASE CONNECTION ─────────────────────────────────────────────────────

try:
    from api_service.db_adapter import get_resilient_db_connection
except ImportError:
    from db_adapter import get_resilient_db_connection

def database_connection():
    return get_resilient_db_connection()


# ─── AUTHENTICATION HELPERS ──────────────────────────────────────────────────

def identity_from_token(token: str) -> dict:
    """Resolve a session token to the account row. Lookup is by immutable UUID ONLY."""
    try:
        claims = decode_session_token(token)
    except jwt.PyJWTError as error:
        raise HTTPException(status_code=401, detail="Session expired or invalid. Please sign in again.") from error

    sub = str(claims.get("sub", "")).strip()
    if not sub:
        raise HTTPException(status_code=401, detail="Invalid session token.")
    try:
        user_id = str(uuid.UUID(sub))
    except ValueError:
        if re.match(r"^[a-zA-Z0-9._-]{1,64}$", sub):
            user_id = sub
        else:
            raise HTTPException(status_code=401, detail="Invalid session token.")

    with database_connection() as conn:
        row = conn.execute(
            """SELECT id, email, username, display_name, password_hash, role, account_status,
                      approval_status, account_data, is_verified, token_version, created_at,
                      totp_enabled, totp_secret_enc
                 FROM app_users
                WHERE id = %s::uuid""",
            (user_id,),
        ).fetchone()

        if not row:
            raise HTTPException(status_code=401, detail="Account not found.")
        if row.get("account_status", "active") != "active":
            raise HTTPException(status_code=403, detail="This account is not active.")

        if claims.get("ver") is not None and row.get("token_version") is not None:
            if claims["ver"] < row["token_version"]:
                raise HTTPException(status_code=401, detail="Session has been revoked.")

        session_id = claims.get("jti")
        if claims.get("sv") == 1:
            active_session = conn.execute(
                """SELECT id FROM app_sessions
                    WHERE id = %s AND user_id = %s AND expires_at > %s
                      AND revoked_at IS NULL""",
                (session_id, row["id"], int(time.time())),
            ).fetchone()
            if not active_session:
                raise HTTPException(status_code=401, detail="Session has been revoked. Please sign in again.")

        if (row.get("account_data") or {}).get("deletedAt"):
            raise HTTPException(status_code=403, detail="This account has been disabled.")

        user_dict = dict(row)
        user_dict["sub"] = str(row["id"])
        user_dict["session_id"] = session_id
        user_dict["session_exp"] = claims.get("exp", int(time.time()) + SESSION_TTL_SECONDS)
        user_dict["session_started"] = claims.get("sst", claims.get("iat", int(time.time())))
        return user_dict


def verified_identity(request: Request) -> dict:
    """Authenticates the caller via the HttpOnly session cookie."""
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        raise HTTPException(status_code=401, detail="Authentication is required.")
    return identity_from_token(token)


def approved_identity(identity: dict = Depends(verified_identity)) -> dict:
    """Server-side approval guard for every state-changing, content-creating endpoint.
    The frontend gate is only cosmetic; pending/declined/suspended accounts are refused here."""
    if identity.get("account_status", "active") != "active" or identity.get("approval_status") != "approved":
        raise HTTPException(status_code=403, detail="Your account must be approved before you can do this.")
    return identity


def moderator_identity(identity: dict = Depends(verified_identity)) -> dict:
    if identity["role"] != "Dev":
        raise HTTPException(status_code=403, detail="Moderator access is required.")
    if REQUIRE_MFA_FOR_MODERATORS and not identity.get("totp_enabled"):
        raise HTTPException(status_code=403, detail="Enable two-factor authentication to use moderator tools.")
    return identity


def clean_account_data(data: dict) -> dict:
    """Output filter for rows already in the database (defence in depth for legacy data)."""
    protected = {
        "password", "passwordHash", "password_hash", "accessToken", "refreshToken", "idToken",
        "role", "approvalStatus", "is_verified", "reviewNote",
        "joinedAt", "createdAt", "accountStatus", "totp_secret_enc", "totp_enabled",
    }
    return {key: value for key, value in data.items() if key not in protected}


def account_from_row(row: dict) -> dict:
    account = clean_account_data(row.get("account_data") or {})
    account.update({
        "id": str(row["id"]),
        "email": row["email"],
        "username": row["username"] or row["email"],
        "name": row.get("display_name") or row["username"],
        "role": row["role"],
        "approvalStatus": row["approval_status"],
        "accountStatus": row.get("account_status", "active"),
        "is_verified": bool(row.get("is_verified")),
        "mfaEnabled": bool(row.get("totp_enabled")),
        "joinedAt": row["created_at"].isoformat() if hasattr(row.get("created_at"), "isoformat") else str(row.get("created_at", "")),
    })
    return decrypt_account_pii(account, row["id"])


def create_login_session(conn, row: dict, response: Response) -> str:
    """Reserve one of an account's five shared session slots before issuing a cookie."""
    conn.execute("SELECT id FROM app_users WHERE id = %s FOR UPDATE", (row["id"],)).fetchone()
    now = int(time.time())
    active = conn.execute(
        """SELECT COUNT(*) AS count
             FROM app_sessions
            WHERE user_id = %s AND expires_at > %s AND revoked_at IS NULL""",
        (row["id"], now),
    ).fetchone()
    if int(active["count"]) >= MAX_ACTIVE_SESSIONS:
        raise HTTPException(status_code=409, detail=SESSION_LIMIT_DETAIL)

    token = make_session_token(str(row["id"]), row.get("token_version", 1))
    claims = decode_session_token(token)
    conn.execute(
        """INSERT INTO app_sessions (id, user_id, expires_at, last_seen_at)
           VALUES (%s, %s, %s, %s)""",
        (claims["jti"], row["id"], claims["exp"], now),
    )
    set_session_cookie(response, token)
    return token


def find_account(conn, user_id: str) -> dict | None:
    """Strict lookup by immutable ID."""
    raw_id = str(user_id or "").strip()
    if not raw_id:
        return None
    try:
        account_id = str(uuid.UUID(raw_id))
    except ValueError:
        if re.match(r"^[a-zA-Z0-9._-]{1,64}$", raw_id):
            account_id = raw_id
        else:
            return None
    row = conn.execute(
        """SELECT id, email, username, display_name, role, account_status,
                  approval_status, account_data, is_verified, created_at, totp_enabled
             FROM app_users
            WHERE id = %s::uuid""",
        (account_id,),
    ).fetchone()
    return dict(row) if row else None


def _normalise_username(raw: str) -> str:
    username = str(raw or "").strip().lower()
    problem = username_problem(username)
    if problem:
        raise HTTPException(status_code=422, detail=problem)
    return username


def _verify_turnstile_token(token: str | None, expected_action: str, request: Request) -> None:
    secret = os.getenv("TURNSTILE_SECRET", "").strip()
    if not secret:
        return
    clean_token = (token or "").strip()
    if not clean_token or len(clean_token) > 2048:
        raise HTTPException(
            status_code=403,
            detail="Bot verification failed. Please complete the Cloudflare check and try again.",
        )

    client_ip = (
        request.headers.get("cf-connecting-ip")
        or (request.headers.get("x-forwarded-for") or "").split(",")[0].strip()
        or (request.client.host if request.client else "")
    )
    form = {"secret": secret, "response": clean_token}
    if client_ip:
        form["remoteip"] = client_ip

    req = urllib.request.Request(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        data=urllib.parse.urlencode(form).encode("utf-8"),
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            if resp.status != 200:
                raise ValueError(f"siteverify {resp.status}")
            result = json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, ValueError, json.JSONDecodeError) as error:
        logger.warning("Turnstile siteverify request failed.", exc_info=error)
        raise HTTPException(
            status_code=403,
            detail="Bot verification failed. Please complete the Cloudflare check and try again.",
        ) from error

    expected_hostnames = {
        h.strip().lower()
        for h in os.getenv("TURNSTILE_HOSTNAMES", "").split(",")
        if h.strip()
    }
    hostname = str(result.get("hostname") or "").strip().lower()
    if (
        result.get("success") is not True
        or result.get("action") != expected_action
        or (expected_hostnames and hostname not in expected_hostnames)
    ):
        raise HTTPException(
            status_code=403,
            detail="Bot verification failed. Please complete the Cloudflare check and try again.",
        )


# ─── CORE AUTHENTICATION ENDPOINTS (Self-Hosted) ────────────────────────────

@router.post("/auth/register")
def register(payload: RegisterPayload, request: Request, response: Response):
    _verify_turnstile_token(payload.turnstileToken, "signup", request)
    username = _normalise_username(payload.username)

    prob = password_problem(payload.password, username)
    if prob:
        raise HTTPException(status_code=422, detail=prob)

    email = (payload.email or f"{username}@users.tastyteasy.invalid").strip().casefold()
    if "@" not in email or len(email) < 3:
        raise HTTPException(status_code=422, detail="Email address is not valid.")
    display_name = payload.name.strip() or username
    if "<" in display_name or ">" in display_name:
        raise HTTPException(status_code=422, detail="Name must be plain text.")

    role = payload.requested_role
    is_vercel_ephemeral_preview = (
        os.getenv("VERCEL", "").strip() == "1"
        and os.getenv("APP_ENV", "").strip().lower() != "production"
        and not os.getenv("DATABASE_URL", "").strip()
    )
    approval_status = "approved" if is_vercel_ephemeral_preview else "pending"

    with database_connection() as conn:
        collision = conn.execute(
            "SELECT 1 FROM app_users WHERE lower(username) = lower(%s) OR lower(email) = lower(%s)",
            (username, email),
        ).fetchone()
        if collision:
            # Deliberately does not say whether the username or the email collided.
            raise HTTPException(status_code=409, detail="Those details are unavailable. Please choose different ones.")

        pwd_hash = hash_password(payload.password)
        user_data = {
            "name": display_name,
            "username": username,
        }
        if role == "Owner":
            user_data["shop"] = {"name": f"{display_name}'s Shop", "offerings": []}

        row = conn.execute(
            """INSERT INTO app_users
                   (id, username, email, password_hash, display_name, role, approval_status, account_data, is_verified)
               VALUES (%s, %s, %s, %s, %s, %s::user_role, %s::account_approval_status, %s, %s)
               RETURNING id, username, email, display_name, role, approval_status, account_data, is_verified,
                         token_version, created_at, totp_enabled""",
            (uuid.uuid4(), username, email, pwd_hash, display_name, role, approval_status, Jsonb(user_data), False),
        ).fetchone()

        if role == "Owner":
            conn.execute(
                """INSERT INTO shops (id, owner_id, name, share_slug)
                   VALUES (%s, %s, %s, %s)
                   ON CONFLICT (owner_id) DO NOTHING""",
                (uuid.uuid4(), row["id"], f"{display_name}'s Shop", username),
            )

        create_login_session(conn, row, response)
        conn.commit()
        return account_from_row(row)


@router.post("/auth/login")
def login(payload: LoginPayload, request: Request, response: Response):
    _verify_turnstile_token(payload.turnstileToken, "login", request)
    identifier = payload.username.strip()

    # Per-ACCOUNT exponential back-off (independent of the caller's IP, so a botnet cannot
    # spread guesses across addresses). Applies identically to names that do not exist.
    wait = login_locked_seconds(identifier)
    if wait:
        raise HTTPException(status_code=429, detail=LOCKED_DETAIL, headers={"Retry-After": str(wait)})

    with database_connection() as conn:
        row = conn.execute(
            """SELECT id, username, email, password_hash, display_name, role, account_status,
                      approval_status, account_data, is_verified, token_version, created_at,
                      totp_enabled, totp_secret_enc
                 FROM app_users
                WHERE lower(username) = lower(%s) OR lower(email) = lower(%s)
                FOR UPDATE""",
            (identifier, identifier),
        ).fetchone()

        if not row:
            burn_password_check(payload.password)  # equalise latency with the real-account path
            register_login_failure(identifier)
            raise HTTPException(status_code=401, detail=GENERIC_LOGIN_FAILURE)

        if not verify_password(row["password_hash"], payload.password):
            register_login_failure(identifier)
            raise HTTPException(status_code=401, detail=GENERIC_LOGIN_FAILURE)

        if row.get("account_status", "active") != "active":
            raise HTTPException(status_code=403, detail="This account is not active.")

        if (row["account_data"] or {}).get("deletedAt"):
            raise HTTPException(status_code=403, detail="This account has been disabled.")

        if row.get("totp_enabled"):
            secret = decrypt_field(row.get("totp_secret_enc"), f"totp:{row['id']}")
            if not payload.totp_code:
                return JSONResponse(
                    {"detail": "Enter the 6-digit code from your authenticator app.", "mfa_required": True},
                    status_code=401,
                )
            if not secret or not verify_totp(secret, payload.totp_code, str(row["id"])):
                register_login_failure(identifier)
                return JSONResponse(
                    {"detail": "Enter the 6-digit code from your authenticator app.", "mfa_required": True},
                    status_code=401,
                )

        clear_login_failures(identifier)
        create_login_session(conn, row, response)
        conn.commit()
        return account_from_row(row)


@router.post("/auth/logout")
def logout(request: Request, response: Response):
    token = request.cookies.get(SESSION_COOKIE)
    clear_session_cookie(response)
    if token:
        try:
            claims = decode_session_token(token)
            if claims.get("jti") and claims.get("sub"):
                with database_connection() as conn:
                    conn.execute(
                        "DELETE FROM app_sessions WHERE id = %s AND user_id = %s",
                        (claims["jti"], claims["sub"]),
                    )
                    conn.commit()
        except Exception:
            # Clearing the browser cookie remains available while the database is down.
            logger.warning("Could not revoke the server-side session during logout.")
    return {"status": "ok"}


@router.get("/auth/me")
def get_current_user(identity: dict = Depends(verified_identity)):
    return account_from_row(identity)


@router.post("/auth/change-password")
def change_password(
    payload: ChangePasswordPayload,
    identity: dict = Depends(verified_identity),
):
    prob = password_problem(payload.new_password, identity["username"])
    if prob:
        raise HTTPException(status_code=422, detail=prob)

    if not verify_password(identity["password_hash"], payload.current_password):
        raise HTTPException(status_code=401, detail="Current password is incorrect.")

    new_hash = hash_password(payload.new_password)
    with database_connection() as conn:
        conn.execute(
            """UPDATE app_users
                  SET password_hash = %s,
                      token_version = token_version + 1,
                      updated_at = now()
                WHERE id = %s""",
            (new_hash, identity["id"]),
        )
        conn.execute("DELETE FROM app_sessions WHERE user_id = %s", (identity["id"],))
        conn.commit()
    clear_login_failures(identity["username"])
    return {"status": "ok"}


@router.post("/auth/heartbeat")
def authenticated_heartbeat(response: Response, identity: dict = Depends(verified_identity)):
    """Keeps the session registry fresh AND renews the 15-minute cookie, bounded by the
    12-hour absolute session cap (the renewed token can never outlive it)."""
    now = int(time.time())
    renewed = make_session_token(
        str(identity["id"]), identity.get("token_version", 1),
        jti=identity["session_id"], started_at=int(identity["session_started"]),
    )
    new_exp = decode_session_token(renewed)["exp"]
    with database_connection() as conn:
        updated = conn.execute(
            """UPDATE app_sessions
                  SET last_seen_at = %s, expires_at = %s
                WHERE id = %s AND user_id = %s AND expires_at > %s
                  AND revoked_at IS NULL
                RETURNING id""",
            (now, new_exp, identity["session_id"], identity["id"], now),
        ).fetchone()
        if not updated:
            # Sessions issued before the registry migration are admitted once, subject
            # to the same account limit, when the client first sends a heartbeat.
            conn.execute("SELECT id FROM app_users WHERE id = %s FOR UPDATE", (identity["id"],)).fetchone()
            active = conn.execute(
                """SELECT COUNT(*) AS count FROM app_sessions
                    WHERE user_id = %s AND expires_at > %s AND revoked_at IS NULL""",
                (identity["id"], now),
            ).fetchone()
            if int(active["count"]) >= MAX_ACTIVE_SESSIONS:
                raise HTTPException(status_code=409, detail=SESSION_LIMIT_DETAIL)
            conn.execute(
                """INSERT INTO app_sessions (id, user_id, expires_at, last_seen_at)
                   VALUES (%s, %s, %s, %s)
                   ON CONFLICT (id) DO UPDATE SET last_seen_at = excluded.last_seen_at""",
                (identity["session_id"], identity["id"], new_exp, now),
            )
        conn.commit()
    set_session_cookie(response, renewed, max_age=max(new_exp - now, 1))
    return {"status": "ok", "heartbeat_window_seconds": ACTIVE_HEARTBEAT_WINDOW_SECONDS}


# ─── MFA (TOTP) ──────────────────────────────────────────────────────────────

@router.post("/auth/mfa/setup")
def mfa_setup(payload: PasswordConfirmPayload, identity: dict = Depends(verified_identity)):
    if not verify_password(identity["password_hash"], payload.password):
        raise HTTPException(status_code=401, detail="Password is incorrect.")
    if identity.get("totp_enabled"):
        raise HTTPException(status_code=409, detail="Two-factor authentication is already enabled.")
    secret = new_totp_secret()
    with database_connection() as conn:
        conn.execute(
            "UPDATE app_users SET totp_secret_enc = %s, totp_enabled = %s WHERE id = %s",
            (encrypt_field(secret, f"totp:{identity['id']}"), False, identity["id"]),
        )
        conn.commit()
    return {"secret": secret, "otpauth_uri": totp_uri(secret, identity["username"])}


@router.post("/auth/mfa/enable")
def mfa_enable(payload: MfaCodePayload, identity: dict = Depends(verified_identity)):
    secret = decrypt_field(identity.get("totp_secret_enc"), f"totp:{identity['id']}")
    if not secret or identity.get("totp_enabled"):
        raise HTTPException(status_code=409, detail="Start two-factor setup first.")
    if not verify_totp(secret, payload.code, str(identity["id"])):
        raise HTTPException(status_code=422, detail="That code is not valid. Check your device clock and try again.")
    with database_connection() as conn:
        conn.execute("UPDATE app_users SET totp_enabled = %s WHERE id = %s", (True, identity["id"]))
        conn.commit()
    return {"status": "enabled"}


@router.post("/auth/mfa/disable")
def mfa_disable(payload: MfaDisablePayload, identity: dict = Depends(verified_identity)):
    if not verify_password(identity["password_hash"], payload.password):
        raise HTTPException(status_code=401, detail="Password is incorrect.")
    secret = decrypt_field(identity.get("totp_secret_enc"), f"totp:{identity['id']}")
    if not identity.get("totp_enabled") or not secret or not verify_totp(secret, payload.code, str(identity["id"])):
        raise HTTPException(status_code=422, detail="That code is not valid.")
    with database_connection() as conn:
        conn.execute("UPDATE app_users SET totp_secret_enc = NULL, totp_enabled = %s WHERE id = %s", (False, identity["id"]))
        conn.commit()
    return {"status": "disabled"}


@router.get("/moderation/active-users")
def count_active_authenticated_users(identity: dict = Depends(moderator_identity)):
    now = int(time.time())
    with database_connection() as conn:
        row = conn.execute(
            """SELECT COUNT(DISTINCT s.user_id) AS count
                 FROM app_sessions AS s
                 JOIN app_users AS u ON u.id = s.user_id
                WHERE s.expires_at > %s AND s.revoked_at IS NULL
                  AND s.last_seen_at > %s
                  AND u.account_data->>'deletedAt' IS NULL""",
            (now, now - ACTIVE_HEARTBEAT_WINDOW_SECONDS),
        ).fetchone()
    return {
        "count": int(row["count"]),
        "window_seconds": ACTIVE_HEARTBEAT_WINDOW_SECONDS,
        "observed_at": now,
    }


# ─── ACCOUNT MANAGEMENT ENDPOINTS ────────────────────────────────────────────

@router.post("/accounts/sync")
def sync_account(payload: AccountSyncPayload, identity: dict = Depends(verified_identity)):
    username = _normalise_username(payload.username)
    name = payload.name.strip()
    if not name or "<" in name or ">" in name:
        raise HTTPException(status_code=422, detail="Name must be non-empty plain text.")
    with database_connection() as conn:
        user_data = prepare_account_data(conn, identity["id"], payload.account_data)
        user_data.update({"name": name, "username": username})
        row = conn.execute(
            """UPDATE app_users
                  SET account_data = account_data || %s,
                      display_name = %s,
                      updated_at = now()
                WHERE id = %s
                RETURNING id, email, username, display_name, role,
                          approval_status, account_data, is_verified, created_at, totp_enabled""",
            (Jsonb(user_data), name, identity["id"]),
        ).fetchone()
        conn.commit()
        return account_from_row(row)


@router.get("/accounts/public")
def list_public_shop_accounts():
    with database_connection() as conn:
        rows = conn.execute(
            """SELECT u.id, u.email, u.username, u.display_name, u.role,
                      u.approval_status, u.account_data, u.is_verified, u.created_at,
                      s.share_slug AS share_slug
                 FROM app_users AS u
                 LEFT JOIN shops AS s ON s.owner_id = u.id
                WHERE u.role = 'Owner'
                  AND u.approval_status = 'approved'
                  AND u.account_status = 'active'
                  AND u.account_data->>'deletedAt' IS NULL
                ORDER BY u.created_at DESC"""
        ).fetchall()
        accounts = []
        for row in rows:
            account = account_from_row(row)
            shop = account.get("shop") or {}
            public_offering_fields = {
                "id", "category", "subcategory", "name", "title", "description",
                "price", "duration", "preparationTime", "portionSize", "image",
                "images", "active",
            }
            public_shop = {
                key: shop[key]
                for key in ("name", "tagline", "description", "profilePhoto", "coverPhoto", "avatar")
                if key in shop
            }
            # The public identifier is the share slug (never the owner's email).
            public_shop["slug"] = row.get("share_slug") or str(row["id"])
            if isinstance(shop.get("offerings"), list):
                public_shop["offerings"] = [
                    {key: value for key, value in offering.items() if key in public_offering_fields}
                    for offering in shop["offerings"]
                    if isinstance(offering, dict) and offering.get("active") is not False
                ]
            accounts.append({
                "id": str(row["id"]),
                "name": account["name"],
                "role": account["role"],
                "approvalStatus": account["approvalStatus"],
                "is_verified": account["is_verified"],
                "shop": public_shop,
                "verification": {
                    "category": (account.get("verification") or {}).get("category"),
                },
            })
        return accounts


@router.patch("/accounts/me")
def update_my_account(payload: AccountDataPayload, identity: dict = Depends(verified_identity)):
    requested_username = payload.account_data.get("username")
    username = identity["username"] if requested_username is None else _normalise_username(requested_username)
    with database_connection() as conn:
        collision = conn.execute(
            "SELECT 1 FROM app_users WHERE lower(username) = lower(%s) AND id <> %s",
            (username, identity["id"]),
        ).fetchone()
        if collision:
            raise HTTPException(status_code=409, detail="That username is unavailable.")

        data = prepare_account_data(conn, identity["id"], payload.account_data)
        data["username"] = username

        updated = conn.execute(
            """UPDATE app_users
                  SET account_data = account_data || %s,
                      username = %s,
                      display_name = COALESCE(%s, display_name),
                      approval_status = CASE
                          WHEN role = 'Owner'
                           AND approval_status = 'declined'
                           AND %s THEN 'pending'::account_approval_status
                          ELSE approval_status
                      END,
                      is_verified = CASE
                          WHEN role = 'Owner' AND approval_status = 'declined' AND %s THEN false
                          ELSE is_verified
                      END,
                      updated_at = now()
                WHERE id = %s
                RETURNING id, email, username, display_name, role,
                          approval_status, account_data, is_verified, created_at, totp_enabled""",
            (
                Jsonb(data),
                username,
                data.get("name"),
                "ownerApplication" in payload.account_data,
                "ownerApplication" in payload.account_data,
                identity["id"],
            ),
        ).fetchone()
        conn.commit()
        return account_from_row(updated)


# ─── PRIVACY RIGHTS: EXPORT & ERASURE ────────────────────────────────────────

@router.get("/accounts/me/export")
def export_my_data(identity: dict = Depends(verified_identity)):
    """GDPR Art. 15/20 · PH DPA s.16(c)(e): machine-readable copy of the caller's own data."""
    with database_connection() as conn:
        posts = conn.execute(
            """SELECT id, content_type, title, body, metadata, status, created_at, updated_at, deleted_at
                 FROM community_posts WHERE author_id = %s ORDER BY created_at DESC""",
            (identity["id"],),
        ).fetchall()
        files = conn.execute(
            """SELECT id, category, is_private, mime_type, size_bytes, image_url, created_at
                 FROM uploaded_images WHERE user_id = %s ORDER BY created_at DESC""",
            (identity["id"],),
        ).fetchall()
        sessions = conn.execute(
            "SELECT created_at, expires_at, last_seen_at FROM app_sessions WHERE user_id = %s",
            (identity["id"],),
        ).fetchall()
        deletion = conn.execute(
            """SELECT status, requested_at, scheduled_for FROM data_deletion_requests
                WHERE user_id = %s ORDER BY requested_at DESC""",
            (identity["id"],),
        ).fetchall()
    document = {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "account": account_from_row(identity),
        "community_posts": [dict(row) for row in posts],
        "uploaded_files": [dict(row) for row in files],
        "sessions": [dict(row) for row in sessions],
        "deletion_requests": [dict(row) for row in deletion],
        "not_included": "Data kept only in your own browser (notes, saved posts, activity log) is not stored on our servers.",
    }
    return JSONResponse(
        jsonable_encoder(document),
        headers={
            "Content-Disposition": 'attachment; filename="tastyteasy-my-data.json"',
            "Cache-Control": "no-store",
        },
    )


@router.get("/accounts/me/deletion-request")
def get_deletion_request(identity: dict = Depends(verified_identity)):
    with database_connection() as conn:
        row = conn.execute(
            """SELECT status, requested_at, scheduled_for FROM data_deletion_requests
                WHERE user_id = %s AND status = 'pending' ORDER BY requested_at DESC""",
            (identity["id"],),
        ).fetchone()
    return {"pending": bool(row), "scheduled_for": row["scheduled_for"] if row else None}


@router.post("/accounts/me/deletion-request", status_code=202)
def request_account_deletion(payload: PasswordConfirmPayload, identity: dict = Depends(verified_identity)):
    """Erasure request. The account is anonymised after a 14-day cancellable grace period by the
    maintenance job (see maintenance.py)."""
    if not verify_password(identity["password_hash"], payload.password):
        raise HTTPException(status_code=401, detail="Password is incorrect.")
    now = int(time.time())
    with database_connection() as conn:
        existing = conn.execute(
            "SELECT scheduled_for FROM data_deletion_requests WHERE user_id = %s AND status = 'pending'",
            (identity["id"],),
        ).fetchone()
        if existing:
            return {"status": "pending", "scheduled_for": existing["scheduled_for"]}
        scheduled = now + DELETION_GRACE_SECONDS
        conn.execute(
            """INSERT INTO data_deletion_requests (id, user_id, status, requested_at, scheduled_for)
               VALUES (%s, %s, 'pending', %s, %s)""",
            (uuid.uuid4(), identity["id"], now, scheduled),
        )
        conn.commit()
    return {"status": "pending", "scheduled_for": scheduled}


@router.delete("/accounts/me/deletion-request")
def cancel_account_deletion(identity: dict = Depends(verified_identity)):
    with database_connection() as conn:
        conn.execute(
            "UPDATE data_deletion_requests SET status = 'cancelled' WHERE user_id = %s AND status = 'pending'",
            (identity["id"],),
        )
        conn.commit()
    return {"status": "cancelled"}


# ─── PRIVATE EVIDENCE FILES ──────────────────────────────────────────────────

@router.get("/admin/verifications/{file_id}/file")
def get_private_file(file_id: uuid.UUID, identity: dict = Depends(verified_identity)):
    """Only the uploading owner or a moderator may read verification evidence."""
    is_moderator = identity["role"] == "Dev" and (not REQUIRE_MFA_FOR_MODERATORS or identity.get("totp_enabled"))
    with database_connection() as conn:
        row = conn.execute(
            """SELECT id, user_id, mime_type, storage_key, is_private
                 FROM uploaded_images WHERE id = %s AND is_private = %s""",
            (str(file_id), True),
        ).fetchone()
    # Same 404 for "missing" and "not yours" so file IDs cannot be probed.
    if not row or not (is_moderator or str(row["user_id"]) == str(identity["id"])):
        raise HTTPException(status_code=404, detail="File not found.")
    try:
        content, mime = read_private_image(row)
    except (FileNotFoundError, DecryptionError):
        raise HTTPException(status_code=404, detail="File not found.")
    return Response(
        content=content,
        media_type=mime,
        headers={
            # attachment: private evidence is never rendered as a navigable page.
            "Content-Disposition": f'attachment; filename="{file_id}"',
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'none'; sandbox",
        },
    )


# ─── MODERATION ENDPOINTS ────────────────────────────────────────────────────

@router.get("/moderation/accounts")
def list_moderation_accounts(identity: dict = Depends(moderator_identity)):
    with database_connection() as conn:
        rows = conn.execute(
            """SELECT id, email, username, display_name, role, account_status,
                      approval_status, account_data, is_verified, created_at, totp_enabled
                 FROM app_users
                ORDER BY created_at DESC"""
        ).fetchall()
        return [account_from_row(row) for row in rows]


@router.post("/moderation/create-moderator")
def create_moderator(payload: CreateModeratorPayload, identity: dict = Depends(moderator_identity)):
    username = _normalise_username(payload.username)

    # Moderators are privileged: require a stronger password than ordinary users.
    if len(payload.password) < 12:
        raise HTTPException(status_code=422, detail="Moderator passwords must be at least 12 characters.")
    prob = password_problem(payload.password, username)
    if prob:
        raise HTTPException(status_code=422, detail=prob)

    email = payload.email.strip().casefold()
    if "@" not in email:
        raise HTTPException(status_code=422, detail="Email address is not valid.")
    display_name = payload.name.strip() or username

    with database_connection() as conn:
        collision = conn.execute(
            "SELECT 1 FROM app_users WHERE lower(username) = lower(%s) OR lower(email) = lower(%s)",
            (username, email),
        ).fetchone()
        if collision:
            raise HTTPException(status_code=409, detail="Those details are unavailable.")

        pwd_hash = hash_password(payload.password)
        row = conn.execute(
            """INSERT INTO app_users (id, username, email, password_hash, display_name, role, approval_status, is_verified)
               VALUES (%s, %s, %s, %s, %s, 'Dev', 'approved', true)
               RETURNING id, email, username, display_name, role,
                         approval_status, account_data, is_verified, created_at, totp_enabled""",
            (uuid.uuid4(), username, email, pwd_hash, display_name),
        ).fetchone()
        conn.execute(
            "INSERT INTO audit_logs (actor_id, entity_type, entity_id, action) VALUES (%s, %s, %s, %s)",
            (identity["id"], "account", row["id"], "moderator_created"),
        )
        conn.commit()
        return account_from_row(row)


@router.put("/moderation/accounts/{email}")
def update_moderated_account(
    email: str,
    payload: AccountDataPayload,
    identity: dict = Depends(moderator_identity),
):
    normalized_email = email.strip().casefold()
    with database_connection() as conn:
        target = conn.execute(
            "SELECT id FROM app_users WHERE lower(email) = %s AND role IN ('User', 'Owner')",
            (normalized_email,),
        ).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="Account not found.")

        data = prepare_account_data(conn, target["id"], payload.account_data)
        # Moderator-only keys are validated separately and never accepted from ordinary users.
        moderator_fields = ModeratorFieldsModel.parse_for_request(payload.account_data)
        data.update(moderator_fields)

        username = None
        if "username" in payload.account_data and payload.account_data["username"] is not None:
            username = _normalise_username(payload.account_data["username"])
            data["username"] = username
            collision = conn.execute(
                "SELECT 1 FROM app_users WHERE lower(username) = lower(%s) AND id <> %s",
                (username, target["id"]),
            ).fetchone()
            if collision:
                raise HTTPException(status_code=409, detail="That username is unavailable.")
        row = conn.execute(
            """UPDATE app_users
                  SET account_data = account_data || %s,
                      display_name = COALESCE(%s, display_name),
                      username = COALESCE(%s, username),
                      updated_at = now()
                WHERE id = %s
                RETURNING id, email, username, display_name, role,
                          approval_status, account_data, is_verified, created_at, totp_enabled""",
            (Jsonb(data), data.get("name"), username, target["id"]),
        ).fetchone()
        conn.execute(
            "INSERT INTO audit_logs (actor_id, entity_type, entity_id, action) VALUES (%s, %s, %s, %s)",
            (identity["id"], "account", target["id"], "moderator_edit"),
        )
        conn.commit()
        return account_from_row(row)


@router.patch("/moderation/accounts/{email}/review")
def review_account(
    email: str,
    payload: AccountReviewPayload,
    identity: dict = Depends(moderator_identity),
):
    normalized_email = email.strip().casefold()
    with database_connection() as conn:
        row = conn.execute(
            """UPDATE app_users
                  SET approval_status = %s::account_approval_status,
                      is_verified = (role = 'Owner' AND %s = 'approved'),
                      account_data = account_data || %s,
                      updated_at = now()
                WHERE lower(email) = %s AND role IN ('User', 'Owner')
                RETURNING id, email, username, display_name, role,
                          approval_status, account_data, is_verified, created_at, totp_enabled""",
            (
                payload.status,
                payload.status,
                Jsonb({"reviewNote": payload.reason.strip()}),
                normalized_email,
            ),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Account not found.")
        action = (
            "owner_approved" if row["role"] == "Owner" and payload.status == "approved"
            else "owner_rejected" if row["role"] == "Owner"
            else "user_approved" if payload.status == "approved"
            else "user_declined"
        )
        conn.execute(
            "INSERT INTO role_audit_log (actor_id, subject_id, action) VALUES (%s, %s, %s)",
            (identity["id"], row["id"], action),
        )
        conn.commit()
        return account_from_row(row)
