"""Run against a disposable local Wheesht instance, never a production room.
Usage: CHROMIUM_PATH=/path/to/chromium python whoami/qa/browser.py 18771
"""
import os
import sys
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright


def check(port):
    url = f"http://127.0.0.1:{int(port)}"
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM_PATH"), args=["--disable-gpu", "--no-sandbox"]
        )

        def context(name):
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
            # Each device has an independent player key and existing name.
            ctx.add_init_script(
                f"localStorage.setItem('whoami.name', {name!r});"
                "Object.defineProperty(navigator,'share',{value:async data=>{window.sharedInvite=data.url}})"
            )
            ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
            return ctx

        def page(ctx):
            p = ctx.new_page()
            p.set_default_timeout(10000)
            p.on("pageerror", lambda e: errors.append(str(e)))
            return p

        host_ctx, guest_ctx = context("Host QA"), context("Guest QA")
        host, guest = page(host_ctx), page(guest_ctx)
        host.goto(url + "/whoami")
        expect(host.locator(".pack-opt")).to_have_count(10)
        for pack_id in ["actors", "screen_characters", "gaming_icons", "sport_legends", "famous_brands"]:
            expect(host.locator(f'[data-pack="{pack_id}"]')).to_contain_text("60 identities")
        for pack_id in ["actors", "gaming_icons", "uk_celebs"]:
            host.locator(f'[data-pack="{pack_id}"]').tap()
        expect(host.locator('.pack-opt[aria-pressed="true"]')).to_have_count(2)
        host.get_by_role("button", name="Create room →").tap()
        host.wait_for_url("**#/room/**")
        expect(host.get_by_role("button", name="Share game link")).to_be_visible()
        host.get_by_role("button", name="Share game link").tap()
        host.wait_for_function("typeof window.sharedInvite === 'string'")
        invite = host.evaluate("window.sharedInvite")
        assert not urlparse(invite).query and "#/room/" in invite
        assert "Host" not in invite and "pid=" not in invite
        guest.goto(invite)
        expect(guest.locator(".player-row__name").filter(has_text="Host QA")).to_be_visible()
        expect(guest.locator(".player-row__name").filter(has_text="Guest QA")).to_be_visible()
        expect(host.get_by_role("button", name="Start game (2 players) →")).to_be_enabled()
        # Opening the room in a second tab replaces the first connection;
        # that older tab should not churn in a reconnect loop.
        replacement = page(host_ctx)
        replacement.goto(invite)
        expect(replacement.get_by_role("button", name="Start game (2 players) →")).to_be_enabled()
        expect(host.get_by_text("This room is now open in another tab.")).to_be_visible()
        expect(host.get_by_role("button", name="Create room →")).to_be_visible()
        expect(replacement.get_by_role("button", name="Start game (2 players) →")).to_be_enabled()
        replacement.get_by_role("button", name="Start game (2 players) →").tap()
        for p in [replacement, guest]:
            expect(p.locator(".wai-card.you .wai-card__char")).to_contain_text("???")
            expect(p.locator(".wai-card:not(.you) .wai-card__char")).not_to_contain_text("???")
        # Both confirm, claim, and start next round.
        replacement.get_by_role("button", name="They got it!").tap()
        guest.get_by_role("button", name="I got it! →").tap()
        guest.get_by_role("button", name="They got it!").tap()
        replacement.get_by_role("button", name="I got it! →").tap()
        expect(replacement.get_by_role("button", name="Next round →")).to_be_visible()
        replacement.get_by_role("button", name="Next round →").tap()
        expect(replacement.locator(".wai-card.you .wai-card__char")).to_contain_text("???")
        expect(guest.locator(".wai-card.you .wai-card__char")).to_contain_text("???")
        print("Online: pack mixing, share link, separate names, two-tab replacement, hidden identity, confirm/claim/next round", flush=True)

        local = page(guest_ctx)
        local.goto(url + "/whoami#/local")
        expect(local.locator(".pack-opt")).to_have_count(10)
        for pack_id in ["screen_characters", "famous_brands", "uk_celebs"]:
            local.locator(f'[data-pack="{pack_id}"]').tap()
        expect(local.locator('.pack-opt[aria-pressed="true"]')).to_have_count(2)
        with local.expect_response(lambda r: "/whoami/api/character-pool?" in r.url) as response:
            local.get_by_role("button", name="Start game →").tap()
        pool = response.value.json()
        assert set(pool["packIds"]) == {"screen_characters", "famous_brands"} and pool["count"] == 120
        seen = {}
        for i in range(1, 5):
            local.get_by_role("button", name=f"Player {i}", exact=True).tap()
            expect(local.locator(".wai-card.you .wai-card__char")).to_contain_text("???")
            assert local.locator(".wai-card:not(.you)").count() == 3
            for card in local.locator(".wai-card:not(.you)").all():
                name = card.locator(".wai-card__name").inner_text()
                identity = card.locator(".wai-card__char").inner_text()
                assert identity in pool["characters"]
                assert seen.setdefault(name, identity) == identity
            local.get_by_role("button", name="Hide →").tap()
        assert len(seen) == 4 and len(set(seen.values())) == 4
        local.get_by_role("button", name="Start guessing →").tap()
        expect(local.locator(".wai-card.you .wai-card__char")).to_contain_text("???")
        assert local.evaluate("document.documentElement.scrollWidth<=innerWidth")
        print("One phone: all four identities unique, own answer hidden in both pass and guessing stages", flush=True)
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    check(sys.argv[1])
