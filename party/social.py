"""Christmas guest accounts and private, event-scoped guest messages."""

import base64
import binascii
import hmac
import io
import os
import secrets
from functools import partial
from datetime import timedelta
from typing import Annotated, Literal
from uuid import UUID, uuid4

import requests
from cachecontrol import CacheControl
from cachecontrol.cache import DictCache
from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from google.auth import exceptions as google_errors
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2 import id_token
from PIL import Image, ImageOps
from pydantic import Field, StringConstraints
from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.exc import IntegrityError

from db import AsyncSessionLocal
from party.access import check_browser_write, digest, get_event, get_session, issue_session, limit, utc
from party.models import PartyMember, PartyMessage, PartyOrder, PartyProfile, PartySong, utcnow
from party.orders import lock_event
from party.schema import Label, Payload

router = APIRouter(prefix="/api")
_google_certs = DictCache()


class GoogleCredential(Payload):
    credential: str = Field(min_length=1, max_length=8192)


class ProfileUpdate(Payload):
    name: Label
    avatar: Literal["initial", "star", "tree", "robin", "snow", "bell", "photo"]
    acceptsMessages: bool


class PhotoUpload(Payload):
    data: str = Field(min_length=1, max_length=220_000)


class MessageDraft(Payload):
    key: UUID
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class MessagesSetting(Payload):
    enabled: bool


def google_client_id() -> str:
    return os.environ.get("PARTY_GOOGLE_CLIENT_ID") or os.environ.get("WC_GOOGLE_CLIENT_ID", "")


def verify_google_credential(credential: str, client_id: str) -> dict:
    with CacheControl(requests.Session(), cache=_google_certs) as session:
        transport = partial(GoogleRequest(session=session), timeout=5)
        return id_token.verify_oauth2_token(credential, transport, client_id)


async def verified_google(credential: str, client_id: str) -> dict:
    try:
        return await run_in_threadpool(verify_google_credential, credential, client_id)
    except google_errors.TransportError:
        raise HTTPException(502, "Google sign-in could not be reached. Try again.") from None
    except (google_errors.GoogleAuthError, ValueError):
        raise HTTPException(401, "Google could not verify that sign-in. Try again.") from None


def public_profile(profile: PartyProfile) -> dict:
    return {"id": profile.id, "name": profile.name, "avatar": profile.avatar, "photoVersion": profile.photo_version}


async def account(db, request: Request, public_id: str, *, write=False):
    if write:
        check_browser_write(request)
    event = await get_event(db, public_id, public=True)
    if write:
        event = await lock_event(db, event.id)
    guest = await get_session(db, request, event, "guest")
    if not guest.profile_id:
        raise HTTPException(401, "Sign in to open your party profile.")
    member = await db.get(PartyMember, (event.id, guest.profile_id))
    profile = await db.get(PartyProfile, guest.profile_id)
    if not member or not profile:
        raise HTTPException(401, "Sign in to open your party profile.")
    return event, profile, member


@router.post("/guest/{public_id}/account/challenge")
async def google_challenge(public_id: str, request: Request):
    client_id = google_client_id()
    if not client_id:
        raise HTTPException(503, "Google sign-in is unavailable here.")
    check_browser_write(request)
    limit(request, "google-challenge", 60)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, public_id, public=True)
        event = await lock_event(db, event.id)
        guest = await get_session(db, request, event, "guest")
        if event.state == "closed" or guest.profile_id:
            raise HTTPException(409, "Sign-in is unavailable for this session.")
        nonce = secrets.token_urlsafe(32)
        guest.google_challenge = digest(nonce)
        guest.google_expires = utcnow() + timedelta(minutes=10)
    return {"clientId": client_id, "nonce": nonce}


