from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
import json, re, os, sys
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
root=ROOT/'static'
new=json.loads((ROOT/'riffpop/qa/expansion-packs.json').read_text())
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root))) as server, sync_playwright() as pw:
 Thread(target=server.serve_forever,daemon=True).start()
 url=f'http://127.0.0.1:{server.server_port}/riffpop/'
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--autoplay-policy=user-gesture-required'])
 ctx=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
 p=ctx.new_page(); p.set_default_timeout(10000)
 errors=[]; p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("""window.cues = []; const old = AudioBufferSourceNode.prototype.start;
 AudioBufferSourceNode.prototype.start = function(...args){window.cues.push(this.buffer?.duration); return old.apply(this,args);};
 Object.defineProperty(document,'fullscreenEnabled',{value:false})""")
 p.goto(url)
 p.get_by_role('button',name='Quick Play').wait_for()
 p.wait_for_function("navigator.serviceWorker.controller?.scriptURL.endsWith('/riffpop/sw.js')")
 def tap(name,exact=True): p.get_by_role('button',name=name,exact=exact).first.tap()
 tap('All packs')
 assert p.locator('.library-pack').count()==38
 assert p.get_by_text('38 packs · 1,950 cards').is_visible()
 for item in new:
  p.get_by_role('searchbox').fill(item['name'])
  assert p.locator('.library-pack').count()==1
  assert p.locator('.library-pack').get_by_text(item['name'],exact=True).is_visible()
  assert p.locator('.library-pack').get_by_text('50 cards',exact=True).is_visible()
  assert p.locator('.library-pack svg').count()>0
 p.get_by_role('searchbox').fill('British Actors')
 p.screenshot(path=str(Path(os.getenv('QA_ARTIFACTS','/tmp'))/'riffpop-expansion-cover.png'))
 tap('Favourite British Actors')
 assert p.get_by_role('button',name='Favourite British Actors').get_attribute('aria-pressed')=='true'
 p.reload();tap('All packs')
 p.get_by_role('searchbox').fill('British Actors')
 assert p.get_by_role('button',name='Favourite British Actors').get_attribute('aria-pressed')=='true'
 p.reload();tap('Settings')
 assert p.get_by_role('button',name='Sound effects · On').is_visible()
 for cue in ['Correct','Pass','Countdown','Round end']:
  count=p.evaluate('window.cues.length')
  tap('Preview '+cue)
  p.wait_for_function('n=>window.cues.length>n',arg=count)
  p.wait_for_timeout(450)
 print('Four sound previews played:',p.evaluate('window.cues'),flush=True)
 tap('Close')
 tap('All packs')
 p.get_by_role('searchbox').fill('Debits & D-Pads')
 p.locator('.library-pack .item').tap()
 tap('15s')
 tap("Let’s play",False) if p.get_by_role('button',name="Let’s play").count() else p.get_by_role('button',name=re.compile('Let.s play')).tap()
 p.set_viewport_size({'width':844,'height':390})
 tap('Play by touch')
 p.locator('.rp-word').wait_for()
 assert p.locator('.rp-word').inner_text() in new[1]['cards']
 count=p.evaluate('window.cues.length')
 tap('Correct');p.wait_for_function('n=>window.cues.length>n',arg=count)
 p.wait_for_timeout(350)
 count=p.evaluate('window.cues.length')
 tap('Pass');p.wait_for_function('n=>window.cues.length>n',arg=count)
 p.wait_for_timeout(350)
 # Let timer expire and verify actual end cue.
 p.wait_for_timeout(15000)
 p.get_by_text('Tap a card to fix',exact=False).wait_for()
 assert any(d and d>.4 for d in p.evaluate('window.cues'))
 print('Actual round correct, pass, countdown, timer expiry and ending sound passed.',flush=True)
 p.set_viewport_size({'width':390,'height':844})
 p.reload()
 p.get_by_role('button',name='Quick Play').wait_for()
 ctx.set_offline(True)
 p.reload()
 tap('All packs')
 assert p.locator('.library-pack').count()==38
 print('Offline catalogue passed.',flush=True)
 assert not errors, errors
 b.close()
