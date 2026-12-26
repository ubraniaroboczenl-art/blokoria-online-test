"""Journey summary against a disposable LAB server. No external accounts or purchases."""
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
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    def shot(name):
        if os.getenv('JOURNEY_SHOTS'):
            page.screenshot(path=str(Path(os.environ['JOURNEY_SHOTS']) / (name + '.png')))
    page.add_init_script("""
        localStorage.setItem('blokoria_lab_guest_token_v1', 'bc'.repeat(32));
        const Native = window.WebSocket;
        window.WebSocket = class extends Native {
          constructor(...args){ super(...args); window.gameSocket=this }
        };
        window.alternate = () => new Promise(resolve => {
          const second = new Native('ws://'+location.host+'/ws');
          second.onopen=()=>second.send(JSON.stringify({type:'create',guestToken:'bc'.repeat(32),nick:'Iskra'}));
          second.onmessage=event=>{
            const msg=JSON.parse(event.data);
            if(msg.type==='welcome')second.send(JSON.stringify({type:'adv_craft',recipe:'planks'}));
            if(msg.type==='adv_progress'&&msg.coins===122){second.close();resolve()}
          };
        });
    """)
    page.set_default_timeout(30000)
    page.goto(origin)
    assert not page.locator('#openJourney').count()
    click = page.tap
    click('#goOnline')
    page.fill('#onlineNick', 'Iskra')
    click('#onlineCreate')
    badge = page.locator('#onlineIndicator')
    expect(badge).to_be_visible(timeout=50000)
    solo = page.evaluate('localStorage.blokoria_save_v1')
    page.wait_for_timeout(1200)
    click('#openCraft')
    click('#materialsTab')
    click('#makePlank')
    expect(page.locator('#matCount')).to_contain_text('Deski: 4')
    click('#back')
    click('#openShop')
    click('#chooseEnergy')
    click('#cancelEnergy')
    click('#chooseEnergy')
    click('#confirmEnergy')
    expect(page.locator('#energyPanel')).to_contain_text('121 monet')
    click('#energyBack')
    click('#openMenu')
    click('#openJourney')
    for key, value in [('Earned','+1'),('Spent','−80'),('Lost','0'),('Net','−79 🪙'),
                       ('Balance','121 🪙'),('Used','1 ⚡'),('Added','+40 ⚡'),('Left','43 ⚡'),('XP','+4')]:
        expect(page.locator('#journey'+key)).to_have_text(value)
    elapsed=page.inner_text('#journeyTime')
    assert elapsed!='00:00:00'
    shot('summary')
    print('PASS initial balance, real crafting, energy cancellation and purchase')
    page.wait_for_timeout(1250)
    click('#journeyBack')
    click('#goOnline')
    click('#roomJourney')
    expect(page.locator('#journeyTime')).to_have_text(elapsed)
    for w,h in [(320,568),(730,360),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert page.locator('#panel').evaluate('el => el.scrollWidth <= el.clientWidth')
    click('#journey summary')
    expect(page.locator('#journey details p').first).to_be_visible()
    click('#journey summary')
    page.evaluate('alternate()')
    expect(page.locator('#journeyOther')).to_have_text('+1 🪙')
    expect(page.locator('#journeyBalance')).to_have_text('122 🪙')
    expect(page.locator('#journeyTime')).to_have_text(elapsed)
    expect(page.locator('#journeyXP')).to_have_text('+4')
    page.locator('#panel').evaluate('el=>el.scrollTop=0')
    shot('sync')
    page.evaluate('window.gameSocket.close()')
    expect(page.locator('#returnTitle')).to_be_visible()
    expect(badge).to_be_visible(timeout=45000)
    click('#openMenu')
    click('#openJourney')
    for key,value in [('Net','−79 🪙'),('Spent','−80'),('Earned','+1'),('Left','42 ⚡'),
                      ('Balance','122 🪙'),('Other','+1 🪙'),('Used','1 ⚡'),('XP','+4')]:
        expect(page.locator('#journey'+key)).to_have_text(value)
    assert page.evaluate('localStorage.blokoria_save_v1')==solo
    assert not errors,errors
    print('PASS paused clock, three layouts, linked session, automatic return, solo unchanged')
    click('#journeyBack')
    click('#goOnline')
    click('#onlineLeave')
    expect(page.locator('#startGame')).to_be_visible()
    assert not page.locator('#openJourney').count()
    click('#goOnline')
    click('#onlineCreate')
    expect(badge).to_be_visible(timeout=45000)
    click('#openMenu')
    click('#openJourney')
    expect(page.locator('#journeyFirst')).to_have_text('122 🪙')
    expect(page.locator('#journeyNet')).to_have_text('0 🪙')
    assert not page.locator('#journeyOther').count()
    print('PASS new room starts a new journey')


with tempfile.TemporaryDirectory() as work:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    origin = f'http://127.0.0.1:{port}/'
    env = dict(os.environ, PORT=str(port), BLOKORIA_DATA_DIR=work,
               BLOKORIA_DATABASE_URL='', BLOKORIA_REGISTRY_URL='')
    key = hashlib.sha256(('bc'*32).encode()).hexdigest()
    save = Path(work) / 'player-progress.json'
    save.write_text(json.dumps({key: dict(coins=200, inv={'4': 8}, expedition=dict(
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
    assert p['coins'] == 122 and p['expedition']['loot'] == 16 and p['expedition']['left'] == 42
    print('PASS persisted balance, energy and loot')