@router.post("/guest/{public_id}/account/login")
async def google_login(public_id: str, body: GoogleCredential, request: Request, response: Response):
    check_browser_write(request)
    limit(request, "google-login", 45)
    client_id = google_client_id()
    if not client_id:
        raise HTTPException(503, "Google sign-in is unavailable here.")
    async with AsyncSessionLocal() as db:
        event = await get_event(db, public_id, public=True)
        guest = await get_session(db, request, event, "guest")
        if not guest.google_challenge:
            raise HTTPException(401, "Open Google sign-in again.")
    claims = await verified_google(body.credential, client_id)
    sub, nonce = claims.get("sub"), claims.get("nonce")
    if not isinstance(sub, str) or not 0 < len(sub) <= 255 or not isinstance(nonce, str):
        raise HTTPException(401, "Google could not verify that sign-in. Try again.")
    name = (str(claims.get("given_name") or claims.get("name") or "Party guest").strip()[:30] or "Party guest")
    try:
        async with AsyncSessionLocal.begin() as db:
            event = await get_event(db, public_id, public=True)
            event = await lock_event(db, event.id)
            guest = await get_session(db, request, event, "guest")
            if (event.state == "closed" or guest.profile_id or not guest.google_challenge or not guest.google_expires
                    or utc(guest.google_expires) <= utcnow() or not hmac.compare_digest(guest.google_challenge, digest(nonce))):
                raise HTTPException(401, "This Google sign-in expired. Open it again.")
            profile = await db.scalar(select(PartyProfile).where(PartyProfile.google_sub == sub))
            if profile is None:
                profile = PartyProfile(id=str(uuid4()), google_sub=sub, name=name)
                db.add(profile)
                await db.flush()
            if await db.get(PartyMember, (event.id, profile.id)) is None:
                db.add(PartyMember(event_id=event.id, profile_id=profile.id))
            # Move this browser's anonymous history to the account. Both the
            # move and invalidation of its old cookie commit together.
            for row in (PartyOrder, PartySong):
                await db.execute(update(row).where(row.event_id == event.id, row.guest == guest.digest).values(guest=profile.id))
            await db.delete(guest)
            session = issue_session(db, request, response, event, "guest")
            session.profile_id = profile.id
            session.ballot_key = guest.vote_key
    except IntegrityError:
        raise HTTPException(409, "The party could not finish signing you in. Please try again.") from None
    return {"profile": public_profile(profile)}


@router.post("/guest/{public_id}/account/logout")
async def google_logout(public_id: str, request: Request, response: Response):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, public_id, public=True)
        event = await lock_event(db, event.id)
        guest = await get_session(db, request, event, "guest")
        if guest.profile_id:
            await db.delete(guest)
            issue_session(db, request, response, event, "guest").ballot_key = guest.vote_key
    return {"signedOut": True}


@router.get("/guest/{public_id}/account")
async def profile_view(public_id: str, request: Request):
    async with AsyncSessionLocal() as db:
        event, profile, member = await account(db, request, public_id)
        orders = list(await db.execute(select(PartyOrder.state, PartyOrder.items).where(
            PartyOrder.event_id == event.id, PartyOrder.guest == profile.id
        )))
        served = [items for state, items in orders if state == "served"]
        songs = await db.scalar(select(func.count()).select_from(PartySong).where(
            PartySong.event_id == event.id, PartySong.guest == profile.id, PartySong.state == "queued",
        ))
        return {
            **public_profile(profile), "acceptsMessages": member.accepts_messages,
            "stats": {"orders": len(orders), "drinksServed": sum(
                item["quantity"] for items in served for item in items
            ), "songsQueued": songs},
        }


@router.put("/guest/{public_id}/account")
async def profile_save(public_id: str, body: ProfileUpdate, request: Request):
    async with AsyncSessionLocal.begin() as db:
        _, profile, member = await account(db, request, public_id, write=True)
        if body.avatar == "photo" and not profile.photo:
            raise HTTPException(422, "Choose a photo to upload first.")
        if body.avatar != "photo" and profile.photo:
            profile.photo = None
            profile.photo_version += 1
        profile.name = body.name
        profile.avatar = body.avatar
        member.accepts_messages = body.acceptsMessages
        return {"profile": public_profile(profile)}


def normalise_photo(data: str) -> bytes:
    try:
        source = base64.b64decode(data, validate=True)
        with Image.open(io.BytesIO(source), formats=["JPEG", "PNG", "WEBP"]) as original:
            if max(original.size) > 4096:
                raise ValueError
            original = ImageOps.exif_transpose(original).convert("RGB")
            original.thumbnail((320, 320))
            target = io.BytesIO()
            original.save(target, format="JPEG", quality=84)
            return target.getvalue()
    except (ValueError, binascii.Error, OSError, Image.DecompressionBombError):
        raise HTTPException(422, "Choose a JPEG, PNG or WebP photo.") from None


@router.put("/guest/{public_id}/account/photo")
async def profile_photo(public_id: str, body: PhotoUpload, request: Request):
    check_browser_write(request)
    limit(request, "profile-photo", 45)
    photo = await run_in_threadpool(normalise_photo, body.data)
    async with AsyncSessionLocal.begin() as db:
        _, profile, _ = await account(db, request, public_id, write=True)
        profile.photo = photo
        profile.photo_version += 1
        profile.avatar = "photo"
        return {"profile": public_profile(profile)}


@router.get("/guest/{public_id}/account/photo/{profile_id}")
async def read_photo(public_id: str, profile_id: UUID, request: Request):
    async with AsyncSessionLocal() as db:
        event, own, member = await account(db, request, public_id)
        if own.id == str(profile_id):
            profile = own
        elif event.messages_enabled and event.state != "closed" and member.accepts_messages:
            their_membership = await db.get(PartyMember, (event.id, str(profile_id)))
            profile = await db.get(PartyProfile, str(profile_id)) if their_membership and their_membership.accepts_messages else None
        else:
            profile = None
        if not profile or profile.avatar != "photo" or not profile.photo:
            raise HTTPException(404, "Photo not found.")
        return Response(profile.photo, media_type="image/jpeg", headers={"Cache-Control": "private, no-store"})


