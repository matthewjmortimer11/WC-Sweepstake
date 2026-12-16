"""Party guest requests and Spotify queueing."""

import asyncio
import hmac
import os
import re
import secrets
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from math import ceil
from time import monotonic
from typing import Annotated, Literal
from urllib.parse import urlsplit
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, StringConstraints
from sqlalchemy import select, update

from db import AsyncSessionLocal
from party import spotify
from party.access import check_browser_write, get_event, get_session, limit, public_origin, utc
from party.models import PartyMusic, PartySession, PartySong, utcnow
from party.orders import lock_event
from party.schema import DisplaySettings

OAUTH_COOKIE = "wheesht_spotify_oauth"
UNRESOLVED = ("pending", "sending", "uncertain")
# A song added straight to Spotify can be added again once this long has passed.
REPEAT_MINUTES = 10
TRACK_ID = re.compile(r"[A-Za-z0-9]{22}")
_display_cache: dict[str, tuple[float, dict | None]] = {}
_display_locks: dict[str, asyncio.Lock] = {}
SongText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
SongLabel = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=30)]


def music_enabled() -> bool:
    return os.getenv("PARTY_MUSIC_ENABLED") == "1"


def require_music():
    if not music_enabled():
        raise HTTPException(404, "Song requests aren’t available.")


router = APIRouter(prefix="/api", dependencies=[Depends(require_music)])


class SongDraft(BaseModel):
    key: UUID
    label: SongLabel
    title: SongText
    link: Annotated[str, StringConstraints(strip_whitespace=True, max_length=400)] = ""


class Availability(BaseModel):
    accepting: bool


class SongAction(BaseModel):
    action: Literal["queue", "handled", "declined"]
    device: Annotated[str, StringConstraints(min_length=1, max_length=128)] | None = None


def track_id(link: str) -> str | None:
    if not link:
        return None
    if link.startswith("spotify:track:"):
        identifier = link.removeprefix("spotify:track:")
    else:
        try:
            url = urlsplit(link)
        except ValueError:
            raise HTTPException(422, "Paste a Spotify link to a single track.") from None
        if url.scheme != "https" or url.netloc != "open.spotify.com":
            raise HTTPException(422, "Paste a Spotify link to a single track.")
        match = re.fullmatch(r"/(?:intl-[a-z]{2}/)?track/([^/]+)/?", url.path)
        identifier = match[1] if match else ""
    if not TRACK_ID.fullmatch(identifier):
        raise HTTPException(422, "Paste a Spotify link to a single track.")
    return identifier


def view(song: PartySong, *, host: bool = False) -> dict:
    state = song.state
    if state == "sending" and utc(song.updated) <= utcnow() - timedelta(seconds=45):
        state = "uncertain"
    return {
        "id": song.id, "title": song.title, "trackId": song.track_id,
        "state": state, **({"label": song.label} if host else {}),
    }


def connection(music: PartyMusic | None, event_id: str) -> bool:
    if not spotify.configured() or not music or not music.credentials:
        return False
    return (spotify.unseal("tokens", music.credentials) or {}).get("event") == event_id


def can_request(event, music: PartyMusic | None) -> bool:
    return event.state != "closed" and bool(music and music.accepting)


async def song_quota(db, event, guest_key: str) -> dict:
    """Requests this guest has used inside the reset window, and when the oldest one comes back."""
    rules = DisplaySettings.model_validate(event.settings).songs
    counted = select(PartySong.created).where(
        PartySong.event_id == event.id, PartySong.guest == guest_key, PartySong.state.not_in(("failed", "declined")),
    )
    if rules.resetMinutes:
        counted = counted.where(PartySong.created >= utcnow() - timedelta(minutes=rules.resetMinutes))
    used = list(await db.scalars(counted.order_by(PartySong.created.asc())))
    next_at = utc(used[0]) + timedelta(minutes=rules.resetMinutes) if used and rules.resetMinutes else None
    return {"limit": rules.perGuest, "used": len(used), "resetMinutes": rules.resetMinutes,
            "nextAt": next_at.isoformat() if next_at else None}


