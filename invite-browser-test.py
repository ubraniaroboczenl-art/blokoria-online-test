"""One local room, five clients. Simulated clipboard never touches the user's data."""
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect


def play(browser, base):
    errors, joins = [], []
    def phone():
        page = browser.new_page(viewport={'width': 390, 'height': 844},
                                is_mobile=True, has_touch=True, service_workers='block')
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script("""
          window.writes=[];
          Object.defineProperty(navigator,'clipboard',{value:{
            async writeText(text){
              if(window.denied)throw new DOMException('Denied','NotAllowedError');
              writes.push(text);
            }
          }});
        """)
        page.goto(base)
        page.tap('#goOnline')
        return page

    def shot(page, name):
        if folder := os.getenv('INVITE_SHOTS'):
            page.screenshot(path=Path(folder)/(name+'.png'))

    landing = browser.new_page(viewport={'width': 390, 'height': 844},
                               is_mobile=True, has_touch=True, service_workers='block')
    landing.on('pageerror', lambda e: errors.append(str(e)))
    landing.goto(base)
    expect(landing.locator('#inviteFriendsFromMenu')).to_be_visible()
    landing.tap('#inviteFriendsFromMenu')
    expect(landing.locator('#onlineCreate')).to_be_visible()
    landing.fill('#onlineNick', 'Nowy')
    landing.tap('#onlineCreate')
    expect(landing.locator('#shareRoom')).to_be_visible(timeout=20000)
    assert landing.locator('#roomShareUrl').input_value().startswith(base+'?room=')
    landing.goto(base + '?room=ABC123')
    expect(landing.locator('#joinInvited')).to_be_visible()
    landing.tap('#joinInvited')
    expect(landing.locator('#onlineCode')).to_have_value('ABC123')
    expect(landing.locator('#inviteLandingNote')).to_contain_text('ABC123')
    landing.close()
    print('PASS new player invite shortcut and join-link room prefill')

    host = phone()
    host.fill('#onlineNick', 'Iskra')
    host.fill('#onlineCode', 'ABC123')
    host.tap('#onlineJoin')
    expect(host.locator('#missionOpen')).to_be_visible(timeout=20000)
    host.tap('#openMenu')
    host.tap('#goOnline')
    seats = host.locator('#roomSeats')
    expect(seats).to_contain_text('3 wolne miejsca')
    assert host.evaluate('writes.length') == 0
    shot(host, 'invite')
    host.tap('#copyRoom')
    expect(host.locator('#copyNote')).to_contain_text('Skopiowano')
    assert host.evaluate('writes') == ['ABC123']
    shot(host, 'copied')
    host.evaluate("Object.defineProperty(navigator,'share',{value:undefined,configurable:true})")
    host.tap('#shareRoom')
    expect(host.locator('#copyNote')).to_contain_text('Skopiowano link')
    assert host.evaluate('writes') == ['ABC123', base+'?room=ABC123']
    assert host.locator('#roomShareUrl').input_value() == base+'?room=ABC123'
    print('PASS opt-in share copies only room code as a link')
    host.evaluate('window.denied=true')
    host.tap('#copyRoom')
    expect(host.locator('#copyNote')).to_contain_text('ręcznie')
    assert host.locator('#inviteCode').evaluate('e=>e.selectionStart===0 && e.selectionEnd===6')
    assert host.evaluate('writes') == ['ABC123', base+'?room=ABC123']
    shot(host, 'manual')
    print('PASS code copy and denied clipboard permission select the code')

    peers = browser.new_page()
    peers.goto(base+'health')
    peers.evaluate("""() => {
      window.group=['cd','ef','ab'].map(id=>{
        const ws=new WebSocket('ws://'+location.host+'/ws');
        ws.onopen=()=>ws.send(JSON.stringify({type:'join',nick:'Helper'+id,code:'ABC123',guestToken:id.repeat(32)}));
        return ws;
      });
    }""")
    expect(seats).to_contain_text('4/4 · Pokój pełny', timeout=15000)
    expect(seats.locator('.filled')).to_have_count(4)
    shot(host, 'full')
    guest = phone()
    guest.on('websocket', lambda ws: ws.on('framesent', lambda data: joins.append(json.loads(data)['type'])))
    guest.fill('#onlineNick','Brzask')
    for bad in ['ABC12', 'ABC1234', 'ABC12G', 'ABC!123']:
        guest.fill('#onlineCode', bad)
        guest.tap('#onlineJoin')
        expect(guest.locator('#codeWarning')).to_contain_text('6 znaków')
    assert not joins
    guest.fill('#onlineCode', 'FFFFFF')
    guest.tap('#onlineJoin')
    expect(guest.locator('#entryError')).to_contain_text('Nie znaleziono pokoju', timeout=15000)
    shot(guest, 'missing')
    guest.tap('#entryBack')
    expect(guest.locator('#onlineCode')).to_have_value('FFFFFF')
    expect(guest.locator('#onlineNick')).to_have_value('Brzask')
    guest.fill('#onlineCode', ' abc-123 ')
    guest.context.set_offline(True)
    guest.tap('#onlineJoin')
    expect(guest.locator('#entryTitle')).to_have_text('Brak internetu')
    shot(guest,'offline')
    assert joins==['join'],joins
    guest.context.set_offline(False)
    expect(guest.locator('#entryError')).to_contain_text('4 osoby', timeout=18000)
    shot(guest, 'waiting')
    peers.evaluate('group.pop().close()')
    expect(seats).to_contain_text('3/4 · 1 wolne miejsce', timeout=15000)
    shot(host,'free')
    assert joins==['join','join'],joins
    guest.tap('#entryRetry')
    expect(guest.locator('#onlineIndicator')).to_contain_text('ABC123', timeout=18000)
    expect(seats).to_contain_text('4/4 · Pokój pełny')
    assert joins.count('join')==3 and 'create' not in joins
    assert not errors,errors
    print('PASS bad code, unknown room, offline wait, full room and manual retry after a seat opens')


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
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                                         args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
            play(browser, base)
            browser.close()
    finally:
        server.terminate()
        server.wait(timeout=12)
