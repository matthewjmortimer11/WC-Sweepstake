"""Spotify's Personal Web API for the host's own playback account."""

import asyncio
import base64
import hashlib
import json
import os
from time import time
from urllib.parse import urlencode

import httpx
from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException
from sqlalchemy import update

from db import AsyncSessionLocal
from party.models import PartyMusic

ACCOUNTS = "https://accounts.spotify.com"
API = "https://api.spotify.com/v1"
SCOPES = "user-read-playback-state user-modify-playback-state"
_blocked: dict[tuple[str, str], tuple[float, str]] = {}
_search_cache: dict[tuple[str, str], tuple[float, list[dict]]] = {}


def configured() -> bool:
    return bool(os.getenv("PARTY_SPOTIFY_CLIENT_ID") and os.getenv("PARTY_SPOTIFY_CLIENT_SECRET"))


def _client_secret() -> str:
    return os.environ["PARTY_SPOTIFY_CLIENT_SECRET"]


def _cipher(purpose: str) -> Fernet:
    material = hashlib.sha256(f"wheesht-party:{purpose}:{_client_secret()}".encode()).digest()
    return Fernet(base64.urlsafe_b64encode(material))


def seal(purpose: str, value: dict) -> str:
    return _cipher(purpose).encrypt(json.dumps(value).encode()).decode()


def unseal(purpose: str, value: str, ttl: int | None = None) -> dict | None:
    try:
        return json.loads(_cipher(purpose).decrypt(value.encode(), ttl=ttl))
    except (InvalidToken, ValueError):
        return None


def authorize_url(redirect_uri: str, state: str) -> str:
    return ACCOUNTS + "/authorize?" + urlencode({
        "client_id": os.environ["PARTY_SPOTIFY_CLIENT_ID"],
        "response_type": "code", "redirect_uri": redirect_uri, "scope": SCOPES, "state": state,
        "show_dialog": "true",
    })


async def _grant(data: dict, previous_refresh: str = "") -> dict:
    try:
        async with httpx.AsyncClient(timeout=4) as client:
            response = await client.post(ACCOUNTS + "/api/token", data=data, auth=(
                os.environ["PARTY_SPOTIFY_CLIENT_ID"], _client_secret(),
            ))
        if response.status_code in (400, 401, 403):
            raise HTTPException(409, "Spotify didn’t authorize the connection. Reconnect from the Music tab.")
        response.raise_for_status()
        token = response.json()
        refresh = token.get("refresh_token") or previous_refresh
        if not refresh:
            raise ValueError("missing refresh token")
        return {"access": token["access_token"], "refresh": refresh, "expires": time() + int(token["expires_in"])}
    except (httpx.HTTPError, ValueError, KeyError) as error:
        raise HTTPException(503, "Spotify didn’t respond. Try again in a moment.") from error


async def exchange(code: str, redirect_uri: str) -> dict:
    return await _grant({"grant_type": "authorization_code", "code": code, "redirect_uri": redirect_uri})


async def access_token(event_id: str) -> str:
    if not configured():
        raise HTTPException(409, "Spotify isn’t set up yet.")
    async with AsyncSessionLocal.begin() as db:
        music = await db.get(PartyMusic, event_id)
        token = _read_token(music, event_id)
        if token["expires"] > time() + 30:
            return token["access"]
        # Serialize refreshes so two phones can't overwrite a rotated refresh token.
        await db.execute(update(PartyMusic).where(PartyMusic.event_id == event_id).values(accepting=PartyMusic.accepting))
        music = await db.get(PartyMusic, event_id, populate_existing=True)
        token = _read_token(music, event_id)
        if token["expires"] <= time() + 30:
            token = await _grant({"grant_type": "refresh_token", "refresh_token": token["refresh"]}, token["refresh"])
            music.credentials = seal("tokens", {**token, "event": event_id})
        return token["access"]


def _read_token(music: PartyMusic | None, event_id: str) -> dict:
    token = unseal("tokens", music.credentials) if music and music.credentials else None
    if not token or token.get("event") != event_id:
        raise HTTPException(409, "Connect Spotify from the Music tab.")
    return token


class QueueUnknown(Exception):
    """Spotify may have accepted the command before the connection failed."""