async def get_or_create_music(db, event_id: str) -> PartyMusic:
    music = await db.get(PartyMusic, event_id)
    if music is None:
        music = PartyMusic(event_id=event_id, accepting=False)
        db.add(music)
    return music


@router.get("/guest/{public_id}/music")
async def guest_music(public_id: str, request: Request):
    async with AsyncSessionLocal() as db:
        event = await get_event(db, public_id, public=True)
        guest = await get_session(db, request, event, "guest", required=False)
        music = await db.get(PartyMusic, event.id)
        songs = await db.scalars(select(PartySong).where(
            PartySong.event_id == event.id, PartySong.guest == guest.guest_key, PartySong.state != "failed"
        ).order_by(PartySong.created.desc()).limit(20)) if guest else []
        rules = DisplaySettings.model_validate(event.settings).songs
        return {
            "accepting": bool(guest and can_request(event, music)), "search": connection(music, event.id),
            "songs": [view(song) for song in songs],
            "quota": await song_quota(db, event, guest.guest_key) if guest else {
                "limit": rules.perGuest, "used": 0, "resetMinutes": rules.resetMinutes, "nextAt": None,
            },
        }


@router.get("/guest/{public_id}/music/search")
async def guest_search(public_id: str, request: Request, q: Annotated[str, Query(min_length=2, max_length=400)]):
    limit(request, "music-search", 40)
    async with AsyncSessionLocal() as db:
        event = await get_event(db, public_id, public=True)
        await get_session(db, request, event, "guest")
        if not can_request(event, await db.get(PartyMusic, event.id)):
            raise HTTPException(409, "Song requests are paused.")
        event_id = event.id
    query = q.strip()
    if query.lower().startswith(("https://", "http://", "spotify:")):
        identifier = track_id(query)
        return {"tracks": [await spotify.track(await spotify.access_token(event_id), identifier)]}
    if len(query) < 2 or len(query) > 120:
        raise HTTPException(422, "Search for a song or artist, or paste a Spotify track link.")
    return {"tracks": await spotify.search(await spotify.access_token(event_id), query)}


@router.post("/guest/{public_id}/music", status_code=201)
async def request_song(public_id: str, draft: SongDraft, request: Request):
    return await submit_song(public_id, draft, request, direct=False)


@router.post("/guest/{public_id}/music/queue", status_code=201)
async def guest_queue(public_id: str, draft: SongDraft, request: Request):
    return await submit_song(public_id, draft, request, direct=True)


async def submit_song(public_id: str, draft: SongDraft, request: Request, *, direct: bool):
    check_browser_write(request)
    limit(request, "music-submit", 60)
    identifier = track_id(draft.link)
    if direct and not identifier:
        raise HTTPException(422, "Choose a Spotify track to add.")
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, public_id, public=True)
        event = await lock_event(db, event.id)
        guest = await get_session(db, request, event, "guest")
        prior = await db.scalar(select(PartySong).where(
            PartySong.event_id == event.id, PartySong.guest == guest.guest_key, PartySong.key == str(draft.key),
        ))
        if prior:
            if (prior.title, prior.label, prior.track_id) != (draft.title, draft.label, identifier):
                raise HTTPException(409, "This request was already submitted with different details.")
            if not direct or prior.state != "failed":
                return view(prior)
        music = await db.get(PartyMusic, event.id)
        if not can_request(event, music):
            raise HTTPException(409, "Song requests are paused.")
        if direct and not connection(music, event.id):
            raise HTTPException(409, "The host needs to connect Spotify first.")
        quota = await song_quota(db, event, guest.guest_key)
        if quota["used"] >= quota["limit"]:
            if quota["nextAt"]:
                wait = max(1, ceil((utc(datetime.fromisoformat(quota["nextAt"])) - utcnow()).total_seconds() / 60))
                raise HTTPException(409, f"You’ve used your song requests for now. Another comes back in {wait} "
                                         f"{'minute' if wait == 1 else 'minutes'}.")
            raise HTTPException(409, "You’ve used all your song requests.")
        active = list(await db.scalars(select(PartySong).where(
            PartySong.event_id == event.id, PartySong.state.in_(UNRESOLVED)
        ).limit(25)))
        if len(active) >= 25:
            raise HTTPException(409, "The song list is full. Try again after the host catches up.")
        if any((identifier and song.track_id == identifier) or
               (not identifier and song.title.casefold() == draft.title.casefold()) for song in active):
            raise HTTPException(409, "This track is already being added or requested.")
        if direct:
            recent = await db.scalar(select(PartySong.id).where(
                PartySong.event_id == event.id, PartySong.track_id == identifier, PartySong.state == "queued",
                PartySong.updated >= utcnow() - timedelta(minutes=REPEAT_MINUTES),
            ).limit(1))
            if recent:
                raise HTTPException(409, f"This song was added in the last {REPEAT_MINUTES} minutes. "
                                         "It can go on again after that.")
        song = prior or PartySong(id=str(uuid4()), event_id=event.id, guest=guest.guest_key, key=str(draft.key),
                                   title=draft.title, label=draft.label, track_id=identifier)
        song.state, song.updated = ("sending" if direct else "pending"), utcnow()
        if prior is None:
            db.add(song)
        if not direct:
            return view(song)
        event_id, song_id = event.id, song.id
    return await send_song(event_id, song_id, identifier)


