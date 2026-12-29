"""Two touch clients in a disposable, local test room."""
import json, os, socket, subprocess, tempfile, time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port=sock.getsockname()[1]
    url=f'http://127.0.0.1:{port}/'
    env=dict(os.environ,PORT=str(port),BLOKORIA_DATA_DIR=tmp,BLOKORIA_DATABASE_URL='',BLOKORIA_REGISTRY_URL='')
    proc=subprocess.Popen(['node','server.js'],env=env)
    try:
        for i in range(100):
            try:
                with urlopen(url+'health',timeout=1) as r:
                    if r.status==200:break
            except OSError:time.sleep(.1)
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),
                                   args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        errors=[]
        packets=[[],[]]
        def join(i):
            p=browser.new_page(viewport=dict(width=360,height=740),has_touch=True,is_mobile=True,service_workers='block')
            p.set_default_timeout(30000)
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('websocket',lambda ws:ws.on('framereceived',lambda raw:packets[i].append(json.loads(raw))))
            p.goto(url+'?lang='+['pl','nl'][i])
            p.tap('#goOnline')
            p.fill('#onlineNick',['Teo','Mira'][i])
            if i:
                p.fill('#onlineCode',next(m['code'] for m in packets[0] if m['type']=='welcome'))
                p.tap('#onlineJoin')
            else:p.tap('#onlineCreate')
            p.wait_for_selector('#missionOpen',state='visible')
            p.tap('#openMenu')
            p.tap('#goAdventure')
            p.tap('#bridgeLink80')
            p.wait_for_selector('[data-rune80]')
            assert p.evaluate('document.querySelector("#panel").scrollWidth<=document.querySelector("#panel").clientWidth+2')
            return p
        a=join(0)
        assert not a.query_selector('[data-rune80]:enabled')
        b=join(1)
        for i in range(6):
            p=[a,b][i%2]
            p.wait_for_selector('[data-rune80]:enabled')
            m=next(m for m in reversed(packets[i%2]) if m['type']=='bridge80')
            assert m['step']==i and m['turn']
            if i==0:
                p.tap('[data-rune80="'+str((m['index']+1)%3)+'"]')
                assert '0/6' in p.inner_text('#turn80')
            if i==4 and os.getenv('TRAIL_SHOTS'):
                p.screenshot(path=str(Path(os.environ['TRAIL_SHOTS'])/'bridge.png'))
            p.tap('[data-rune80="'+str(m['index'])+'"]')
            for q in (a,b):
                q.wait_for_function(f'document.querySelectorAll(".spans80 .lit").length==={i+1}')
        for p in (a,b):
            assert not p.query_selector('[data-rune80]')
            p.tap('#leave80')
            p.wait_for_timeout(800)
            assert p.evaluate('document.querySelector("#game").getContext("webgl").getError()')==0
        assert not errors,errors
        print('PASS two touch users, PL + NL, six shared spans and night sky')
        browser.close()
    finally:
        proc.terminate()
        proc.wait(timeout=15)
