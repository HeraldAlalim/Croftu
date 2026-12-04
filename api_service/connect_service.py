"""
Connect Hub Matchmaking & WebSocket Routing Service
Location: api_service/connect_service.py

Real-time anonymous peer discovery between actual connected users.

Matching rules
- A user who joins the queue stays in it until they are matched, cancel, or disconnect.
  There is no timeout and no simulated/static partner.
- ZIP is optional. Users who give a ZIP are first paired with someone sharing the same
  ZIP prefix (first 3 characters). After LOCAL_WAIT_SECONDS they become "open" and can
  be paired with anyone. Users without a ZIP are open immediately.
- Every participant is shown as "Anonymous #<number>". No identity or location is shared.
- A background ticker re-runs matching every second while anyone is waiting, so two
  users who joined at different times always find each other.

NOTE: state is held in process memory. With several API replicas behind a load balancer
users on different replicas can't see each other; move QUEUE/ROOMS to Redis for that.
"""

import asyncio
import itertools
import json
import os
import time
import uuid
from typing import Dict, List, Optional, Set

from fastapi import APIRouter, Body, Query, WebSocket, WebSocketDisconnect

try:
    from api_service.field_crypto import decrypt_field, encrypt_field
except ImportError:
    from field_crypto import decrypt_field, encrypt_field

router = APIRouter(prefix="/api/connect", tags=["connect"])

LOCAL_WAIT_SECONDS = 1.5
MAX_TEXT_LENGTH = 2000

# Waiting candidates, oldest first. Each is a dict (see _join_queue).
QUEUE: List[Dict] = []
ROOMS: Dict[str, Set[WebSocket]] = {}
SOCKETS: Dict[WebSocket, Dict] = {}

import random

PSEUDONYMS = [
    "Incognito Inker",
    "The Invisible Author",
    "The Silent Scribe",
    "Ghost Reader",
    "Bibliophile Incognito",
    "Covert Chapter",
    "The Unnamed Page",
    "Bookish Phantom",
    "The Cipher",
    "Volume X",
    "Pseudonym Primary",
    "The Masked Margins",
]

_match_lock = asyncio.Lock()
_ticker_task: Optional[asyncio.Task] = None


def _next_alias(custom_alias: str = "") -> str:
    cleaned = str(custom_alias or "").replace("<", "").replace(">", "").strip()
    if cleaned:
        return cleaned[:40]
    return random.choice(PSEUDONYMS)


async def _send(ws: WebSocket, payload: Dict) -> None:
    try:
        await ws.send_text(json.dumps(payload))
    except Exception:
        pass


def _zip_code(raw: str) -> str:
    return str(raw or "").replace("<", "").replace(">", "").strip()[:16]


def _compatible(a: Dict, b: Dict, now: float) -> bool:
    if a["ws"] is b["ws"]:
        return False
    if b["id"] in a["avoid"] or a["id"] in b["avoid"]:
        return False

    zip_a = a["zip_code"]
    zip_b = b["zip_code"]

    # 1. Exact or prefix match (first 3 chars) is compatible immediately
    if zip_a and zip_b:
        if zip_a == zip_b or (len(zip_a) >= 3 and len(zip_b) >= 3 and zip_a[:3] == zip_b[:3]):
            return True

    # 2. Check if candidates are "open" (waited past LOCAL_WAIT_SECONDS or no zip)
    a_waited = now - a.get("enqueued_at", now)
    b_waited = now - b.get("enqueued_at", now)

    a_is_open = not zip_a or a_waited >= LOCAL_WAIT_SECONDS
    b_is_open = not zip_b or b_waited >= LOCAL_WAIT_SECONDS

    return a_is_open and b_is_open


