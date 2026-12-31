"""Build the Wheesht Who Am I? pass-the-phone edition with no server or DB.

Run from any directory: python whoami/standalone/build.py /path/to/output
Input is the same tested web client and Python catalogue used by Wheesht.
"""
from pathlib import Path
import json
import shutil
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from whoami.packs import PACKS, pack_meta

def replace(text, old, new):
    if text.count(old) != 1:
        raise RuntimeError(f"Standalone adapter no longer matches source: {old[:70]}")
    return text.replace(old, new, 1)

def build(out):
    out.mkdir(parents=True, exist_ok=True)
    app = (ROOT / "static/whoami/app.js").read_text()
    app = replace(app, '  const app = document.getElementById("app");',
        '  const standaloneCatalog = JSON.parse(document.getElementById("standalone-catalog").textContent);\n  const app = document.getElementById("app");')
    begin = app.index("  function parseRoute() {")
    end = app.index("  function playerById", begin)
    app = app[:begin] + "  function parseRoute() { localMode = true; routeCode = null; }\n\n" + app[end:]
    begin = app.index("  async function loadPacks() {")
    end = app.index("  function confirmMaturePacks", begin)
    app = app[:begin] + "  async function loadPacks() { state.packs = standaloneCatalog; }\n\n" + app[end:]
    begin = app.index("  async function fetchCharacterPool(packIds) {")
    end = app.index("  function shuffleDeal", begin)
    app = app[:begin] + """  async function fetchCharacterPool(packIds) {
    const picked = (packIds && packIds.length) ? packIds : ["uk_celebs"];
    return [...new Set(picked.flatMap(id => standaloneCatalog.find(p => p.id === id)?.words || []))];
  }

""" + app[end:]
    app = replace(app, '    packIds: ["uk_celebs"],\n    chars: [],', '    packIds: ["actors", "screen_characters", "gaming_icons", "sport_legends", "famous_brands"],\n    chars: [],')
    app = replace(app, '      el("button", { class: "btn btn--ghost btn--block", text: "← Online rooms", onclick: () => { location.hash = ""; } }),',
        '      el("a", { class: "btn btn--ghost btn--block", href: "https://wheesht.xyz/whoami", text: "Online rooms on Wheesht (original packs)", style: "text-decoration:none" }),')
    app = replace(app, '      el("span", { class: "eyebrow", text: "One phone" }),',
        '      el("span", { class: "eyebrow", text: "One phone · 10 packs" }),')
    html = (ROOT / "templates/whoami.html").read_text()
    html = replace(html, 'Online on your phones or pass one device around.', 'Play all ten packs by passing one device around.')
    html = html.replace('  <meta property="og:image" content="/og/wheesht-og.png" />\n', '').replace('  <meta name="twitter:card" content="summary_large_image" />\n', '')
    html = replace(html, 'href="/whoami/manifest.webmanifest"', 'href="/manifest.webmanifest"')
    html = replace(html, 'href="/games"', 'href="https://wheesht.xyz/games"')
    html = replace(html, 'A Wheesht party game · online rooms · <a class="foot-link" href="#/local">one phone</a>', 'Wheesht · standalone one-phone edition')
    metadata = [{**p, "words": PACKS[p["id"]]["words"]} for p in pack_meta()]
    assert len(metadata) == 10 and len({w for p in metadata for w in p["words"]}) == 697
    catalog = json.dumps(metadata, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    html = replace(html, '  <script src="/whoami/assets/app.js?v=20261231-packs-and-reconnect" defer></script>', '  <script type="application/json" id="standalone-catalog">' + catalog + '</script>\n  <script src="/whoami/assets/app.js" defer></script>')
    (out / "index.html").write_text(html)
    path = out / "whoami/assets"
    path.mkdir(parents=True, exist_ok=True)
    (path / "app.js").write_text(app)
    shutil.copyfile(ROOT / "static/whoami/styles.css", path / "styles.css")
    (out / "shared").mkdir(exist_ok=True)
    shutil.copyfile(ROOT / "static/shared/theme.css", out / "shared/theme.css")
    manifest = json.loads((ROOT / "static/whoami/manifest.webmanifest").read_text())
    manifest.update(id="/", start_url="/", scope="/", name="Wheesht · Who Am I? · One phone",
                    description="Pass one phone around with all ten identity packs.")
    (out / "manifest.webmanifest").write_text(json.dumps(manifest))
    (out / "icons").mkdir(exist_ok=True)
    for name in ["apple-touch-icon.png", "icon-192.png", "icon-512.png", "maskable-192.png", "maskable-512.png"]:
        shutil.copyfile(ROOT / "static/icons" / name, out / "icons" / name)
    # Root standalone page intentionally has no backend routes.
    config = {"headers": [{"source": "/(.*)", "headers": [
        {"key": "X-Content-Type-Options", "value": "nosniff"},
        {"key": "Referrer-Policy", "value": "no-referrer"},
        {"key": "Content-Security-Policy", "value": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"},
    ]}]}
    (out / "vercel.json").write_text(json.dumps(config))
    print(f"Built {len(metadata)} packs, 697 unique identities into {out}")

if __name__ == "__main__":
    build(Path(sys.argv[1]).resolve())
