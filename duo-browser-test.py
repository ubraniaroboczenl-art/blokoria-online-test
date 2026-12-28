"""Two independent touch clients, a local room and a lost assist response."""
import asyncio
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
from urllib.request import urlopen
from playwright.async_api import async_playwright, expect

GUARDIANS = "--guardians" in sys.argv

async def run(browser, url, delayed):
    events=[[],[]]
    errors=[]
    async def player(i, origin):
        page=await browser.new_page(viewport=dict(width=320,height=568) if GUARDIANS else dict(width=390,height=844),is_mobile=True,
                                    has_touch=True,service_workers='block')
        page.on('pageerror',lambda error: errors.append(str(error)))
        def observe(ws):
            def receive(raw):
                m=json.loads(raw)
                if m['type']=='welcome':
                    events[i].append(dict(type='welcome',code=m['code']))
                elif m['type'] in ('adv_reward','adv_progress','battle_return','adv_event','mission_state','teleported'):
                    events[i].append(m)
            ws.on('framereceived',receive)
        page.on('websocket',observe)
        if GUARDIANS:
            await page.add_init_script("localStorage.setItem('blokoria_hud_size_v1','large')")
        await page.goto(origin)
        await page.evaluate("token=>localStorage.setItem('blokoria_lab_guest_token_v1',token)",('ab','cd')[i]*32)
        await page.tap('#goOnline')
        await page.fill('#onlineNick',('Iskra','Brzask')[i])
        return page
    def messages(i,kind):
        return [m for m in events[i] if m['type']==kind]
    async def shot(page,name):
        if os.getenv('TRIP_SHOTS'):
            await page.screenshot(path=str(Path(os.environ['TRIP_SHOTS'])/(name+'.png')))
    a,b=await asyncio.gather(player(0,delayed),player(1,url))
    if GUARDIANS:
        await a.fill('#onlineCode','ABC123')
        await a.tap('#onlineJoin')
    else:
        await a.tap('#onlineCreate')
    await expect(a.locator('#missionOpen')).to_be_visible(timeout=30000)
    code=messages(0,'welcome')[0]['code']
    await b.fill('#onlineCode',code)
    await b.tap('#onlineJoin')
    await expect(b.locator('#missionOpen')).to_be_visible(timeout=30000)
    print('Joined', [messages(i,'adv_progress')[0]['coins'] for i in range(2)],flush=True)
    if GUARDIANS:
        await b.tap('#missionOpen')
        await expect(b.locator('#missionCard')).to_contain_text('6 / 6')
        await shot(b,'goals')
        await b.tap('#missionBack')
    async def forest(p):
        await p.tap('#missionOpen')
        await p.tap('#missionForest')
        await expect(p.locator('#huntCompass')).to_be_visible(timeout=15000)
    await asyncio.gather(forest(a),forest(b))
    exits=[next(m['x'] for m in messages(i,'teleported') if m['portal']=='las') for i in range(2)]
    assert abs(exits[0]-exits[1])>=.85,exits
    await shot(a,'forest')
    async def focus(p):
        await expect(p.locator('#huntCompass')).to_be_enabled(timeout=22000)
        await p.tap('#huntCompass')
        await expect(p.locator('#mine')).to_contain_text('ATAK',timeout=6500)
    await asyncio.gather(focus(a),focus(b))
    print('Focused',flush=True)
    await shot(a,'target')
    await a.tap('#mine')
    await expect(b.locator('#target')).to_contain_text('2/3',timeout=6500)
    await shot(b,'hit')
    await b.tap('#mine')
    await expect(a.locator('#returnTitle')).to_contain_text('Połączenie przerwane',timeout=8500)
    await expect(b.locator('#battleResult')).to_contain_text('Ostatni cios')
    if GUARDIANS:
        await expect(b.locator('#guardianResult')).to_contain_text('+40 monet · +25 XP')
    await asyncio.gather(shot(a,'lost'),shot(b,'finish'))
    await expect(a.locator('#battleResult')).to_be_visible(timeout=22000)
    if GUARDIANS:
        await expect(a.locator('#guardianResult')).to_contain_text('+40 monet · +25 XP')
        for player in (a,b):
            assert await player.locator('#battleResult').evaluate('''card=>{
                const r=card.getBoundingClientRect();
                return ['.cross','#toolList','#onlineIndicator'].every(sel=>{
                    const t=document.querySelector(sel).getBoundingClientRect();
                    return t.right<=r.left||t.left>=r.right||t.top>=r.bottom||t.bottom<=r.top;
                });
            }''')
    await shot(a,'assist')
    print('Recovered',await a.locator('#battleResult').inner_text(),flush=True)
    await expect(a.locator('#battleResult')).to_contain_text('Asysta')
    assert not messages(0,'adv_reward')
    assert [r['hunt']['role'] for r in messages(1,'adv_reward')]==['finish']
    await a.wait_for_timeout(600)
    await a.context.set_offline(True)
    await expect(a.locator('#returnTitle')).to_contain_text('Brak internetu')
    await a.context.set_offline(False)
    await expect(a.locator('#overlay')).to_be_hidden(timeout=22000)
    await a.wait_for_timeout(850)
    await expect(a.locator('#battleResult')).to_be_hidden()
    returns=messages(0,'battle_return')
    assert len(returns)==2 and len({m['battleId'] for m in returns})==1
    assert all(m['hunt']['role']=='assist' for m in returns) and not messages(1,'battle_return')
    expected=[[(25,0,100,0),(37,9,95,1)],[(68,52,80,0),(80,61,75,1)]]
    if GUARDIANS:
        expected[0][-1]=(77,34,95,1)
        expected[1].append((120,86,75,1))
        ids=[[m['guardianId'] for m in messages(i,'adv_progress') if 'guardianId' in m] for i in range(2)]
        assert len(ids[0])==2 and ids[0][0]==ids[0][1] and len(ids[1])==1 and ids[0][0]!=ids[1][0]
        await a.tap('#missionOpen')
        await expect(a.locator('#missionCard')).to_contain_text('Premia odebrana')
        await shot(a,'won')
        await a.tap('#missionBack')
    for i in range(2):
        assert [m['code'] for m in messages(i,'welcome')]==[code]*(3 if i==0 else 1)
        states=[(m['coins'],m['xp'],m['energy']['left'],m['stats']['defeated']) for m in messages(i,'adv_progress')]
        assert [v for k,v in enumerate(states) if not k or v!=states[k-1]]==expected[i],states
        assert messages(i,'mission_state')[-1]['complete']==GUARDIANS
        assert messages(i,'mission_state')[-1]['defeated']==1
    async def summary(p,name,assist,start):
        await p.tap('#openMenu')
        await p.tap('#openJourney')
        coins,xp=(52,34) if GUARDIANS else (12,9)
        if GUARDIANS:
            await expect(p.locator('#journeyGuardian')).to_have_text('+40 🪙 · +25 XP')
        for field,value in dict(Assists=assist,Finishes=1-assist,Earned=f'+{coins}',XP=f'+{xp}',Used='5 ⚡',
                                First=f'{start} 🪙',Balance=f'{start+coins} 🪙').items():
            await expect(p.locator('#journey'+field)).to_have_text(str(value))
        await expect(p.locator('#journeyOther')).to_have_count(0)
        await shot(p,name)
    await asyncio.gather(summary(a,'first',1,25),summary(b,'second',0,68))
    assert not errors,errors

