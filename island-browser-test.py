"""Wyspa Iskry on a local game. Run with Python Playwright and Chromium."""
import os
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect


def verify(page, origin):
    errors, sockets = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('websocket', lambda ws: sockets.append(ws.url))
    # Freeze game physics only, so no unrelated periodic save changes our control.
    page.add_init_script('window.requestAnimationFrame=()=>1')
    page.goto(origin)
    click = page.tap
    step = page.locator('#sparkCard')
    key = 'blokoria_island_v1'

    def checkpoint():
        return page.evaluate("""() => {
           const d=JSON.parse(localStorage.blokoria_save_v1);
           return [d.w,d.coins,d.xp,d.inv,d.stats,d.questStep,d.player,d.selected];
        }""")

    def check(n):
        expect(step).to_have_attribute('data-step', str(n))
        assert page.evaluate('k=>Number(localStorage.getItem(k))', key) == n

    def layout():
        for w, h in [(320, 568), (730, 360), (844, 390), (390, 844)]:
            page.set_viewport_size(dict(width=w, height=h))
            assert page.locator('#panel').evaluate('el=>el.scrollWidth<=el.clientWidth+1'), (w, h)
            assert step.evaluate("""el=>Array.from(el.querySelectorAll('button')).every(b=>{
                const r=b.getBoundingClientRect();
                return r.width>=40 && r.height>=40 && r.x>=0 && r.right<=innerWidth+1;
            })"""), (w, h)

    page.evaluate("window.dispatchEvent(new Event('pagehide'))")
    before = checkpoint()
    page.context.set_offline(True)
    click('#sparkStart')
    check(0)
    layout()
    click('[data-island-hit]')
    check(1)
    click('#sparkPause')
    expect(page.locator('#sparkStart')).to_contain_text('Wznów')
    click('#sparkStart')
    click('#sparkNext')
    check(2)
    click('#sparkNext')
    click('#sparkNext')
    check(4)
    click('[data-pick="Liście"]')
    check(4)
    click('[data-pick="Deski"]')
    click('#sparkNext')
    check(6)
    click('#sparkSkip')
    expect(page.locator('#overlay')).to_be_hidden()
    click('#openMenu')
    click('#sparkStart')
    check(6)
    page.keyboard.press('Escape')
    page.context.set_offline(False)
    page.reload()
    click('#sparkStart')
    check(6)
    for _ in range(3):
        click('#sparkNext')
    check(9)
    click('[data-pick="Deski"]')
    check(9)
    click('[data-pick="Liście"]')
    for _ in range(9):
        click('#sparkNext')
    check(19)
    layout()
    click('[data-practice="2"]')
    check(19)
    for i in [1, 2, 0]:
        click(f'[data-practice="{i}"]')
    check(22)
    layout()
    assert before == checkpoint()
    assert not sockets and page.evaluate('!localStorage.blokoria_lab_guest_token_v1')
    print('PASS practice offline, selection, skip, resume, wrong rune, solo isolation and mobile layout')
    click('#sparkSkip')
    check(0)
    click('#sparkPause')
    page.evaluate("k=>localStorage.setItem(k,'-3')", key)
    page.reload()
    click('#sparkStart')
    expect(step).to_have_attribute('data-step', '0')
    page.evaluate("""() => {
       const write=Storage.prototype.setItem;
       Storage.prototype.setItem=function(k,v){
         if(k==='blokoria_island_v1')throw Error('Storage unavailable');
         write.call(this,k,v);
       };
    }""")
    click('#sparkNext')
    expect(step).to_have_attribute('data-step', '1')
    expect(step).to_contain_text('tylko do zamknięcia')
    assert before == checkpoint()
    page.reload()
    page.evaluate("k=>localStorage.setItem(k,'22')", key)
    page.reload()
    click('#sparkStart')
    click('#sparkTrip')
    expect(page.locator('#onlineHint')).to_contain_text('Serce BLOKORII')
    assert not sockets
    page.fill('#onlineNick', 'Iskra')
    click('#onlineCreate')
    expect(page.locator('#heartStart')).to_be_visible(timeout=45000)
    expect(page.locator('#heartLight')).to_have_text('Światło 0 / 9')
    assert len(sockets) == 1 and not errors, errors
    assert before == checkpoint()
    print('PASS replay, invalid data, storage failure, explicit online room and first expedition')


with tempfile.TemporaryDirectory() as work:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    origin = f'http://127.0.0.1:{port}/'
    env = dict(os.environ, PORT=str(port), BLOKORIA_DATA_DIR=work,
               BLOKORIA_DATABASE_URL='', BLOKORIA_REGISTRY_URL='')
    server = subprocess.Popen(['node', 'server.js'], env=env)
    try:
        for _ in range(80):
            if server.poll() is not None:
                raise RuntimeError('Local game exited')
            try:
                with urlopen(origin+'health', timeout=2) as res:
                    if res.status == 200:
                        break
            except OSError:
                time.sleep(.1)
        else:
            raise TimeoutError('Game unavailable')
        with sync_playwright() as pw:
            browser = pw.chromium.launch(
                executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
            page = browser.new_page(viewport=dict(width=390, height=844),
                                    has_touch=True, is_mobile=True, service_workers='block')
            verify(page, origin)
            browser.close()
    finally:
        server.terminate()
        server.wait(timeout=12)
