"""Real simultaneous Chromium touch contacts. Stop the frame loop to advance physics deterministically."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

fixture = """
window.test85={
 start(){
  critters=[];enemies=[];
  Object.assign(player,{x:20.5,y:5.62,z:20.5,yaw:0,pitch:0,ground:true,vy:0});
  for(let z=14;z<=21;z++)for(let y=3;y<Y;y++)put(20,y,z,(y===3||y===5&&z<=18)?3:0);
 },
 step(){physics(.05);return player.z},
 state:()=>[stats.mined,joy.y,player.z,player.vy,inspectWorld(false).mode,touchKeys85.size],
 aim(yaw){
  player.yaw=yaw;
  const a=inspectWorld(false);
  showAim(a);
  return [a.mode,!!a.h];
 },
 gap(){
  for(let z=1;z<=21;z++)for(let y=4;y<Y;y++)put(21,y,z,0);
  put(21,5,12,3);
  put(21,5,13,3);
  player.x=21.5;
  return this.aim(0);
 },
 bedrock(){
  Object.assign(player,{x:20.5,y:2.62,z:20.5,yaw:0,pitch:-1.22});
  for(let z=18;z<=21;z++)for(let y=0;y<4;y++)put(20,y,z,y===0?3:0);
  return this.aim(0);
 },
 put,resetControls,
 room(){
  reconnect.lastSeen=Date.now();online.active=true;online.id='tester';online.strikeFeedback=true;
  online.mission={complete:false,defeated:0,goals:{defeated:3}};
  window.sent=[];
  online.socket={readyState:1,send:packet=>sent.push(JSON.parse(packet))};
  online.focusUntil=0;
  Object.assign(player,{x:14.5,y:2.62,z:14.5,yaw:0,pitch:0,ground:true,vy:0});
  blocks.fill(0);
  for(let x=0;x<N;x++)for(let z=0;z<N;z++)put(x,0,z,1);
  adventure.monsters=[];
  for(let z=9;z<=12;z++)put(14,2,z,3);
 },
 target(){
  for(let z=9;z<=12;z++)put(14,2,z,0);
  player.pitch=-.46;
  adventure.monsters=[{id:'g',kind:'goblin',x:14.5,z:12.45,hp:3,maxHp:3}];
 },
 reply(ok){
  const m=sent.filter(m=>m.type==='block').at(-1);
  if(ok)put(m.x,m.y,m.z,0);
  blockReply85({...m,type:ok?'block':'block_reject',own:true});
 },
 count:type=>sent.filter(m=>m.type===type).length
};
"""
def run(p):
    html=Path(os.environ.get('TOUCH_HTML','index.html')).read_text().replace('let hadSave=recover();',fixture+'let hadSave=recover();')
    def route(r):
        name=r.request.url.split('/')[-1]
        if not name:r.fulfill(body=html,content_type='text/html; charset=utf-8')
        elif name in ['combat-geometry.js','sound-bank.js']:r.fulfill(path=Path(name),content_type='application/javascript')
        else:r.abort()
    errors=[]
    p.on('pageerror',lambda ex:errors.append(str(ex)))
    p.route('**/*',route)
    p.add_init_script('const raf=requestAnimationFrame;window.requestAnimationFrame=f=>f.name==="frame"?1:raf(f)')
    p.goto('https://phone.test/')
    p.set_default_timeout(12000)
    c=p.context.new_cdp_session(p)
    e=p.evaluate
    e("document.querySelector('#startGame').click()")
    def key(sel,i,offset=0):
        b=p.locator('#'+sel).bounding_box()
        return dict(x=b['x']+b['width']/2,y=b['y']+b['height']*(.5+offset),id=i)
    def touch(kind,*points):
        c.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=list(points)))
    def state():
        return e('test85.state()')
    for w,h in [(390,844),(844,390)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(300)
        j=key('joystick',1,-.28)
        pick=key('mine',2)
        jump=key('jump',3)
        e('test85.start()')
        n=state()[0]
        touch('Start',j)
        touch('Start',j,pick)
        assert e('test85.step()')<20.5
        touch('End',pick)
        s=state()
        assert s[0]==n+1 and s[1]<0 and s[5]==0,s
        touch('Start',j,jump)
        touch('End',jump)
        assert state()[3]>0 and state()[1]<0,state()
        touch('End')
        e('test85.start()')
        touch('Start',j)
        touch('Start',j,pick)
        p.wait_for_function(f'test85.state()[0]>={n+3}')
        touch('End',pick)
        s=state()
        assert s[1]<0 and s[5]==0,s
        p.wait_for_timeout(460)
        assert state()[0]==s[0]
        touch('End')
        print('PASS walking, tapping, jumping and holding',w,h)
        # A continuous press must survive both an empty ray and distant terrain.
        e('test85.start()')
        n=state()[0]
        touch('Start',pick)
        p.wait_for_function(f'test85.state()[0]>={n+1}')
        assert e('test85.gap()')==['mine',False]
        assert 'KOP' in p.inner_text('#mine')
        assert 'Za daleko' in p.inner_text('#target')
        p.wait_for_timeout(1150)
        assert state()[0]==n+1 and state()[5]==1,state()
        e('test85.put(21,5,18,3);test85.aim(0)')
        p.wait_for_function(f'test85.state()[0]==={n+2}')
        assert e('test85.put(21,5,12,0);test85.put(21,5,13,0);test85.aim(0)')==['mine',False]
        p.wait_for_timeout(1200)
        assert state()[0]==n+2 and state()[5]==1,state()
        e('test85.put(21,5,17,3);test85.aim(0)')
        p.wait_for_function(f'test85.state()[0]==={n+3}')
        p.wait_for_timeout(480)
        touch('End')
        e('test85.put(21,5,16,3);test85.aim(0)')
        p.wait_for_timeout(440)
        assert state()[0]==n+3 and state()[5]==0,state()
        assert not p.locator('.mine-hint').count()
        assert e('test85.bedrock()')==['mine',False]
        assert 'KOP' in p.inner_text('#mine')
        assert 'Kamień · 2 m' in p.inner_text('#target')
        touch('Start',pick)
        p.wait_for_timeout(710)
        assert state()[0]==n+3 and state()[5]==1,state()
        assert p.inner_text('.mine-hint')=='Niezniszczalne podłoże'
        assert p.locator('.mine-hint').is_visible()
        if folder:=os.getenv('TOUCH_SHOTS'):
            p.screenshot(path=Path(folder)/f'ground-{w}.png')
        e('test85.start();test85.aim(0)')
        assert not p.locator('.mine-hint').count()
        p.wait_for_function(f'test85.state()[0]>={n+4}')
        touch('End')
        assert state()[5]==0,state()
        print('PASS unbreakable stone at 2 m, persistent hint, resume with same finger',w,h)
        print('PASS hold through range and air gaps, release in air',w,h)
    e('test85.start()')
    n=state()[0]
    touch('Start',pick)
    touch('End')
    assert state()[0]==n+1,state()
    touch('Start',pick)
    touch('Start',pick,j)
    p.wait_for_function(f'test85.state()[0]>={n+2}')
    touch('End',pick)
    touch('End')
    assert state()[0]==n+2,state()
    p.mouse.click(pick['x'],pick['y'])
    assert state()[0]==n+3,state()
    print('PASS single finger, reversed touch order, mouse, no duplicate clicks')
    for kind in ['slide','cancel','blur','menu','chest']:
        e('test85.start()')
        n=state()[0]
        touch('Start',j)
        touch('Start',j,pick)
        if kind=='slide':touch('Move',j,{**pick,'x':pick['x']-140})
        if kind=='cancel':touch('Cancel')
        if kind=='blur':e("window.dispatchEvent(new Event('blur'))")
        if kind=='menu':e("document.querySelector('#openMenu').click()")
        if kind=='chest':e('test85.put(20,5,18,10)')
        p.wait_for_timeout(520)
        if kind!='cancel':touch('End')
        if kind=='menu':e("document.querySelector('#startGame').click()")
        assert state()[0]==n and state()[5]==0,(kind,state())
    print('PASS slide off, cancellation, focus loss, menu, chest protection')
    e('test85.room()')
    touch('Start',j)
    touch('Start',j,pick)
    e('test85.step()')
    p.wait_for_timeout(865)
    assert e("test85.count('block')")==1,state()
    assert e('test85.aim(Math.PI/2)')==['mine',False]
    e('test85.reply(true)')
    p.wait_for_timeout(1250)
    assert e("test85.count('block')")==1 and state()[5]==1,state()
    e('test85.aim(0)')
    p.wait_for_function("test85.count('block')===2")
    e('test85.reply(false)')
    p.wait_for_timeout(510)
    assert e("test85.count('block')")==2 and state()[5]==0
    touch('End')
    e('test85.room()')
    touch('Start',j)
    touch('Start',j,pick)
    e('test85.target()')
    assert state()[4]=='attack',state()
    p.wait_for_timeout(510)
    touch('End',pick)
    assert e('sent.length')==0
    touch('Start',j,pick)
    e('test85.step()')
    touch('End',pick)
    assert state()[1]<0 and e("test85.count('adv_mob_attack')")==1,(state(),e('sent'))
    touch('End')
    print('PASS delayed server confirmation, rejected block, no automatic attacks, moving strike')
    assert not errors,errors

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    run(browser.new_page(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True,service_workers='block'))
    browser.close()
