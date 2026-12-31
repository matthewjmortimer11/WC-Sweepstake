"""Browser smoke test of static one-phone app. Pass a URL."""
import os
import sys
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"), args=["--no-sandbox", "--disable-gpu"])
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    p = ctx.new_page()
    errors, requests = [], []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("request", lambda r: requests.append(r.url))
    p.goto(sys.argv[1])
    expect(p.locator(".pack-opt")).to_have_count(10)
    assert p.locator('.pack-opt[aria-pressed="true"]').count() == 5
    expect(p.get_by_role("button", name="Start game →")).to_be_enabled()
    assert p.get_by_role("button", name="Create room →").count() == 0
    # Make the first game a mix of two selected packs.
    for pid in ["actors", "gaming_icons", "sport_legends"]:
        p.locator(f'[data-pack="{pid}"]').tap()
    expected = {"screen_characters", "famous_brands"}
    assert set(p.locator('.pack-opt[aria-pressed="true"]').evaluate_all("els=>els.map(el=>el.dataset.pack)")) == expected
    catalogue = p.locator("#standalone-catalog").evaluate("el=>JSON.parse(el.textContent)")
    allowed = {word for item in catalogue if item["id"] in expected for word in item["words"]}
    assert len(allowed) == 120
    # Offline after first load: play without requests or back end.
    ctx.set_offline(True)
    p.get_by_role("button", name="Start game →").tap()
    identities = {}
    for n in range(1,5):
        p.get_by_role("button", name=f"Player {n}", exact=True).tap()
        expect(p.locator(".wai-card.you .wai-card__char")).to_contain_text("???")
        for card in p.locator(".wai-card:not(.you)").all():
            name = card.locator(".wai-card__name").inner_text()
            identity = card.locator(".wai-card__char").inner_text()
            assert identity in allowed and identities.setdefault(name, identity) == identity
        p.get_by_role("button", name="Hide →").tap()
    assert len(set(identities.values())) == 4
    p.get_by_role("button", name="Start guessing →").tap()
    expect(p.locator(".wai-card.you .wai-card__char")).to_contain_text("???")
    # From each player's perspective, confirm the next player, then claim.
    for n in range(1,5):
        p.locator(".seg").get_by_text(f"Player {n}", exact=True).tap()
        next_player = n % 4 + 1
        p.locator(".wai-card:not(.you)").filter(has_text=f"Player {next_player}").get_by_role("button", name="They got it!").tap()
    for n in range(1,5):
        p.locator(".seg").get_by_text(f"Player {n}", exact=True).tap()
        p.get_by_role("button", name="I got it! →").tap()
    p.get_by_role("button", name="Next round →").tap()
    expect(p.get_by_role("button", name="Player 1", exact=True)).to_be_visible()
    assert not any("/whoami/api/" in r or "/whoami/ws/" in r for r in requests)
    assert not errors, errors
    print("10 packs, pack mixing, four secret assignments, confirmations, claims and next round passed without backend; offline after initial load.")
    browser.close()
