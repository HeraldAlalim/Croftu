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
import time
import uuid
from typing import Dict, List, Optional, Set

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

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
    if custom_alias and custom_alias.strip():
        return custom_alias.strip()[:40]
    return random.choice(PSEUDONYMS)


async def _send(ws: WebSocket, payload: Dict) -> None:
    try:
        await ws.send_text(json.dumps(payload))
    except Exception:
        pass


def _zip_code(raw: str) -> str:
    return str(raw or "").strip()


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
