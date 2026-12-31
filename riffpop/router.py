"""Read-only Riffpop guest shell. No player, session, room or database handlers."""
import json
from functools import lru_cache
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse, RedirectResponse

router = APIRouter(prefix="/riffpop", include_in_schema=False)
_ROOT = Path(__file__).resolve().parents[1] / "static" / "riffpop"
_TYPES = {
    ".js": "application/javascript", ".css": "text/css", ".html": "text/html",
    ".txt": "text/plain", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml",
    ".png": "image/png", ".woff": "font/woff", ".woff2": "font/woff2", ".wav": "audio/wav",
}
_CSP = (
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
    "font-src 'self'; img-src 'self' data:; connect-src 'self'; media-src 'self'; "
    "worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; "
    "base-uri 'none'; form-action 'none'; object-src 'none'"
)


@lru_cache(maxsize=1)
def _public_files() -> frozenset[str]:
    # Read only on the first request. Missing game files must not stop other games.
    try:
        return frozenset(json.loads((_ROOT / "_files.json").read_text(encoding="utf-8")))
    except (OSError, ValueError, TypeError) as exc:
        raise HTTPException(503, "Riffpop build unavailable") from exc


@router.api_route("", methods=["GET", "HEAD"])
async def canonical():
    return RedirectResponse("/riffpop/", status_code=308)


@router.api_route("/{asset:path}", methods=["GET", "HEAD"])
async def game(asset: str):
    name = asset or "index.html"
    if name not in _public_files():
        raise HTTPException(404, "Not found")
    path = (_ROOT / name).resolve()
    if not path.is_relative_to(_ROOT) or path.suffix not in _TYPES or not path.is_file():
        raise HTTPException(404, "Not found")
    headers = {
        "Cache-Control": "no-cache",
        "Content-Security-Policy": _CSP,
        "Cross-Origin-Resource-Policy": "same-origin",
        "Referrer-Policy": "no-referrer",
    }
    if name == "sw.js":
        headers["Service-Worker-Allowed"] = "/riffpop/"
    return FileResponse(path, media_type=_TYPES[path.suffix], headers=headers)
