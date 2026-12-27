"""Use real Chromium Web Audio nodes, an isolated room and touch controls."""
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect


def play(browser, base):
    errors=[]
    page=browser.new_page(viewport=dict(width=390,height=844),has_touch=True,is_mobile=True,service_workers='block')
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.add_init_script("""
      window.recorded=[];
      const start=AudioBufferSourceNode.prototype.start, stop=AudioBufferSourceNode.prototype.stop;
      AudioBufferSourceNode.prototype.start=function(...args){
        window.lastAudio=this.context;
        recorded.push({name:'start',length:this.buffer.length,
          peak:Math.max(...this.buffer.getChannelData(0).map(Math.abs))});
        return start.apply(this,args);
      };
      AudioBufferSourceNode.prototype.stop=function(...args){
        recorded.push({name:'stop',length:this.buffer.length});
        return stop.apply(this,args);
      };
      const WebSocketBase=WebSocket;
      window.WebSocket=class extends WebSocketBase{
        constructor(...args){super(...args);window.roomSocket=this}
      }
    """)
    def shot(name):
        if folder:=os.getenv('AUDIO_SHOTS'):
            page.screenshot(path=Path(folder)/(name+'.png'))
    def heard():
        return page.evaluate("recorded.filter(x=>x.name==='start').map(x=>x.length)")
    page.goto(base)
    page.context.set_offline(True)
    page.tap('#soundOpen')
    assert not heard()
    expect(page.locator('#soundLevel')).to_have_value('55')
    shot('settings')
    for cue in ('dig','build','gain','heart'):
        page.tap('[data-cue="'+cue+'"]')
    page.wait_for_function("lastAudio.state==='running'")
    assert heard()==[11280,7200,7680,50280]
    assert page.evaluate("recorded.filter(x=>x.name==='start').every(x=>x.peak>0.1&&x.peak<0.8)")
    shot('heart')
    page.locator('#soundLevel').fill('37')
    page.tap('#soundMute')
    expect(page.locator('[data-cue=heart]')).to_be_disabled()
    shot('muted')
    page.tap('#soundBack')
    page.tap('#sparkStart')
    page.tap('#sparkNext')
    assert len(heard())==4
    page.tap('#sparkPause')
    page.context.set_offline(False)
    page.reload()
    page.tap('#soundOpen')
    expect(page.locator('#soundLevel')).to_have_value('37')
    expect(page.locator('#soundMute')).to_have_text('Włącz dźwięk')
    page.tap('#soundMute')
    page.tap('[data-cue=heart]')
    page.evaluate("""() => {
        document.querySelector('[data-cue=heart]').click();
        document.dispatchEvent(new Event('freeze'));
    }""")
    page.wait_for_function("lastAudio.state==='suspended'")
    assert page.evaluate("recorded.at(-1).name==='stop' && recorded.at(-1).length===50280")
    page.evaluate("document.dispatchEvent(new Event('resume'))")
    page.tap('[data-cue=build]')
    page.wait_for_function("lastAudio.state==='running'")
    page.locator('#soundLevel').fill('0')
    expect(page.locator('[data-cue=build]')).to_be_disabled()
    page.locator('#soundLevel').fill('37')
    for w,h in [(320,568),(568,320),(748,285),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.wait_for_timeout(240)
        assert page.locator('#panel').evaluate('e=>e.scrollWidth<=e.clientWidth')
        page.locator('#soundDone').tap(trial=True)
        if w==568:shot('rotate')
    page.keyboard.press('Escape')
    page.tap('#sparkStart')
    page.evaluate("""() => {
      recorded.length=0;
      document.querySelector('#sparkNext').click();
      document.dispatchEvent(new Event('freeze'));
    }""")
    assert heard()==[11280,7680]
    assert page.evaluate("recorded.filter(x=>x.name==='stop').length===2")
    page.evaluate("document.dispatchEvent(new Event('resume'))")
    page.tap('#sparkPause')
    page.tap('#startGame')
    page.evaluate("recorded.length=0")
    page.tap('#mine')
    assert heard()==[11280,7680],heard()
    page.tap('#place')
    assert heard()==[11280,7680,7200],heard()
    print('PASS 4 effects, mute and volume persistence, freeze, queued pickup cancellation, training and solo')
    page.tap('#openMenu')
    page.tap('#goOnline')
    page.tap('#onlineCreate')
    expect(page.locator('#target')).to_contain_text('Serce BLOKORII',timeout=30000)
    page.evaluate("recorded.length=0")
    page.tap('#mine')
    expect(page.locator('#heartCard')).to_be_visible()
    assert heard()==[50280]
    shot('crystal')
    page.tap('#heartBack')
    page.evaluate("""() => {
      recorded.length=0;
      for(const type of ['block_reject','block']){
       roomSocket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({type,x:20,y:4,z:20,id:0})}));
      }
    }""")
    assert heard()==[]
    def block(y,id):
        page.evaluate("([y,id])=>roomSocket.send(JSON.stringify({type:'block',x:20,y,z:20,id}))",[y,id])
    block(4,4)
    page.wait_for_function('recorded.length>=1')
    assert heard()==[7200]
    block(4,0)
    page.wait_for_function('recorded.length>=3')
    assert heard()==[7200,11280,7680],heard()
    print('PASS online heart, build, material return, silent remote and rejected updates')
    assert not errors,errors
    page.close()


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
            play(browser,base)
            browser.close()
    finally:
        server.terminate()
        server.wait(timeout=12)
