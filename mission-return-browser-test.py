"""Rejoin a real, temporary room after teammates progress during a network outage."""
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
    page = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True,
                            has_touch=True, service_workers='block')
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('websocket', lambda ws: ws.on('framesent', lambda m: requests.append(json.loads(m)['type'])))
    page.add_init_script("""
      localStorage.setItem('blokoria_lab_guest_token_v1','ab'.repeat(32));
      window.background = hidden => {
        Object.defineProperty(document,'hidden',{value:hidden,configurable:true});
        document.dispatchEvent(new Event('visibilitychange'));
      };
      window.WebSocket = class extends WebSocket {
        constructor(...args) {
          super(...args);
          this.addEventListener('message', e=>{
            if(window.wrongRoom && JSON.parse(e.data).type==='welcome'){
              window.wrongRoom=false;
              e.stopImmediatePropagation();
              const data=JSON.stringify({...JSON.parse(e.data),code:'ABC124'});
              this.dispatchEvent(new MessageEvent('message',{data}));
              return;
            }
            if(window.dropMission && JSON.parse(e.data).type==='mission_state'){
              window.dropMission=false;
              e.stopImmediatePropagation();
              this.close();
            }
          });
        }
      };
    """)
    page.goto(base)
    page.tap('#goOnline')
    page.fill('#onlineCode', 'ABC123')
    page.tap('#onlineJoin')
    expect(page.locator('#onlineIndicator')).to_be_visible(timeout=15000)
    if not page.is_visible('#missionOpen'):
        page.tap('#toolToggle')
    page.tap('#missionOpen')
    peer = browser.new_page()
    peer.goto(base+'health')
    peer.evaluate("""() => {
      window.group=['cd','ef'].map(id=>{
        const ws=new WebSocket('ws://'+location.host+'/ws');
        ws.onopen=()=>ws.send(JSON.stringify({type:'join',nick:'Helper'+id,code:'ABC123',guestToken:id.repeat(32)}));
        ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.type==='mission_state')ws.m=m};
        return ws;
      });
    }""")
    peer.wait_for_function('group.every(p=>p.m?.players===3)')
    def shot(name):
        if folder := os.getenv('MISSION_SHOTS'):
            page.screenshot(path=Path(folder)/(name+'.png'))

    def disconnect():
        page.context.set_offline(True)
        expect(page.locator('#returnTitle')).to_have_text('Brak internetu')
        peer.wait_for_function('group[0].m.players===2')

    def mine(x):
        peer.evaluate("x=>group[0].send(JSON.stringify({type:'block',x,y:3,z:18,id:0}))", x)

    card = page.locator('#missionCard')
    note = page.locator('#missionReturn')
    expect(card).to_contain_text('6 / 8')
    shot('start')
    disconnect()
    shot('lost')
    mine(18)
    peer.wait_for_function('group[0].m.mined===7')
    page.context.set_offline(False)
    expect(note).to_be_visible(timeout=12000)
    expect(note).to_contain_text('6 → 7')
    expect(card).to_contain_text('7 / 8')
    shot('more')
    print('PASS restored unfinished mission with new team progress')
    page.evaluate('background(true)')
    disconnect()
    mine(19)
    peer.wait_for_function('group[0].m.complete')
    page.context.set_offline(False)
    page.wait_for_timeout(int(os.getenv('MISSION_PAUSE','2'))*1000)
    assert peer.evaluate('group[0].m.players===2')
    # Drop the first mission snapshot after the private reward was delivered.
    page.evaluate('window.dropMission=true; background(false)')
    expect(note).to_be_visible(timeout=20000)
    assert not page.evaluate('window.dropMission')
    expect(note).to_contain_text('+40 monet')
    expect(note).to_contain_text('+25 XP')
    expect(card).to_contain_text('8 / 8')
    expect(card).to_contain_text('Premia odebrana')
    expect(page.locator('#coins')).to_contain_text('65')
    shot('won')
    disconnect()
    page.context.set_offline(False)
    expect(note).to_be_visible(timeout=12000)
    expect(note).not_to_contain_text('+40')
    expect(page.locator('#coins')).to_contain_text('65')
    shot('again')
    page.tap('#missionBack')
    disconnect()
    page.context.set_offline(False)
    expect(page.locator('#overlay')).to_be_hidden(timeout=12000)
    page.tap('#openMenu')
    page.tap('#openJourney')
    for key, value in [('Earned','+40'), ('XP','+25'), ('Balance','65')]:
        expect(page.locator('#journey'+key)).to_contain_text(value)
    shot('summary')
    page.tap('#journeyBack')
    page.tap('#startGame')
    page.tap('#missionOpen')
    disconnect()
    page.evaluate('window.wrongRoom=true')
    page.context.set_offline(False)
    expect(page.locator('#returnTitle')).to_have_text('Dostęp do postaci wygasł', timeout=12000)
    expect(note).to_have_count(0)
    expect(page.locator('#retryRoom')).to_have_count(0)
    print('PASS refused to restore a mission in a different room')
    assert not set(requests).intersection(['block','adv_portal','adv_attack','adv_buy']), requests
    assert not errors, errors
    print('PASS one bonus after retries, no reopening a closed panel')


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
            browser = pw.chromium.launch(
                executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
            play(browser, base)
            browser.close()
    finally:
        server.terminate()
        server.wait(timeout=12)
