"""Exercise the solo home, travel and cave with deterministic camera and frame stepping."""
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
    click('#training55')
    assert page.get_attribute('[data-device=phone]','aria-pressed')=='true'
    click('[data-device=pc]')
    page.keyboard.press('w')
    click('[data-device=phone]')
    assert 'palcem' in page.inner_text('#playground .hint')
    click('[data-device=pc]')
    assert 'myszy' in page.inner_text('#playground .hint')
    page.keyboard.press('Escape')
    click('#open61')
    click('[data-tab61="atlas"]')
    assert page.is_disabled('#visit61-2')
    click('#visit61-1')
    original = saved()['journal61']['maps'][0]['w']
    act(24.5,3.98,20.5)
    act(25.5,3.98,20.5)
    assert state()[4]['7']>=2,state()
    page.keyboard.press('r')
    walk('d',6)
    for y in [4.5,5.5,6.5]:
        act(26.5,y,18.5)
    page.keyboard.press('r')
    for i in range(4):
        click('#hud61')
        if i==2: click('#make61')
        click('#build61')
        assert saved()['journal61']['stage']==i+1,(state(),errors)
    page.evaluate('lab.render()')
    page.keyboard.press('h')
    click('#make61')
    for i in range(3): click('#decor61-'+str(i))
    assert saved()['journal61']['decor']==[0,1,2]
    page.reload()
    click('#startGame')
    page.keyboard.press('r')
    walk('w',16)
    assert state()[2]>=18,state()
    act(20.5,5,17.76)
    assert saved()['journal61']['door'],state()
    walk('w',16)
    assert state()[2]<16 and abs(state()[1]-5.62)<.01,state()
    act(22.5,5.3,13)
    assert page.locator('[data-tab61=levels]').get_attribute('aria-pressed')=='true'
    click('[data-tab61=atlas]')
    click('#visit61-2')
    walk('w',57)
    assert state()[2]<10 and abs(state()[1]-5.62)<.01,state()
    act(16.5,4.5,7.5)
    assert saved()['openedChests']==[0],state()
    page.reload()
    click('#open61')
    click('#visit61-0')
    assert saved()['w']==original
    assert len(json.dumps(saved()))<150000
    page.keyboard.press('h')
    click('[data-tab61=atlas]')
    click('#visit61-2')
    assert saved()['openedChests']==[0]
    click('#hud61')
    click('#visit61-1')
    assert saved()['journal61']['door'] and saved()['journal61']['decor']==[0,1,2]
    click('#hud61')
    click('#decor61-3')
    assert saved()['journal61']['decor']==[0,1,2,3]
    assert not errors,errors
    print('PASS solo home, real resources, furniture, door, caves, treasure, return trips and reload')
