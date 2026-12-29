"""First trip through a real local WebSocket server in a temporary directory."""
import math
import select
import sys
import json
import os
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect


DROP = next((mode for mode in ('hit','reward','defeat','balance') if '--drop-'+mode in sys.argv), None)
DEFEAT = DROP in ('defeat','balance')
DELAYED = DROP or '--lag' in sys.argv
GUIDED = DELAYED and not DROP

def approach(page, requests, shot):
    # Drive only the visible compass, touch joystick, camera and action button.
    cdp = page.context.new_cdp_session(page)
    def touch(kind, x=0, y=0):
        points=[] if kind=='End' else [dict(x=x,y=y)]
        cdp.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=points))
    def drag(x,y,dx,dy):
        touch('Start',x,y)
        touch('Move',x+dx,y+dy)
        touch('End')
    def compass():
        return page.evaluate("""() => [
          Number(document.querySelector('#compassNeedle').getAttribute('transform').split('(')[1].split(' ')[0]),
          document.querySelector('#compassGoal').textContent,
          document.querySelector('#mine').textContent]""")
    box=page.locator('#joystick').bounding_box()
    x,y=box['x']+box['width']/2,box['y']+box['height']/2
    for i in range(75):
        angle,goal,button=compass()
        print('Step',i,angle,goal,button,flush=True)
        if 'ATAK' in button:
            break
        if abs(angle)>20:
            dx=max(-225,min(225,round(angle*math.pi/180/.005)))
            drag(65 if dx>0 else 310,410,dx,0)
            page.wait_for_timeout(240)
        else:
            a=math.radians(angle)
            touch('Start',x+34*math.sin(a),y-34*math.cos(a))
            page.wait_for_timeout(235)
            touch('End')
            page.wait_for_timeout(90)
    else:
        shot('stuck')
        raise AssertionError('No target on route')
    shot('before-aim')
    page.tap('#huntCompass')
    page.wait_for_timeout(300)
    angle, goal, button = compass()
    print('After focus',angle,goal,button,flush=True)
    assert abs(angle)<=12 and 'Goblin' in goal and 'ATAK' in button
    assert not any(m['type']=='adv_mob_attack' for m in requests)
    tag=page.locator('#target').bounding_box()
    guide=page.locator('#huntCompass').bounding_box()
    assert guide['y']+guide['height']<=tag['y']
    assert tag['y']+tag['height']<page.viewport_size['height']/2
    shot('goblin')

