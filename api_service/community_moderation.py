import json
import os
import re
import uuid
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, field_validator
from psycopg.types.json import Jsonb

try:
    from api_service.account_review import approved_identity, database_connection, moderator_identity, verified_identity
except ImportError:
    from account_review import approved_identity, database_connection, moderator_identity, verified_identity

router = APIRouter(prefix="/api")
MAX_METADATA_BYTES = 64 * 1024

configured_keywords = os.getenv("MODERATION_KEYWORDS", "")
MODERATION_KEYWORDS = tuple(
    term.strip()[:80]
    for term in configured_keywords.split(",")
    if term.strip()
)[:100]


class CommunityPostInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    content_type: Literal["post", "food", "product", "service"]
    title: str = Field(min_length=1, max_length=160)
    body: str = Field(default="", max_length=10_000)
    metadata: dict = Field(default_factory=dict)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Title cannot be blank.")
        if "<" in value or ">" in value:
            raise ValueError("Content must be plain text, not HTML.")
        return value

    @field_validator("body")
    @classmethod
    def validate_body(cls, value: str) -> str:
        if "<" in value or ">" in value:
            raise ValueError("Content must be plain text, not HTML.")
        return value.strip()

    @field_validator("metadata")
    @classmethod
    def bound_metadata(cls, value: dict) -> dict:
        if len(json.dumps(value, ensure_ascii=False).encode("utf-8")) > MAX_METADATA_BYTES:
            raise ValueError("Metadata is too large.")
        return value


class PostModerationInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["approved", "rejected", "removed"]
    reason: str = Field(default="", max_length=2000)


class PostRemovalInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    reason: str = Field(default="Removed by author", max_length=2000)


class AccountStatusInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["active", "suspended", "banned", "deleted"]
    reason: str = Field(min_length=1, max_length=2000)


def optional_identity(request: Request) -> dict | None:
    try:
        from api_service.auth_core import SESSION_COOKIE
    except ImportError:
        from auth_core import SESSION_COOKIE

    if not request.cookies.get(SESSION_COOKIE):
        return None
    return verified_identity(request)


def matching_keywords(text: str) -> list[str]:
    found = []
    for term in MODERATION_KEYWORDS:
        pattern = r"(?<!\w)" + re.escape(term).replace(r"\ ", r"\s+") + r"(?!\w)"
        if re.search(pattern, text, flags=re.IGNORECASE):
            found.append(term)
    return found


def post_record(row: dict, include_internal: bool = False) -> dict:
    def timestamp(value):
        return value.isoformat() if hasattr(value, "isoformat") else str(value)

    record = {
        "id": str(row["id"]),
        "author_id": str(row["author_id"]),
        "content_type": row["content_type"],
        "title": row["title"],
        "body": row["body"],
        "metadata": row["metadata"] or {},
        "status": row["status"],
        "created_at": timestamp(row["created_at"]),
        "updated_at": timestamp(row["updated_at"]),
        "deleted_at": timestamp(row["deleted_at"]) if row["deleted_at"] else None,
    }
    if include_internal:
        record["moderation_flags"] = row["moderation_flags"] or []
    return record


def audit_action(conn, actor_id, target_type: str, target_id, action: str, reason: str) -> None:
    conn.execute(
        """INSERT INTO moderation_audit_logs
               (actor_id, target_type, target_id, action, reason)
             VALUES (%s, %s, %s, %s, %s)""",
        (actor_id, target_type, target_id, action, reason.strip()),
    )


@router.post("/community/posts", status_code=201)
def submit_community_post(
    payload: CommunityPostInput,
    identity: dict = Depends(approved_identity),
):
    flagged_terms = matching_keywords(f"{payload.title}\n{payload.body}")
    with database_connection() as conn:
        row = conn.execute(
            """INSERT INTO community_posts
                   (id, author_id, content_type, title, body, metadata, status, moderation_flags)
                 VALUES (%s, %s, %s, %s, %s, %s, 'pending', %s)
                 RETURNING id, author_id, content_type, title, body, metadata,
                           status, moderation_flags, created_at, updated_at, deleted_at""",
            (
                uuid.uuid4(),
                identity["id"],
                payload.content_type,
                payload.title,
                payload.body,
                Jsonb(payload.metadata),
                Jsonb(flagged_terms),
            ),
        ).fetchone()
        conn.commit()
    return post_record(row, include_internal=True)


