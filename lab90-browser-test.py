"""Private Chromium touch test. Use a disposable world, wallet and game server."""
from pathlib import Path
import tempfile, subprocess, socket, os, time, json
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

fixture="""
window.qa90={
  blocked(){
   critters=[];enemies=[];
   const old=at(23,4,22),before={...player};
   put(23,4,22,3);
   Object.assign(player,{x:23.5,y:surface(23,21)+1.62,z:21.5,yaw:Math.PI,pitch:.95,ground:true,vy:0});
   const allowed=window.BlokoriaCombat.canOpen(blocks,player,23,4,23);
   const nearby=nearbyTreasure();
   const action=inspectWorld(false);
   put(23,4,22,old);
   Object.assign(player,before);
   return [allowed,!!nearby,action.mode];
  },
  aim(){
   critters=[];enemies=[];
   Object.assign(player,{x:22.5,y:5.62,z:22.5,yaw:Math.PI*.75,pitch:-.66,ground:true,vy:0});
   const a=inspectWorld(false);showAim(a);return [a.mode,a.chest?.x,a.chest?.z]
  },
  drift(){player.yaw+=.49;const a=inspectWorld(false);showAim(a);return a.mode},
  state:()=>[coins,stats.treasures,inv[6],at(23,4,23)],
  position:()=>[player.x,player.z],
  id:()=>online.id,
  drop:()=>online.socket.close(),
  wait:()=>!!checking,
  network:ok=>{
    Object.defineProperty(navigator,'onLine',{configurable:true,value:ok});
    window.dispatchEvent(new Event(ok?'online':'offline'));
  }
};
"""
def test(page,base,folder):
    errors=[];sent=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('websocket',lambda ws:ws.on('framesent',lambda s:sent.append(json.loads(s)['type'])))
    page.add_init_script('const raf=requestAnimationFrame;window.requestAnimationFrame=f=>f.name==="frame"?1:raf(f)')
    page.goto(base+'/')
    e=page.evaluate
    page.tap('#startGame')
    assert e('qa90.blocked()')==[False,False,'mine'],e('qa90.blocked()')
    print('PASS no gift-open button appears for a chest behind a wall')
    assert e('qa90.aim()')==['chest',23,23]
    b=page.locator('#mine').bounding_box()
    c=page.context.new_cdp_session(page)
    point=dict(x=b['x']+b['width']/2,y=b['y']+b['height']/2,id=5)
    c.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[point]))
    mode=e('qa90.drift()')
    c.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
    assert mode=='mine'
    assert e('qa90.state()')==[60,1,2,0],(mode,e('qa90.state()'),errors)
    page.tap('#openMenu')
    page.tap('#saveGame90')
    expect(page.locator('#saveNote90')).to_contain_text('✓')
    page.reload()
    assert e('qa90.state()')==[60,1,2,0]
    expect(page.locator('#startGame')).to_contain_text('Kontynuuj solo')
    assert e('qa90.position()')==[22.5,22.5]
    print('PASS solo reward, aim drift, save and reload',mode)
    page.tap('#goOnline');page.tap('#onlineCreate')
    expect(page.locator('#onlineIndicator')).to_be_visible(timeout=20000)
    page.wait_for_timeout(650)
    assert e('qa90.aim()')==['chest',23,23]
    sid=e('qa90.id()')
    e('qa90.network(false)')
    assert e('qa90.wait()')
    page.wait_for_timeout(200)
    e('qa90.network(true)')
    page.wait_for_function('!qa90.wait()')
    assert sid==e('qa90.id()') and sent.count('join')==0
    print('PASS short interruption kept same room session')
    assert e('qa90.aim()')==['chest',23,23]
    page.tap('#mine')
    page.wait_for_function('qa90.state()[3]===0',timeout=6500)
    assert e('qa90.state()')==[60,1,2,0]
    assert sent.count('block')==1
    page.tap('#openMenu')
    page.tap('#saveGame90')
    expect(page.locator('#savedExit90')).to_be_visible()
    code=e('JSON.parse(localStorage.blokoria_pinned_room_v1).code')
    assert (Path(folder)/(code+'.json')).exists()
    assert list(json.loads((Path(folder)/'player-progress.json').read_text()).values())[0]['coins']==60
    page.tap('#savedExit90')
    expect(page.locator('#playPinned')).to_be_visible(timeout=15000)
    assert e('qa90.state()')==[60,1,2,0]
    page.tap('#playPinned')
    expect(page.locator('#onlineIndicator')).to_contain_text(code,timeout=20000)
    page.wait_for_function('qa90.state()[1]===1')
    assert e('qa90.state()')==[60,1,2,0] and sent.count('join')==1
    print('PASS online chest, durable save, shortcut and return to same world')
    e('qa90.drop()')
    expect(page.locator('#brief90')).to_be_visible(timeout=5000)
    expect(page.locator('#overlay')).to_be_hidden(timeout=18000)
    assert e('qa90.state()')==[60,1,2,0] and sent.count('join')==2
    print('PASS socket loss restored the room without a page reload or duplicate reward')
    assert not errors,errors

with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port=sock.getsockname()[1]
    base=f'http://localhost:{port}'
    env={k:v for k,v in os.environ.items() if not k.startswith('BLOKORIA_') and k!='DATABASE_URL'}
    env.update(PORT=str(port),BLOKORIA_DATA_DIR=folder)
    # Serve the fixture from the same real localhost origin as the socket.
    root=Path(folder)/'game'
    root.mkdir()
    for path in [*Path.cwd().glob('*.js'),Path.cwd()/'node_modules',Path.cwd()/'lab89']:
        if path.name!='server.js':(root/path.name).symlink_to(path)
    (root/'server.js').write_bytes(Path('server.js').read_bytes())
    (root/'index.html').write_text(Path('index.html').read_text().replace('let hadSave=recover();',fixture+'let hadSave=recover();'))
    proc=subprocess.Popen(['node','server.js'],env=env,cwd=root)
    try:
        for i in range(80):
            try:
                with urlopen(base+'/health',timeout=2) as res:
                    if res.status==200:break
            except OSError:time.sleep(.1)
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        test(browser.new_page(viewport=dict(width=390,height=844),has_touch=True,is_mobile=True,service_workers='block'),base,folder)
        browser.close()
    finally:
        proc.terminate();proc.wait(timeout=12)
