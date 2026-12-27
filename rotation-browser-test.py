"""Touch UI rotation, large text and WebView lifecycle with a real local room."""
import json
import os
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen

from playwright.sync_api import sync_playwright, expect


def play(page, origin):
    replies, errors = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))

    def receive(raw):
        msg = json.loads(raw)
        if msg['type'] in ('welcome', 'session_ok'):
            replies.append((msg['type'], msg['code'], msg.get('player', msg.get('id'))))

    page.on('websocket', lambda ws: ws.on('framereceived', receive))

    def shot(name):
        if os.getenv('HUD_SHOTS'):
            page.screenshot(path=os.path.join(os.environ['HUD_SHOTS'], name+'.png'))

    def rotate(w, h):
        page.set_viewport_size(dict(width=w, height=h))
        page.wait_for_function('([w,h]) => innerWidth===w && innerHeight===h', arg=[w, h])
        page.wait_for_timeout(200)
        expect(page.locator('.hud')).to_have_attribute('data-size', 'large')

    def check_buttons(*names):
        for name in names:
            # Visible in the current scroll position without auto-scrolling.
            assert page.locator('#'+name).evaluate("""e=>{
              const r=e.getBoundingClientRect();
              return r.width>0 && r.height>0 && r.top>=0 && r.left>=0 &&
                r.bottom<=innerHeight+.5 && r.right<=innerWidth+.5 &&
                [.15,.85].every(t=>e.contains(document.elementFromPoint(
                  r.left+r.width/2,r.top+t*r.height)));
            }"""), (name, page.viewport_size)

    def check_aim():
        page.wait_for_function("document.getElementById('game').width===Math.floor(Math.floor(innerWidth*Math.min(devicePixelRatio,1.7))*0.7)")
        d = page.locator('.cross').bounding_box()
        size = page.viewport_size
        assert abs(d['x']+d['width']/2-size['width']/2)<1
        assert abs(d['y']+d['height']/2-size['height']/2)<1
        check_buttons('campReturn','toolToggle','openMenu','jump','mine','place','joystick')
        assert page.evaluate("""() => {
          const reticle=document.querySelector('.cross').getBoundingClientRect();
          return ['#quest','#onlineIndicator','#toolList','#target','.hotbar'].every(sel=>{
            const b=document.querySelector(sel).getBoundingClientRect();
            return b.right<=reticle.left || b.left>=reticle.right ||
                b.bottom<=reticle.top || b.top>=reticle.bottom;
          });
        }"""), size

    def hold():
        stick=page.locator('#joystick').bounding_box()
        page.mouse.move(stick['x']+stick['width']*.75,stick['y']+stick['height']/2)
        page.mouse.down()
        assert page.locator('#joydot').evaluate('e=>new DOMMatrix(getComputedStyle(e).transform).m41>5')

    def release():
        expect(page.locator('#joydot')).to_have_css('transform','matrix(1, 0, 0, 1, 0, 0)')
        page.mouse.up()

    page.goto(origin)
    page.tap('#goOnline')
    page.tap('#onlineCreate')
    expect(page.locator('#onlineIndicator')).to_be_visible(timeout=50000)
    expect(page.locator('#target')).to_contain_text('Serce BLOKORII')
    page.tap('#openMenu')
    page.tap('#screenOptions')
    page.tap('#graphicsSmooth')
    page.tap('[data-size-option="large"]')
    shot('settings')
    page.tap('#screenDone')
    page.wait_for_timeout(3100)
    check_aim()
    shot('portrait')
    page.tap('#campReturn')
    expect(page.locator('#onlineIndicator')).to_be_visible()
    page.tap('#toolToggle')
    expect(page.locator('#toolList')).to_be_hidden()
    hold()
    rotate(568,320)
    release()
    expect(page.locator('#toolList')).to_be_hidden()
    check_aim()
    shot('quiet')
    page.tap('#toolToggle')
    check_buttons('missionOpen','openCraft','openMap','openAdventures','openShop')
    check_aim()
    shot('tools')
    page.tap('#missionOpen')
    check_buttons('missionBack','missionForest')
    assert page.locator('#panel').evaluate('e=>e.scrollTop===0')
    shot('mission')
    rotate(320,568)
    check_buttons('missionBack','missionForest')
    shot('vertical')
    page.tap('#missionBack')
    expect(page.locator('#toolList')).to_be_hidden()
    rotate(748,285)
    expect(page.locator('#toolList')).to_be_visible()
    check_buttons('missionOpen','openCraft','openMap','openAdventures','openShop')
    check_aim()
    shot('short')
    page.tap('#missionOpen')
    check_buttons('missionBack','missionForest')
    page.locator('#panel').evaluate('e=>e.scrollTop=e.scrollHeight')
    check_buttons('missionBack','missionForest','compassToggle')
    # Android WebView sends freeze/resume. Do not lose the active panel.
    page.evaluate("document.dispatchEvent(new Event('freeze'))")
    rotate(640,360)
    page.evaluate("document.dispatchEvent(new Event('resume'))")
    page.wait_for_function("!document.querySelector('.hud').inert")
    expect(page.locator('#missionCard')).to_contain_text('Wydobądźcie')
    check_buttons('missionBack','missionForest')
    shot('resume')
    page.tap('#missionBack')
    hold()
    # Mobile browser visibility notifications around a second interruption.
    page.evaluate("""() => {
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    }""")
    release()
    page.evaluate("""() => {
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    }""")
    page.wait_for_function("!document.querySelector('.hud').inert")
    check_aim()
    check_buttons('missionOpen')
    shot('back')
    assert [r[0] for r in replies]==['welcome','session_ok','session_ok'],replies
    assert len({r[1:] for r in replies})==1
    assert not errors,errors
    print('PASS rotation while moving, large HUD, two layouts, mission buttons, two verified returns')
with tempfile.TemporaryDirectory() as directory:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    base = f'http://127.0.0.1:{port}/'
    env = dict(os.environ, PORT=str(port), BLOKORIA_DATA_DIR=directory,
               BLOKORIA_DATABASE_URL='', BLOKORIA_REGISTRY_URL='')
    server = subprocess.Popen(['node', 'server.js'], env=env)
    try:
        for _ in range(80):
            if server.poll() is not None:
                raise RuntimeError('Local server exited')
            try:
                with urlopen(base + 'health', timeout=2) as response:
                    if response.status == 200:
                        break
            except OSError:
                time.sleep(.1)
        else:
            raise TimeoutError('Local game unavailable')
        with sync_playwright() as pw:
            browser = pw.chromium.launch(
                executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
            page = browser.new_page(viewport={'width': 320, 'height': 568},
                                    is_mobile=True, has_touch=True, service_workers='block')
            play(page, base)
            browser.close()
    finally:
        server.terminate()
        server.wait(timeout=12)