@router.get("/community/posts")
def list_community_posts(
    include_removed: bool = False,
    identity: dict | None = Depends(optional_identity),
):
    is_moderator = bool(identity and identity["role"] == "Dev")
    if is_moderator:
        query = """SELECT id, author_id, content_type, title, body, metadata, status,
                          moderation_flags, created_at, updated_at, deleted_at
                     FROM community_posts"""
        params = ()
        if not include_removed:
            query += " WHERE deleted_at IS NULL"
    elif identity:
        query = """SELECT id, author_id, content_type, title, body, metadata, status,
                          moderation_flags, created_at, updated_at, deleted_at
                     FROM community_posts
                    WHERE (status = 'approved' OR author_id = %s)
                      AND (deleted_at IS NULL OR author_id = %s)"""
        params = (identity["id"], identity["id"])
    else:
        query = """SELECT id, author_id, content_type, title, body, metadata, status,
                          moderation_flags, created_at, updated_at, deleted_at
                     FROM community_posts
                    WHERE status = 'approved' AND deleted_at IS NULL"""
        params = ()
    query += " ORDER BY created_at DESC LIMIT 100"
    with database_connection() as conn:
        rows = conn.execute(query, params).fetchall()
    return [post_record(row, include_internal=is_moderator or bool(identity)) for row in rows]


@router.get("/community/posts/{post_id}")
def get_community_post(
    post_id: uuid.UUID,
    identity: dict | None = Depends(optional_identity),
):
    with database_connection() as conn:
        row = conn.execute(
            """SELECT id, author_id, content_type, title, body, metadata, status,
                      moderation_flags, created_at, updated_at, deleted_at
                 FROM community_posts
                WHERE id = %s""",
            (post_id,),
        ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Post not found.")
    is_owner = bool(identity and str(identity["id"]) == str(row["author_id"]))
    is_moderator = bool(identity and identity["role"] == "Dev")
    if row["status"] != "approved" and not is_owner and not is_moderator:
        raise HTTPException(status_code=404, detail="Post not found.")
    if row["deleted_at"] and not is_owner and not is_moderator:
        raise HTTPException(status_code=404, detail="Post not found.")
    return post_record(row, include_internal=is_owner or is_moderator)


@router.delete("/community/posts/{post_id}")
def remove_own_community_post(
    post_id: uuid.UUID,
    payload: PostRemovalInput,
    identity: dict = Depends(verified_identity),
):
    with database_connection() as conn:
        row = conn.execute(
            """UPDATE community_posts
                  SET status = 'removed', deleted_at = now(), deleted_by = %s,
                      removal_reason = %s, updated_at = now()
                WHERE id = %s AND author_id = %s AND deleted_at IS NULL
                RETURNING id, author_id""",
            (identity["id"], payload.reason.strip(), post_id, identity["id"]),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Post not found.")
        audit_action(conn, identity["id"], "community_post", row["id"], "author_removed", payload.reason)
        conn.commit()
    return {"status": "removed"}


@router.patch("/moderation/community/posts/{post_id}")
def moderate_community_post(
    post_id: uuid.UUID,
    payload: PostModerationInput,
    identity: dict = Depends(moderator_identity),
):
    if payload.status in {"rejected", "removed"} and not payload.reason.strip():
        raise HTTPException(status_code=422, detail="A reason is required when rejecting or removing content.")
    with database_connection() as conn:
        row = conn.execute(
            """UPDATE community_posts
                  SET status = %s, moderated_by = %s, moderated_at = now(),
                      moderation_reason = %s,
                      deleted_at = CASE WHEN %s = 'removed' THEN now() ELSE deleted_at END,
                      deleted_by = CASE WHEN %s = 'removed' THEN %s ELSE deleted_by END,
                      removal_reason = CASE WHEN %s = 'removed' THEN %s ELSE removal_reason END,
                      updated_at = now()
                WHERE id = %s
                  AND deleted_at IS NULL
                  AND (%s = 'removed' OR status = 'pending')
                RETURNING id""",
            (
                payload.status,
                identity["id"],
                payload.reason.strip(),
                payload.status,
                payload.status,
                identity["id"],
                payload.status,
                payload.reason.strip(),
                post_id,
                payload.status,
            ),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Moderatable post not found.")
        audit_action(
            conn,
            identity["id"],
            "community_post",
            row["id"],
            payload.status,
            payload.reason,
        )
        conn.commit()
    return {"status": payload.status}


@router.patch("/moderation/accounts/{account_id}/status")
def change_account_status(
    account_id: uuid.UUID,
    payload: AccountStatusInput,
    identity: dict = Depends(moderator_identity),
):
    if str(identity["id"]) == str(account_id):
        raise HTTPException(status_code=400, detail="Moderators cannot change their own account status.")
    with database_connection() as conn:
        row = conn.execute(
            """UPDATE app_users
                  SET account_status = %s, token_version = token_version + 1, updated_at = now()
                WHERE id = %s AND role <> 'Dev'
                RETURNING id, account_status""",
            (payload.status, account_id),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Account not found.")
        if payload.status != "active":
            conn.execute("DELETE FROM app_sessions WHERE user_id = %s", (account_id,))
        audit_action(
            conn,
            identity["id"],
            "account",
            account_id,
            f"status_{payload.status}",
            payload.reason,
        )
        conn.commit()
    return {"account_id": str(row["id"]), "status": row["account_status"]}
