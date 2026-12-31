"""Local, synthetic game-entry checks. Build with npm run build:riffpop first."""
from functools import partial
from http.server import ThreadingHTTPServer
import os
import sys
import threading

from playwright.sync_api import sync_playwright
from party import Handler, ROOT, button, page, step, tap

CARDS = [
    "The Seven Husbands of Evelyn Hugo", "Kingdom Come: Deliverance",
    "This Place Will Become Your Tomb", "HighlandAdventure" * 6,
    "Supercalifragilistic",
]
PACK = "TheNightBeforeChristmasInEdinburgh" * 2
# CSS zoom and text-size-adjust are controlled stressors, not iPhone pinch zoom.
VIEWS = [
    (320, 568, 1, 100), (568, 320, 1, 100),
    (390, 844, 1, 100), (844, 390, 1, 100),
    (320, 568, 1.25, 100), (568, 320, 1.25, 100),
    (320, 568, 1.5, 100), (568, 320, 1.5, 100),
    (256, 454, 1, 100), (454, 256, 1, 100),
    (320, 568, 1, 150), (568, 320, 1, 150),
    (320, 568, 1, 200), (568, 320, 1, 200),
]


def settle(p):
    p.evaluate("""async () => {
        await document.fonts.ready
        for(let i=0;i<3;i++) await new Promise(requestAnimationFrame)
    }""")


def layout(p, width, height, zoom=1, text=100):
    p.set_viewport_size(dict(width=width, height=height))
    p.evaluate("""([z,t]) => {
        document.documentElement.style.zoom=z
        document.documentElement.style.webkitTextSizeAdjust=t+'%'
    }""", [zoom, text])
    settle(p)


def targets(p, labels):
    for label in labels:
        item = button(p, label)
        assert item.is_enabled(), label
        issues = item.evaluate("""b=>{
            const r=b.getBoundingClientRect(), issues=[]
            if(r.width<43.99 || r.height<43.99) issues.push('small')
            if(r.left<0 || r.top<0 || r.right>innerWidth+.5 || r.bottom>innerHeight+.5)
                issues.push('offscreen')
            if(!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
                issues.push('covered')
            if(b.scrollWidth>b.clientWidth+1) issues.push('clipped')
            return issues
        }""")
        assert not issues, (label, issues, item.bounding_box())


def live(p):
    targets(p, ["^Pause$", "^Pass$", "^Correct$"])
    assert p.get_by_role("timer", name="Time remaining").is_visible()
    issues = p.evaluate("""()=>{
        const el=s=>document.querySelector(s), rect=s=>el(s).getBoundingClientRect()
        const score=rect('.rp-score'), timer=rect('.rp-timer'), pause=rect('header button')
        const word=rect('.rp-word'), card=el('.rp-word>div'), text=card.getBoundingClientRect()
        const issues=[]
        if(score.right>timer.left || (pause.top<timer.bottom && timer.right>pause.left))
            issues.push('timer collision')
        if(timer.top<0 || timer.bottom>word.top || timer.right>innerWidth ||
           !/^\\d\\d:\\d\\d$/.test(el('.rp-timer strong').innerText)) issues.push('timer')
        if(text.top<word.top-1 || text.bottom>word.bottom+1 ||
           card.scrollWidth>card.clientWidth+1 || word.bottom>rect('footer').top)
            issues.push('word overflow')
        if(parseFloat(getComputedStyle(card).fontSize)<11) issues.push('tiny word')
        if(getComputedStyle(card).animationName!=='none') issues.push('reduced motion')
        return issues
    }""")
    assert not issues, issues


def key(p, name, expected):
    p.keyboard.press(name)
    assert button(p, expected).evaluate("""b=>b===document.activeElement &&
        getComputedStyle(b).outlineStyle!=='none'"""), expected


def exercise(ctx, url):
    p = page(ctx, url)
    home = ["Quick Play", "All packs", "Game modes", "Surprise me", "Settings"]
    for size in [(320, 568), (568, 320)]:
        layout(p, *size)
        targets(p, home)
    layout(p, 320, 568)
    p.evaluate("document.documentElement.style.fontSize='24px'")
    settle(p)
    targets(p, home)
    p.evaluate("document.documentElement.style.fontSize=''")
    tap(p, "All packs")
    tap(p, "Create or import")
    p.get_by_placeholder("Friday night legends").fill(PACK)
    p.locator("textarea").fill("\n".join(CARDS))
    tap(p, "Add & preview")
    tap(p, "Save pack")
    assert p.get_by_role("heading", name=PACK).is_visible()
    targets(p, ["Let.s play", "Edit", "Close"])
    tap(p, "Let.s play")
    targets(p, ["Play by touch", "Exit"])
    tap(p, "Play by touch")
    step(p, 3100)
    p.locator(".rp-word").wait_for()
    seen = set()
    for i in range(len(CARDS)):
        card = p.locator(".rp-word").text_content()
        assert card in CARDS and card not in seen, card
        seen.add(card)
        for view in VIEWS:
            layout(p, *view)
            try:
                live(p)
            except AssertionError as exc:
                raise AssertionError((card, view, exc.args)) from exc
        layout(p, 568, 320)
        step(p, 450)
        if i == 0:
            key(p, "Tab", "Pause")
            key(p, "Tab", "^Pass")
            key(p, "Tab", "^Correct")
            key(p, "Shift+Tab", "^Pass")
            p.keyboard.press("Space")
        elif i == 1:
            key(p, "Tab", "^Correct")
            p.keyboard.press("Enter")
        else:
            if i == 2:
                tap(p, "Pause")
                targets(p, ["Resume", "Restart", "End round"])
                tap(p, "Resume")
                step(p, 3200)
                assert p.locator(".rp-word").text_content() == card
                step(p, 450)
            if i == 3:
                layout(p, 320, 568)
            tap(p, "^Correct" if i % 2 else "^Pass")
        settle(p)
    p.get_by_text("Tap a card to fix", exact=False).wait_for()
    assert p.get_by_role("heading", name="2 points!").is_visible()
    layout(p, 320, 568)
    long_card = button(p, CARDS[3])
    long_card.scroll_into_view_if_needed()
    targets(p, [CARDS[3]])
    print(len(CARDS)*len(VIEWS), "live layouts, home, create, keyboard, pause and touch review passed")


def run(engine):
    handler = partial(Handler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = "http://127.0.0.1:%d/riffpop/" % server.server_port
        browser = getattr(pw, engine).launch(executable_path=os.getenv(engine.upper()+"_PATH"))
        print(engine, browser.version, flush=True)
        try:
            ctx = browser.new_context(viewport=dict(width=320, height=568), has_touch=True,
                                      is_mobile=True, reduced_motion="reduce", service_workers="block")
            ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
            exercise(ctx, url)
        finally:
            browser.close()
            server.shutdown()


if __name__ == "__main__":
    for name in sys.argv[1:] or ["chromium", "webkit"]:
        run(name)
