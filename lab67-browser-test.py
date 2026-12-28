"""Exercise LAB 67 with v3 migration, both biomes, storage and reward replay."""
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
      render
    };let hadSave=recover();""")
    page.route(origin, lambda r: r.fulfill(body=html, content_type='text/html; charset=utf-8'))
    page.route(origin+'sound-bank.js', lambda r: r.fulfill(path=Path('sound-bank.js')))
    page.route(origin+'combat-geometry.js', lambda r: r.fulfill(body=Path('combat-geometry.js').read_bytes(),content_type='application/javascript'))
    errors, dialogs = [], []
    page.on('pageerror',lambda e: errors.append(str(e)))
    def click(selector):
        page.locator(selector).tap(timeout=5000)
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
    def snapshot():
        return page.evaluate('lab.snapshot()')
    def book(tab):
        page.keyboard.press('h')
        click('[data-tab61='+tab+']')
    click('#controls67')
    page.fill('#speed67','140')
    click('#invert67')
    click('#apply67')
    click('#open61')
    click('#visit61-1')
    page.evaluate('lab.migrate()')
    page.reload()
    click('#startGame')
    assert snapshot()[0]['claims']==0 and snapshot()[1]['4']==20
    walk('ArrowRight',4)
    assert abs(snapshot()[5]-.532)<.001
    page.mouse.wheel(0,100)
    page.wait_for_timeout(200)
    assert snapshot()[4]==2,snapshot()
    for i in range(4):
        click('#hud61')
        if i==2: click('#make61')
        click('#build61')
    assert saved()['contentVersion']==8
    page.keyboard.press('j')
    before=snapshot()
    page.evaluate("""window.oldSet=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){
      if(k==='blokoria_save_v1')throw Error('test');return oldSet.call(this,k,v)};void 0""")
    click('#claim67-1')
    assert snapshot()==before
    page.evaluate('Storage.prototype.setItem=oldSet;void 0')
    click('#claim67-1')
    page.evaluate('lab.retry()')
    assert snapshot()[2:4]==[before[2]+20,before[3]+10],snapshot()
    click('[data-tab61=house]')
    click('#make61')
    click('[data-tab61=yard]')
    for part in ['terrace','chest','flowers']:
        click('#'+part+'67')
    n=snapshot()[1]['4']
    click('#deposit67')
    assert snapshot()[1]['4']==n-1
    page.reload()
    click('#startGame')
    page.keyboard.press('r')
    act(18.5,4.52,18.96)
    assert snapshot()[0]['stock']==1
    click('#take67')
    assert snapshot()[1]['4']==n and snapshot()[0]['stock']==0
    click('#return61')
    for region in [1,2]:
        if region==2:
            book('atlas')
            click('#visit61-2')
        act(*page.evaluate('lab.friend()'))
        assert saved()['journal61']['extra']['seen']==(1 if region==1 else 3),snapshot()
        page.evaluate('lab.go(25.5,22.5)')
        for i in range(2+region):
            page.evaluate('lab.walk(11)')
            x,y,z,hp,dead=page.evaluate('lab.foe()[0]')
            act(x,y+.52,z)
        assert page.evaluate('lab.foe()[0][4]'),page.evaluate('lab.foe()')
    page.keyboard.press('j')
    for i in [0,3,4]:click('#claim67-'+str(i))
    assert snapshot()[0]['claims']==27
    book_state=snapshot()[:4]
    page.reload()
    click('#startGame')
    assert snapshot()[:4]==book_state
    book('atlas')
    click('#visit61-1')
    assert page.evaluate('lab.foe()[0][4]')
    assert not errors,errors
    print('PASS 67 migration, camera, wheel, missions, rollback, storage, both friends and enemies')
    browser.close()
