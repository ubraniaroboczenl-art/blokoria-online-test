"""Mobile wallet against a disposable LAB server. No external accounts or purchases."""
import hashlib
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect


def verify(page, origin):
    errors, purchases = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    def observe(frame):
        if json.loads(frame).get('type') == 'energy_pack':
            purchases.append(frame)
    page.on('websocket', lambda ws: ws.on('framesent', observe))
    def shot(name):
        if os.getenv('WALLET_SHOTS'):
            page.screenshot(path=str(Path(os.environ['WALLET_SHOTS']) / (name + '.png')))
    page.add_init_script("localStorage.setItem('blokoria_lab_guest_token_v1', 'bc'.repeat(32))")
    page.set_default_timeout(25000)
    page.goto(origin)
    page.click('#goOnline')
    page.fill('#onlineNick', 'Iskra')
    page.click('#onlineCreate')
    expect(page.locator('#onlineIndicator')).to_be_visible(timeout=50000)
    page.click('#openShop')
    expect(page.locator('#lossNow')).to_have_text('19 🪙')
    expect(page.locator('#energyPanel')).to_contain_text('Chronione monety · 104')
    expect(page.locator('.energy-left')).to_contain_text('brakuje 1 ⚡')
    shot('energy')
    page.click('#lossRules summary')
    expect(page.locator('#lossRules p')).to_be_visible()
    page.click('#budgetTab')
    expect(page.locator('#netCoins')).to_have_text('−40 🪙')
    shot('mining')
    page.click('#allHunts')
    expect(page.locator('#netCoins')).to_have_text('+16 🪙')
    shot('hunt')
    page.click('[data-defeats="1"]')
    expect(page.locator('#budgetLoss')).to_have_text('−20 🪙')
    expect(page.locator('#netCoins')).to_have_text('−4 🪙')
    expect(page.locator('#budgetEnd')).to_have_text('Saldo · 200 → 196 🪙')
    shot('one-loss')
    page.click('[data-defeats="2"]')
    expect(page.locator('#budgetLossLabel')).to_have_text('Straty · 20 + 18')
    expect(page.locator('#netCoins')).to_have_text('−22 🪙')
    shot('two-losses')
    page.click('[data-defeats="0"]')
    page.locator('#huntCount').press('ArrowLeft')
    page.locator('#huntCount').press('ArrowLeft')
    expect(page.locator('#netCoins')).to_have_text('+2 🪙')
    for w, h in [(320, 568), (730, 360), (390, 844)]:
        page.set_viewport_size(dict(width=w, height=h))
        for tab in ['#energyTab', '#potionTab', '#budgetTab']:
            page.click(tab)
            assert page.locator('#panel').evaluate('el => el.scrollWidth <= el.clientWidth'), (w, tab)
        expect(page.locator('#netCoins')).to_have_text('+2 🪙')
    shot('mix')
    page.click('#energyTab')
    page.click('#chooseEnergy')
    expect(page.locator('.energy-diff')).to_contain_text('3 🪙')
    expect(page.locator('#energyPanel')).to_contain_text('120 monet i 44 energii')
    shot('confirm')
    page.click('#cancelEnergy')
    assert not purchases
    page.click('#chooseEnergy')
    page.click('#confirmEnergy')
    expect(page.locator('#lossNow')).to_have_text('3 🪙', timeout=15000)
    expect(page.locator('#energyPanel')).to_contain_text('Zużyto dziś 96')
    expect(page.locator('#energyPanel')).to_contain_text('Chronione monety · 104')
    expect(page.locator('#energyPanel')).to_contain_text('Dziś 1 / 2')
    expect(page.locator('#chooseEnergy')).to_have_count(0)
    expect(page.locator('.energy-left')).to_contain_text('do 8 × 5')
    shot('after')
    page.click('#budgetTab')
    expect(page.locator('#netCoins')).to_have_text('+2 🪙')
    page.click('[data-defeats="1"]')
    expect(page.locator('#budgetLoss')).to_have_text('−14 🪙')
    expect(page.locator('#budgetEnd')).to_have_text('Saldo · 120 → 108 🪙')
    assert len(purchases) == 1 and not errors, errors
    print('PASS calculator, three layouts, healing tab, cancel, one debit, predicted and actual loss')


with tempfile.TemporaryDirectory() as work:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    origin = f'http://127.0.0.1:{port}/'
    env = dict(os.environ, PORT=str(port), BLOKORIA_DATA_DIR=work,
               BLOKORIA_DATABASE_URL='', BLOKORIA_REGISTRY_URL='')
    key = hashlib.sha256(('bc'*32).encode()).hexdigest()
    save = Path(work) / 'player-progress.json'
    save.write_text(json.dumps({key: dict(coins=200, expedition=dict(
        left=4, day=int(time.time()//86400), packs=0, loot=96))}))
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
    p = json.loads(save.read_text())[key]
    assert p['coins'] == 120 and p['expedition']['loot'] == 16 and p['expedition']['left'] == 44
    print('PASS persisted balance, energy and loot')
