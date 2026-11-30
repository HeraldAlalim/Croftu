"""Strict allow-list schema for the `account_data` JSONB column, plus PII encryption and
extraction of inline evidence images into the encrypted private store.

Unknown keys are DROPPED (allow-list), never persisted. Every accepted key is typed and bounded.
Server-controlled keys (role, approvalStatus, warnings, deletedAt, ...) are not in the schema at all.
"""
import json
import re
from typing import Annotated, Any

from fastapi import HTTPException
from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, ValidationError, field_validator

try:
    from api_service.field_crypto import decrypt_field, encrypt_field, is_encrypted
    from api_service.private_media import (
        InvalidImage, PRIVATE_URL_RE, decode_data_uri, store_private_image,
    )
except ImportError:
    from field_crypto import decrypt_field, encrypt_field, is_encrypted
    from private_media import InvalidImage, PRIVATE_URL_RE, decode_data_uri, store_private_image

PII_FIELDS = ("phone", "mobile_number")
MAX_JSON_BYTES = 700_000
MAX_DATA_URI_BYTES = 400_000  # public avatar/cover fallbacks only
# Same-origin uploads, small embedded raster images, or https URLs. Never javascript:/http:/svg.
PUBLIC_IMAGE_RE = re.compile(
    r"^(/uploads/images/[0-9a-f-]{36}\.(jpg|png|webp)"
    r"|data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+"
    r"|https://[^\s<>\"']{1,500})$"
)
PHONE_RE = re.compile(r"^[0-9+()\-\s.]{0,32}$")


def _bounded_json(value: Any, label: str) -> Any:
    if value is None:
        return value
    if len(json.dumps(value, ensure_ascii=False).encode()) > MAX_JSON_BYTES:
        raise ValueError(f"{label} is too large.")
    return value


def _no_markup(value: Any) -> Any:
    if isinstance(value, str) and ("<" in value or ">" in value):
        raise ValueError("Plain text only; '<' and '>' are not allowed.")
    return value


PlainStr = Annotated[str, BeforeValidator(_no_markup)]


def _public_image(value: Any) -> Any:
    if value in (None, ""):
        return None
    if not isinstance(value, str):
        raise ValueError("Image must be a string.")
    if len(value) <= 4 and "/" not in value and ":" not in value:
        return value  # single-glyph avatar (e.g. "M")
    if not PUBLIC_IMAGE_RE.match(value) or len(value) > MAX_DATA_URI_BYTES:
        raise ValueError("Image must be an uploaded image or a small embedded PNG/JPEG/WebP.")
    return value


PublicImage = Annotated[str | None, BeforeValidator(_public_image)]


class OwnerApplicationModel(BaseModel):
    model_config = ConfigDict(extra="ignore")
    proofImages: list[str] = Field(default_factory=list, max_length=10)
    socialLinks: list[str] = Field(default_factory=list, max_length=10)
    startDateComment: PlainStr = Field(default="", max_length=2000)

    @field_validator("socialLinks")
    @classmethod
    def only_http_links(cls, links):
        for link in links:
            if not re.match(r"^https?://[^\s<>\"']{1,500}$", link):
                raise ValueError("Social links must be http(s) URLs.")
        return links


class AccountDataModel(BaseModel):
    model_config = ConfigDict(extra="ignore")

    name: PlainStr | None = Field(default=None, max_length=160)
    username: str | None = Field(default=None, max_length=80)
    bio: PlainStr | None = Field(default=None, max_length=2000)
    avatar: PublicImage = None
    profilePhoto: PublicImage = None
    profile_logo_url: PublicImage = None
    coverPhoto: PublicImage = None
    phone: str | None = Field(default=None, max_length=64)
    mobile_number: str | None = Field(default=None, max_length=64)
    placesVisited: list[dict] | None = Field(default=None, max_length=200)
    shop: dict | None = None
    ownerApplication: OwnerApplicationModel | None = None
    verification: dict | None = None
    categoryRequests: list[dict] | None = Field(default=None, max_length=50)

    @field_validator("phone", "mobile_number")
    @classmethod
    def valid_phone(cls, value):
        if value and not is_encrypted(value) and not PHONE_RE.match(value):
            raise ValueError("Phone number contains invalid characters.")
        return value

    @field_validator("shop", "verification", "placesVisited", "categoryRequests")
    @classmethod
    def bounded(cls, value, info):
        return _bounded_json(value, info.field_name)


class ModeratorFieldsModel(BaseModel):
    """Keys only a moderator may set on someone else's account."""
    model_config = ConfigDict(extra="ignore")
    warnings: list[dict] | None = Field(default=None, max_length=100)
    deletedAt: str | None = Field(default=None, max_length=40)
    deletionReason: PlainStr | None = Field(default=None, max_length=2000)

    @classmethod
    def parse_for_request(cls, raw: dict) -> dict:
        try:
            model = cls.model_validate({k: v for k, v in raw.items() if k in cls.model_fields})
        except ValidationError as error:
            first = error.errors()[0]
            raise HTTPException(status_code=422, detail=f"Invalid moderator field: {first['msg']}") from error
        provided = {k: v for k, v in raw.items() if k in cls.model_fields}
        return {k: getattr(model, k) for k in provided}


def _extract_image(conn, owner_id, raw: str, category: str) -> str:
    """Turn an inline data: URI into an encrypted private file and return its auth-gated URL."""
    if PRIVATE_URL_RE.match(raw or ""):
        return raw  # already a private reference
    image_bytes = decode_data_uri(raw)
    if image_bytes is None:
        raise HTTPException(status_code=422, detail="Evidence must be an uploaded image.")
    try:
        return store_private_image(conn, owner_id, category, image_bytes)["url"]
    except InvalidImage as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


def prepare_account_data(conn, owner_id, raw: dict) -> dict:
    """Validate -> move evidence images to private storage -> encrypt PII. Returns data safe to store."""
    try:
        model = AccountDataModel.model_validate(raw)
    except ValidationError as error:
        first = error.errors()[0]
        field = ".".join(str(part) for part in first["loc"])
        raise HTTPException(status_code=422, detail=f"Invalid value for '{field}': {first['msg']}") from error

    # Only keys that were actually sent are written (partial updates stay partial).
    data = model.model_dump(exclude_unset=True, exclude_none=False)
    data = {key: value for key, value in data.items() if key in raw}

    if "ownerApplication" in data and data["ownerApplication"] is not None:
        application = data["ownerApplication"]
        application["proofImages"] = [
            _extract_image(conn, owner_id, image, "verification") for image in application.get("proofImages", [])
        ]
    if isinstance(data.get("verification"), dict):
        verification = data["verification"]
        for key in ("verification_images", "verification_photos", "proofImages"):
            if isinstance(verification.get(key), list):
                cleaned = []
                for item in verification[key][:10]:
                    value = item.get("data") if isinstance(item, dict) else item
                    cleaned.append(_extract_image(conn, owner_id, value, "verification"))
                verification[key] = cleaned

    for field in PII_FIELDS:
        if data.get(field):
            data[field] = encrypt_field(data[field], f"pii:{owner_id}:{field}")
    return data


def decrypt_account_pii(account: dict, owner_id) -> dict:
    for field in PII_FIELDS:
        if field in account:
            account[field] = decrypt_field(account[field], f"pii:{owner_id}:{field}")
    return account