@router.get("/host/{event_id}/music")
async def host_music(event_id: str, request: Request):
    async with AsyncSessionLocal() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        music = await db.get(PartyMusic, event.id)
        pending = await db.scalars(select(PartySong).where(
            PartySong.event_id == event.id, PartySong.state.in_(UNRESOLVED)
        ).order_by(PartySong.created))
        history = await db.scalars(select(PartySong).where(
            PartySong.event_id == event.id, PartySong.state.not_in((*UNRESOLVED, "failed"))
        ).order_by(PartySong.created.desc()).limit(20))
        return {"accepting": can_request(event, music), "closed": event.state == "closed",
                "configured": spotify.configured(), "connected": connection(music, event.id),
                "songs": [view(song, host=True) for song in [*pending, *history]]}


@router.put("/host/{event_id}/music")
async def set_availability(event_id: str, change: Availability, request: Request):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        event = await lock_event(db, event.id)
        if event.state == "closed" and change.accepting:
            raise HTTPException(409, "The party has ended.")
        music = await get_or_create_music(db, event.id)
        music.accepting = change.accepting
    return {"accepting": change.accepting}


async def playback_sample(token: str) -> dict | None:
    try:
        async with asyncio.timeout(2.5):
            playback = await spotify.playback_state(token)
    except (HTTPException, TimeoutError):
        return None
    if not isinstance(playback, dict) or not isinstance(playback.get("item"), dict):
        return None
    item = playback["item"]
    progress, duration = playback.get("progress_ms"), item.get("duration_ms")
    if type(progress) is not int or type(duration) is not int or not 0 <= progress <= duration or not duration:
        return None
    return {"trackId": item.get("id"), "progressMs": progress, "durationMs": duration,
            "playing": playback.get("is_playing") is True, "sampled": monotonic()}


async def cached_queue(event_id: str) -> dict | None:
    async with _display_locks.setdefault(event_id, asyncio.Lock()):
        expires, snapshot = _display_cache.get(event_id, (0, None))
        if monotonic() < expires:
            return snapshot
        try:
            async with asyncio.timeout(5):
                token = await spotify.access_token(event_id)
                queue, playback = await asyncio.gather(spotify.queue_snapshot(token), playback_sample(token))
                snapshot = {**queue, "playback": playback} if isinstance(queue, dict) else None
        except (HTTPException, TimeoutError):
            snapshot = None
        _display_cache[event_id] = (monotonic() + (12 if snapshot is not None else 20), snapshot)
        return snapshot


def display_track(item) -> dict | None:
    if not isinstance(item, dict):
        return None
    identifier, kind, title = item.get("id"), item.get("type"), item.get("name")
    if not isinstance(identifier, str) or not TRACK_ID.fullmatch(identifier) or kind not in ("track", "episode") or not title:
        return None
    artists = [artist["name"] for artist in (item.get("artists") or []) if artist.get("name")]
    if kind == "episode" and (item.get("show") or {}).get("name"):
        artists = [item["show"]["name"]]
    linked = (item.get("linked_from") or {}).get("id")
    return {"id": identifier, "linked": linked, "title": title, "artists": ", ".join(artists),
            "url": f"https://open.spotify.com/{kind}/{identifier}"}