def defeat(page, requests, profiles, received, shot, restart, origin):
    expect(page.locator('#missionOpen')).to_be_visible(timeout=30000)
    saved=profiles[-1]
    code=next(r['code'] for r in received if r['type']=='welcome')
    assert (saved['coins'],saved['energy']['loot'],saved['energy']['risk'])==(37,12,2)
    page.tap('#missionOpen')
    page.tap('#compassToggle')
    expect(page.locator('#huntCompass')).to_be_visible()
    shot('guide')
    approach(page,requests,shot)
    page.tap('#mine')
    expect(page.locator('#target')).to_contain_text('2/3',timeout=6500)
    shot('strike')
    expect(page.locator('#returnTitle')).to_contain_text('Połączenie przerwane',timeout=26000)
    assert select.select([relay.stdout],[],[],3)[0]
    assert relay.stdout.readline().strip()=='cut '+DROP+' 2 35'
    assert profiles[-1]['coins']==(37 if DROP=='defeat' else 35)
    shot('lost')
    result=page.locator('#battleResult')
    expect(result).to_be_visible(timeout=22000)
    expect(result).to_contain_text('−2')
    expect(result).to_contain_text('Łup 12 → 10')
    expect(result).to_contain_text('Saldo po walce 35')
    print('Restored',result.inner_text(),flush=True)
    shot('restored')
    page.wait_for_timeout(600)
    page.context.set_offline(True)
    expect(page.locator('#returnTitle')).to_contain_text('Brak internetu')
    page.context.set_offline(False)
    expect(page.locator('#overlay')).to_be_hidden(timeout=22000)
    page.wait_for_timeout(800)
    expect(result).to_be_hidden()
    reports=[m['battleId'] for m in received if m['type']=='battle_return']
    assert len(reports)==2 and len(set(reports))==1
    assert [m['battleId'] for m in requests if m['type']=='battle_ack']==reports
    assert len([m for m in requests if m['type']=='adv_mob_attack'])==1
    shot('again')
    page.tap('#openMenu')
    page.tap('#openJourney')
    for key,value in [('First','37'),('Lost','−2'),('Net','−2'),('Balance','35'),('Left','95')]:
        expect(page.locator('#journey'+key)).to_contain_text(value)
    expect(page.locator('#journeyOther')).to_have_count(0)
    shot('summary')
    page.goto('about:blank')
    restart()
    page.goto(origin)
    page.tap('#goOnline')
    page.fill('#onlineCode',code)
    before=len(profiles)
    page.tap('#onlineJoin')
    expect(page.locator('#onlineIndicator')).to_be_visible(timeout=30000)
    page.wait_for_timeout(1100)
    assert len(profiles)>before
    assert [r['code'] for r in received if r['type']=='welcome']==[code]*4
    assert sum(a['coins']>b['coins'] for a,b in zip(profiles,profiles[1:]))==1
    for p in profiles:
        assert (p['coins'],p['energy']['loot']) in [(37,12),(35,10)]
        assert p['energy']['left']==95 and p['xp']==9
        assert all(p[k]==saved[k] for k in ('inv','stats'))
        # Shop quotes include the new wallet balance. Equipped items stay put.
        assert all(p['gear'][k]==saved['gear'][k] for k in ('blade','armor','charge','period'))
        for slot,quote in p['gear']['next'].items():
            assert quote==dict(saved['gear']['next'][slot],balance=p['coins'])
    assert profiles[-1]['coins']==35
    expect(result).to_be_hidden()
    shot('return')
    print('PASS defeat, duplicate delivery, single deduction, journey summary, restart',DROP,flush=True)

