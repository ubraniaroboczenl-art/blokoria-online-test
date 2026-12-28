"""Verify the local-only report against a temporary LAB server and a simulated clipboard."""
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
    errors, frames, requests = [], [], []
    page = browser.new_page(viewport={'width': 390, 'height': 844},
                            is_mobile=True, has_touch=True, service_workers='block')
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(r.url))
    page.on('websocket', lambda ws: ws.on('framesent', lambda data: frames.append(json.loads(data))))
    page.add_init_script("""
      localStorage.blokoria_lab_guest_token_v1='ab'.repeat(32);
      localStorage.blokoria_hud_size_v1='large';
      localStorage.blokoria_pinned_room_v1=JSON.stringify({code:'ABC123',nick:'TesterSecret',tag:'ef'.repeat(32)});
      window.writes=[];
      Object.defineProperty(navigator,'clipboard',{value:{
        async writeText(text){
          if(window.denied)throw new DOMException('Denied','NotAllowedError');
          writes.push(text);
        }
      }});
      const NativeWS=window.WebSocket;
      window.WebSocket=class extends NativeWS {
        constructor(...args){super(...args);window.testSocket=this}
      };
    """)
    page.goto(base)
    platform = page.evaluate("typeof window.blokoriaBack==='function'?'Android':'WWW'")
    issue, copy = page.locator('#techIssue'), page.locator('#techCopy')
    preview, status = page.locator('#techPreview'), page.locator('#techStatus')
    def shot(name):
        if folder := os.getenv('TECH_SHOTS'):
            page.screenshot(path=Path(folder)/(name+'.png'))

    def check(mode, network, problem, rate='Nie wiem', orientation='Pionowo', extra=''):
        expected = (f'BLOKORIA 2.0-lab.91-rc · {platform}\nProblem · {problem}\nCzęstość · {rate}'
                    f'\nTryb · {mode}\nEkran · {orientation}\nSieć · {network}{extra}')
        expect(preview).to_have_value(expected)
        assert preview.evaluate('e=>e.readOnly && e.scrollHeight<=e.clientHeight+1')
        assert page.locator('#panel').evaluate('e=>e.scrollWidth<=e.clientWidth')
        return expected

    def go_back():
        if platform=='Android':
            page.evaluate('window.blokoriaBack()')
        else:
            page.keyboard.press('Escape')
        expect(issue).to_have_count(0)

    page.context.set_offline(True)
    before = page.evaluate('JSON.stringify(localStorage)')
    initial = len(requests)
    page.tap('#techOpen')
    expect(copy).to_be_disabled()
    shot('choose')
    issue.select_option(label='Sterowanie nie reaguje')
    page.get_by_role('button',name='Czasami',exact=True).tap()
    msg=check('Solo','Brak sieci','Sterowanie nie reaguje','Czasami')
    assert page.evaluate('writes.length')==0
    shot('preview')
    page.tap('#techCopy')
    expect(status).to_contain_text('Skopiowano')
    assert page.evaluate('writes')==[msg]
    shot('done')
    for w,h in [(320,568),(568,320),(748,285),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.wait_for_timeout(350)
        check('Solo','Brak sieci','Sterowanie nie reaguje','Czasami','Poziomo' if w>h else 'Pionowo')
        copy.tap(trial=True)
        if w==568:
            shot('rotate')
    page.evaluate('window.denied=true')
    page.tap('#techCopy')
    expect(status).to_contain_text('Ctrl+C')
    assert preview.evaluate('e=>e.selectionStart===0 && e.selectionEnd===e.value.length')
    shot('manual')
    assert before==page.evaluate('JSON.stringify(localStorage)')
    assert page.evaluate('writes')==[msg] and len(requests)==initial and not frames
    go_back()
    print('PASS offline report, precise clipboard, rotation, manual selection, no storage or requests')
    page.context.set_offline(False)
    page.tap('#goOnline')
    page.fill('#onlineNick','TesterSecret')
    page.fill('#onlineCode','FFFFFF')
    page.tap('#onlineJoin')
    expect(page.locator('#entryError')).to_contain_text('Nie znaleziono',timeout=20000)
    page.tap('#techOpen')
    check('Wejście do pokoju','Poza pokojem','Nie znaleziono pokoju')
    shot('entry')
    go_back()
    page.tap('#entryBack')
    expect(page.locator('#onlineCode')).to_have_value('FFFFFF')
    page.fill('#onlineCode','ABC123')
    page.tap('#onlineJoin')
    expect(page.locator('#missionOpen')).to_be_visible(timeout=20000)
    page.tap('#openMenu')
    page.tap('#techOpen')
    issue.select_option(label='Problem z zapisem')
    page.evaluate("""() => {
      window.denied=false;
      window.delaySave = delayed => testSocket.dispatchEvent(new MessageEvent('message',
        {data:JSON.stringify({type:'save_status',delayed})}));
      delaySave(true);
    }""")
    msg = check('Online','Połączono z pokojem','Problem z zapisem',extra='\nSerwer zgłasza opóźnienie zapisu')
    page.tap('#techCopy')
    expect(status).to_contain_text('Skopiowano')
    assert page.evaluate('writes.at(-1)')==msg
    shot('delayed')
    page.evaluate('delaySave(false)')
    check('Online','Połączono z pokojem','Problem z zapisem')
    expect(status).not_to_contain_text('Skopiowano')
    page.tap('#techBack')
    page.tap('#startGame')
    page.context.set_offline(True)
    expect(page.locator('#returnTitle')).to_have_text('Brak internetu')
    page.tap('#techOpen')
    check('Online','Brak sieci','Rozłączenie w grze')
    shot('lost')
    page.context.set_offline(False)
    expect(page.locator('#overlay')).to_be_hidden(timeout=20000)
    expect(page.locator('#onlineIndicator')).to_contain_text('ABC123')
    expect(issue).to_have_count(0)
    assert not any('Częstość' in str(m) or 'Problem z zapisem' in str(m) for m in frames)
    assert not errors,errors
    print('PASS failed join, delayed saves, no identity in report, automatic return while panel open')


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
