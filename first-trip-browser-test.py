"""First trip through a real local WebSocket server in a temporary directory."""
import json
import os
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect


def play(page, origin):
    errors, requests, profiles = [], [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    def observe(ws):
        ws.on('framesent', lambda data: requests.append(json.loads(data)))
        def receive(data):
            message=json.loads(data)
            if message['type']=='adv_progress':
                profiles.append(message)
        ws.on('framereceived', receive)
    page.on('websocket',observe)
    page.goto(origin)
    page.set_default_timeout(20000)
    def shot(name):
        if os.getenv('TRIP_SHOTS'):
            page.screenshot(path=os.path.join(os.environ['TRIP_SHOTS'], name+'.png'))
    def action(name):
        page.locator('#'+name).evaluate('b=>b.click()')
    def count(event):
        return sum(m['type']==event for m in requests)
    page.tap('#goOnline')
    page.tap('#onlineCreate')
    badge=page.locator('#tripBadge')
    expect(badge).to_contain_text('0/8',timeout=45000)
    start=time.monotonic()
    page.wait_for_timeout(3100)
    shot('start')
    for index in range(8):
        if not index:
            page.tap('#tripBadge')
            shot('welcome')
        else:
            action('tripBadge')
        expect(page.locator('#tripNext')).to_have_text('Wskaż mi blok')
        if index==4:
            shot('half')
        action('tripNext')
        expect(page.locator('#overlay')).to_be_hidden(timeout=12000)
        expect(page.locator('#mine')).to_contain_text('KOP',timeout=12000)
        assert count('block')==index
        if not index:
            page.wait_for_timeout(2650)
            shot('target')
            page.tap('#mine')
        else:
            action('mine')
        expect(badge).to_contain_text(str(index+1)+'/8' if index<7 else 'Pierwsze ulepszenie',timeout=12000)
        page.wait_for_timeout(380)
        print('Mined',index+1,profiles[-1]['coins'],profiles[-1]['xp'],profiles[-1]['energy']['left'],flush=True)
    assert count('block')==8
    assert len({(m['x'],m['y'],m['z']) for m in requests if m['type']=='block'})==8
    current=profiles[-1]
    assert (current['coins'],current['xp'],current['energy']['left'])==(63,52,92)
    page.tap('#tripBadge')
    shot('gear')
    page.tap('#tripNext')
    page.tap('#reviewGear')
    page.tap('#cancelGear')
    assert count('gear_upgrade')==0
    page.tap('#reviewGear')
    shot('confirm')
    page.tap('#confirmGear')
    expect(page.locator('#gear-blade')).to_contain_text('Kamienny')
    assert count('gear_upgrade')==1
    current=profiles[-1]
    assert (current['coins'],current['inv']['3'],current['inv']['4'],current['energy']['left'])==(23,2,5,92)
    print('Upgrade verified in',round(time.monotonic()-start),'seconds of automated test',flush=True)
    page.tap('#gearBack')
    expect(badge).to_contain_text('Pierwsza walka')
    page.tap('#tripBadge')
    shot('fight')
    for w,h in [(320,568),(748,285),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert page.locator('#panel').evaluate('el=>el.scrollWidth<=el.clientWidth')
    page.tap('#tripNext')
    expect(page.locator('#huntCompass')).to_be_visible(timeout=12000)
    assert count('adv_mob_attack')==0
    for w,h in [(748,285),(320,568),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        room=page.locator('#onlineIndicator').bounding_box()
        compass=page.locator('#huntCompass').bounding_box()
        assert room['y']+room['height'] <= compass['y']
        assert compass['y']+compass['height'] < page.locator('#joystick').bounding_box()['y']
        if w==748:
            shot('landscape')
    shot('compass')
    assert not errors,errors
    print('PASS 8 natural blocks, starting reward, explicit purchase and compass')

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
            page = browser.new_page(viewport={'width': 390, 'height': 844},
                                    is_mobile=True, has_touch=True, service_workers='block')
            play(page, base)
            browser.close()
    finally:
        server.terminate()
        server.wait(timeout=12)
