"""Walk both realms through the real menu. No debug API ships in the game."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

base = 'https://trail.test/'
language = os.getenv('TRAIL_LANGUAGE','pl')
shots = os.getenv('TRAIL_SHOTS')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                                 args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page(viewport={'width': 360, 'height': 720}, has_touch=True,
                            is_mobile=True, service_workers='block')
    page.set_default_timeout(30000)
    page.add_init_script('const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==="frame"?1:raf(f)')
    page.route('**/*',lambda r:r.abort())
    script = """
    window.test74={
      face:(x,z)=>{player.yaw=Math.atan2(x-player.x,player.z-z);player.pitch=Math.atan2(5.58-player.y,Math.hypot(x-player.x,z-player.z))},
      walk:n=>{for(let i=0;i<n;i++)physics(.05);render()},
      loc:()=>[player.x,player.z,player.y,inspectWorld(false).label],
      aim:(x,y,z)=>{player.yaw=Math.atan2(x-player.x,player.z-z);player.pitch=Math.atan2(y-player.y,Math.hypot(x-player.x,z-player.z))},
      friend:()=>{const a=critters[0],x=a.x+.32*Math.sin(gameTime*.56),z=a.z+.27*Math.cos(gameTime*.56);return [x,surface(x,z)+.58,z]},
      check80:()=>{const d=JSON.parse(soloData());d.journal61.life.story.won=true;return readSolo(JSON.stringify(d))===null},
      pulse:()=>[hp,shieldUntil-gameTime,enemies[1].charge?.until-gameTime],
      repeat:()=>finish80(snake80),
      light:i=>ignite74(i),end:seq=>feast74(seq),
      snapshot:()=>[coins,xp,inv,life73()],
      // The quest test fast-forwards XP using the real reward mechanism.
      // The level gate itself stays unchanged and is verified below.
      trainLevel2:()=>{earn(Math.max(0,xpForLevel(2)-xp));return level61()},
      night:()=>{gameTime=262;player.yaw=Math.PI;player.pitch=.52;render()},
      render:()=>{render();return gl.getError()},
      invalid:()=>{const d=JSON.parse(soloData());d.journal61.life.route.order=[2,2];return readSolo(JSON.stringify(d))===null},
      fail:()=>{window.write74=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){
       if(k===SAVE_KEY)throw Error('quota');return window.write74.call(this,k,v)}},
      resume:()=>{Storage.prototype.setItem=window.write74}
    };let hadSave=recover();"""
    html=Path('index.html').read_text().replace('let hadSave=recover();',script)
    page.route(base+'**', lambda r:r.fulfill(body=html,content_type='text/html; charset=utf-8') if r.request.resource_type=='document' else r.abort())
    for f in ('combat-geometry.js','sound-bank.js'):
        page.route(base+f, lambda r:r.fulfill(path=Path(r.request.url.split('/')[-1])))
    errors=[]
    page.on('pageerror', lambda e:errors.append(str(e)))
    js=page.evaluate
    def click(selector):
        page.locator(selector).tap()
    def tab(s):
        click('[data-tab61='+s+']')
    def key(s):
        page.keyboard.press(s)
    def snap():
        return js('test74.snapshot()')
    def route():
        return snap()[3]['route']
    def capture(name):
        if shots:
            page.wait_for_timeout(250)
            page.screenshot(path=str(Path(shots)/(name+'.png')))
    def walk(x,z,steps):
        js(f'test74.face({x},{z})')
        page.keyboard.down('w')
        js(f'test74.walk({steps})')
        page.keyboard.up('w')
        js(f'test74.face({x},{z});test74.render()')
        print('Walked',js('test74.loc()'))
    def check_book():
        assert js("document.querySelector('#panel').scrollWidth<=document.querySelector('#panel').clientWidth+2")
        if language!='pl':
            assert not any(c in page.inner_text('#book61') for c in 'ąćęłóńśżź')
    page.goto(base+'?lang='+language)
    click('#open61')
    tab('lights')
    check_book()
    click('#do73-visit-1')
    key('v')
    click('#do73-market')
    tab('lights')
    check_book()
    capture('mira')
    before=snap()
    js('test74.fail()')
    click('#offer74')
    js('test74.resume()')
    assert before==snap()
    click('#offer74')
    assert route()['started'] and snap()[3]['roots']==0
    check_book()
    click('#toggle74')
    assert not route()['track']
    click('#toggle74')
    click('#return61')
    assert js('test74.render()')==0
    assert page.is_visible('#pointer74')
    js('test74.light(0)')
    assert not route()['order']
    walk(13.5,22.5,21)
    capture('star')
    key('f')
    assert route()['order']==[0],snap()
    js('test74.light(0)')
    assert route()['order']==[0]
    page.reload()
    click('#startGame')
    assert route()['order']==[0]
    key('r')
    walk(8.5,18.3,58)
    walk(8.5,8.5,32)
    capture('leaf')
    click('#mine')
    assert route()['order']==[0,1] and snap()[1]>=45,snap()
    click('#pointer74')
    assert snap()[1]<100 and page.is_disabled('#do73-visit-2'),snap()
    assert js('test74.trainLevel2()')==2
    tab('lights')  # Refresh the visible panel through the real UI, not a private closure.
    assert page.is_enabled('#do73-visit-2'),snap()
    click('#do73-visit-2')
    walk(20.5,9.5,39)
    capture('snow')
    key('f')
    assert route()['order']==[0,1,2],snap()
    key('l')
    click('#do73-visit-1')
    key('l')
    click('#planks74')
    tab('village')
    click('#do73-lodge')
    tab('lights')
    check_book()
    before=snap()
    def enter(seq):
        for i in seq:click('[data-gem74="'+str(i)+'"]')
    enter([1,0,2])
    assert snap()==before
    js('test74.fail()')
    enter([0,1,2])
    js('test74.resume()')
    assert snap()==before
    tab('lights')
    page.locator('.gems74').scroll_into_view_if_needed()
    capture('teo')
    enter([0,1,2])
    after=snap()
    assert after[0]-before[0]==32 and after[1]-before[1]==30 and after[2]['6']-before[2]['6']==3
    assert route()['festival'] and route()['show']
    js('test74.end([0,1,2])')
    assert snap()==after and js('test74.invalid()')
    click('#toggle74')
    assert not route()['show']
    page.reload()
    click('#startGame')
    assert route()['festival'] and not route()['show']
    key('l')
    click('#toggle74')
    click('#return61')
    page.set_viewport_size(dict(width=900,height=510))
    if os.getenv('FULL_CAMPAIGN'):
        def act(x,y,z):
            js(f'test74.aim({x},{y},{z})')
            print('Use',js('test74.loc()'))
            key('f')
        def tick(n):
            js(f'test74.walk({n})')
        key('k')
        check_book()
        assert js('test74.check80()')
        assert page.locator('.part80').count()==4
        click('[data-part=house]')
        click('#return61')
        key('r')
        act(24.5,3.98,20.5)
        act(25.5,3.98,20.5)
        act(16.5,4.5,20.5)
        act(*js('test74.friend()'))
        key('v')
        purse=snap()[0]
        click('#do73-carrot')
        click('#do73-sell-1')
        assert snap()[0]==purse-1 and snap()[3]['roots']==0
        for _ in range(2):click('#do73-supply')
        tab('farm')
        click('#do73-root-0')
        click('#return61')
        tick(1205)
        key('h')
        tab('farm')
        click('#do73-harvest-0')
        tab('pets')
        for _ in range(2):click('#do73-feed-0')
        click('#return61')
        for i in range(4):
            key('h')
            if i==2:click('#make61')
            assert page.is_enabled('#build61'),snap()
            click('#build61')
        key('k')
        click('[data-part=aurora]')
        click('#gentle80')
        click('#do73-visit-2')
        walk(13.5,22.8,32)
        assert js('test74.pulse()[1]')>0
        for i in range(12):
            act(14.5,4.8,24.5)
            tick(11)
            if i==0:
                hp,shield,delay=js('test74.pulse()')
                assert shield<=0 and 1.99<delay<2.2,(hp,shield,delay)
        assert snap()[3]['fallen']
        key('r')
        walk(20.5,4.5,64)
        act(20.5,4.7,4.5)
        assert snap()[3]['crown']
        page.set_viewport_size(dict(width=320,height=568))
        key('k')
        check_book()
        assert page.is_disabled('[data-star="4"]') and page.is_disabled('[data-star="12"]')
        click('[data-star="1"]')
        click('#undo80')
        click('#hint80')
        before=snap()
        for i in [1,2,3,7,6,5,4,8,9,10,11,15,14]:
            assert int(page.locator('.stars80 .hint').get_attribute('data-star'))==i
            click(f'[data-star="{i}"]')
        capture('stars')
        click('[data-star="13"]')
        js('test74.fail()')
        click('[data-star="12"]')
        js('test74.resume()')
        assert snap()==before
        click('[data-star="12"]')
        result=snap()
        assert result[3]['story']['won'] and result[0]==before[0]+18 and result[1]==before[1]+45
        assert not js('test74.repeat()') and snap()==result
        page.reload()
        click('#campaign80')
        assert snap()==result
        check_book()
        click('#return61')
        page.set_viewport_size(dict(width=900,height=510))
        print('PASS campaign from scratch, harvest, house, tame, slow pulse, vault, puzzle, rollback, reward, reload',result[:2])
        key('h')
        tab('atlas')
        click('#visit61-1')
    js('test74.night()')
    assert js('test74.render()')==0 and route()['show']
    capture('lanterns')
    assert not errors,errors
    print('PASS',language,'lantern trail on foot, touch, rollback, reward, invalid order, reload and festival')
    browser.close()
