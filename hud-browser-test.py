"""Run with Playwright and Chromium against a temporary local game."""
import os
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect


def play(page, origin):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(origin)
    page.tap('#goOnline')
    page.tap('#onlineCreate')
    expect(page.locator('#onlineIndicator')).to_be_visible(timeout=50000)
    expect(page.locator('#target')).to_contain_text('Serce BLOKORII')
    expect(page.locator('#mine')).to_contain_text('SERCE')
    page.wait_for_timeout(3400)

    def shot(name):
        if os.getenv('HUD_SHOTS'):
            page.screenshot(path=os.path.join(os.environ['HUD_SHOTS'], name+'.png'))

    def separate(a, b):
        left, right = [page.locator(n).bounding_box() for n in (a, b)]
        assert left and right, (a, b)
        assert any(p[k]+p[size] <= q[k] for k, size in [('x','width'), ('y','height')]
                   for p,q in [(left,right), (right,left)]), (a, b, left, right)

    shot('camp')
    page.evaluate("""() => {
        const code=document.getElementById('onlineIndicator').textContent.split(' ')[1];
        const peer=new WebSocket('ws://'+location.host+'/ws');
        peer.onopen=()=>peer.send(JSON.stringify({type:'join',nick:'Odkrywca',code,guestToken:'ab'.repeat(32)}));
        peer.onmessage=({data})=>{
            const a=JSON.parse(data);
            if(a.type!=='welcome')return;
            let i=0;
            const t=setInterval(()=>{
                peer.send(JSON.stringify({type:'player',x:20.5+.2*++i,y:a.players[0].y,z:20.5,yaw:0}));
                if(i===11)clearInterval(t);
            },125);
        };
    }""")
    expect(page.locator('#onlineIndicator')).to_contain_text('2/4')
    page.wait_for_timeout(3200)
    expect(page.locator('.peerName')).to_be_visible(timeout=10000)
    separate('.peerName','.top')
    separate('.peerName','#target')
    separate('#quest','#onlineIndicator')
    shot('peer')
    page.tap('#onlineIndicator')
    separate('#teamRadar','#joystick')
    expect(page.locator('.radar-person')).to_contain_text('Odkrywca')
    shot('friends')
    page.tap('#toolToggle')
    expect(page.locator('#teamRadar')).to_be_hidden()
    expect(page.locator('#toolList')).to_be_visible()
    separate('#toolList','#mine')
    shot('tools')
    page.tap('#mine')
    expect(page.locator('#heartStart')).to_have_text('Rozpocznij obronę')
    shot('defense')
    page.tap('#heartBack')
    for w,h,name in [(366,690,'portrait'), (320,568,'small'), (1200,660,'wide')]:
        page.set_viewport_size(dict(width=w,height=h))
        expect(page.locator('#toolList')).to_be_visible()
        separate('#quest','#onlineIndicator')
        separate('#target','.hotbar')
        separate('#shield','#openCraft')
        separate('#joystick','#jump')
        expect(page.locator('#target')).to_contain_text('Serce BLOKORII')
        shot(name)
    page.tap('#openMenu')
    page.tap('#screenOptions')
    page.tap('[data-size-option="large"]')
    shot('settings')
    if page.is_visible('#fullView'):
        page.tap('#fullView')
        page.wait_for_function('!!document.fullscreenElement',timeout=8000)
        page.tap('#fullView')
        page.wait_for_function('!document.fullscreenElement',timeout=8000)
    page.tap('#screenDone')
    expect(page.locator('.hud')).to_have_attribute('data-size','large')
    page.reload()
    expect(page.locator('.hud')).to_have_attribute('data-size','large')
    assert not errors, errors
    print('PASS crosshair, heart menu, second player, mobile controls and text size')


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
            page = browser.new_page(viewport={'width': 748, 'height': 285},
                                    is_mobile=True, has_touch=True, service_workers='block')
            play(page, base)
            browser.close()
    finally:
        server.terminate()
        server.wait(timeout=12)