def message_view(row: PartyMessage) -> dict:
    return {"id": row.id, "from": row.sender, "to": row.recipient, "body": row.body, "created": utc(row.created)}


@router.get("/guest/{public_id}/messages")
async def message_directory(public_id: str, request: Request):
    async with AsyncSessionLocal() as db:
        event, profile, member = await account(db, request, public_id)
        enabled = event.messages_enabled and event.state != "closed"
        peers = []
        if enabled and member.accepts_messages:
            unread = select(PartyMessage.sender, func.count().label("count")).where(
                PartyMessage.event_id == event.id, PartyMessage.recipient == profile.id, PartyMessage.read.is_(False),
            ).group_by(PartyMessage.sender).subquery()
            result = await db.execute(select(PartyProfile, unread.c.count).join(
                PartyMember, PartyMember.profile_id == PartyProfile.id
            ).outerjoin(unread, unread.c.sender == PartyProfile.id).where(
                PartyMember.event_id == event.id, PartyMember.accepts_messages.is_(True), PartyProfile.id != profile.id,
            ).order_by(PartyProfile.name, PartyProfile.id).limit(100))
            peers = [{**public_profile(peer), "unread": count or 0} for peer, count in result]
        return {"enabled": enabled, "optedIn": member.accepts_messages, "guests": peers}


async def conversation(db, request: Request, public_id: str, peer: UUID, *, write=False):
    event, profile, member = await account(db, request, public_id, write=write)
    other = await db.get(PartyMember, (event.id, str(peer)))
    if not event.messages_enabled or event.state == "closed":
        raise HTTPException(409, "Party messages are closed.")
    if not member.accepts_messages or not other or not other.accepts_messages or str(peer) == profile.id:
        raise HTTPException(404, "This conversation is unavailable.")
    return event, profile


@router.get("/guest/{public_id}/messages/{peer}")
async def read_messages(public_id: str, peer: UUID, request: Request):
    async with AsyncSessionLocal() as db:
        event, profile = await conversation(db, request, public_id, peer)
        rows = await db.scalars(select(PartyMessage).where(PartyMessage.event_id == event.id, or_(
            and_(PartyMessage.sender == profile.id, PartyMessage.recipient == str(peer)),
            and_(PartyMessage.sender == str(peer), PartyMessage.recipient == profile.id),
        )).order_by(PartyMessage.id.desc()).limit(80))
        return {"messages": [message_view(row) for row in reversed(list(rows))]}


@router.post("/guest/{public_id}/messages/{peer}", status_code=201)
async def send_message(public_id: str, peer: UUID, body: MessageDraft, request: Request):
    check_browser_write(request)
    limit(request, "party-message", 180)
    async with AsyncSessionLocal.begin() as db:
        event, profile = await conversation(db, request, public_id, peer, write=True)
        existing = await db.scalar(select(PartyMessage).where(
            PartyMessage.event_id == event.id, PartyMessage.sender == profile.id, PartyMessage.key == str(body.key),
        ))
        if existing:
            if (existing.recipient, existing.body) != (str(peer), body.body):
                raise HTTPException(409, "This message has already been submitted with different details.")
            return message_view(existing)
        count = await db.scalar(select(func.count()).select_from(PartyMessage).where(
            PartyMessage.event_id == event.id, PartyMessage.sender == profile.id,
            PartyMessage.created > utcnow() - timedelta(minutes=1),
        ))
        if count >= 12:
            raise HTTPException(429, "Give your friends a moment before sending another message.")
        row = PartyMessage(event_id=event.id, sender=profile.id, recipient=str(peer), key=str(body.key), body=body.body)
        db.add(row)
        await db.flush()
        return message_view(row)


@router.post("/guest/{public_id}/messages/{peer}/read/{through}")
async def mark_read(public_id: str, peer: UUID, through: int, request: Request):
    async with AsyncSessionLocal.begin() as db:
        event, profile = await conversation(db, request, public_id, peer, write=True)
        await db.execute(update(PartyMessage).where(
            PartyMessage.event_id == event.id, PartyMessage.recipient == profile.id, PartyMessage.sender == str(peer),
            PartyMessage.id <= through, PartyMessage.read.is_(False),
        ).values(read=True))
        return {"read": True}


@router.put("/host/{event_id}/messages")
async def host_messages(event_id: str, body: MessagesSetting, request: Request):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        event = await lock_event(db, event_id)
        event.messages_enabled = body.enabled
    return {"enabled": body.enabled}
