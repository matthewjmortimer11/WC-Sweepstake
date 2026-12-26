"""Oche runs in the browser; these cover serving, wiring and the JS engine."""

import re
import shutil
import subprocess
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from game_registry import render_cards
from oche import router

ASSETS = Path("static/oche")


@pytest.fixture()
def client():
    app = FastAPI()
    app.include_router(router)
    return TestClient(app)


def test_page_manifest_and_assets(client):
    page = client.get("/oche")
    assert page.status_code == 200
    assert "script-src 'self'" in page.headers["content-security-policy"]
    assert re.findall(r"<script(?![^>]*\bsrc=)", page.text) == []
    assert client.get("/oche/manifest.webmanifest").json()["scope"] == "/oche"
    for name in ("app.js", "engine.js"):
        assert "javascript" in client.get(f"/oche/assets/{name}").headers["content-type"]


def test_assets_cannot_escape(client):
    assert client.get("/oche/assets/..%2f..%2fmain.py").status_code == 404
    assert client.get("/oche/assets/nope.js").status_code == 404


def test_on_the_games_page():
    assert 'data-game="oche"' in render_cards()


def test_ids_used_by_the_script_exist():
    html = Path("templates/oche.html").read_text(encoding="utf-8")
    script = (ASSETS / "app.js").read_text(encoding="utf-8")
    for el_id in set(re.findall(r"""\$\("([a-z-]+)"\)""", script)):
        assert f'id="{el_id}"' in html, el_id


@pytest.mark.skipif(shutil.which("node") is None, reason="needs node")
def test_engine_rules_and_solver():
    run = subprocess.run(["node", "static/oche/engine.test.mjs"], capture_output=True, text=True, timeout=120)
    assert run.returncode == 0, run.stdout + run.stderr
