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
    page.set_default_timeout(12000)
    page.add_init_script('const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==="frame"?1:raf(f)')
    page.route('**/*',lambda r:r.abort())
    script = """
    window.test74={
      face:(x,z)=>{player.yaw=Math.atan2(x-player.x,player.z-z);player.pitch=Math.atan2(5.58-player.y,Math.hypot(x-player.x,z-player.z))},
      walk:n=>{for(let i=0;i<n;i++)physics(.05);render()},
      loc:()=>[player.x,player.z,player.y,inspectWorld(false).label],
      light:i=>ignite74(i),end:seq=>feast74(seq),
      snapshot:()=>[coins,xp,inv,life73()],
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
    js('test74.night()')
    assert js('test74.render()')==0 and route()['show']
    capture('lanterns')
    assert not errors,errors
    print('PASS',language,'lantern trail on foot, touch, rollback, reward, invalid order, reload and festival')
    browser.close()