async def main():
    with tempfile.TemporaryDirectory() as directory:
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            port=sock.getsockname()[1]
        url=f'http://127.0.0.1:{port}/'
        env=dict(os.environ,PORT=str(port),BLOKORIA_DATA_DIR=directory,BLOKORIA_DATABASE_URL='',BLOKORIA_REGISTRY_URL='')
        subprocess.run(['node','-e',"""
          const {guestKey}=require('./room-storage'),{freshProgress}=require('./online-economy');
          if(process.argv[1]==='guardians'){
            const world=Buffer.from(require('./world-generator').createWorld()).toString('base64');
            const guardians={mined:8,placed:6,defeated:0,helpers:[guestKey('ab'.repeat(32)),guestKey('cd'.repeat(32))]};
            require('fs').writeFileSync(process.env.BLOKORIA_DATA_DIR+'/ABC123.json',JSON.stringify({code:'ABC123',version:1,world,security:{guardians}}));
          }
          const a=freshProgress(),b=freshProgress();
          b.gear={blade:1};b.coins=68;b.xp=52;
          b.expedition={day:Math.floor(Date.now()/86400000),left:80,packs:0,loot:0};
          const players={[guestKey('ab'.repeat(32))]:a,[guestKey('cd'.repeat(32))]:b};
          require('fs').writeFileSync(process.env.BLOKORIA_DATA_DIR+'/player-progress.json',JSON.stringify(players));
        """, "guardians" if GUARDIANS else "hunt"],env=env,check=True)
        server=subprocess.Popen(['node','server.js'],env=env)
        relay=None
        try:
            for _ in range(80):
                try:
                    with urlopen(url+'health',timeout=2) as res:
                        if res.status==200:break
                except OSError:
                    await asyncio.sleep(.1)
            else:raise TimeoutError('Game unavailable')
            relay=subprocess.Popen(['node','trip-delay-test.cjs',str(port),'150','assist'],stdout=subprocess.PIPE,text=True)
            delayed=f'http://127.0.0.1:{int(relay.stdout.readline())}/'
            async with async_playwright() as pw:
                browser=await pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),
                    args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
                await run(browser,url,delayed)
                await browser.close()
        finally:
            if relay:
                relay.terminate()
                relay.wait(timeout=5)
            server.terminate()
            server.wait(timeout=12)
        saved=json.loads((Path(directory)/'player-progress.json').read_text())
        result=sorted((p['coins'],p['xp'],p['expedition']['left'],p['stats']['defeated']) for p in saved.values())
        assert result==([(77,34,95,1),(120,86,75,1)] if GUARDIANS else [(37,9,95,1),(80,61,75,1)]),result
        assert len(saved)==2 and all(p['inv']['6']==1 for p in saved.values())
        assert all(bool(player.get('guardiansClaimed'))==GUARDIANS for player in saved.values())
        print('PASS two hunters, two reconnects, one settlement per player',result)
asyncio.run(main())
