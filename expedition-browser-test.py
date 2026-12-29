"""One local player, 350 ms each way, two real socket closures. No public game."""
import os
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

DELAY = """
{
  const WS = window.WebSocket;
  window.WebSocket = class extends WS {
    constructor(...args){ super(...args); window.testSocket=this }
    send(data){ setTimeout(()=>{if(this.readyState===1)super.send(data)},350) }
    set onmessage(fn){ super.onmessage=event=>setTimeout(()=>fn.call(this,event),350) }
  }
}
"""


def play(page, origin):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script(DELAY)
    page.goto(origin)

    def disconnect():
        page.evaluate('testSocket.close()')
        page.wait_for_selector('#returnTitle')
        page.wait_for_selector('#returnTitle', state='hidden')

    page.tap('#goOnline')
    page.fill('#onlineNick', 'Sowa')
    page.tap('#onlineCreate')
    expect(page.locator('#onlineIndicator')).to_be_visible(timeout=50000)
    page.tap('#openAdventures')
    page.tap('#heartLink')
    page.tap('#heartStart')
    light = page.locator('#heartLight')
    for count in range(9):
        expect(light).to_have_text(f'Światło {count} / 9')
        if count == 3:
            disconnect()
            expect(light).to_have_text('Światło 3 / 9')
        page.tap('[data-rune].ready')
    expect(page.locator('#heartTitle')).to_have_text('Serce rozbłysło!')
    expect(page.locator('#heartShield')).to_have_text('Osłona 3 / 4')
    page.tap('#heartPortal')
    hud = page.locator('#maneHud')
    action = page.locator('#mine')
    expect(hud).to_be_visible()
    for hit in range(1, 10):
        expect(action).to_contain_text('ATAK')
        page.tap('#mine')
        if hit in (3, 6):
            expect(action).to_contain_text('TARCZA')
            if hit == 3:
                disconnect()
                expect(action).to_contain_text('TARCZA')
            page.tap('#mine' if hit == 3 else '#maneHud')
            expect(action).to_contain_text('ATAK')
        if hit < 9:
            expect(hud).to_contain_text(f'{9-hit} / 9')
    expect(hud).to_contain_text('Strażnik')
    assert not errors, errors
    print('PASS 700 ms RTT, 9 runes, two reconnects, two shields and crown')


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
