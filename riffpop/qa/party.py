"""Synthetic touch and timing audit of the production game files. No database or external origin."""
import os
from pathlib import Path
import re
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2] / "static"
KEY = "wheesht:/riffpop/"
PORTRAIT = {"width": 390, "height": 844}
LANDSCAPE = {"width": 844, "height": 390}


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def page(ctx, url):
    p = ctx.new_page()
    p.set_default_timeout(5500)
    p.on("dialog", lambda d: d.accept())
    # Freeze only the game's elapsed time. Real React events, touch and intervals still run.
    p.add_init_script("""
        window.elapsed = 500;
        performance.now = () => window.elapsed;
        Object.defineProperty(document, 'fullscreenEnabled', {value: false});
        Object.defineProperty(window, 'DeviceOrientationEvent', {
            value: {requestPermission: async () => 'granted'}
        });
    """)
    p.goto(url)
    button(p, "^Quick Play").wait_for()
    return p


def button(p, label):
    return p.get_by_role("button", name=re.compile(label, re.I)).first


def tap(p, label):
    button(p, label).tap()


def step(p, ms):
    p.evaluate("ms => window.elapsed += ms", ms)
    p.wait_for_timeout(65)


def get(p, name="match"):
    return p.evaluate("k => JSON.parse(localStorage.getItem(k))", KEY + name)


def setup(p, teams, rounds):
    tap(p, "Game modes")
    tap(p, "^15s$")
    for _ in teams[2:]:
        tap(p, "＋ Team")
    for i, name in enumerate(teams):
        p.get_by_label("Team " + str(i+1), exact=True).fill(name)
    p.get_by_label("Rounds", exact=True).select_option(str(rounds))
    tap(p, "Start party")
    handoff(p, teams[0])


def handoff(p, name):
    p.locator(".handoff span").wait_for()
    assert p.locator(".handoff span").inner_text().casefold() == name.casefold()
    assert p.locator('[aria-current="step"] b').inner_text().casefold() == name.casefold()


def start(p):
    tap(p, "^Ready")
    p.set_viewport_size(LANDSCAPE)
    tap(p, "Play by touch")
    step(p, 3100)
    p.locator(".rp-word").wait_for()


def mark(p, correct):
    step(p, 400)
    tap(p, "^Correct" if correct else "^Pass")


def end(p):
    tap(p, "^Pause")
    tap(p, "End round")
    p.set_viewport_size(PORTRAIT)
    button(p, "Bank score").wait_for()


def stale(ctx, url):
    a = page(ctx, url)
    setup(a, ["Red", "Green", "Blue"], 2)
    b = page(ctx, url)
    tap(b, "Resume party")
    start(b)
    mark(b, False)
    end(b)
    for name in ["Green", "Blue"]:
        start(a)
        mark(a, True)
        end(a)
        tap(a, "Bank score")
        handoff(a, name)
    expected = get(a)
    player = get(a, "player")
    assert expected["turn"] == 2 and expected["scores"] == [1, 1, 0]
    tap(b, "Bank score")
    actual = get(a)
    print("Older review bank, before and after:", [(m["turn"], m["scores"]) for m in (expected,actual)], flush=True)
    assert actual == expected and get(a, "player") == player
    handoff(b, "Blue")


def bank_twice(p):
    button(p, "^Bank score").evaluate("b => {b.click(); b.click()}")
    p.locator(".standings").wait_for()


