"""Private (non-public) storage for verification evidence and IDs.

Files live in PRIVATE_DIR, which is deliberately OUTSIDE the publicly mounted `uploads/`
directory, are encrypted at rest with AES-256-GCM, and are only ever returned through an
authenticated route (owner of the file or moderator). Metadata is recorded in `uploaded_images`.
"""
import base64
import io
import os
import re
import uuid
from pathlib import Path

from PIL import Image, ImageOps, UnidentifiedImageError

try:
    from api_service.field_crypto import DecryptionError, decrypt_bytes, encrypt_bytes
except ImportError:
    from field_crypto import DecryptionError, decrypt_bytes, encrypt_bytes

_default_private_dir = "/tmp/private_uploads" if os.getenv("VERCEL", "").strip() == "1" else "private_uploads"
PRIVATE_DIR = Path(os.getenv("PRIVATE_UPLOAD_DIR", _default_private_dir))
PRIVATE_DIR.mkdir(parents=True, exist_ok=True)

# Categories that must never be publicly readable.
PRIVATE_CATEGORIES = {"verification", "id", "permit", "proof"}
MAX_IMAGE_SIDE = 4096
ALLOWED_FORMATS = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp"}
MIME = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp"}
PRIVATE_URL_RE = re.compile(r"^/api/admin/verifications/([0-9a-f-]{36})/file$")


class InvalidImage(ValueError):
    pass


def sanitize_image(raw: bytes) -> tuple[bytes, str]:
    """Validate and re-encode (drops EXIF/GPS and appended payloads). Returns (bytes, format)."""
    try:
        with Image.open(io.BytesIO(raw)) as probe:
            probe.verify()
        with Image.open(io.BytesIO(raw)) as image:
            fmt = image.format
            if fmt not in ALLOWED_FORMATS:
                raise InvalidImage("Only JPEG, PNG, or WebP photos are allowed.")
            image = ImageOps.exif_transpose(image)
            image.thumbnail((MAX_IMAGE_SIDE, MAX_IMAGE_SIDE))
            if fmt == "JPEG" and image.mode != "RGB":
                image = image.convert("RGB")
            out = io.BytesIO()
            image.save(out, format=fmt)
            return out.getvalue(), fmt
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError, SyntaxError) as error:
        raise InvalidImage("The file is not a valid image.") from error


def decode_data_uri(value: str) -> bytes | None:
    if not isinstance(value, str) or not value.startswith("data:image/"):
        return None
    _, sep, payload = value.partition(";base64,")
    if not sep:
        return None
    try:
        return base64.b64decode(payload, validate=True)
    except ValueError:
        return None


def store_private_image(conn, user_id, category: str, raw: bytes, filename: str | None = None) -> dict:
    clean, fmt = sanitize_image(raw)
    file_id = uuid.uuid4()
    storage_key = f"{file_id}.bin"
    context = f"private-image:{file_id}:{user_id}"
    (PRIVATE_DIR / storage_key).write_bytes(encrypt_bytes(clean, context))
    url = f"/api/admin/verifications/{file_id}/file"
    conn.execute(
        """INSERT INTO uploaded_images
               (id, user_id, image_url, filename, mime_type, size_bytes, category, is_private, storage_key)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)""",
        (file_id, user_id, url, f"{file_id}.{ALLOWED_FORMATS[fmt]}", MIME[fmt], len(clean), category, True, storage_key),
    )
    return {"id": str(file_id), "url": url, "category": category, "size_bytes": len(clean)}


def read_private_image(row: dict) -> tuple[bytes, str]:
    """`row` is an uploaded_images row. Raises DecryptionError / FileNotFoundError."""
    path = PRIVATE_DIR / Path(row["storage_key"]).name  # strip any path component (traversal)
    blob = path.read_bytes()
    context = f"private-image:{row['id']}:{row['user_id']}"
    return decrypt_bytes(blob, context), row["mime_type"]


def delete_private_files_for_user(conn, user_id) -> int:
    rows = conn.execute(
        "SELECT id, storage_key FROM uploaded_images WHERE user_id = %s AND is_private = %s",
        (user_id, True),
    ).fetchall()
    removed = 0
    for row in rows:
        try:
            (PRIVATE_DIR / Path(row["storage_key"]).name).unlink(missing_ok=True)
            removed += 1
        except OSError:
            pass
    conn.execute("DELETE FROM uploaded_images WHERE user_id = %s", (user_id,))
    return removed