async def _pair(c1: Dict, c2: Dict, match_type: str) -> None:
    room_id = f"room-{uuid.uuid4().hex[:12]}"
    ws1, ws2 = c1["ws"], c2["ws"]
    ROOMS[room_id] = {ws1, ws2}
    SOCKETS[ws1]["room"] = room_id
    SOCKETS[ws2]["room"] = room_id
    SOCKETS[ws1]["queued"] = False
    SOCKETS[ws2]["queued"] = False
    SOCKETS[ws1]["peer_id"] = c2["id"]
    SOCKETS[ws2]["peer_id"] = c1["id"]

    await _send(ws1, {
        "event": "match:found",
        "roomId": room_id,
        "selfId": c1["id"],
        "peerId": c2["id"],
        "peerAlias": c2["alias"],
        "selfAlias": c1["alias"],
        "matchType": match_type,
    })
    await _send(ws2, {
        "event": "match:found",
        "roomId": room_id,
        "selfId": c2["id"],
        "peerId": c1["id"],
        "peerAlias": c1["alias"],
        "selfAlias": c2["alias"],
        "matchType": match_type,
    })


async def run_matching() -> None:
    """Pair waiting users according to ZIP proximity or duration rules."""
    async with _match_lock:
        now = time.time()
        paired = True
        while paired:
            paired = False
            for i, c1 in enumerate(QUEUE):
                for j in range(i + 1, len(QUEUE)):
                    c2 = QUEUE[j]
                    if _compatible(c1, c2, now):
                        QUEUE.pop(j)
                        QUEUE.pop(i)
                        match_type = "local" if (c1["zip_code"] and c1["zip_code"] == c2["zip_code"]) else "global"
                        await _pair(c1, c2, match_type)
                        paired = True
                        break
                if paired:
                    break


async def _ticker() -> None:
    """Keeps retrying while anyone is waiting, so searching never gives up."""
    global _ticker_task
    try:
        while QUEUE:
            await run_matching()
            await asyncio.sleep(1.0)
    finally:
        _ticker_task = None


def _ensure_ticker() -> None:
    global _ticker_task
    if _ticker_task is None or _ticker_task.done():
        _ticker_task = asyncio.create_task(_ticker())


def _remove_from_queue(ws: WebSocket) -> None:
    QUEUE[:] = [c for c in QUEUE if c["ws"] is not ws]
    if ws in SOCKETS:
        SOCKETS[ws]["queued"] = False


async def _leave_room(ws: WebSocket, notify_peer: bool = True) -> Optional[str]:
    """Remove ws from its room and tell the other participant. Returns the peer id."""
    meta = SOCKETS.get(ws)
    if not meta:
        return None
    room_id = meta.get("room")
    peer_id = meta.get("peer_id")
    meta["room"] = None
    meta["peer_id"] = None
    if room_id and room_id in ROOMS:
        members = ROOMS.pop(room_id)
        for other in members:
            if other is ws:
                continue
            if other in SOCKETS:
                SOCKETS[other]["room"] = None
                SOCKETS[other]["peer_id"] = None
            if notify_peer:
                await _send(other, {"event": "peer:disconnected"})
    return peer_id


