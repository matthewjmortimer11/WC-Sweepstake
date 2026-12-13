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
