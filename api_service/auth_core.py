"""Self-hosted authentication helpers: Argon2id password hashing, signed session cookies,
per-account login throttling, TOTP (RFC 6238) and a small shared rate limiter
(Redis-backed when REDIS_URL is set)."""
import base64
import hashlib
import hmac
import os
import re
import secrets
import struct
import time
import uuid
from collections import defaultdict
from urllib.parse import quote

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

try:
    import redis
except ImportError:  # pragma: no cover - redis is optional in development
    redis = None

SESSION_COOKIE = "tt_session"
SESSION_TTL_SECONDS = 15 * 60  # 15 minutes per token; renewed by authenticated heartbeats
SESSION_ABSOLUTE_SECONDS = 12 * 60 * 60  # hard cap: a session can never be renewed past 12 h

SESSION_ISSUER = "tastyteasy"
INTERNAL_EMAIL_DOMAIN = "users.tastyteasy.invalid"
USERNAME_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{1,78}[a-z0-9]$")
UUID_LIKE_RE = re.compile(r"^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$", re.IGNORECASE)
IS_PRODUCTION = os.getenv("APP_ENV", "").strip().lower() == "production"
COOKIE_SECURE_VALUE = os.getenv("COOKIE_SECURE", "false").strip().lower()
if COOKIE_SECURE_VALUE not in {"true", "false"}:
    raise RuntimeError("COOKIE_SECURE must be set to 'true' or 'false'.")
if IS_PRODUCTION and COOKIE_SECURE_VALUE != "true":
    raise RuntimeError("COOKIE_SECURE=true is required in production.")
COOKIE_SECURE = COOKIE_SECURE_VALUE == "true"
COOKIE_SAMESITE = os.getenv("COOKIE_SAMESITE", "strict").strip().lower()
if COOKIE_SAMESITE not in {"strict", "lax", "none"}:
    raise RuntimeError("COOKIE_SAMESITE must be 'strict', 'lax', or 'none'.")
if COOKIE_SAMESITE == "none" and not COOKIE_SECURE:
    raise RuntimeError("COOKIE_SECURE=true is required when COOKIE_SAMESITE=none.")

_hasher = PasswordHasher()  # Argon2id with the library's recommended parameters
DUMMY_HASH = _hasher.hash("timing-equalizer-not-a-real-password")

_secret_cache: str | None = None


def session_secret() -> str:
    """HMAC key for session tokens. Must be a long random value in production."""
    global _secret_cache
    if _secret_cache is None:
        configured = os.getenv("JWT_SECRET", "")
        if configured:
            minimum_length = 64 if IS_PRODUCTION else 32
            if len(configured) < minimum_length:
                raise RuntimeError(
                    f"JWT_SECRET must be at least {minimum_length} characters "
                    "(generate one with: openssl rand -hex 32)."
                )
            _secret_cache = configured
        else:
            if IS_PRODUCTION:
                raise RuntimeError("JWT_SECRET must be configured in production.")
            # Development fallback: sessions are invalidated whenever the API restarts.
            print("WARNING: JWT_SECRET is not set; using a temporary random secret.")
            _secret_cache = secrets.token_hex(32)
    return _secret_cache


# ---- usernames --------------------------------------------------------------------------
def username_problem(username: str) -> str | None:
    """Single source of truth for username validity (registration, profile edits, moderators)."""
    if not USERNAME_RE.match(username or ""):
        return ("Username must be 3–80 characters, start and end with a letter or number, "
                "and use only letters, numbers, dots, underscores, or hyphens.")
    if "@" in username:
        return "Username must not contain '@'."
    if UUID_LIKE_RE.match(username):
        return "That username is not allowed."
    return None