@router.websocket("/ws")
async def connect_ws_endpoint(websocket: WebSocket):
    origin = websocket.headers.get("origin")
    allowed_origins = getattr(websocket.app.state, "allowed_origins", frozenset())
    if origin not in allowed_origins:
        await websocket.close(code=1008)
        return

    rate_limiter = getattr(websocket.app.state, "allow_request", None)
    client_ip = websocket.client.host if websocket.client else "unknown"
    if not rate_limiter or not rate_limiter(f"{client_ip}:connect-ws", 10):
        await websocket.close(code=1013)
        return

    await websocket.accept()
    SOCKETS[websocket] = {
        "id": uuid.uuid4().hex[:10],
        "alias": _next_alias(),
        "room": None,
        "peer_id": None,
        "queued": False,
        "message_times": [],
    }

    try:
        while True:
            raw = await websocket.receive_text()
            if len(raw.encode("utf-8")) > 8192:
                await websocket.close(code=1009)
                break
            now = time.monotonic()
            meta = SOCKETS[websocket]
            meta["message_times"] = [
                sent_at for sent_at in meta["message_times"] if sent_at > now - 60
            ]
            if len(meta["message_times"]) >= 60:
                await websocket.close(code=1013)
                break
            meta["message_times"].append(now)
            try:
                data = json.loads(raw)
            except ValueError:
                continue
            if not isinstance(data, dict):
                continue
            event = data.get("event")

            if event == "match:join_queue":
                avoid = set()
                if meta["room"]:
                    # "Next": leave the current conversation but don't rematch the same person.
                    previous_peer = await _leave_room(websocket)
                    if previous_peer:
                        avoid.add(previous_peer)
                _remove_from_queue(websocket)

                zip_value = data.get("zipCode")
                zip_code = _zip_code(zip_value if isinstance(zip_value, str) else "")[:12]
                custom_alias = str(data.get("alias") or "").strip()
                meta["alias"] = _next_alias(custom_alias)
                QUEUE.append({
                    "id": meta["id"],
                    "ws": websocket,
                    "alias": meta["alias"],
                    "zip_code": zip_code,
                    "enqueued_at": time.time(),
                    "avoid": avoid,
                })
                meta["queued"] = True
                await _send(websocket, {"event": "match:searching", "selfAlias": meta["alias"]})
                await run_matching()
                if meta["queued"]:
                    _ensure_ticker()

            elif event == "match:cancel":
                _remove_from_queue(websocket)
                await _send(websocket, {"event": "match:cancelled"})

            elif event == "chat:message":
                room_id = meta["room"]
                if not room_id or room_id not in ROOMS:
                    continue
                text = str(data.get("text") or "")[:MAX_TEXT_LENGTH]
                shared = data.get("sharedItem")
                if not text.strip() and not shared:
                    continue
                payload = {
                    "event": "chat:message",
                    "id": str(data.get("id") or uuid.uuid4().hex[:10]),
                    "text": text,
                    "sharedItem": shared if isinstance(shared, dict) else None,
                    "senderId": meta["id"],
                    "senderAlias": meta["alias"],
                    "timestamp": time.time(),
                }
                for peer_ws in list(ROOMS[room_id]):
                    if peer_ws is not websocket:
                        await _send(peer_ws, payload)

            elif event == "chat:leave":
                await _leave_room(websocket)

            # "ping" and unknown events are ignored (keep-alive only).

    except WebSocketDisconnect:
        pass
    finally:
        _remove_from_queue(websocket)
        await _leave_room(websocket)
        SOCKETS.pop(websocket, None)


# ---------------------------------------------------------------------------
# HTTP Polling Fallback (for serverless hosts like Vercel without WebSockets)
# ---------------------------------------------------------------------------
HTTP_PEER_TTL_SECONDS = 25.0
_sqlite_fallback_ready = False


def _get_db():
    global _sqlite_fallback_ready
    try:
        from api_service.account_review import database_connection
        from api_service.db_adapter import SQLiteConnectionWrapper, init_sqlite_db
    except ImportError:
        from account_review import database_connection
        from db_adapter import SQLiteConnectionWrapper, init_sqlite_db

    try:
        return database_connection()
    except RuntimeError:
        import sqlite3
        from pathlib import Path
        fallback_path = Path("/tmp/connect_fallback.sqlite" if os.getenv("VERCEL", "").strip() == "1" else "database/local_dev.sqlite")
        if not _sqlite_fallback_ready or not fallback_path.exists():
            fallback_path.parent.mkdir(parents=True, exist_ok=True)
            init_sqlite_db(fallback_path)
            _sqlite_fallback_ready = True
        return SQLiteConnectionWrapper(sqlite3.connect(str(fallback_path), timeout=10))


_http_tables_ready = False
_last_prune_at = 0.0
PRUNE_INTERVAL_SECONDS = 10.0