async def _call(token: str, path: str, params: dict | None = None, *, queue: bool = False):
    method = "POST" if queue else "GET"
    until, reason = _blocked.get((method, path), (0, ""))
    if time() < until:
        raise HTTPException(429, reason)
    try:
        async with httpx.AsyncClient(timeout=4, headers={"Authorization": "Bearer " + token}) as client:
            response = await client.request(method, API + path, params=params)
        if response.status_code == 204 or (queue and response.is_success):
            return None
        if response.status_code == 401:
            raise HTTPException(409, "Spotify needs to be reconnected in the Music tab.")
        if response.status_code == 403:
            raise HTTPException(409, "Spotify denied access. Check Premium and the app’s User Management, then reconnect.")
        if response.status_code == 404 and queue:
            raise HTTPException(409, "Start Spotify on the selected device and try again.")
        if response.status_code == 429:
            try:
                quota = response.json().get("error", {}).get("reason") == "QUOTA_EXCEEDED"
            except (ValueError, AttributeError):
                quota = False
            retry = response.headers.get("Retry-After", "")
            seconds = max(1, int(retry)) if retry.isdecimal() else (3600 if quota else 3)
            reason = "Spotify’s quota is reached. Use the song inbox until Spotify is available." if quota else (
                "Spotify is limiting requests. Wait a moment and try again."
            )
            _blocked[(method, path)] = (time() + seconds, reason)
            raise HTTPException(429, reason)
        if queue:
            if response.status_code == 400:
                raise HTTPException(409, "Spotify couldn’t queue this track on the selected device.")
            raise QueueUnknown()
        response.raise_for_status()
        return response.json()
    except (httpx.HTTPError, ValueError) as error:
        if queue:
            raise QueueUnknown() from error
        raise HTTPException(503, "Spotify didn’t respond. Try again in a moment.") from error


async def devices(token: str) -> list[dict]:
    data = await _call(token, "/me/player/devices")
    return [{"id": row["id"], "name": row["name"], "active": row["is_active"]}
            for row in data.get("devices", []) if row.get("id") and not row.get("is_restricted")]


def _track_view(data: dict) -> dict:
    """The fields guests see when picking a track, including what tells versions apart."""
    album = data.get("album") or {}
    released = album.get("release_date")
    duration = data.get("duration_ms")
    return {
        "id": data["id"], "name": data["name"], "explicit": bool(data.get("explicit")),
        "artists": ", ".join(artist["name"] for artist in data["artists"]),
        "album": album.get("name", ""),
        "year": released[:4] if isinstance(released, str) and released[:4].isdigit() else "",
        "durationMs": duration if type(duration) is int and duration > 0 else None,
    }


async def search(token: str, query: str) -> list[dict]:
    key = (hashlib.sha256(token.encode()).hexdigest(), query.strip())
    expires, tracks = _search_cache.get(key, (0, []))
    now = time()
    if expires > now:
        return tracks
    data = await _call(token, "/search", {"q": query, "type": "track", "limit": 8})
    tracks = [_track_view(track)
              for track in data["tracks"]["items"] if track and track.get("id") and track.get("is_playable", True)]
    if len(_search_cache) >= 64:
        _search_cache.pop(next(iter(_search_cache)))
    _search_cache[key] = (now + 60, tracks)
    return tracks


async def track(token: str, identifier: str) -> dict:
    data = await _call(token, f"/tracks/{identifier}")
    return _track_view(data)


async def playback_state(token: str) -> dict | None:
    return await _call(token, "/me/player", {"additional_types": "track,episode"})


async def queue_snapshot(token: str) -> dict:
    return await _call(token, "/me/player/queue")


async def _queue_count(token: str, uri: str) -> int:
    snapshot = await queue_snapshot(token)
    tracks = [snapshot.get("currently_playing"), *snapshot["queue"]]
    return sum(
        uri in (track.get("uri"), (track.get("linked_from") or {}).get("uri"))
        for track in tracks if track
    )


def _matches(track: dict | None, uri: str) -> bool:
    return bool(track) and uri in (track.get("uri"), (track.get("linked_from") or {}).get("uri"))


async def queue_track(token: str, track_id: str, device_id: str, *, reject_existing: bool = False) -> None:
    uri = f"spotify:track:{track_id}"
    baseline = None
    playing = False
    try:
        async with asyncio.timeout(1.25):
            snapshot = await queue_snapshot(token)
            playing = _matches(snapshot.get("currently_playing"), uri)
            baseline = sum(_matches(track, uri) for track in [snapshot.get("currently_playing"), *snapshot["queue"]])
    except (HTTPException, TimeoutError, KeyError, TypeError):
        # Spotify can still accept the write even when its queue snapshot is unavailable.
        pass
    # Only the song that is playing right now is refused. Spotify's queue list also holds the rest of the
    # playlist, repeats the last track to fill itself and can keep songs that have already played, so a
    # match there does not mean the song is really coming up. Recent party adds are checked in music.py.
    if reject_existing and playing:
        raise HTTPException(409, "This song is playing right now. Try it again later.")

    try:
        await _call(token, "/me/player/queue", {"uri": uri, "device_id": device_id}, queue=True)
    except QueueUnknown:
        if baseline is not None:
            try:
                async with asyncio.timeout(2.25):
                    current, available = await asyncio.gather(_queue_count(token, uri), devices(token))
                # The queue read describes the current playback device. An existing
                # copy of the track alone doesn't confirm this particular write.
                if current > baseline and any(device["id"] == device_id and device["active"] for device in available):
                    return
            except (HTTPException, TimeoutError, KeyError, TypeError):
                pass
        raise