def fight(page, requests, profiles, received, shot, restart, origin):
    approach(page,requests,shot)
    def hits():
        return [r for r in received if r.get('type')=='adv_event' and r.get('kind')=='hit']
    for n in (1,2):
        expect(page.locator('#mine')).to_contain_text('ATAK')
        page.tap('#mine')
        if n==2 and DROP:
            expect(page.locator('#returnTitle')).to_contain_text('Połączenie przerwane',timeout=8000)
            assert select.select([relay.stdout], [], [], 3)[0]
            assert relay.stdout.readline().strip()=='cut '+DROP+' 12 9'
            shot('lost')
            assert len(hits())==(1 if DROP=='hit' else 2)
            assert profiles[-1]['stats']['defeated']==(0 if DROP=='hit' else 1)
            assert not any(m['type']=='adv_reward' for m in received)
            result=page.locator('#battleResult')
            expect(result).to_be_visible(timeout=22000)
            for amount in ('+1 💎','+12 🪙','+9 XP'):
                expect(result).to_contain_text(amount)
            assert profiles[-1]['stats']['defeated']==1
            print('Return message:',result.inner_text(),flush=True)
            shot('restored')
            # Interrupt again. In reward mode even the first acknowledgement
            # was lost, so the client must suppress an identical repeat.
            page.wait_for_timeout(600)
            page.context.set_offline(True)
            expect(page.locator('#returnTitle')).to_contain_text('Brak internetu')
            page.context.set_offline(False)
            expect(page.locator('#overlay')).to_be_hidden(timeout=22000)
            page.wait_for_timeout(800)
            expect(result).to_be_hidden()
            reports=[m['battleId'] for m in received if m['type']=='battle_return']
            assert len(reports)==(2 if DROP=='reward' else 1) and len(set(reports))==1
            assert [m['battleId'] for m in requests if m['type']=='battle_ack']==reports
            print('PASS second reconnect, receipts',len(reports),'one visible result',flush=True)
            break
        start=time.monotonic()
        while len(hits())<n and time.monotonic()-start<5:
            page.wait_for_timeout(80)
        print('Hit',n,len(hits()),flush=True)
        assert len(hits())==n and hits()[-1]['monster']=='goblin'
        if n==1:
            page.tap('#huntCompass')
            shot('hit')
            page.wait_for_timeout(600)
    def balance(p):
        return p['coins'],p['xp'],p['energy']['left'],p['stats']['defeated'],p['gear']['blade']
    page.wait_for_timeout(650)
    print('Reward',balance(profiles[-1]),flush=True)
    assert balance(profiles[-1])==(35,61,87,1,1)
    assert [m['type'] for m in requests].count('block')==8
    swings=[m['id'] for m in requests if m['type']=='adv_mob_attack']
    assert len(swings)==2 and len(set(swings))==1
    receipts=[(m['swing'],m['outcome']) for m in received if m['type']=='adv_strike']
    expected=[(m['swing'],'hit') for m in requests if m['type']=='adv_mob_attack']
    assert receipts==(expected[:1] if DROP=='hit' else expected),receipts
    shot('reward')
    if GUIDED:
        expect(page.locator('#tripHome')).to_be_visible(timeout=10000)
        assert not any(m['type']=='teleport_camp' for m in requests)
        page.tap('#tripHome')
        expect(page.locator('#tripHome')).to_have_count(0,timeout=10000)
        assert sum(m['type']=='teleport_camp' for m in requests)==1
        expect(page.locator('#shield')).to_contain_text('obóz')
        shot('camp')
        print('PASS island through 8 manual digs, first victory and explicit camp return',flush=True)
    code=next(r['code'] for r in received if r['type']=='welcome')
    saved=profiles[-1]
    assert sum(a['stats']['defeated'] < b['stats']['defeated']
               for a,b in zip(profiles,profiles[1:]))==1
    assert not any(m['type']=='position_fix' for m in received)
    assert len({(m['x'],m['z']) for m in requests if m['type']=='player'})>5
    # Reload both ends from disk, leaving only this browser's saved identity.
    page.goto('about:blank')
    restart()
    page.goto(origin)
    page.tap('#goOnline')
    page.fill('#onlineCode',code)
    before=len(profiles)
    page.tap('#onlineJoin')
    expect(page.locator('#onlineIndicator')).to_be_visible(timeout=30000)
    page.wait_for_timeout(1100)
    assert len(profiles)>before
    assert [r['code'] for r in received if r['type']=='welcome']==[code]*(4 if DROP else 2)
    for p in profiles[before:]:
        assert balance(p)==balance(saved) and p['inv']==saved['inv'] and p['stats']==saved['stats']
    expect(page.locator('#battleResult')).to_be_hidden()
    shot('return')
    print('PASS two hits, single reward and same-room rejoin',balance(profiles[-1]),flush=True)