def _ensure_http_tables(conn) -> None:
    global _http_tables_ready
    if _http_tables_ready:
        return
    conn.execute(
        """CREATE TABLE IF NOT EXISTS connect_peers (
               peer_id TEXT PRIMARY KEY,
               alias TEXT NOT NULL,
               zip_code TEXT NOT NULL DEFAULT '',
               status TEXT NOT NULL DEFAULT 'queued',
               room_id TEXT,
               partner_id TEXT,
               partner_alias TEXT,
               match_notified INTEGER NOT NULL DEFAULT 0,
               avoid_ids TEXT NOT NULL DEFAULT '[]',
               enqueued_at DOUBLE PRECISION NOT NULL,
               last_seen_at DOUBLE PRECISION NOT NULL
           )"""
    )
    conn.execute(
        """CREATE TABLE IF NOT EXISTS connect_messages (
               msg_id TEXT PRIMARY KEY,
               room_id TEXT NOT NULL,
               sender_id TEXT NOT NULL,
               sender_alias TEXT NOT NULL,
               text TEXT NOT NULL DEFAULT '',
               shared_item TEXT,
               created_at DOUBLE PRECISION NOT NULL
           )"""
    )
    _http_tables_ready = True


def _prune_stale_http_peers(conn, now: float) -> None:
    global _last_prune_at
    if now - _last_prune_at < PRUNE_INTERVAL_SECONDS:
        return
    _last_prune_at = now
    cutoff = now - HTTP_PEER_TTL_SECONDS
    stale = conn.execute(
        "SELECT peer_id, partner_id, status FROM connect_peers WHERE last_seen_at < %s",
        (cutoff,),
    ).fetchall()
    for row in stale:
        if row.get("status") == "matched" and row.get("partner_id"):
            conn.execute(
                "UPDATE connect_peers SET status = 'peer_left', partner_id = NULL, partner_alias = NULL WHERE peer_id = %s AND status = 'matched'",
                (row["partner_id"],),
            )
    conn.execute("DELETE FROM connect_peers WHERE last_seen_at < %s", (cutoff,))
    conn.execute("DELETE FROM connect_messages WHERE created_at < %s", (now - 3600.0,))


def _try_http_match(conn, peer_id: str, now: float) -> Optional[Dict]:
    me = conn.execute("SELECT * FROM connect_peers WHERE peer_id = %s", (peer_id,)).fetchone()
    if not me:
        return None
    if me["status"] == "matched":
        return {
            "event": "match:found",
            "roomId": me["room_id"],
            "selfId": me["peer_id"],
            "peerId": me["partner_id"],
            "peerAlias": me["partner_alias"],
            "selfAlias": me["alias"],
            "matchType": "local" if me["zip_code"] else "global",
        }
    if me["status"] != "queued":
        return None

    try:
        my_avoid = set(json.loads(me.get("avoid_ids") or "[]"))
    except Exception:
        my_avoid = set()

    candidates = conn.execute(
        "SELECT * FROM connect_peers WHERE status = 'queued' AND peer_id != %s ORDER BY enqueued_at ASC",
        (peer_id,),
    ).fetchall()

    for cand in candidates:
        cid = cand["peer_id"]
        if cid in my_avoid:
            continue
        try:
            cand_avoid = set(json.loads(cand.get("avoid_ids") or "[]"))
        except Exception:
            cand_avoid = set()
        if peer_id in cand_avoid:
            continue

        zip_a = _zip_code(me.get("zip_code", ""))
        zip_b = _zip_code(cand.get("zip_code", ""))
        local_ok = bool(zip_a and zip_b and (zip_a == zip_b or (len(zip_a) >= 3 and len(zip_b) >= 3 and zip_a[:3] == zip_b[:3])))
        a_open = not zip_a or (now - float(me["enqueued_at"])) >= LOCAL_WAIT_SECONDS
        b_open = not zip_b or (now - float(cand["enqueued_at"])) >= LOCAL_WAIT_SECONDS

        if not (local_ok or (a_open and b_open)):
            continue

        room_id = f"room-{uuid.uuid4().hex[:12]}"
        match_type = "local" if local_ok else "global"
        conn.execute(
            "UPDATE connect_peers SET status = 'matched', room_id = %s, partner_id = %s, partner_alias = %s, match_notified = 0 WHERE peer_id = %s",
            (room_id, cid, cand["alias"], peer_id),
        )
        conn.execute(
            "UPDATE connect_peers SET status = 'matched', room_id = %s, partner_id = %s, partner_alias = %s, match_notified = 0 WHERE peer_id = %s",
            (room_id, peer_id, me["alias"], cid),
        )
        return {
            "event": "match:found",
            "roomId": room_id,
            "selfId": peer_id,
            "peerId": cid,
            "peerAlias": cand["alias"],
            "selfAlias": me["alias"],
            "matchType": match_type,
        }
    return None


