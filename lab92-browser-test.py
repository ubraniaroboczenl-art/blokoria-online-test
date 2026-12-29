"""Private touch tests. Fixtures are injected only into the local test response."""
from pathlib import Path
import tempfile, subprocess, socket, os, time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

fixture="""
window.qa92={
 state:()=>[coins,owned92(map92()),Object.values(map92()).filter(p=>p.house).length],
 code:()=>online.code,
 floor:()=>[player.y, surface(player.x,player.z),surface(player.x,player.z-1)],
 walk:()=>{const before=player.z;pressed.KeyW=true;for(let i=0;i<12;i++)physics(.04);pressed.KeyW=false;render();return before-player.z},
 show:()=>{player.z+=6;player.pitch=-.12;render()},
 frame:()=>{let v=[];roof92(v,()=>true);return v.length},
 fund:()=>{coins=200;persist()},
 back:()=>menu(false),
 fail:()=>{soloBlocked=true},
 reset:()=>{soloBlocked=false}
}
"""
def test(page,base,folder):
    errors=[]
    page.on('pageerror',lambda e: (errors.append(str(e)),print('ERROR',e,flush=True)))
    page.add_init_script('const raf=requestAnimationFrame;window.requestAnimationFrame=f=>f.name==="frame"?1:raf(f)')
    page.set_default_timeout(5800)
    page.goto(base+'/')
    e=page.evaluate
    def tap(a):
        page.tap('[data-act92="'+a+'"]')
    def buy():
        tap('order')
        tap('confirm')
        expect(page.locator('.notice92')).to_contain_text('Zapisano')
    def shot(name):
        if os.getenv('LAB_SHOTS'):
            page.screenshot(path=str(Path(os.getenv('LAB_SHOTS'))/(name+'.png')))
    try:
        page.tap('#estate92')
        shot('land')
        tap('size3')
        assert page.locator('[data-act92=order]').count()==0
        tap('size1')
        tap('order');tap('cancel')
        e('qa92.fail()')
        tap('order');tap('confirm')
        assert e('qa92.state()')==[25,[],0]
        e('qa92.reset()')
        buy()
        assert e('qa92.state()')==[15,['0:0'],0]
        tap('home0:0')
        shot('models')
        buy()
        shot('mine')
        assert e('qa92.state()')==[0,['0:0'],1]
        assert e('qa92.frame()')>0
        tap('visit0:0')
        y,a,b=e('qa92.floor()')
        assert a==b and abs(y-a-1.62)<.01,(y,a,b)
        assert e('qa92.walk()')>1.8
        if os.getenv('LAB_SHOTS'):
            e('qa92.show()');shot('outside')
        page.reload()
        assert e('qa92.state()')==[0,['0:0'],1]
        e('qa92.fund()')
        page.tap('#estate92');tap('land');tap('size3');tap('rotate');tap('pick4:0')
        buy();tap('home4:0');tap('model3');buy()
        page.reload()
        assert e('qa92.state()')==[60,['0:0','4:0'],2]
        print('PASS solo, save failures, mobile, landing, villa, 24 x 8, reload',flush=True)
        page.tap('#goOnline');page.tap('#onlineCreate')
        page.wait_for_function('qa92.code() && qa92.state()[0]===25')
        e('qa92.back()')
        page.tap('#estate92')
        buy()
        tap('home0:0');buy()
        assert e('qa92.state()')==[0,['0:0'],1]
        tap('visit0:0')
        page.wait_for_function('qa92.floor()[1]>6')
        assert not errors,errors
        print('PASS online purchase, debit, save and teleport',flush=True)
    finally:
        if errors:print(errors)
        print(page.locator('#panel').inner_text()[:350])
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
