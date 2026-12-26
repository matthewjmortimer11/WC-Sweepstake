"""Oche: FastAPI router.

The game runs entirely in the browser (solo, against bots or pass the phone), so
there are no rooms or sockets. Settings and bests live in localStorage.
"""

from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse, HTMLResponse

router = APIRouter()

_TEMPLATE = Path("templates/oche.html")
_ASSETS = Path("static/oche")
_MEDIA = {".js": "application/javascript", ".css": "text/css"}
_CSP = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
    "font-src 'self' https://fonts.gstatic.com; "
    "img-src 'self' data:; "
    "connect-src 'self'; "
    "base-uri 'self'; form-action 'self'; object-src 'none'; "
    "frame-ancestors 'none'"
)


@router.get("/oche", response_class=HTMLResponse)
async def oche_page() -> HTMLResponse:
    if not _TEMPLATE.is_file():
        raise HTTPException(status_code=404)
    return HTMLResponse(
        _TEMPLATE.read_text(encoding="utf-8"),
        headers={"Content-Security-Policy": _CSP},
    )


@router.get("/oche/manifest.webmanifest")
async def oche_manifest() -> FileResponse:
    return FileResponse(
        _ASSETS / "manifest.webmanifest",
        media_type="application/manifest+json",
        headers={"Cache-Control": "public, max-age=300"},
    )


@router.get("/oche/assets/{filename:path}")
async def oche_assets(filename: str) -> FileResponse:
    root = _ASSETS.resolve()
    path = (_ASSETS / filename).resolve()
    if not path.is_file() or root not in path.parents or path.suffix not in _MEDIA:
        raise HTTPException(status_code=404)
    return FileResponse(path, media_type=_MEDIA[path.suffix], headers={"Cache-Control": "no-cache"})
