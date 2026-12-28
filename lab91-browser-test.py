"""Private touch tests. Fixtures are injected only into the local test response."""
from pathlib import Path
import tempfile, subprocess, socket, os, time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

fixture="""
window.qa91={
 win(){
  const m=enemies[0];
  for(let i=0;i<5;i++){gameTime+=1;attack(m)}
 },
 draw(){radar91.next=0;drawMini91(performance.now())},
 state:()=>[inv[6],coins,xp,stats.defeated,selected],
 peer:()=>online.peers.size,
 code:()=>online.code,
 move(){player.x+=2;player.yaw+=1;this.draw()},
 pixels(selector){
  const c=$(selector),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  let red=0,blue=0,gold=0;
  for(let i=0;i<d.length;i+=4){
   const n=d[i]*65536+d[i+1]*256+d[i+2];
   if(n===0xff616c)red++;
   if(n===0x43eaff)blue++;
   if(n===0xffdf59)gold++;
  }
  return [red,blue,gold]
 }
};
"""
def test(page,base,folder):
    errors=[]
    page.on('pageerror',lambda e: (errors.append(str(e)),print('ERROR',e)))
    page.add_init_script('const raf=requestAnimationFrame;window.requestAnimationFrame=f=>f.name==="frame"?1:raf(f)')
    page.set_default_timeout(10000)
    page.goto(base+'/')
    e=page.evaluate
    def shot(name):
        if os.getenv('LAB_SHOTS'):
            page.screenshot(path=str(Path(os.getenv('LAB_SHOTS'))/(name+'.png')))
    page.tap('#startGame')
    e('qa91.draw()')
    r,b,g=e('qa91.pixels("#mini91 canvas")')
    assert r>0 and b==0 and g>0
    before=e('document.querySelector("#mini91 canvas").toDataURL()')
    e('qa91.move()')
    assert before!=e('document.querySelector("#mini91 canvas").toDataURL()')
    old_red=e('qa91.pixels("#mini91 canvas")[0]')
    e('qa91.win();qa91.draw()')
    expect(page.locator('#battleResult')).to_contain_text('+1 💎')
    assert e('qa91.state()')==[1,43,12,1,4]
    assert 0<e('qa91.pixels("#mini91 canvas")[0]')<old_red
    shot('win')
    page.tap('#bag91')
    expect(page.locator('#receipt91')).to_contain_text('+18 🪙')
    expect(page.locator('[data-block91="6"] b')).to_have_text('1')
    shot('bag')
    page.tap('[data-block91="6"]')
    expect(page.locator('#bag91 small')).to_have_text('💎1')
    page.tap('#openMenu')
    page.tap('#saveGame90')
    expect(page.locator('#saveNote90')).to_contain_text('✓')
    page.reload()
    e('qa91.win()')
    assert e('qa91.state()')==[1,43,12,1,6],e('qa91.state()')
    page.tap('#menuPack91')
    expect(page.locator('[data-block91="6"]')).to_have_attribute('aria-pressed','true')
    page.tap('#leave91')
    page.keyboard.press('b')
    expect(page.locator('#pack91')).to_be_visible()
    page.tap('#back91')
    page.tap('#openMenu')
    for lang,label in [('nl','Rugzak'),('en','Backpack'),('pl','Plecak')]:
        page.tap('[data-lang55="'+lang+'"]')
        expect(page.locator('#menuPack91')).to_contain_text(label)
    print('PASS solo map, backpack, one settlement, save, reload, keyboard, PL/EN/NL',flush=True)
    page.tap('#goOnline');page.tap('#onlineCreate')
    expect(page.locator('#onlineIndicator')).to_be_visible(timeout=20000)
    page.wait_for_function('qa91.state()[0]===0')
    assert e('qa91.state()[4]')==4
    page.tap('#bag91')
    assert page.locator('#receipt91').count()==0
    page.tap('#leave91')
    e("""()=>{
      const peer=window.peer91=new WebSocket('ws://'+location.host+'/ws');
      peer.onopen=()=>peer.send(JSON.stringify({type:'join',nick:'Tester',code:qa91.code(),guestToken:'ab'.repeat(32)}));
    }""")
    page.wait_for_function('qa91.peer()===1')
    page.set_viewport_size(dict(width=320,height=568))
    e('qa91.draw()')
    assert min(e('qa91.pixels("#mini91 canvas")'))>0
    assert e('document.querySelector("#toolList").scrollHeight<=document.querySelector("#toolList").clientHeight+1')
    e('document.querySelector("#toast").classList.remove("visible")')
    shot('duo')
    page.tap('#mini91')
    expect(page.locator('#mapFriends')).to_contain_text('Tester')
    assert min(e('qa91.pixels("#mapCanvas")'))>0
    shot('world')
    e('peer91.close()')
    page.wait_for_function('qa91.peer()===0')
    assert e('qa91.pixels("#mapCanvas")[1]')==0
    page.tap('#mapClose91')
    page.set_viewport_size(dict(width=568,height=320))
    expect(page.locator('#mini91')).to_be_visible()
    page.tap('#bag91')
    expect(page.locator('#pack91')).to_be_visible()
    assert not errors,errors
    print('PASS online map, player join/leave, compact phone and landscape')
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
