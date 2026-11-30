"""Application-level AES-256-GCM encryption for PII fields, TOTP secrets and private files.

* A fresh random 96-bit nonce is generated for every encryption call (never reused).
* A context string is bound as associated data (AAD), so ciphertext copied between users or
  fields fails authentication instead of decrypting.
* Key: DATA_ENCRYPTION_KEY = base64 of exactly 32 random bytes
  (generate with: python -c "import os,base64;print(base64.b64encode(os.urandom(32)).decode())").
  It is mandatory in production. In development a throw-away key is generated per process and
  a warning is printed, so encrypted dev data does not survive a restart.
"""
import base64
import logging
import os
import secrets

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

logger = logging.getLogger(__name__)

PREFIX = "enc:v1:"
IS_PRODUCTION = os.getenv("APP_ENV", "").strip().lower() == "production"
_key_cache: bytes | None = None


class DecryptionError(Exception):
    pass


def _key() -> bytes:
    global _key_cache
    if _key_cache is not None:
        return _key_cache
    configured = os.getenv("DATA_ENCRYPTION_KEY", "").strip()
    if configured:
        try:
            key = base64.b64decode(configured, validate=True)
        except ValueError as error:
            raise RuntimeError("DATA_ENCRYPTION_KEY must be valid base64.") from error
        if len(key) != 32:
            raise RuntimeError("DATA_ENCRYPTION_KEY must decode to exactly 32 bytes (AES-256).")
        _key_cache = key
    else:
        if IS_PRODUCTION:
            raise RuntimeError("DATA_ENCRYPTION_KEY must be configured in production.")
        logger.warning("DATA_ENCRYPTION_KEY is not set; using a temporary key (dev only).")
        _key_cache = secrets.token_bytes(32)
    return _key_cache


def check_configuration() -> None:
    """Fail fast at startup if the key is missing or malformed."""
    _key()


def encrypt_bytes(plaintext: bytes, context: str) -> bytes:
    nonce = secrets.token_bytes(12)
    return nonce + AESGCM(_key()).encrypt(nonce, plaintext, context.encode())


def decrypt_bytes(blob: bytes, context: str) -> bytes:
    if len(blob) < 12 + 16:
        raise DecryptionError("Ciphertext is truncated.")
    try:
        return AESGCM(_key()).decrypt(blob[:12], blob[12:], context.encode())
    except InvalidTag as error:
        raise DecryptionError("Ciphertext failed authentication.") from error


def is_encrypted(value) -> bool:
    return isinstance(value, str) and value.startswith(PREFIX)


def encrypt_field(value: str, context: str) -> str:
    if value is None or value == "" or is_encrypted(value):
        return value
    return PREFIX + base64.urlsafe_b64encode(encrypt_bytes(str(value).encode(), context)).decode()


def decrypt_field(value, context: str):
    if not is_encrypted(value):
        return value
    try:
        return decrypt_bytes(base64.urlsafe_b64decode(value[len(PREFIX):]), context).decode()
    except (DecryptionError, ValueError):
        # Never echo ciphertext or raise details to callers; treat as unavailable.
        logger.error("A protected field could not be decrypted (wrong key or tampering).")
        return None
