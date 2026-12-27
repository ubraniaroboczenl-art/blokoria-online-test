"""Exercise real compass events against a controlled local scene in Chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

FIXTURE = """
const gob={id:'g',kind:'goblin',x:14.5,z:12.45,hp:3,maxHp:3};
window.startHunt=()=>{
 online.active=true;online.strikeFeedback=true;
 window.testResult=outcome=>finishSwing(swingSerial,outcome);
 online.mission={complete:false,defeated:0,goals:{defeated:3}};
 online.id='tester';
 online.socket={readyState:1,send:packet=>sent.push(JSON.parse(packet).type)};
 window.sent=[];
 adventure.monsters=[gob];critters=[];enemies=[];
 Object.assign(player,{x:14.5,y:2.62,z:14.5,yaw:0,pitch:-.46});
 blocks.fill(0);
 for(let x=0;x<N;x++)for(let z=0;z<N;z++){
  put(x,0,z,1);
  if(z<8||x<13||x>15){
   if(rnd(x+3,z)>.81){
    for(let y=1;y<5;y++)put(x,y,z,4);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let y=4;y<6;y++)put(x+a,y,z+b,5);
   }else if(rnd(z,x+4)>.85)put(x,1,z,1);
  }
 }
 friendsButton.hidden=false;friendsButton.textContent='👥 LAS · 1/4';
 updateSafetyUI();setGuide('on');render();
};
window.testFrame=(dx=0,mode='on',wall=false)=>{
 if(guide.mode!==mode)setGuide(mode);
 gob.x=14.5+dx;
 put(14,1,13,wall?4:0);put(14,2,13,wall?4:0);
 updateFocus(performance.now()+500);
 render();
 return {yaw:player.yaw,desired:Math.atan2(dx,2.05),tracking:compass.classList.contains('tracking'),
         hits:sent.filter(t=>t==='adv_mob_attack').length};
};
"""

def serve(route):
    name = route.request.url.split('/')[-1] or 'index.html'
    if name == 'index.html':
        html = Path(name).read_text().replace('let hadSave=recover();', FIXTURE+'let hadSave=recover();')
        route.fulfill(body=html,content_type='text/html; charset=utf-8')
    elif name in ('combat-geometry.js','sound-bank.js'):
        route.fulfill(path=Path(name))
    else:
        route.abort()

def shot(name):
    if os.getenv('FOCUS_SHOTS'):
        page.screenshot(path=Path(os.environ['FOCUS_SHOTS'])/(name+'.png'))

def frame(dx=0,mode='on',wall=False):
    return page.evaluate('args=>testFrame(...args)',[dx,mode,wall])

def touch(kind, buttons):
    points=[]
    for button in buttons:
        box=page.locator(button).bounding_box()
        points.append(dict(x=box['x']+box['width']/2,y=box['y']+box['height']/2,id=1 if button=="#huntCompass" else 2))
    cdp.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=points))

def check_layout(guided):
    coords=page.evaluate("""()=>Object.fromEntries(['#onlineIndicator','#huntCompass','#target',
        '#toolList','#joystick','.hotbar','#mine','.cross'].map(sel=>{
        const el=document.querySelector(sel),r=el.getBoundingClientRect();
        return [sel,[r.left,r.top,r.right,r.bottom]]}))""")
    def separate(a,b):
        return a[2]<=b[0] or b[2]<=a[0] or a[3]<=b[1] or b[3]<=a[1]
    center=[w*.5-h*.11,h*.39,w*.5+h*.11,h*.61]
    for key in ['#target']+(['#huntCompass'] if guided else []):
        a=coords[key]
        assert a[0]>=0 and a[1]>=0 and a[0]<a[2]<=w and a[1]<a[3]<=h, coords
        assert separate(a,center),coords
        for other,b in coords.items():
            if other!=key and b[2]>b[0]:
                assert separate(a,b),(key,other,coords)
    assert 'Goblin' in page.inner_text('#target') and 'ATAK' in page.inner_text('#mine')

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),
                               args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=browser.new_page(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True,service_workers='block')
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('**/*',serve)
    page.add_init_script('window.setInterval=()=>1;window.requestAnimationFrame=()=>1')
    page.goto('https://focus.test/')
    page.evaluate("document.getElementById('startGame').click();startHunt()")
    cdp=page.context.new_cdp_session(page)
    for w,h in [(390,844),(748,285),(320,568),(568,320),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.wait_for_timeout(120)
        # Exercise two-line labels regardless of the runner's installed fonts.
        page.evaluate("document.querySelector('.hud').dataset.size=innerWidth===320?'large':'standard'")
        for guided in [False,True]:
            frame(0,'on' if guided else 'off')
            check_layout(guided)
            shot(f'{w}-{"on" if guided else "off"}')
        print('PASS layout',w,h)
    aim='#huntCompass'
    touch('Start',[aim])
    a=frame(.48)
    assert a['tracking'] and abs(a['yaw']-a['desired'])<1e-6 and not a['hits'],a
    shot('tracking')
    b=frame(-.36)
    assert b['tracking'] and abs(b['yaw']-b['desired'])<1e-6 and not b['hits'],b
    touch('End',[])
    c=frame(.2)
    assert not c['tracking'] and c['yaw']==b['yaw'] and not c['hits'],c
    touch('Start',[aim])
    assert frame()['tracking']
    assert not frame(0,'on',True)['tracking']
    touch('End',[])
    assert not frame()['tracking']
    touch('Start',[aim])
    assert frame()['tracking']
    page.set_viewport_size(dict(width=748,height=320))
    assert not frame()['tracking']
    page.wait_for_function("document.querySelector('.hud').classList.contains('tools-closed')",polling=50)
    touch('End',[])
    touch('Start',[aim])
    assert frame()['tracking']
    # CDP touchEnd lists the points being released. Releasing the
    # compass before the action finger cancels the queued strike.
    touch('Start',[aim,'#mine'])
    touch('End',[aim])
    touch('End',[])
    assert frame()['hits']==0
    touch('Start',[aim])
    assert frame()['tracking']
    touch('Start',[aim,'#mine'])
    touch('End',['#mine'])
    assert frame()['tracking']
    touch('End',[])
    final=frame()
    assert final['hits']==1 and not final['tracking'] and not errors,(final,errors)
    assert 'Cios w drodze' in page.inner_text('#target')
    page.evaluate("testResult('miss')")
    assert frame()['hits']==1 and 'Chybienie' in page.inner_text('#target')
    page.evaluate("testResult('hit')")
    assert frame()['hits']==1 and 'Chybienie' in page.inner_text('#target')
    print('PASS pending, miss and stale reply with no duplicate attack')
    print('PASS held compass, moving monster, release, obstacle, rotation, second-finger strike')
    browser.close()