def apply_requesters(tracks: list[dict], songs: list[PartySong]) -> Counter:
    occurrences = Counter(identifier for track in tracks for identifier in {track["id"], track["linked"]} if identifier)
    requests = defaultdict(list)
    for song in songs:
        if song.track_id in occurrences:
            requests[song.track_id].append(song)
    for track in tracks:
        ids = {identifier for identifier in (track["id"], track["linked"]) if identifier}
        matches = [song for identifier in ids for song in requests[identifier]]
        if len(matches) == 1 and all(occurrences[identifier] == 1 for identifier in ids):
            track["requestedBy"] = matches[0].label
    return occurrences


@router.get("/display/{event_id}/music")
async def display_music(event_id: str, request: Request):
    async with AsyncSessionLocal() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "display")
        if not connection(await db.get(PartyMusic, event_id), event_id):
            return {"state": "off"}

    snapshot = await cached_queue(event_id)
    if not isinstance(snapshot, dict) or not isinstance(snapshot.get("queue"), list):
        return {"state": "unavailable"}
    current = display_track(snapshot.get("currently_playing"))
    upcoming = [track for item in snapshot["queue"] if (track := display_track(item))]
    tracks = ([current] if current else []) + upcoming
    now = utcnow()
    async with AsyncSessionLocal.begin() as db:
        songs = list(await db.scalars(select(PartySong).where(
            PartySong.event_id == event_id, PartySong.state.in_(("queued", "handled")),
            PartySong.track_id.is_not(None), PartySong.queue_departed_at.is_(None),
            PartySong.updated > now - timedelta(hours=6),
        )))
        visible = apply_requesters(tracks, songs)
        # A paused or disconnected player can report an empty queue. Only
        # retire tracks on an active snapshot, after allowing the write to settle.
        if current:
            departed = [song.id for song in songs if song.track_id not in visible
                        and utc(song.updated) < now - timedelta(seconds=45)]
            if departed:
                await db.execute(update(PartySong).where(PartySong.id.in_(departed)).values(queue_departed_at=now))
    for track in tracks:
        track.pop("linked", None)
    progress = None
    sample = snapshot.get("playback")
    if current and sample and sample["trackId"] == current["id"]:
        elapsed = max(0, int((monotonic() - sample["sampled"]) * 1000)) if sample["playing"] else 0
        progress = {"positionMs": min(sample["durationMs"], sample["progressMs"] + elapsed),
                    "durationMs": sample["durationMs"], "playing": sample["playing"]}
    return {"state": "ready", "current": current, "upcoming": upcoming[:5],
            "remaining": max(0, len(upcoming) - 5), "progress": progress}


@router.get("/host/{event_id}/music/devices")
async def host_devices(event_id: str, request: Request):
    limit(request, "music-devices", 30)
    async with AsyncSessionLocal() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
    return {"devices": await spotify.devices(await spotify.access_token(event_id))}


def callback_url(request: Request, event_id: str) -> str:
    return public_origin(request) + f"/christmas/api/host/{event_id}/music/callback"


@router.post("/host/{event_id}/music/connect")
async def connect(event_id: str, request: Request, response: Response):
    check_browser_write(request)
    if not spotify.configured():
        raise HTTPException(409, "Spotify isn’t set up yet.")
    limit(request, "music-connect", 12)
    async with AsyncSessionLocal() as db:
        event = await get_event(db, event_id)
        host = await get_session(db, request, event, "host")
    state = secrets.token_urlsafe(32)
    response.set_cookie(OAUTH_COOKIE, spotify.seal("oauth", {"event": event_id, "state": state, "host": host.digest}),
                        path=urlsplit(callback_url(request, event_id)).path,
                        httponly=True, samesite="lax", secure=public_origin(request).startswith("https://"),
                        max_age=600)
    return {"url": spotify.authorize_url(callback_url(request, event_id), state)}


