"""Exercise LAB 73 in a local browser with manual simulation time."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

origin = 'https://solo.test/'
primary, copy = 'blokoria_save_v1', 'blokoria_solo_copy_v1'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                                 args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page(viewport={'width': 320, 'height': 568}, has_touch=True,
                            is_mobile=True, service_workers='block')
    page.set_default_timeout(45000)
    # Keep physics and periodic writes paused. Trigger saves via real menu,
    # visibility and navigation handlers so checks are independent of frame rate.
    page.add_init_script('const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==="frame"?1:raf(f)')
    page.route('**/*', lambda r: r.abort())
    # Instrument the local test response only. No debug API ships in the game.
    html = Path('index.html').read_text().replace('let hadSave=recover();', """
    window.lab={
      aim:(x,y,z)=>{const a=x-player.x,b=z-player.z;player.yaw=Math.atan2(a,-b);
        player.pitch=Math.atan2(y-player.y,Math.hypot(a,b))},
      walk:n=>{for(let i=0;i<n;i++)physics(.05)},
      state:()=>[player.x,player.y,player.z,inspectWorld(false).label,inv,xp],
      go:(x,z)=>Object.assign(player,{x,z,y:surface(x,z)+1.62,ground:true}),
      foe:()=>enemies.map(e=>[e.x,surface(e.x,e.z),e.z,e.hp,e.dead]),
      friend:()=>{const a=critters[0],x=a.x+.32*Math.sin(gameTime*.56),z=a.z+.27*Math.cos(gameTime*.56);return [x,surface(x,z)+.58,z]},
      snapshot:()=>[journal61.extra,inv,xp,coins,selected,player.yaw,joy.x,joy.y],
      migrate:()=>{const d=JSON.parse(soloData());delete d.journal61.wild83;d.journal61.maps.length=3;delete d.journal61.extra;d.contentVersion=3;d.inv[4]=20;d.inv[7]=3;localStorage.setItem(SAVE_KEY,JSON.stringify(d));soloBlocked=true},
      retry:()=>claim67(1),save:persist,
      advance:n=>{for(let i=0;i<n*20;i++)physics(.05)},
      clock:t=>{gameTime=t;render();return [sky73(),gl.getError()]},
      life:()=>life73(),
      shield:()=>{shieldUntil=0;damageTime=-20},
      cave:()=>Object.assign(player,{x:20.5,y:5.62,z:7.5,ground:true}),
      saveNow:()=>persist(),
      pulse:()=>[hp,enemies[1].charge],
      valid:()=>readSolo(soloData())!==null,
      materials:()=>{inv[3]=12;inv[8]=8;xp=100},
      render
    };let hadSave=recover();""")
    page.route(origin, lambda r: r.fulfill(body=html, content_type='text/html; charset=utf-8'))
    page.route(origin+'sound-bank.js', lambda r: r.fulfill(path=Path('sound-bank.js')))
    page.route(origin+'combat-geometry.js', lambda r: r.fulfill(body=Path('combat-geometry.js').read_bytes(),content_type='application/javascript'))
    errors, dialogs = [], []
    page.on('pageerror',lambda e: errors.append(str(e)))
    def click(selector):
        page.locator(selector).evaluate('b=>b.click()')
    def saved():
        return page.evaluate('JSON.parse(localStorage.blokoria_save_v1)')
    def state():
        return page.evaluate('lab.state()')
    def act(x,y,z):
        page.evaluate(f'lab.aim({x},{y},{z})')
        print('Use',state())
        page.keyboard.press('f')
    def walk(key,steps):
        page.keyboard.down(key)
        page.evaluate(f'lab.walk({steps})')
        page.keyboard.up(key)
    page.goto(origin)
    assert not errors,errors
    def life():
        return page.evaluate('lab.life()')
    def tab(s):
        click('[data-tab61='+s+']')
    def action(s):
        name='#do73-'+s
        assert page.is_enabled(name),s
        click(name)
    def advance(n):
        page.evaluate(f'lab.advance({n})')
    def play():
        click('#return61')
    def book(name):
        page.keyboard.press('h')
        tab(name)
    def clock(t):
        result,err=page.evaluate(f'lab.clock({t})')
        assert not err,err
        return result
    click('#open61')
    tab('farm')
    action('visit-1')
    page.evaluate('lab.materials()')
    act(*page.evaluate('lab.friend()'))
    book('farm')
    action('plant-0')
    action('root-1')
    action('coop')
    action('lay')
    assert not page.query_selector('#do73-harvest-0')
    play()
    assert clock(67)['rain']
    page.evaluate('lab.saveNow()')
    page.reload()
    click('#startGame')
    book('farm')
    action('collect')
    action('hatch')
    action('harvest-0')
    action('harvest-1')
    assert life()['grain']==4 and life()['roots']==4 and life()['eggs']==0
    tab('pets')
    for _ in range(2): action('feed-0')
    page.fill('#name73-0','Żwirek')
    action('rename-0')
    action('follow-0')
    assert life()['follow']==0
    action('follow-0')
    assert life()['follow']==1
    assert life()['names'][0]=='Żwirek'
    play()
    page.keyboard.press('v')
    action('market')
    action('lodge')
    amount=saved()['coins']
    action('sell-0')
    action('buy')
    assert saved()['coins']==amount-7
    play()
    advance(61)
    book('farm')
    action('chick')
    assert life()['birds']==2
    play()
    assert clock(175)['sunset']
    assert clock(290)['alt']<0
    assert clock(480)['alt']>0
    print('PASS crops, henhouse, grain trade, crystal purchase, naming and day cycle')
    book('aurora')
    action('visit-2')
    assert clock(545)['snow']
    act(*page.evaluate('lab.friend()'))
    book('pets')
    for _ in range(2):action('feed-1')
    play()
    assert life()['follow']==2
    x,y,z,_,_=page.evaluate('lab.foe()[1]')
    print('Dragon',x,y,z)
    page.evaluate('lab.go(14.5,22.3);lab.shield()')
    advance(.1)
    assert page.evaluate('!!lab.pulse()[1]')
    advance(1.7)
    assert page.evaluate('lab.pulse()[0]')==4
    crystals=state()[4]["6"]
    for _ in range(12):
        advance(.55)
        act(x,y+.80,z)
    assert life()['fallen'],page.evaluate('lab.foe()')
    assert state()[4]['6']==crystals+2
    page.evaluate('lab.cave()')
    act(20.5,4.7,4.5)
    assert life()['crown']
    data=saved()
    assert data['contentVersion']==8
    page.reload()
    click('#startGame')
    assert life()==data['journal61']['life']
    assert page.evaluate('lab.foe()[1][4]')
    assert not page.query_selector('#do73-vault')
    book('atlas')
    click('#visit61-1')
    book('atlas')
    click('#visit61-2')
    assert page.evaluate('lab.foe()[1][4] && lab.valid()')
    assert not errors,errors
    print('PASS dragon, pulse, vault, trips and reload')
    browser.close()
