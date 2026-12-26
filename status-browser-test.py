"""A local server without PostgreSQL must never display a healthy database."""
import os
import socket
import subprocess
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect


def check(origin):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'))
        page = browser.new_page(viewport={'width': 390, 'height': 850}, is_mobile=True, has_touch=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        response = page.goto(origin+'/status.html')
        assert response.headers['cache-control'] == 'no-store'
        expect(page.locator('h1')).to_have_text('Brak kontroli bazy')
        now = int(time.time()*1000)
        data = dict(status='ok', ok=True, database='ok', saves='clear', time=now,
                    history=[dict(at=now, ok=True)], incident=None)

        def reply(route):
            if data['status'] == 'offline':
                return route.abort()
            route.fulfill(status=200 if data['ok'] else 503, json=data)
        page.route('**/status.json', reply)

        def update(title):
            page.click('#refresh')
            expect(page.locator('h1')).to_have_text(title)
            for width in [320, 390, 700, 1200]:
                page.set_viewport_size({'width': width, 'height': 850})
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                if width in [390, 1200] and os.getenv('LAB_STATUS_SHOTS'):
                    page.screenshot(path=os.environ['LAB_STATUS_SHOTS']+data['status']+str(width)+'.png', full_page=True)
        update('Gra działa')
        expect(page.locator('.pass')).to_have_count(1)
        data.update(status='warning', ok=False, saves='delayed')
        update('Sprawdzamy zapis')
        expect(page.locator('#saves')).to_have_text('Opóźniony')
        data.update(status='incident', database='unavailable', incident=dict(start=now, end=None),
                    history=[dict(at=now, ok=False)]*2)
        update('Problem z zapisem')
        expect(page.locator('.fail')).to_have_count(2)
        data.update(status='offline')
        update('Brak aktualnych danych')
        expect(page.locator('#database')).to_have_text('Brak danych')
        expect(page.locator('.pass, .fail')).to_have_count(0)
        data.update(status='ok', ok=True, database='ok', saves='clear', incident=dict(start=now, end=now+30000),
                    history=[*data['history'], dict(at=now+30000, ok=True)])
        update('Gra działa')
        expect(page.locator('#event')).to_contain_text('problem ustąpił')
        assert not errors, errors
        print('PASS status at four widths, absent database, warning, incident, offline and recovery')
        browser.close()


with socket.socket() as sock:
    sock.bind(('127.0.0.1', 0))
    port = sock.getsockname()[1]
url = 'http://127.0.0.1:'+str(port)
server = subprocess.Popen(['node', 'server.js'], env={**os.environ, 'PORT': str(port),
                          'BLOKORIA_DATABASE_URL': '', 'BLOKORIA_DATA_DIR': ''})
try:
    for _ in range(60):
        try:
            with urlopen(url+'/health', timeout=1):
                break
        except OSError:
            time.sleep(.1)
    check(url)
finally:
    server.terminate()
    server.wait(timeout=12)
