"""Render identical local WebGL scenes with clear sight, leaves and solid cover."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

# Install a deterministic scene in the intercepted test response only. No
# test commands or network connection are added to the shipped client.
FIXTURE = """
window.forestFrame=(kind)=>{
 const foe={id:'g',kind:'goblin',x:10.5,z:7.5,hp:3,maxHp:3};
 const solo=kind==='mine';
 online.active=!solo;
 adventure.monsters=kind==='quiet'||solo?[]:[foe];
 critters=[];enemies=[];
 Object.assign(player,{x:10.5,y:2.62,z:10.5,yaw:0,pitch:-.34});
 blocks.fill(0);
 for(let x=0;x<N;x++)for(let z=0;z<N;z++)put(x,0,z,1);
 if(kind!=='clear'){
  put(10,2,10,5);
  put(10,2,9,5);
  put(10,1,9,5);
 }
 if(kind==='wood'||kind==='stone'){
  for(let y=1;y<=3;y++)put(10,y,9,kind==='wood'?4:3);
 }
 const allowed=window.BlokoriaCombat.canHit(blocks,player,foe,'mob');
 const saved=blocks.slice();
 render();
 const aim=inspectWorld(false);
 const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
 const side=Math.floor(Math.min(w,h)*.42),pixels=new Uint8Array(side*side*4);
 gl.readPixels(Math.floor((w-side)/2),Math.floor((h-side)/2),side,side,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
 if(kind==='clear')window.reference=pixels;
 let changed=0,skin=0;
 for(let i=0;i<pixels.length;i+=4){
  const [r,g,b]=[pixels[i],pixels[i+1],pixels[i+2]];
  if(Math.abs(r-reference[i])+Math.abs(g-reference[i+1])+Math.abs(b-reference[i+2])>12)changed++;
  if(g>140 && g>r*2 && b>110 && b<g)skin++;
 }
 const same=blocks.every((v,i)=>v===saved[i]);
 const before=inv[5]||0;
 if(solo){running=true;document.querySelector('#mine').click()}
 return {mode:aim.mode,label:aim.label,changed:changed/(side*side),skin,allowed,same,
  mined:at(10,2,10)===0&&inv[5]===before+1&&at(10,2,9)===5,
  uniform:Array.from(gl.getUniform(pr,uCutaway)),error:gl.getError()};
};
"""


def check(browser, smooth):
    width, height = (748, 285) if smooth else (390, 844)
    page = browser.new_page(viewport=dict(width=width, height=height),
                            has_touch=True, is_mobile=True, service_workers='block')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))

    def serve(route):
        name = route.request.url.split('/')[-1] or 'index.html'
        if name == 'index.html':
            html = Path(name).read_text().replace('let hadSave=recover();', FIXTURE+'let hadSave=recover();')
            return route.fulfill(body=html, content_type='text/html; charset=utf-8')
        if name in ('combat-geometry.js', 'sound-bank.js'):
            return route.fulfill(path=Path(name))
        route.abort()

    page.route('**/*', serve)
    page.add_init_script("window.requestAnimationFrame=()=>1;localStorage.blokoria_graphics_v1='"
                         + ('smooth' if smooth else 'standard') + "'")
    page.goto('https://forest.test/')
    page.evaluate("document.getElementById('startGame').click()")
    for kind in ('clear', 'leaves', 'wood', 'stone', 'quiet', 'mine'):
        result = page.evaluate('kind=>window.forestFrame(kind)', kind)
        print(width, kind, result)
        assert not errors and result['error'] == 0 and result['same'] and result['uniform'] == [0, 0]
        if kind in ('clear', 'leaves'):
            assert result['allowed'] and result['mode'] == 'attack' and result['skin'] > 50
            assert result['changed'] < .01
        elif kind in ('wood', 'stone'):
            assert not result['allowed'] and result['mode'] != 'attack'
            assert result['changed'] > .25 and result['skin'] == 0
        else:
            assert result['mode'] == 'mine' and 'Liście' in result['label']
            if kind == 'mine':
                assert result['mined']
    page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                                 args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    for smooth in (False, True):
        check(browser, smooth)
    browser.close()
    print('PASS forest visibility, solid cover and mining in both WebGL modes')