@router.post("/http/join")
def http_join_queue(payload: Dict = Body(default={})):
    now = time.time()
    peer_id = str(payload.get("peerId") or "").strip()[:64] or uuid.uuid4().hex
    alias = _next_alias(str(payload.get("alias") or ""))
    zip_code = _zip_code(str(payload.get("zipCode") or ""))

    with _get_db() as conn:
        _ensure_http_tables(conn)
        _prune_stale_http_peers(conn, now)

        existing = conn.execute("SELECT * FROM connect_peers WHERE peer_id = %s", (peer_id,)).fetchone()
        avoid_list: List[str] = []
        if existing:
            try:
                avoid_list = json.loads(existing.get("avoid_ids") or "[]")
            except Exception:
                avoid_list = []
            if existing.get("room_id"):
                conn.execute("DELETE FROM connect_messages WHERE room_id = %s", (existing["room_id"],))
            if existing.get("status") == "matched" and existing.get("partner_id"):
                old_partner = existing["partner_id"]
                if old_partner not in avoid_list:
                    avoid_list.append(old_partner)
                conn.execute(
                    "UPDATE connect_peers SET status = 'peer_left', partner_id = NULL, partner_alias = NULL WHERE peer_id = %s AND status = 'matched'",
                    (old_partner,),
                )
            conn.execute(
                """UPDATE connect_peers
                      SET alias = %s, zip_code = %s, status = 'queued', room_id = NULL,
                          partner_id = NULL, partner_alias = NULL, match_notified = 0, avoid_ids = %s,
                          enqueued_at = %s, last_seen_at = %s
                    WHERE peer_id = %s""",
                (alias, zip_code, json.dumps(avoid_list[-20:]), now, now, peer_id),
            )
        else:
            conn.execute(
                """INSERT INTO connect_peers
                       (peer_id, alias, zip_code, status, avoid_ids, enqueued_at, last_seen_at)
                   VALUES (%s, %s, %s, 'queued', %s, %s, %s)""",
                (peer_id, alias, zip_code, json.dumps([]), now, now),
            )

        match = _try_http_match(conn, peer_id, now)
        if match:
            conn.execute("UPDATE connect_peers SET match_notified = 1 WHERE peer_id = %s", (peer_id,))
        conn.commit()
        if match:
            return {"peerId": peer_id, "events": [match]}
        return {"peerId": peer_id, "events": [{"event": "match:searching", "selfAlias": alias}]}