def league(ctx, url):
    p = page(ctx, url)
    teams = ["Pear", "Mango", "Lime"]
    setup(p, teams, 2)
    points = [0, 0, 0]
    for i, award in enumerate([1, 0, 1, 0, 1, 0]):
        handoff(p, teams[i % 3])
        start(p)
        mark(p, not award)
        end(p)
        # Toggle just before a burst of bank events.
        tap(p, "^× " if award else "^✓ ")
        assert p.locator("h1").inner_text().startswith(str(award))
        bank_twice(p)
        points[i % 3] += award
        saved = get(p)
        assert saved["scores"] == points and saved["turn"] == i+1
        assert len(get(p, "player")["recent"]) == i+1
        if i == 1:
            p.reload()
            tap(p, "Resume party")
            assert get(p) == saved
        if i == 2:
            tap(p, "^Close$")
            tap(p, "Game modes")
            tap(p, "Random Mix")
            tap(p, "Scottish Slang")
            tap(p, "Mix 2 packs")
            tap(p, "Play by touch")
            step(p, 3100)
            p.locator(".rp-word").wait_for()
            mark(p, True)
            tap(p, "^Pause")
            tap(p, "End round")
            tap(p, "^Close$")
            tap(p, "Resume party")
            assert get(p) == saved
    assert "pear & mango & lime" in p.locator("h1").inner_text().casefold()
    assert p.locator(".standings h2 span").all_text_contents() == ["1. "] * 3
    assert get(p, "player")["earned"].count(4) == 1
    q = page(ctx, url)
    tap(q, "Leaderboard")
    tap(p, "^Rematch$")
    handoff(p, teams[0])
    new = get(p)
    assert new["scores"] == [0,0,0] and new["turn"] == 0
    tap(q, "^Finish party$")
    handoff(q, teams[0])
    assert get(q) == new
    assert get(q, "player")["earned"].count(4) == 1


def interruption(ctx, url):
    p = page(ctx, url)
    setup(p, ["A", "B"], 1)
    tap(p, "^Ready")
    p.set_viewport_size(LANDSCAPE)
    tap(p, "Play by touch")
    step(p, 1000)
    p.evaluate("window.dispatchEvent(new Event('pagehide'))")
    button(p, "^Resume$").wait_for()
    step(p, 20000)
    assert get(p)["turn"] == 0
    tap(p, "^Resume$")
    step(p, 3100)
    first = p.locator(".rp-word").inner_text()
    mark(p, True)
    second = p.locator(".rp-word").inner_text()
    step(p, 2000)
    remaining = p.locator(".rp-timer strong").inner_text()
    p.evaluate("""() => {
        Object.defineProperty(document, 'hidden', {value:true,configurable:true});
        document.dispatchEvent(new Event('visibilitychange'));
    }""")
    step(p, 30000)
    p.evaluate("""() => {delete document.hidden; document.dispatchEvent(new Event('visibilitychange'));}""")
    tap(p, "^Resume$")
    step(p, 3100)
    assert p.locator(".rp-timer strong").inner_text() == remaining
    assert p.locator(".rp-word").inner_text() == second
    tap(p, "^Pause")
    tap(p, "^Restart$")
    step(p, 3100)
    assert p.locator(".rp-timer strong").inner_text() == "00:15"
    assert p.locator(".rp-score strong").inner_text().startswith("0 ")
    third = p.locator(".rp-word").inner_text()
    assert len({first, second, third}) == 3
    mark(p, True)
    end(p)
    bank_twice(p)
    assert get(p)["scores"] == [1, 0]
    assert {first, second, third} <= set(get(p)["seen"])
    handoff(p, "B")
    start(p)
    mark(p, False)
    end(p)
    bank_twice(p)
    assert get(p)["turn"] == 2
    tap(p, "^Finish party$")
    button(p, "Quick Play").wait_for()
    p.reload()
    button(p, "Quick Play").wait_for()
    assert get(p) is None and not button(p, "Resume party|Leaderboard").count()


