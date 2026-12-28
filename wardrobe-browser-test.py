"""Two independent mobile browsers and a disposable LAB server."""
import json, os, socket, subprocess, tempfile, time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

def verify(browser,base):
    errors=[]
    def phone():
        page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,service_workers='block')
        page.on('pageerror',lambda err:errors.append(str(err)))
        page.add_init_script("""
        const raf=requestAnimationFrame;
        window.requestAnimationFrame=f=>f.name==='frame'?1:raf(f);
        const ws=window.WebSocket;
        window.WebSocket=class extends ws {
          constructor(...args){ super(...args); this.addEventListener('message',e=>{
            const msg=JSON.parse(e.data);
            if(msg.type==='adv_state') window.people=msg.profiles;
            if(msg.type==='welcome') window.roomCode=msg.code;
            if(msg.type==='adv_progress')window.wallet=msg;
          }); }
        };
        """)
        page.goto(base+'?lang=pl')
        page.tap('#goOnline')
        return page
    def snap(page,name):
        if folder:=os.getenv('CLOSET_SHOTS'):
            page.screenshot(path=str(Path(folder)/(name+'.png')))
    def join(page,code):
        page.fill('#onlineNick','Zefir')
        page.fill('#onlineCode',code)
        page.tap('#onlineJoin')
        page.wait_for_function('window.wallet?.wardrobe')
    page=phone()
    page.fill('#onlineNick','Iskra')
    page.tap('#onlineCreate')
    page.wait_for_function('window.wallet?.wardrobe')
    code=page.evaluate('roomCode')
    peer=phone()
    join(peer,code)
    peer.wait_for_function('people.length===2')
    assert peer.evaluate('new Set(people.map(p=>p.look.suit)).size')==2
    page.tap('#openMenu')
    page.tap('#dress89')
    snap(page,'suits')
    page.tap('[data-tab="2"]')
    page.tap('[data-field=body][data-value="1"]')
    page.tap('[data-field=tone][data-value="2"]')
    page.tap('[data-tab="1"]')
    page.tap('[data-field=cut][data-value="2"]')
    page.tap('[data-field=hair][data-value="5"]')
    snap(page,'hair')
    page.tap('[data-turn="1"]')
    page.tap('[data-tab="0"]')
    page.tap('[data-field=suit][data-value="3"]')
    page.tap('#wear89')
    peer.wait_for_function("people.find(p=>p.nick==='Iskra').look.suit===3")
    assert peer.evaluate("people.find(p=>p.nick==='Iskra').look")==dict(body=1,cut=2,tone=2,hair=5,suit=3)
    assert page.evaluate('wallet.coins')==25
    print('PASS distinct outfits, free customisation and immediate peer update')
    page.tap('[data-field=suit][data-value="6"]')
    expect(page.locator('#wear89')).to_be_disabled()
    page.tap('[data-field=suit][data-value="4"]')
    page.tap('#wear89')
    snap(page,'confirm')
    page.tap('#cancel89')
    assert page.evaluate('wallet.coins')==25
    page.tap('#wear89')
    page.tap('#wear89')
    peer.wait_for_function("people.find(p=>p.nick==='Iskra').look.suit===4")
    page.wait_for_function('wallet.coins===5')
    assert peer.evaluate('wallet.coins')==25
    assert peer.evaluate("people.every(p=>!p.owned&&!p.wardrobe&&!p.coins)")
    page.tap('#leave89')
    page.tap('#startGame')
    page.tap('#openShop')
    page.tap('#dress89')
    for w,h in [(320,568),(844,390),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.wait_for_timeout(300)
        snap(page,'screen'+str(w))
        assert page.evaluate('document.querySelector("#panel").scrollWidth<=document.querySelector("#panel").clientWidth+1')
    page.reload()
    page.tap('#goOnline')
    join(page,code)
    assert page.evaluate('wallet.wardrobe.owned')==[4]
    assert page.evaluate('wallet.wardrobe.look.suit')==4
    page.tap('#openMenu')
    page.tap('#dress89')
    for i in [1,4]:
        page.tap(f'[data-field=suit][data-value="{i}"]')
        page.tap('#wear89')
        page.wait_for_function(f'wallet.wardrobe.look.suit==={i}')
        expect(page.locator('#wear89')).to_be_disabled()
    assert page.evaluate('wallet.coins')==5
    assert not errors,errors
    print('PASS review, cancel, funds, charge once, shop, reload and re-equip')
with tempfile.TemporaryDirectory() as work:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port=sock.getsockname()[1]
    base=f'http://127.0.0.1:{port}/'
    env={k:v for k,v in os.environ.items() if not k.startswith('BLOKORIA_') and k!='DATABASE_URL'}
    env.update(PORT=str(port),BLOKORIA_DATA_DIR=work)
    server=subprocess.Popen(['node','server.js'],env=env)
    try:
        for i in range(90):
            try:
                with urlopen(base+'health',timeout=2) as res:
                    if res.status==200:break
            except OSError:time.sleep(.1)
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
            verify(browser,base)
            browser.close()
    finally:
        server.terminate()
        server.wait(timeout=12)
    data=json.loads((Path(work)/'player-progress.json').read_text())
    assert any(p['wardrobe']['owned']==[4] and p['coins']==5 for p in data.values())
    print('PASS shared wardrobe persisted on disk')