# ---- passwords --------------------------------------------------------------------------
def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(stored_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(stored_hash, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def burn_password_check(password: str) -> None:
    """Spend the same CPU as a real verification (used when the account does not exist)."""
    verify_password(DUMMY_HASH, password)


def needs_rehash(stored_hash: str) -> bool:
    try:
        return _hasher.check_needs_rehash(stored_hash)
    except InvalidHashError:
        return False


_COMMON_PASSWORDS = set("""
password password1 password12 password123 password1234 passw0rd p@ssw0rd p@ssword pass1234 passpass
12345678 123456789 1234567890 12345678910 123123123 1234qwer 1q2w3e4r 1q2w3e4r5t 1qaz2wsx 1qaz2wsx3edc
qwertyuiop qwerty123 qwerty12 qwertyui qwerty1234 qazwsxedc asdfghjkl asdfghjk asdf1234 zxcvbnm1 zxcvbnm123
iloveyou iloveyou1 iloveyou2 ilovejesus ilovemyself letmein123 letmein1 welcome1 welcome123 welcome12
11111111 00000000 88888888 12341234 11223344 987654321 0987654321 abcd1234 abc12345 abc123456 abcdefgh
monkey123 dragon123 master123 shadow123 sunshine1 princess1 football1 baseball1 superman1 batman123
trustno1 trustno1! changeme changeme1 changeme123 admin123 admin1234 administrator root1234 login123
tastyteasy tastyteasy1 tastyteasy123 minimalsite philippines philippines1 pilipinas pilipinas1 manila123
internet1 computer1 michael123 jennifer1 jessica123 charlie123 donald123 freedom1 whatever1 starwars1
""".split())
_LEET = str.maketrans({"0": "o", "1": "l", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "!": "i"})
_SEQUENCES = ("abcdefghijklmnopqrstuvwxyz", "0123456789", "qwertyuiopasdfghjklzxcvbnm")


def _is_sequence(value: str) -> bool:
    lowered = value.lower()
    return any(len(lowered) >= 6 and lowered in seq + seq[::-1] for seq in _SEQUENCES)


def password_problem(password: str, username: str = "") -> str | None:
    if len(password) < 8:
        return "Password must be at least 8 characters."
    if len(password) > 128:
        return "Password must be 128 characters or fewer."
    lowered = password.lower()
    if username and (lowered == username.lower() or (len(username) >= 4 and username.lower() in lowered)):
        return "Password must not contain your username."
    stripped = re.sub(r"[\d\W_]+$", "", lowered)  # "password2024!" -> "password"
    normalized = lowered.translate(_LEET)
    if (lowered in _COMMON_PASSWORDS or stripped in _COMMON_PASSWORDS
            or normalized in _COMMON_PASSWORDS or re.sub(r"[\d\W_]+$", "", normalized) in _COMMON_PASSWORDS):
        return "That password is too common. Choose a less predictable one."
    if len(set(lowered)) <= 2:
        return "Password is too repetitive."
    if _is_sequence(password):
        return "Password must not be a simple keyboard or alphabet sequence."
    return None


# ---- sessions ---------------------------------------------------------------------------
def make_session_token(auth_uid: str, token_version: int, jti: str | None = None,
                       started_at: int | None = None) -> str:
    now = int(time.time())
    started = started_at or now
    # A renewed token can never outlive the absolute session cap.
    expires = min(now + SESSION_TTL_SECONDS, started + SESSION_ABSOLUTE_SECONDS)
    return jwt.encode(
        {
            "sub": auth_uid,
            "ver": token_version,
            "iat": now,
            "sst": started,  # session start; fixed across renewals
            "exp": expires,
            "iss": SESSION_ISSUER,
            "jti": jti or uuid.uuid4().hex,
            "sv": 1,
        },
        session_secret(),
        algorithm="HS256",
    )


def decode_session_token(token: str) -> dict:
    return jwt.decode(
        token,
        session_secret(),
        algorithms=["HS256"],
        issuer=SESSION_ISSUER,
        options={"require": ["exp", "iat", "sub", "iss"]},
    )


def set_session_cookie(response, token: str, max_age: int = SESSION_TTL_SECONDS) -> None:
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=max_age,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite=COOKIE_SAMESITE,
        path="/",
    )


def clear_session_cookie(response) -> None:
    response.delete_cookie(
        SESSION_COOKIE,
        path="/",
        httponly=True,
        secure=COOKIE_SECURE,
        samesite=COOKIE_SAMESITE,
    )


# ---- shared sliding-window rate limiter -------------------------------------------------
_windows: dict[str, list[float]] = defaultdict(list)
_redis_client = redis.from_url(os.environ["REDIS_URL"], decode_responses=True) if redis and os.getenv("REDIS_URL") else None


def allow_request(key: str, limit: int, window_seconds: int = 60) -> bool:
    if _redis_client:
        bucket = f"ratelimit:{key}"
        now = time.time()
        _redis_client.zremrangebyscore(bucket, 0, now - window_seconds)
        if _redis_client.zcard(bucket) >= limit:
            return False
        _redis_client.zadd(bucket, {f"{now}:{time.time_ns()}": now})
        _redis_client.expire(bucket, window_seconds + 1)
        return True
    cutoff = time.time() - window_seconds
    _windows[key] = [stamp for stamp in _windows[key] if stamp > cutoff]
    if len(_windows[key]) >= limit:
        return False
    _windows[key].append(time.time())
    return True


# ---- per-account login throttling (exponential back-off) --------------------------------
LOCKOUT_FREE_ATTEMPTS = 5
LOCKOUT_BASE_SECONDS = 30
LOCKOUT_MAX_SECONDS = 15 * 60
FAILURE_MEMORY_SECONDS = 60 * 60
_fail_counts: dict[str, tuple[int, float]] = {}   # key -> (count, last_failure_ts)
_locked_until: dict[str, float] = {}


def _account_key(identifier: str) -> str:
    # Hash so raw usernames/emails never become Redis keys or appear in logs.
    return hashlib.sha256(identifier.strip().lower().encode()).hexdigest()[:40]


def login_locked_seconds(identifier: str) -> int:
    """Seconds the account must still wait before another attempt is evaluated (0 = open)."""
    key = _account_key(identifier)
    if _redis_client:
        ttl = _redis_client.ttl(f"loginlock:{key}")
        return max(int(ttl), 0) if ttl and ttl > 0 else 0
    return max(int(_locked_until.get(key, 0) - time.time()), 0)


def register_login_failure(identifier: str) -> int:
    """Record a failed attempt; returns the lock duration applied (0 if none)."""
    key = _account_key(identifier)
    if _redis_client:
        count = int(_redis_client.incr(f"loginfail:{key}"))
        _redis_client.expire(f"loginfail:{key}", FAILURE_MEMORY_SECONDS)
    else:
        count, _ = _fail_counts.get(key, (0, 0.0))
        count += 1
        _fail_counts[key] = (count, time.time())
    if count < LOCKOUT_FREE_ATTEMPTS:
        return 0
    lock = min(LOCKOUT_BASE_SECONDS * (2 ** (count - LOCKOUT_FREE_ATTEMPTS)), LOCKOUT_MAX_SECONDS)
    if _redis_client:
        _redis_client.set(f"loginlock:{key}", "1", ex=int(lock))
    else:
        _locked_until[key] = time.time() + lock
    return int(lock)


def clear_login_failures(identifier: str) -> None:
    key = _account_key(identifier)
    if _redis_client:
        _redis_client.delete(f"loginfail:{key}", f"loginlock:{key}")
    else:
        _fail_counts.pop(key, None)
        _locked_until.pop(key, None)


# ---- TOTP (RFC 6238, SHA-1, 6 digits, 30 s) ---------------------------------------------
TOTP_STEP = 30
_used_totp: dict[str, float] = {}


def new_totp_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode().rstrip("=")


def totp_uri(secret: str, username: str) -> str:
    return f"otpauth://totp/TastyTeasy:{quote(username)}?secret={secret}&issuer=TastyTeasy&digits=6&period={TOTP_STEP}"


def _totp_code(secret: str, counter: int) -> str:
    key = base64.b32decode(secret + "=" * (-len(secret) % 8), casefold=True)
    digest = hmac.new(key, struct.pack(">Q", counter), hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    value = (struct.unpack(">I", digest[offset:offset + 4])[0] & 0x7FFFFFFF) % 1_000_000
    return f"{value:06d}"


def verify_totp(secret: str, code: str, user_id: str) -> bool:
    """Accept the current step ±1 (clock drift); each step may be used once (anti-replay)."""
    code = (code or "").strip().replace(" ", "")
    if not re.fullmatch(r"\d{6}", code):
        return False
    now_counter = int(time.time() // TOTP_STEP)
    for counter in (now_counter - 1, now_counter, now_counter + 1):
        if hmac.compare_digest(_totp_code(secret, counter), code):
            replay_key = f"totp:{user_id}:{counter}"
            if _redis_client:
                if not _redis_client.set(replay_key, "1", nx=True, ex=TOTP_STEP * 4):
                    return False
            else:
                cutoff = time.time() - TOTP_STEP * 4
                for old in [k for k, ts in _used_totp.items() if ts < cutoff]:
                    _used_totp.pop(old, None)
                if replay_key in _used_totp:
                    return False
                _used_totp[replay_key] = time.time()
            return True
    return False
