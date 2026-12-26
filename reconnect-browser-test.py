"""Run from the repo root with Python Playwright, Chromium and Node installed."""
import hashlib
import json
import os
import secrets
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen

from playwright.sync_api import sync_playwright, expect


def start(folder, port):
    # Isolate test saves from any configured external database.
    env = {k: v for k, v in os.environ.items() if not k.startswith('BLOKORIA_') and k != 'DATABASE_URL'}
    env.update(PORT=str(port), BLOKORIA_DATA_DIR=folder)
    proc = subprocess.Popen(['node', 'server.js'], env=env)
    for _ in range(60):
        try:
            with urlopen(f'http://127.0.0.1:{port}/health', timeout=1) as response:
                if proc.poll() is None and response.status == 200:
                    return proc
        except OSError:
            time.sleep(.1)
    proc.terminate()
    proc.wait()
    raise RuntimeError('Test server did not start')


with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    token = secrets.token_hex(32)
    identity = hashlib.sha256(token.encode()).hexdigest()
    with open(folder + '/player-progress.json', 'w') as f:
        json.dump({identity: {'coins': 250, 'inv': {3: 10, 4: 7}}}, f)
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                                 args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('websocket', lambda ws: ws.on('framesent', lambda m: requests.append(json.loads(m))))
    page.add_init_script(f"localStorage.setItem('blokoria_lab_guest_token_v1','{token}')")
    # Interrupt the real socket after the server spent the resources, before
    # either the receipt or the updated balance is delivered to the game.
    page.add_init_script("""
      window.WebSocket = class extends WebSocket {
        constructor(url) {
          super(url);
          let lost = false;
          this.addEventListener('message', event => {
            if (JSON.parse(event.data).type === 'gear_result') {
              lost = true;
              this.close();
            }
            if (lost) event.stopImmediatePropagation();
          }, true);
        }
      };
    """)
    proc = start(folder, port)
    try:
        page.goto(f'http://localhost:{port}')
        page.tap('#goOnline')
        page.tap('#onlineCreate')
        badge = page.locator('#onlineIndicator')
        expect(badge).to_be_visible()
        room = badge.inner_text().split()[1]
        solo = page.evaluate("localStorage.getItem('blokoria_save_v1')")
        assert solo
        page.tap('#openCraft')
        page.tap('#reviewGear')
        page.tap('#confirmGear')
        expect(page.locator('#returnTitle')).to_be_visible()
        expect(badge).to_contain_text(room)
        page.tap('#openCraft')
        expect(page.locator('#gearPanel')).to_contain_text('210 monet')
        expect(page.locator('#gearPanel')).to_contain_text('Kryształowy miecz')
        print('PASS lost purchase receipt, returned to same room with upgraded sword and 210 coins')
        page.context.set_offline(True)
        expect(page.locator('#returnTitle')).to_have_text('Brak internetu')
        expect(page.locator('#retryRoom')).to_be_hidden()
        page.keyboard.press('Escape')
        page.keyboard.press('m')
        expect(page.locator('#returnTitle')).to_be_visible()
        if path := os.getenv('RECONNECT_SCREENSHOT'):
            page.screenshot(path=path)
        proc.terminate()
        proc.wait()
        proc = start(folder, port)
        page.context.set_offline(False)
        expect(badge).to_contain_text(room, timeout=16000)
        page.tap('#openCraft')
        expect(page.locator('#gearPanel')).to_contain_text('210 monet')
        page.tap('#gearBack')
        print('PASS offline, menu lock, server restart and automatic return')
        proc.terminate()
        proc.wait()
        expect(page.locator('#returnTitle')).to_be_visible()
        page.wait_for_timeout(1750)
        proc = start(folder, port)
        expect(badge).to_contain_text(room, timeout=22000)
        page.tap('#openMenu')
        page.tap('#goOnline')
        assert page.evaluate("localStorage.getItem('blokoria_save_v1')") == solo
        page.tap('#onlineLeave')
        expect(page.locator('#startGame')).to_be_visible()
        count = len(requests)
        page.wait_for_timeout(1700)
        assert count == len(requests)
        assert sum(m['type'] == 'gear_upgrade' for m in requests) == 1
        assert sum(m['type'] == 'create' for m in requests) == 1
        joins = [m for m in requests if m['type'] == 'join']
        assert len(joins) == 3 and all(m['code'] == room and m['guestToken'] == token for m in joins)
        assert not errors, errors
        print('PASS retry after server outage, no duplicate spending and no rejoin on voluntary exit')
    finally:
        proc.terminate()
        proc.wait()
        browser.close()