@router.get("/host/{event_id}/music/callback")
async def callback(event_id: str, request: Request, state: str = "", code: str = ""):
    result = "not-connected"
    if not re.fullmatch(r"[a-z0-9-]{1,48}", event_id):
        raise HTTPException(404, "Party not found.")
    if spotify.configured():
        stored = spotify.unseal("oauth", request.cookies.get(OAUTH_COOKIE, ""), ttl=600)
        if stored and stored["event"] == event_id and hmac.compare_digest(stored["state"].encode(), state.encode()) and code:
            async with AsyncSessionLocal() as db:
                host = await db.get(PartySession, stored["host"])
                allowed = host and host.event_id == event_id and host.role == "host" and utc(host.expires) > utcnow()
            if allowed:
                try:
                    token = await spotify.exchange(code, callback_url(request, event_id))
                except HTTPException:
                    result = "authorization-failed"
                else:
                    async with AsyncSessionLocal.begin() as db:
                        await lock_event(db, event_id)
                        music = await get_or_create_music(db, event_id)
                        music.credentials = spotify.seal("tokens", {**token, "event": event_id})
                    _display_cache.pop(event_id, None)
                    result = "connected"
    response = RedirectResponse(f"/christmas/host/{event_id}?spotify={result}#music", status_code=303,
                                headers={"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"})
    response.delete_cookie(OAUTH_COOKIE, path=urlsplit(callback_url(request, event_id)).path)
    return response


@router.post("/host/{event_id}/music/disconnect")
async def disconnect(event_id: str, request: Request):
    check_browser_write(request)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        await lock_event(db, event_id)
        music = await db.get(PartyMusic, event_id)
        if music:
            music.credentials = None
    _display_cache.pop(event_id, None)
    return {"connected": False}


@router.post("/host/{event_id}/music/{song_id}/action")
async def song_action(event_id: str, song_id: UUID, change: SongAction, request: Request):
    check_browser_write(request)
    limit(request, "music-action", 60)
    async with AsyncSessionLocal.begin() as db:
        event = await get_event(db, event_id)
        await get_session(db, request, event, "host")
        await lock_event(db, event_id)
        song = await db.get(PartySong, str(song_id))
        if song is None or song.event_id != event_id:
            raise HTTPException(404, "Song request not found.")
        state = view(song)["state"]
        if state not in ("pending", "uncertain"):
            raise HTTPException(409, "This request has already been handled or is being sent.")
        if change.action != "queue":
            song.state = change.action
            song.updated = utcnow()
            return view(song)
        if state != "pending" or not song.track_id or not change.device:
            raise HTTPException(409, "Choose a Spotify track and playback device before queueing.")
        if not connection(await db.get(PartyMusic, event_id), event_id):
            raise HTTPException(409, "Connect Spotify first.")
        song.state, song.updated = "sending", utcnow()
        track = song.track_id
    return await send_song(event_id, str(song_id), track, change.device)


async def send_song(event_id: str, song_id: str, track: str, device: str | None = None) -> dict:
    guest_add = device is None
    error = None
    try:
        token = await spotify.access_token(event_id)
        if guest_add:
            device = next((player["id"] for player in await spotify.devices(token) if player["active"]), None)
            if not device:
                raise HTTPException(409, "The host needs to start playback in Spotify before you can add a song.")
            await spotify.queue_track(token, track, device, reject_existing=True)
        else:
            await spotify.queue_track(token, track, device)
        final = "queued"
        _display_cache.pop(event_id, None)
    except HTTPException as problem:
        final, error = ("failed" if guest_add else "pending"), problem
    except spotify.QueueUnknown:
        final = "uncertain"
        error = HTTPException(503, "Spotify didn’t confirm the add. Check the queue with the host." if guest_add else
                              "Spotify didn’t confirm. Check its queue before marking this request as added.")

    async with AsyncSessionLocal.begin() as db:
        song = await db.get(PartySong, song_id)
        if song.state == "sending":
            song.state, song.updated = final, utcnow()
        result = view(song)
    if error:
        raise error
    return result
