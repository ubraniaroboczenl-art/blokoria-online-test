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
        send(raw) {
          this.watched?.push(JSON.parse(raw).type);
          return super.send(raw);
        }
        constructor(url) {
          super(url);
          window.socket = this;
          window.silent = false;
          window.verified ??= 0;
          let lost = false;
          this.addEventListener('message', event => {
            if (window.silent) return event.stopImmediatePropagation();
            const msg = JSON.parse(event.data);
            if (msg.type === 'session_ok') {
              window.previousReply = event.data;
              window.verified++;
            }
            if (msg.type === 'gear_result') {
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
        backup = page.evaluate("localStorage.getItem('blokoria_solo_copy_v1')")
        assert backup and json.loads(backup)['w'] == json.loads(solo)['w']
        page.tap('#openCraft')
        page.tap('#reviewGear')
        page.tap('#confirmGear')
        expect(page.locator('#returnTitle')).to_be_visible()
        expect(badge).to_contain_text(room)
        page.tap('#openCraft')
        expect(page.locator('#gearPanel')).to_contain_text('210 monet')
        expect(page.locator('#gearPanel')).to_contain_text('Kryształowy miecz')
        print('PASS lost purchase receipt, returned to same room with upgraded sword and 210 coins')
        # Playwright keeps a headless page visible. Simulate the OS notifications,
        # retaining the real socket, profile, world and all game handlers.
        page.tap('#gearBack')
        page.evaluate("""() => {
          window.setBackground = hidden => {
            Object.defineProperty(document,'hidden',{value:hidden,configurable:true});
            document.dispatchEvent(new Event('visibilitychange'));
          };
          window.changeRoute = type => {
            Object.defineProperty(navigator.connection,'type',{value:type,configurable:true});
            navigator.connection.dispatchEvent(new Event('change'));
          };
        }""")
        stick = page.locator('#joystick').bounding_box()
        page.mouse.move(stick['x'] + stick['width'] * .75, stick['y'] + stick['height'] / 2)
        page.mouse.down()
        page.keyboard.down('w')
        page.wait_for_timeout(300)
        page.evaluate("setBackground(true)")
        page.wait_for_timeout(350)
        count = len(requests)
        page.wait_for_timeout(600)
        assert count == len(requests)
        page.evaluate("setBackground(false)")
        page.wait_for_function('window.verified >= 1')
        expect(page.locator('#joydot')).to_have_css('transform', 'matrix(1, 0, 0, 1, 0, 0)')
        page.mouse.up()
        page.keyboard.down('w')  # OS key repeat without a fresh press
        page.wait_for_timeout(800)
        page.keyboard.up('w')
        # A final stationary correction is possible, but no sustained movement.
        moves = [m for m in requests[count:] if m['type'] == 'player']
        assert len({(m['x'],m['z']) for m in moves}) <= 1
        assert sum(m['type'] == 'join' for m in requests) == 1
        print('PASS background reset held movement and kept healthy session')

        page.tap('#openCraft')
        page.evaluate("changeRoute('cellular')")
        page.wait_for_function('window.verified >= 2')
        expect(page.locator('#gearPanel')).to_contain_text('210 monet')
        assert sum(m['type'] == 'join' for m in requests) == 1
        print('PASS network change kept the open workshop, same session and balance')
        page.tap('#gearBack')

        # Browser thinks it is online and the socket is still open, but the
        # reply path failed. A stale ACK must not unlock an unverified session.
        page.evaluate("""() => {
          window.watched = window.socket.watched = [];
          window.silent = true;
          changeRoute('wifi');
          window.dispatchEvent(new Event('online'));
          window.socket.onmessage({data:window.previousReply});
        }""")
        expect(page.locator('#checkingRoom')).to_be_visible(timeout=3500)
        page.keyboard.press('f')
        page.keyboard.press('e')
        page.keyboard.press('Escape')
        if path := os.getenv('SESSION_SCREENSHOT'):
            page.screenshot(path=path)
        # Measure the exact socket from the switch onwards, excluding a late
        # Playwright notification about a movement sent before the switch.
        assert page.evaluate('window.watched') == ['session_check']
        expect(page.locator('#checkingRoom')).to_be_hidden(timeout=9000)
        expect(badge).to_contain_text(room, timeout=16000)
        page.tap('#openCraft')
        expect(page.locator('#gearPanel')).to_contain_text('210 monet')
        assert sum(m['type'] == 'join' for m in requests) == 2
        print('PASS silent connection, old reply ignored, no repeated purchase or block action')

        page.evaluate('setBackground(true)')
        page.context.set_offline(True)
        expect(page.locator('#returnTitle')).to_have_text('Brak internetu')
        count = len(requests)
        page.context.set_offline(False)
        page.wait_for_timeout(1700)
        assert count == len(requests)
        page.evaluate('setBackground(false)')
        expect(badge).to_contain_text(room, timeout=16000)
        assert sum(m['type'] == 'join' for m in requests) == 3
        print('PASS hidden game waits for foreground before reconnecting')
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
        assert page.evaluate("localStorage.getItem('blokoria_solo_copy_v1')") == backup
        assert page.locator('#soloCopies').count() == 0
        page.tap('#onlineLeave')
        expect(page.locator('#startGame')).to_be_visible()
        count = len(requests)
        page.wait_for_timeout(1700)
        assert count == len(requests)
        assert sum(m['type'] == 'gear_upgrade' for m in requests) == 1
        assert sum(m['type'] == 'create' for m in requests) == 1
        joins = [m for m in requests if m['type'] == 'join']
        assert len(joins) == 5 and all(m['code'] == room and m['guestToken'] == token for m in joins)
        assert not any(m['type'] in ('block', 'adv_mob_attack', 'adv_pvp_attack') for m in requests)
        assert not errors, errors
        print('PASS retry after server outage, no duplicate spending and no rejoin on voluntary exit')
    finally:
        proc.terminate()
        proc.wait()
        browser.close()
