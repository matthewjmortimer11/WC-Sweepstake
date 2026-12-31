"""Riffpop browser checks. Uses only the local disposable process in smoke.py."""
from pathlib import Path
import hashlib,json,os,re,sys
from playwright.sync_api import sync_playwright

def check(port, disconnect=None, reconnect=None):
    root = Path("static/riffpop")
    url="http://127.0.0.1:"+str(int(port))+"/"
    dest=Path(os.environ.get("QA_ARTIFACTS","/tmp"))/"riffpop-qa"
    dest.mkdir(exist_ok=True,parents=True)
    results = {}
    def status(label): print(root.name,label,flush=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),args=["--disable-gpu"])
        ctx = b.new_context(viewport={"width":320,"height":568},is_mobile=True,has_touch=True,reduced_motion="reduce")
        p=ctx.new_page()
        p.set_default_timeout(8000)
        errors=[]
        p.on("pageerror",lambda ex: errors.append(str(ex)[:120]))
        p.on("dialog",lambda dlg:dlg.accept())
        def tap(name): p.get_by_role("button",name=re.compile(name,re.I)).first.tap()
        def wait_until(expression):
            for _ in range(100):
                if p.evaluate(expression):
                    return
                p.wait_for_timeout(80)
            raise AssertionError(expression)
        def portrait(): p.set_viewport_size({"width":320,"height":568})
        def state(k): return p.evaluate("(k)=>JSON.parse(localStorage.getItem('wheesht:/riffpop/'+k))",k)
        def snap(name):
            p.evaluate("document.fonts.ready")
            p.wait_for_timeout(220)
            image=p.screenshot(path=str(dest/(name+".png")),animations="disabled")
            results[name]=hashlib.sha256(image).hexdigest()
        def home():
            portrait()
            p.reload()
            p.get_by_role("button",name="Quick Play").first.wait_for()
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        def play(deny=False):
            p.set_viewport_size({"width":568,"height":320})
            if deny:
                p.evaluate("""Object.defineProperty(window, 'DeviceOrientationEvent', {configurable:true,value:{requestPermission:async()=>'denied'}})""")
                tap("Enable tilt")
                p.get_by_text(re.compile("Tilt unavailable")).wait_for()
            tap("Play by touch")
            w=p.locator(".rp-word")
            w.wait_for()
            assert w.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
            return w.inner_text()
        def end():
            tap("^Pause$")
            tap("End round")
            portrait()
            p.get_by_text("Tap a card to fix",exact=False).wait_for()
        try:
            ctx.route("**/*",lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
            p.goto(url+"games")
            wait_until("navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js')")
            p.evaluate("localStorage.setItem('other-game-fixture','unchanged')")
            p.locator('a[data-game=riffpop]').scroll_into_view_if_needed()
            snap("hub")
            p.locator('a[data-game=riffpop]').tap()
            p.wait_for_url(url+"riffpop/")
            p.get_by_role("button",name="Quick Play").wait_for()
            wait_until("navigator.serviceWorker.controller?.scriptURL.endsWith('/riffpop/sw.js')")
            scopes=p.evaluate("async()=> (await navigator.serviceWorker.getRegistrations()).map(r=>new URL(r.scope).pathname)")
            assert sorted(scopes)==["/","/riffpop/"],scopes
            cache=p.evaluate("""async()=>{const list=await caches.keys();const paths=[];
                for(const name of list){
                  const c=await caches.open(name);
                  for(const req of await c.keys()){
                    const path=new URL(req.url).pathname;
                    if(name.startsWith("riffpop-guest-"))paths.push(path);
                    else if(path.startsWith("/riffpop/"))throw Error("Root cached child");
                  }
                }return paths}""")
            expected=["/riffpop/"]+["/riffpop/"+name for name in json.loads((root/"_files.json").read_text()) if name!="sw.js"]
            assert set(expected)==set(cache),set(expected)^set(cache)
            status("cached "+str(len(cache))+" requests")
            if disconnect:
                disconnect()
            ctx.set_offline(True)
            home()
            snap("home")
            for width,height in [(390,844),(430,932)]:
                p.set_viewport_size({"width":width,"height":height})
                snap("home-"+str(width))
            portrait()
            tap("^Quick Play")
            tap("^15s$")
            tap("Let.s play")
            first=play(True)
            tap("^Correct")
            p.wait_for_timeout(420)
            assert first!=p.locator(".rp-word").inner_text()
            tap("^Pass")
            end()
            tap("✓")
            assert p.get_by_role("button",name=re.compile("^× ")).count()==2
            assert state("time")==15
            status("offline quick play, denial, pass and correction OK")
            home()
            tap("^Settings$")
            if p.get_by_role("button", name="Sound effects · On").count():
                tap("Sound effects")
            tap("Sound effects")
            p.get_by_label("Master volume").fill("52")
            tap("^Preview Correct")
            p.wait_for_timeout(450)
            assert state("mixer")["volume"]==52 and state("sound")
            assert p.evaluate("""async()=>{const ctx=new AudioContext();for (const name of ['correct','pass','tick','end']){
              let r=await fetch('/riffpop/fx/'+name+'.wav');if(!(await ctx.decodeAudioData(await r.arrayBuffer())).duration)return false;}await ctx.close();return true}""")
            tap("Christmas edition")
            tap("Close")
            snap("winter")
            home()
            tap("All packs")
            p.get_by_role("searchbox").fill("Potter")
            tap("Favourite Harry Potter")
            assert 21 in state("stars")["indices"]
            tap("Create or import")
            p.get_by_placeholder("Friday night legends").fill("QA pack")
            tap("Design cover")
            tap("^shark$")
            tap("^Done$")
            p.locator("textarea").fill("Café, Cafe\u0301, test")
            tap("Add & preview")
            tap("Save pack")
            data=state("packs")[0]
            assert data["cards"]==["Café","test"] and data["design"]["motif"]=="shark"
            tap("Let.s play")
            play()
            tap("^Correct")
            p.wait_for_timeout(440)
            tap("^Correct")
            portrait()
            p.get_by_text("Tap a card to fix",exact=False).wait_for()
            assert state("player")["best"][0]["points"]==2
            tap("✓")
            assert state("player")["best"][0]["points"]==1
            home()
            assert state("packs")[0]==data and state("winter")
            status("offline audio decode, settings, custom designer, records OK")
            tap("Game modes")
            p.get_by_label("Rounds",exact=True).select_option("1")
            tap("Start party")
            for turn in (1,2):
                tap("^Ready")
                play()
                tap("^Correct" if turn==1 else "^Pass")
                end()
                tap("Bank score")
                p.wait_for_function("(turn) => JSON.parse(localStorage.getItem('wheesht:/riffpop/match'))?.turn === turn", arg=turn)
                assert state("match")["turn"]==turn
            assert state("match")["scores"]==[1,0]
            p.get_by_text("on top!",exact=False).first.wait_for()
            tap("Finish party")
            status("two-team party and winner OK")
            for mode in ("Random Mix","Challenge"):
                home()
                tap("Game modes")
                tap("^"+mode+"$")
                if mode=="Random Mix":
                    tap("Scottish Slang")
                    tap("Mix 2 packs")
                else:
                    tap("Let.s play")
                play()
                tap("^Correct")
                end()
                status(mode+" OK")
            home()
            tap("All packs")
            tap("Create or import")
            fixture={"name":"Old pack","cards":["Old card","Old card","Another"],"design":data["design"]}
            p.locator('input[type="file"]').set_input_files({"name":"pack.json","mimeType":"application/json","buffer":json.dumps(fixture).encode()})
            wait_until("document.querySelector('input[placeholder]').value==='Old pack'")
            assert len(state("packs"))==1
            tap("Save pack")
            assert state("packs")[1]==dict(fixture,cards=["Old card","Another"])
            tap("^Edit$")
            with p.expect_download() as dl: tap("Export JSON")
            assert json.loads(dl.value.path().read_text())==state("packs")[1]
            home()
            assert p.evaluate("localStorage.getItem('other-game-fixture')")== "unchanged"
            assert p.evaluate("Object.keys(localStorage).every(k=>k==='other-game-fixture'||k.startsWith('wheesht:/riffpop/'))")
            if reconnect:
                reconnect()
            ctx.set_offline(False)
            p.get_by_role("link",name="Back to Games").tap()
            p.wait_for_url(url+"games")
            assert p.evaluate("navigator.serviceWorker.controller?.scriptURL===location.origin+'/sw.js'")
            assert not errors,errors
            status("import preview, save, export and return to root worker OK")
        except Exception:
            print(root.name,errors,p.locator("body").inner_text()[:320],flush=True)
            raise
        finally:
            b.close()

if __name__=="__main__":
    check(sys.argv[1])