def timing(ctx, url):
    p = page(ctx, url)
    setup(p, ["North", "South"], 1)
    tap(p, "^Ready")
    p.set_viewport_size(LANDSCAPE)
    tap(p, "Enable tilt")
    p.get_by_text("Hold upright", exact=True).first.wait_for()
    signal = """(values) => {
        for (const [delta,beta] of values) {
            window.elapsed += delta;
            const e = new Event('deviceorientation');
            Object.assign(e,{beta,gamma:0});
            window.dispatchEvent(e);
        }
    }"""
    p.evaluate(signal, [[100,90]]*6)
    p.locator(".rp-count").wait_for()
    for _ in range(6):
        p.evaluate(signal, [[260,90],[250,90]])
        p.wait_for_timeout(65)
    p.locator(".rp-word").wait_for()
    # A synthetic correct gesture and conflicting touch in the same task.
    p.evaluate("() => { (" + signal + """)([[100,135],[90,135]]);
      const [pass,correct] = document.querySelectorAll('footer button');
      for(let i=0;i<10;i++){pass.click(); correct.click();}
    }""")
    assert p.locator(".rp-score strong").inner_text().startswith("1 ")
    # At the exact deadline the click arrives before the next timer callback.
    p.evaluate("""() => {
      window.elapsed += 14810;
      const buttons = document.querySelectorAll('footer button');
      for(const b of buttons) b.click();
    }""")
    button(p, "^Bank score").wait_for()
    assert p.get_by_role("button",name=re.compile("^[✓×] ")).count() == 1
    bank_twice(p)
    assert get(p)["turn"] == 1 and get(p)["scores"] == [1, 0]
    assert len(get(p,"player")["recent"]) == 1
    handoff(p, "South")
    start(p)
    mark(p, False)
    step(p, 14600)
    button(p, "^Bank score").wait_for()
    bank_twice(p)
    assert get(p)["turn"] == 2 and get(p)["scores"] == [1, 0]


def both_tabs(ctx, url):
    a = page(ctx, url)
    setup(a, ["A", "B"], 1)
    b = page(ctx, url)
    tap(b, "Resume party")
    for p, right in [(a, True), (b, False)]:
        start(p)
        mark(p, right)
        end(p)
    # Queue both writes before permitting either to take the lock.
    a.evaluate("""async () => {
        await new Promise(entered => navigator.locks.request('wheesht:/riffpop/match',
            () => new Promise(release => { window.release = release; entered(); })));
    }""")
    for p in [a,b]:
        button(p, "^Bank score").evaluate("b => { b.click(); b.click() }")
    a.evaluate("window.release()")
    for p in [a,b]:
        handoff(p, "B")
    assert get(a)["scores"] == [1,0] and get(a)["turn"] == 1
    assert len(get(a, "player")["recent"]) == 1
    start(b)
    mark(b, True)
    end(b)
    bank_twice(b)
    assert get(a)["scores"] == [1,1]
    assert len(get(a, "player")["recent"]) == 2
    tap(b, "^Finish party$")
    button(b, "Quick Play").wait_for()
    tap(a, "^Ready")
    button(a, "Quick Play").wait_for()
    assert get(a) is None


def without_locks(ctx, url):
    ctx.add_init_script("Object.defineProperty(navigator,'locks',{value:undefined})")
    stale(ctx, url)


def run():
    assert (ROOT / "riffpop/index.html").is_file()
    handler = partial(Handler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as http, sync_playwright() as pw:
        threading.Thread(target=http.serve_forever, daemon=True).start()
        url = "http://127.0.0.1:%d/riffpop/" % http.server_port
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"), args=["--disable-gpu"])
        try:
            for scenario in (timing, interruption, both_tabs, league, stale, without_locks):
                ctx = browser.new_context(viewport=PORTRAIT, is_mobile=True, has_touch=True,
                                          reduced_motion="reduce", service_workers="block")
                ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
                try:
                    scenario(ctx, url)
                    print(scenario.__name__, "OK", flush=True)
                except Exception:
                    for p in ctx.pages:
                        print(p.locator("body").inner_text()[:220],flush=True)
                    raise
                finally:
                    ctx.close()
        finally:
            browser.close()
            http.shutdown()


if __name__ == "__main__":
    run()
