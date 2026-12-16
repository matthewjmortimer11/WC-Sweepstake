import httpx
import pytest

from party import spotify

TRACK = "0HeqygXM6Ge1ZnV1JOGwVg"
URI = "spotify:track:" + TRACK


@pytest.mark.asyncio
@pytest.mark.parametrize("reply", ["success", "unexpected-success", "lost", "unchanged", "different-device"])
async def test_queue_confirmation_never_repeats_a_write(monkeypatch, reply):
    calls = []
    writes = 0

    def spotify_response(request):
        nonlocal writes
        calls.append((request.method, request.url.path))
        if request.method == "POST":
            assert request.url.params["uri"] == URI
            assert request.url.params["device_id"] == "iphone"
            writes += 1
            if reply == "success":
                return httpx.Response(204)
            if reply == "unexpected-success":
                return httpx.Response(200, json={})
            raise httpx.ReadError("response lost after queue write", request=request)
        if request.url.path.endswith("/devices"):
            device = "speaker" if reply == "different-device" else "iphone"
            return httpx.Response(200, json={"devices": [{"id": device, "name": device, "is_active": True}]})
        count = 1 + int(writes > 0 and reply in ("lost", "different-device"))
        return httpx.Response(200, json={"queue": [{"uri": URI}] * count})

    constructor = httpx.AsyncClient
    monkeypatch.setattr(spotify.httpx, "AsyncClient", lambda **kwargs: constructor(
        transport=httpx.MockTransport(spotify_response), **kwargs,
    ))
    if reply in ("unchanged", "different-device"):
        with pytest.raises(spotify.QueueUnknown):
            await spotify.queue_track("test-token", TRACK, "iphone")
    else:
        await spotify.queue_track("test-token", TRACK, "iphone")
    assert writes == 1, calls


@pytest.mark.asyncio
async def test_playback_sample_handles_pause_and_missing_progress(monkeypatch):
    from party import music

    async def paused(token):
        assert token == "test-token"
        return {"item": {"id": TRACK, "duration_ms": 185000}, "progress_ms": 62000, "is_playing": False}

    monkeypatch.setattr(spotify, "playback_state", paused)
    state = await music.playback_sample("test-token")
    assert state["trackId"] == TRACK
    assert state["durationMs"] - state["progressMs"] == 123000
    assert state["playing"] is False

    async def disconnected(token):
        return None

    monkeypatch.setattr(spotify, "playback_state", disconnected)
    assert await music.playback_sample("test-token") is None


def test_track_view_carries_what_tells_versions_apart():
    view = spotify._track_view({
        "id": TRACK, "name": "Silver Lanterns - Live", "explicit": False,
        "artists": [{"name": "The Northern Lights"}],
        "album": {"name": "Live at the Usher Hall", "release_date": "2021-12-03"}, "duration_ms": 250000,
    })
    assert view == {"id": TRACK, "name": "Silver Lanterns - Live", "explicit": False, "artists": "The Northern Lights",
                    "album": "Live at the Usher Hall", "year": "2021", "durationMs": 250000}
    bare = spotify._track_view({"id": TRACK, "name": "Song", "artists": [], "album": {"name": "A", "release_date": None}})
    assert bare["year"] == "" and bare["durationMs"] is None


@pytest.mark.asyncio
@pytest.mark.parametrize("where", ["later-in-list", "padding", "playing"])
async def test_a_song_can_go_on_again_unless_it_is_playing_now(monkeypatch, where):
    """Spotify's queue list holds playlist tracks, repeats its last track and can keep played songs."""
    writes = 0

    def spotify_response(request):
        nonlocal writes
        if request.method == "POST":
            writes += 1
            return httpx.Response(204)
        other = {"uri": "spotify:track:4iV5W9uYEdYUVa79Axb7Rh"}
        if where == "playing":
            return httpx.Response(200, json={"currently_playing": {"uri": URI}, "queue": [other]})
        queue = [other, {"uri": URI}] if where == "later-in-list" else [{"uri": URI}] * 20
        return httpx.Response(200, json={"currently_playing": other, "queue": queue})

    constructor = httpx.AsyncClient
    monkeypatch.setattr(spotify.httpx, "AsyncClient", lambda **kwargs: constructor(
        transport=httpx.MockTransport(spotify_response), **kwargs,
    ))
    if where == "playing":
        with pytest.raises(Exception, match="playing right now"):
            await spotify.queue_track("test-token", TRACK, "iphone", reject_existing=True)
        assert writes == 0
    else:
        await spotify.queue_track("test-token", TRACK, "iphone", reject_existing=True)
        assert writes == 1
