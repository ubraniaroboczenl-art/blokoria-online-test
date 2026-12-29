"""Start Chromium twice with the same temporary profile, using only a local LAB server."""
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen

from playwright.sync_api import sync_playwright, expect


def play(pw, base, profile):
    errors, joins = [], []

    def launch():
        browser = pw.chromium.launch_persistent_context(
            profile, executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
            args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
            viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
            service_workers='block')
        page = browser.pages[0]
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('websocket', lambda ws: ws.on('framesent', observe))
        page.goto(base)
        expect(page.locator('#goOnline')).to_be_visible(timeout=20000)
        return browser, page

    def observe(data):
        m = json.loads(data)
        if m['type'] in ('create', 'join'):
            joins.append((m['type'], m.get('code')))

    def shot(name):
        if folder := os.getenv('PIN_SHOTS'):
            page.screenshot(path=Path(folder)/(name+'.png'))

    def storage():
        return page.evaluate('()=>JSON.parse(localStorage.getItem("blokoria_pinned_room_v1"))')

    def check_world():
        assert page.evaluate('JSON.parse(localStorage.blokoria_save_v1).w') == world

    browser, page = launch()
    expect(page.locator('#roomShortcut')).to_be_hidden()
    page.tap('#goOnline')
    page.fill('#onlineNick', 'Iskra')
    page.fill('#onlineCode', 'ABC123')
    page.tap('#onlineJoin')
    expect(page.locator('#missionOpen')).to_be_visible(timeout=20000)
    world = page.evaluate('JSON.parse(localStorage.blokoria_save_v1).w')
    assert not storage()
    page.tap('#openMenu')
    page.tap('#goOnline')
    shot('choose')
    page.tap('#pinRoom')
    expect(page.locator('#pinRoom')).to_contain_text('Zapamiętano')
    pin = storage()
    assert set(pin)=={'code','nick','tag'} and pin['code']=='ABC123' and pin['nick']=='Iskra'
    assert pin['tag']!=page.evaluate('localStorage.blokoria_lab_guest_token_v1')
    shot('saved')
    browser.close()
    print('PASS opted in and closed the browser')

    browser, page = launch()
    expect(page.locator('#roomShortcut')).to_contain_text('Iskra')
    assert joins==[('join','ABC123')]
    shot('home')
    browser.set_offline(True)
    page.tap('#missionPinned')
    expect(page.locator('#entryTitle')).to_be_visible()
    page.tap('#entryCancel')
    browser.set_offline(False)
    expect(page.locator('#missionPinned')).to_be_visible()
    assert len(joins)==1 and storage()==pin
    page.tap('#missionPinned')
    expect(page.locator('#missionBack')).to_be_visible(timeout=20000)
    expect(page.locator('#missionCard')).to_contain_text('6 / 8')
    expect(page.locator('#onlineIndicator')).to_contain_text('ABC123')
    shot('mission')
    check_world()
    page.tap('#missionBack')
    page.tap('#openMenu')
    page.tap('#goOnline')
    page.tap('#onlineLeave')
    expect(page.locator('#playPinned')).to_be_visible(timeout=15000)
    page.tap('#playPinned')
    expect(page.locator('#missionOpen')).to_be_visible(timeout=20000)
    expect(page.locator('#overlay')).to_be_hidden()
    expect(page.locator('#onlineIndicator')).to_contain_text('ABC123')
    shot('camp')
    check_world()
    print('PASS fresh launch, offline cancel, verified mission, gameplay and solo isolation')
    page.reload()
    expect(page.locator('#playPinned')).to_be_visible()
    page.evaluate("localStorage.blokoria_lab_guest_token_v1='cd'.repeat(32)")
    page.tap('#missionPinned')
    expect(page.locator('#entryError')).to_contain_text('nie pasuje', timeout=15000)
    assert not storage()
    expect(page.locator('#missionCard')).to_have_count(0)
    check_world()
    shot('refused')
    page.tap('#entryBack')
    expect(page.locator('#roomShortcut')).to_be_hidden()
    assert joins==[('join','ABC123')]*4
    page.evaluate("pin=>localStorage.blokoria_pinned_room_v1=JSON.stringify(pin)", pin)
    page.reload()
    page.tap('#forgetRoom')
    expect(page.locator('#roomShortcut')).to_be_hidden()
    assert not storage()
    page.reload()
    expect(page.locator('#roomShortcut')).to_be_hidden()
    check_world()
    assert len(joins)==4 and not errors, errors
    browser.close()
    print('PASS rejected a changed character, forgot shortcut and kept solo world')


with tempfile.TemporaryDirectory() as directory:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    base = f'http://127.0.0.1:{port}/'
    env = {k:v for k,v in os.environ.items() if not k.startswith('BLOKORIA_') and k!='DATABASE_URL'}
    env.update(PORT=str(port), BLOKORIA_DATA_DIR=directory)
    subprocess.run(['node','-e',"""
      const {guestKey}=require('./room-storage');
      const world=Buffer.from(require('./world-generator').createWorld()).toString('base64');
      const guardians={mined:6,placed:6,defeated:1,helpers:[guestKey('ab'.repeat(32)),guestKey('cd'.repeat(32))]};
      require('fs').writeFileSync(process.env.BLOKORIA_DATA_DIR+'/ABC123.json',JSON.stringify({code:'ABC123',version:1,world,security:{guardians}}));
    """], env=env, check=True)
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
            with tempfile.TemporaryDirectory() as profile:
                play(pw, base, profile)
    finally:
        server.terminate()
        server.wait(timeout=12)