def play(page, origin, restart):
    received = []
    errors, requests, profiles = [], [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    def observe(ws):
        def sent(data):
            message=json.loads(data)
            if message['type'] in ('player','adv_mob_attack','block','gear_upgrade','battle_ack','camp_hint','teleport_camp'):
                requests.append(message)
        ws.on('framesent',sent)
        def receive(data):
            message=json.loads(data)
            if message['type']=='welcome':
                received.append(dict(type='welcome',code=message['code']))
            elif message['type'] in ('adv_event','adv_strike','position_fix','adv_reward','battle_return'):
                received.append(message)
            if message['type']=='adv_progress':
                profiles.append(message)
        ws.on('framereceived', receive)
    page.on('websocket',observe)
    page.goto(origin)
    if DEFEAT:
        page.evaluate("localStorage.setItem('blokoria_lab_guest_token_v1','ab'.repeat(32))")
    page.set_default_timeout(20000)
    def shot(name):
        if os.getenv('TRIP_SHOTS'):
            page.screenshot(path=os.path.join(os.environ['TRIP_SHOTS'], name+'.png'))
    def action(name):
        if DELAYED:
            return page.tap('#'+name)
        page.locator('#'+name).evaluate('b=>b.click()')
    def count(event):
        return sum(m['type']==event for m in requests)
    if GUIDED:
        page.tap('#sparkStart')
        for n in range(22):
            expect(page.locator('#sparkCard')).to_have_attribute('data-step',str(n))
            pick={4:'[data-pick="Deski"]',9:'[data-pick="Liście"]'}.get(n,'#sparkNext')
            if n>=19:
                pick='[data-practice="%s"]' % [1,2,0][n-19]
            page.locator(pick).evaluate('b=>b.click()')
        expect(page.locator('#sparkJourney')).to_be_visible()
        shot('choice')
        page.tap('#sparkJourney')
        expect(page.locator('#onlineHint')).to_contain_text('pierwszej wyprawy')
        assert not requests and not received
    else:
        page.tap('#goOnline')
    page.tap('#onlineCreate')
    if DEFEAT:
        defeat(page,requests,profiles,received,shot,restart,origin)
        assert not errors,errors
        return
    badge=page.locator('#tripBadge')
    expect(badge).to_contain_text('0/8',timeout=45000)
    start=time.monotonic()
    page.wait_for_timeout(3100)
    shot('start')
    for index in range(8):
        if index and GUIDED:
            page.tap('#nextBlock')
        else:
            if not GUIDED:
                action('tripBadge')
            expect(page.locator('#tripNext')).to_have_text('Wskaż mi blok')
            if not index:
                shot('welcome')
                if GUIDED:
                    for w,h in [(320,568),(568,320),(748,285),(390,844)]:
                        page.set_viewport_size(dict(width=w,height=h))
                        page.wait_for_timeout(200)
                        assert page.locator('#panel').evaluate('el=>el.scrollHeight<=el.clientHeight+1 && el.scrollWidth<=el.clientWidth+1'),(w,h)
                        if w==748:
                            shot('wide-task')
            if index==4:
                shot('half')
            action('tripNext')
        expect(page.locator('#overlay')).to_be_hidden(timeout=12000)
        expect(page.locator('#mine')).to_contain_text('KOP',timeout=12000)
        expect(page.locator('#mine.trip-ready')).to_be_visible(timeout=12000)
        assert count('block')==index
        if GUIDED and index==1:
            for w,h in [(320,568),(568,320),(748,285),(390,844)]:
                page.set_viewport_size(dict(width=w,height=h))
                page.wait_for_timeout(250)
                valid=page.evaluate('''() => {
                  const rect=s=>document.querySelector(s).getBoundingClientRect();
                  const q=rect('#quest'),btn=rect('#nextBlock');
                  return btn.width>=40 && btn.height>=40 && q.bottom<rect('#joystick').top &&
                    q.top>=rect('#onlineIndicator').bottom && q.right<rect('#toolToggle').left &&
                    rect('#target').bottom<rect('.hotbar').top &&
                    document.elementFromPoint(btn.x+btn.width/2,btn.y+btn.height/2)?.closest('#nextBlock')!==null;
                }''')
                if not valid or w in (320,748):
                    shot('collect-'+str(w))
                assert valid,(w,h)
        if not index:
            page.wait_for_timeout(2650)
            shot('target')
            page.tap('#mine')
        else:
            action('mine')
        expect(badge).to_contain_text(str(index+1)+'/8' if index<7 else 'Pierwsze ulepszenie',timeout=12000)
        page.wait_for_timeout(380)
        print('Mined',index+1,profiles[-1]['coins'],profiles[-1]['xp'],profiles[-1]['energy']['left'],flush=True)
    assert count('block')==8 and count('camp_hint')==8
    expect(page.locator('#nextBlock')).to_have_count(0)
    assert len({(m['x'],m['y'],m['z']) for m in requests if m['type']=='block'})==8
    current=profiles[-1]
    assert (current['coins'],current['xp'],current['energy']['left'])==(63,52,92)
    page.tap('#tripBadge')
    shot('gear')
    page.tap('#tripNext')
    page.tap('#reviewGear')
    page.tap('#cancelGear')
    assert count('gear_upgrade')==0
    page.tap('#reviewGear')
    shot('confirm')
    page.tap('#confirmGear')
    expect(page.locator('#gear-blade')).to_contain_text('Kamienny')
    assert count('gear_upgrade')==1
    current=profiles[-1]
    assert (current['coins'],current['inv']['3'],current['inv']['4'],current['energy']['left'])==(23,2,5,92)
    print('Upgrade verified in',round(time.monotonic()-start),'seconds of automated test',flush=True)
    page.tap('#gearBack')
    expect(badge).to_contain_text('Pierwsza walka')
    page.tap('#tripBadge')
    shot('fight')
    for w,h in [(320,568),(748,285),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert page.locator('#panel').evaluate('el=>el.scrollWidth<=el.clientWidth')
    page.tap('#tripNext')
    expect(page.locator('#huntCompass')).to_be_visible(timeout=12000)
    assert count('adv_mob_attack')==0
    for w,h in [(748,285),(320,568),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        room=page.locator('#onlineIndicator').bounding_box()
        compass=page.locator('#huntCompass').bounding_box()
        assert room['y']+room['height'] <= compass['y']
        assert compass['y']+compass['height'] < page.locator('#joystick').bounding_box()['y']
        if w==748:
            shot('landscape')
    shot('compass')
    if DELAYED:
        fight(page, requests, profiles, received, shot, restart, origin)
    assert not errors,errors
    print('PASS 8 natural blocks, starting reward, explicit purchase and compass')

with tempfile.TemporaryDirectory() as directory:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    base = f'http://127.0.0.1:{port}/'
    direct = base
    env = dict(os.environ, PORT=str(port), BLOKORIA_DATA_DIR=directory,
               BLOKORIA_DATABASE_URL='', BLOKORIA_REGISTRY_URL='')
    if DEFEAT:
        # Temporary local wallet only. Start with 25 protected coins and
        # a previous 12-coin hunt. The new battle runs entirely through touch.
        subprocess.run(['node','-e',"""
          const store=require('./room-storage'), economy=require('./online-economy');
          const player={};
          economy.battleReward(player,12,9);
          const wallet={[store.guestKey('ab'.repeat(32))]:player.progress};
          require('fs').writeFileSync(process.env.BLOKORIA_DATA_DIR+'/player-progress.json',JSON.stringify(wallet));
        """],env=env,check=True)
    server = relay = None
    def restart():
        global server
        if server:
            server.terminate()
            assert server.wait(timeout=12)==0
        server = subprocess.Popen(['node', 'server.js'], env=env)
        for _ in range(80):
            if server.poll() is not None:
                raise RuntimeError('Local server exited')
            try:
                with urlopen(direct + 'health', timeout=2) as response:
                    if response.status == 200:
                        break
            except OSError:
                time.sleep(.1)
        else:
            raise TimeoutError('Local game unavailable')
    try:
        restart()
        if DELAYED:
            relay=subprocess.Popen(['node','trip-delay-test.cjs',str(port),'150',DROP or ''],stdout=subprocess.PIPE,text=True)
            base=f'http://127.0.0.1:{int(relay.stdout.readline())}/'
        with sync_playwright() as pw:
            browser = pw.chromium.launch(
                executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
            page = browser.new_page(viewport={'width': 390, 'height': 844},
                                    is_mobile=True, has_touch=True, service_workers='block')
            play(page, base, restart)
            browser.close()
    finally:
        if relay:
            relay.terminate()
            relay.wait(timeout=5)
        if server:
            server.terminate()
            server.wait(timeout=12)
