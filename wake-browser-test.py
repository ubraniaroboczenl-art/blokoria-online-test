"""Exercise slow startup in Chromium on Linux against a private local Node process."""
import json
import os
import signal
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
    proc = start(folder, port)
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                                 args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('websocket', lambda ws: ws.on('framesent', lambda m: requests.append(json.loads(m)['type'])))
    try:
        page.goto(f'http://localhost:{port}')
        page.wait_for_function('!!navigator.serviceWorker.controller', timeout=15000)
        # Keep Node alive but freeze both HTTP and socket handshakes.
        proc.send_signal(signal.SIGSTOP)
        before = time.monotonic()
        page.reload(timeout=12000)
        page.tap('#goOnline')
        page.tap('#onlineCreate')
        expect(page.locator('#entryTitle')).to_have_text('Czekamy na serwer', timeout=10000)
        assert not requests
        if os.getenv('WAKE_SCREENSHOT'):
            page.screenshot(path=os.environ['WAKE_SCREENSHOT'])
        page.wait_for_timeout(16000)
        assert not requests
        proc.send_signal(signal.SIGCONT)
        indicator = page.locator('#onlineIndicator')
        expect(indicator).to_be_visible(timeout=25000)
        code = indicator.inner_text().split()[1]
        assert requests.count('create') == 1
        print('PASS cached menu and one room created after delayed startup, elapsed', round(time.monotonic()-before))
        page.reload()
        page.tap('#goOnline')
        page.fill('#onlineNick', 'Tester')
        page.fill('#onlineCode', code)
        proc.send_signal(signal.SIGSTOP)
        page.tap('#onlineJoin')
        expect(page.locator('#entryTitle')).to_be_visible()
        page.keyboard.press('m')
        page.tap('#entryCancel')
        proc.send_signal(signal.SIGCONT)
        page.wait_for_timeout(1700)
        expect(page.locator('#onlineCode')).to_have_value(code)
        expect(page.locator('#onlineNick')).to_have_value('Tester')
        assert not requests.count('join')
        print('PASS cancellation preserved both fields, no late join')

        wrong = 'ABCDEF' if code != 'ABCDEF' else 'AABBCC'
        page.fill('#onlineCode', wrong)
        page.tap('#onlineJoin')
        expect(page.locator('#entryError')).to_contain_text('Nie znaleziono pokoju')
        page.tap('#entryBack')
        expect(page.locator('#onlineCode')).to_have_value(wrong)
        assert requests.count('join') == 1
        print('PASS rejected room code shown directly, no automatic retry')

        page.fill('#onlineCode', code)
        page.context.set_offline(True)
        page.tap('#onlineJoin')
        expect(page.locator('#entryTitle')).to_have_text('Brak internetu')
        page.context.set_offline(False)
        expect(indicator).to_contain_text(code, timeout=16000)
        assert requests.count('join') == 2
        print('PASS connection returned, original room entered once')

        # HTTP 200 alone does not mean the game server is ready.
        page.reload()
        page.tap('#goOnline')
        hits = []
        def startup(route):
            hits.append(1)
            if len(hits) == 1:
                return route.fulfill(status=503, body='Starting')
            if len(hits) == 2:
                return route.fulfill(status=200, content_type='text/html', body='<p>Starting</p>')
            route.continue_()
        page.route('**/health', startup)
        page.fill('#onlineCode', code)
        page.tap('#onlineJoin')
        expect(indicator).to_contain_text(code, timeout=16000)
        assert len(hits) == 3 and requests.count('join') == 3
        page.unroute('**/health', startup)
        print('PASS HTTP 503 and startup page retried before one join')

        page.reload()
        page.tap('#goOnline')
        page.context.set_offline(True)
        page.tap('#onlineCreate')
        expect(page.locator('#entryTitle')).to_have_text('Brak internetu')
        page.evaluate('() => { const now = Date.now; Date.now = () => now()+91000 }')
        expect(page.locator('#entryError')).to_contain_text('Brak internetu')
        page.context.set_offline(False)
        page.wait_for_timeout(1400)
        assert requests.count('create') == 1
        print('PASS deadline reached, network change did not trigger a late create')

        # Drop the reply after sending create. The user must decide what to do next.
        page.add_init_script("""
          window.WebSocket = class extends WebSocket {
            constructor(url) {
              super(url);
              this.addEventListener('message', event => {
                if (JSON.parse(event.data).type === 'welcome') {
                  event.stopImmediatePropagation();
                  this.close();
                }
              }, true);
            }
          };
        """)
        page.reload()
        page.tap('#goOnline')
        page.tap('#onlineCreate')
        expect(page.locator('#entryError')).to_contain_text('potwierdzenia')
        page.wait_for_timeout(3000)
        assert requests.count('create') == 2
        print('PASS lost welcome, no duplicate room creation')
        # Reloading triggers two automatic saves. Neither may overwrite a
        # different solo world just imported or resurrect a deleted one.
        page.reload()
        saved = json.loads(page.evaluate("localStorage.getItem('blokoria_save_v1')"))
        saved['coins'] = 77
        page.once('dialog', lambda d: d.accept())
        with page.expect_navigation(wait_until='load', timeout=20000):
            page.locator('#saveFileInput').set_input_files({
                'name': 'solo.json', 'mimeType': 'application/json',
                'buffer': json.dumps(saved).encode(),
            })
        expect(page.locator('#coins')).to_contain_text('77')
        page.once('dialog', lambda d: d.accept())
        with page.expect_navigation(wait_until='load', timeout=20000):
            page.locator('#resetWorld').evaluate('button => button.click()')
        expect(page.locator('#startGame')).to_contain_text('ROZPOCZNIJ')
        expect(page.locator('#coins')).to_contain_text('25')
        print('PASS solo import and reset survive pagehide')
        assert not errors, errors
    finally:
        proc.send_signal(signal.SIGCONT)
        proc.terminate()
        proc.wait(timeout=12)
        browser.close()