@router.get("/http/poll")
def http_poll(peerId: str = Query(...), after: float = Query(0.0)):
    now = time.time()
    with _get_db() as conn:
        _ensure_http_tables(conn)
        _prune_stale_http_peers(conn, now)

        me = conn.execute("SELECT * FROM connect_peers WHERE peer_id = %s", (peerId,)).fetchone()
        if not me:
            conn.commit()
            return {"events": []}

        conn.execute("UPDATE connect_peers SET last_seen_at = %s WHERE peer_id = %s", (now, peerId))
        events: List[Dict] = []

        if me["status"] == "queued":
            match = _try_http_match(conn, peerId, now)
            if match:
                conn.execute("UPDATE connect_peers SET match_notified = 1 WHERE peer_id = %s", (peerId,))
                events.append(match)
        elif me["status"] == "matched" and me.get("room_id"):
            if not me.get("match_notified"):
                events.append({
                    "event": "match:found",
                    "roomId": me["room_id"],
                    "selfId": me["peer_id"],
                    "peerId": me["partner_id"],
                    "peerAlias": me["partner_alias"],
                    "selfAlias": me["alias"],
                    "matchType": "local" if me.get("zip_code") else "global",
                })
                conn.execute("UPDATE connect_peers SET match_notified = 1 WHERE peer_id = %s", (peerId,))
            rows = conn.execute(
                """SELECT msg_id, sender_id, sender_alias, text, shared_item, created_at
                     FROM connect_messages
                    WHERE room_id = %s AND sender_id != %s AND created_at > %s
                    ORDER BY created_at ASC""",
                (me["room_id"], peerId, after),
            ).fetchall()
            for r in rows:
                room_id = me["room_id"]
                decrypted_text = decrypt_field(r["text"], f"connect:{room_id}:text")
                if decrypted_text is None:
                    decrypted_text = ""
                shared = None
                if r.get("shared_item"):
                    try:
                        decrypted_shared = decrypt_field(r["shared_item"], f"connect:{room_id}:shared")
                        shared = json.loads(decrypted_shared) if decrypted_shared else None
                    except Exception:
                        shared = None
                events.append({
                    "event": "chat:message",
                    "id": r["msg_id"],
                    "text": decrypted_text,
                    "sharedItem": shared,
                    "senderId": r["sender_id"],
                    "senderAlias": r["sender_alias"],
                    "timestamp": float(r["created_at"]),
                })
        elif me["status"] == "peer_left":
            events.append({"event": "peer:disconnected"})
            conn.execute("UPDATE connect_peers SET status = 'idle' WHERE peer_id = %s", (peerId,))

        conn.commit()
        return {"events": events, "serverTime": now}


@router.post("/http/send")
def http_send_message(payload: Dict = Body(...)):
    now = time.time()
    peer_id = str(payload.get("peerId") or "").strip()
    text = str(payload.get("text") or "")[:MAX_TEXT_LENGTH]
    shared = payload.get("sharedItem")
    if not peer_id or (not text.strip() and not shared):
        return {"ok": False}

    with _get_db() as conn:
        _ensure_http_tables(conn)
        me = conn.execute("SELECT * FROM connect_peers WHERE peer_id = %s", (peer_id,)).fetchone()
        if not me or me["status"] != "matched" or not me.get("room_id"):
            return {"ok": False}
        msg_id = str(payload.get("id") or uuid.uuid4().hex[:10])
        room_id = me["room_id"]
        enc_text = encrypt_field(text, f"connect:{room_id}:text") if text else ""
        enc_shared = encrypt_field(json.dumps(shared), f"connect:{room_id}:shared") if isinstance(shared, dict) else None
        conn.execute(
            """INSERT INTO connect_messages
                   (msg_id, room_id, sender_id, sender_alias, text, shared_item, created_at)
               VALUES (%s, %s, %s, %s, %s, %s, %s)""",
            (
                msg_id,
                room_id,
                peer_id,
                me["alias"],
                enc_text,
                enc_shared,
                now,
            ),
        )
        conn.execute("UPDATE connect_peers SET last_seen_at = %s WHERE peer_id = %s", (now, peer_id))
        conn.commit()
        return {"ok": True, "id": msg_id, "timestamp": now}


@router.post("/http/cancel")
def http_cancel(payload: Dict = Body(default={})):
    peer_id = str(payload.get("peerId") or "").strip()
    if not peer_id:
        return {"ok": True}
    with _get_db() as conn:
        _ensure_http_tables(conn)
        me = conn.execute("SELECT * FROM connect_peers WHERE peer_id = %s", (peer_id,)).fetchone()
        if me:
            if me.get("room_id"):
                conn.execute("DELETE FROM connect_messages WHERE room_id = %s", (me["room_id"],))
            if me.get("status") == "matched" and me.get("partner_id"):
                conn.execute(
                    "UPDATE connect_peers SET status = 'peer_left', partner_id = NULL, partner_alias = NULL WHERE peer_id = %s AND status = 'matched'",
                    (me["partner_id"],),
                )
            conn.execute("DELETE FROM connect_peers WHERE peer_id = %s", (peer_id,))
        conn.commit()
    return {"ok": True}
