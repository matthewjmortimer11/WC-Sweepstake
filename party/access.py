from __future__ import annotations

import hashlib
import hmac
import os
import secrets
from collections import defaultdict, deque
from datetime import timedelta, timezone
from time import monotonic
from urllib.parse import urlsplit

from fastapi import HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from party.models import PartyEvent, PartySession, utcnow

COOKIE = {"host": "wheesht_party_host", "guest": "wheesht_party_guest", "display": "wheesht_party_display"}
SESSION_HOURS = {"host": 12, "guest": 24, "display": 36}
_auth_attempts: dict[tuple[str, str], deque[float]] = defaultdict(deque)


def cookie_path(request: Request) -> str:
    if request.url.path.startswith("/party/"):
        return "/party/"
    return "/christmas/"


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def utc(value):
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value


def public_origin(request: Request) -> str:
    return os.environ.get("PARTY_PUBLIC_ORIGIN", "").rstrip("/") or f"{request.url.scheme}://{request.url.netloc}"


def check_browser_write(request: Request) -> None:
    origin = request.headers.get("origin")
    if origin and origin != public_origin(request):
        raise HTTPException(403, "Open this party on its own site.")
    # Browsers cannot attach this header from a different origin without a
    # preflight, and the party API does not grant cross-origin requests.
    if request.headers.get("x-party-request") != "1":
        raise HTTPException(403, "Refresh the party page and try again.")
    content_length = request.headers.get("content-length", "")
    if content_length.isdigit() and int(content_length) > 256_000:
        raise HTTPException(413, "This update is too large.")


IP_ONLY_LIMITS = {"host", "join", "pair", "google-challenge", "google-login", "music-connect"}


def limit(request: Request, kind: str, count: int, window: float = 60) -> None:
    address = request.client.host if request.client else "unknown"
    # A whole party shares one Wi-Fi address, so guest actions are counted per phone.
    guest = request.cookies.get(COOKIE["guest"], "")
    if guest and kind not in IP_ONLY_LIMITS:
        address = "guest:" + digest(guest)[:24]
    now = monotonic()
    if len(_auth_attempts) >= 1000:
        for key, entries in list(_auth_attempts.items()):
            if not entries or entries[-1] < now - 300:
                del _auth_attempts[key]
        if len(_auth_attempts) >= 1000 and (kind, address) not in _auth_attempts:
            raise HTTPException(429, "Too many attempts. Try again in a minute.")
    entries = _auth_attempts[(kind, address)]
    while entries and entries[0] <= now - window:
        entries.popleft()
    if len(entries) >= count:
        raise HTTPException(429, "Too many attempts. Try again in a minute.")
    entries.append(now)


def verify_host(request: Request, trial: str) -> None:
    limit(request, "host", 12)
    secret = os.environ.get("PARTY_HOST_SECRET", "")
    if len(secret) < 24:
        raise HTTPException(503, "Host sign in is not configured.")
    if not hmac.compare_digest(digest(secret), digest(trial)):
        raise HTTPException(401, "That host passphrase did not match.")


async def get_event(db: AsyncSession, key: str, *, public: bool = False) -> PartyEvent:
    if len(key) > 48:
        raise HTTPException(404, "Party not found.")
    event = (await db.scalar(select(PartyEvent).where(PartyEvent.public_id == key))
             if public else await db.get(PartyEvent, key))
    if event is None:
        raise HTTPException(404, "Party not found.")
    return event


async def get_session(db: AsyncSession, request: Request, event: PartyEvent, role: str,
                      required: bool = True) -> PartySession | None:
    token = request.cookies.get(COOKIE[role], "")
    session = await db.get(PartySession, digest(token)) if 20 < len(token) < 100 else None
    if session and session.event_id == event.id and session.role == role and utc(session.expires) > utcnow():
        return session
    if required:
        raise HTTPException(401, "Sign in or pair this device to continue.")
    return None


def issue_session(db: AsyncSession, request: Request, response: Response,
                  event: PartyEvent, role: str) -> PartySession:
    token = secrets.token_urlsafe(32)
    ttl = timedelta(hours=SESSION_HOURS[role])
    session = PartySession(digest=digest(token), event_id=event.id, role=role, expires=utcnow() + ttl)
    db.add(session)
    response.set_cookie(
        COOKIE[role], token, path=cookie_path(request), httponly=True, samesite="strict",
        secure=urlsplit(public_origin(request)).scheme == "https", max_age=int(ttl.total_seconds()),
    )
    return session
