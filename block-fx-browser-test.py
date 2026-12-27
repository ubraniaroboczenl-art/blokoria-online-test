"""Check actual WebGL draws on a controlled clock, without altering the game."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright


def serve(route):
    name = route.request.url.split('/')[-1] or 'index.html'
    if name not in ('index.html', 'combat-geometry.js', 'sound-bank.js'):
        return route.abort()
    mime = 'text/html; charset=utf-8' if name.endswith('.html') else 'application/javascript'
    route.fulfill(body=Path(name).read_bytes(), content_type=mime)


def check(browser, smooth):
    width, height = (390, 812) if smooth else (896, 504)
    page = browser.new_page(viewport=dict(width=width, height=height),
                            has_touch=True, is_mobile=True, service_workers='block')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/*', serve)
    page.add_init_script("""
        window.nowMs=100;
        performance.now=()=>nowMs;
        window.requestAnimationFrame=fn=>{window.tick=fn;return 1};
        const draw=WebGLRenderingContext.prototype.drawArrays;
        WebGLRenderingContext.prototype.drawArrays=function(mode,first,count){
          window.ctx=this;
          if(this.isEnabled(this.BLEND))window.glints.push(count);
          return draw.call(this,mode,first,count);
        };
        localStorage.blokoria_effects_v1=JSON.stringify({volume:55,muted:true});
        localStorage.blokoria_graphics_v1='MODE';
    """.replace('MODE', 'smooth' if smooth else 'standard'))
    page.emulate_media(reduced_motion='no-preference')
    page.goto('https://lab.test/')

    def frame(ms, action='', expected=0):
        report = page.evaluate("""([ms,action])=>{
          window.glints=[];
          nowMs=ms;
          if(action)document.getElementById(action).click();
          tick(nowMs);
          return [glints,ctx.isEnabled(ctx.BLEND),ctx.getParameter(ctx.DEPTH_WRITEMASK),
                  ctx.getError(),document.querySelector('#target').innerText];
        }""", [ms, action])
        assert report[:4] == [[expected] if expected else [], False, True, 0], (ms, report)
        return report[-1]

    assert 'Trawa' in frame(100, 'startGame')
    assert 'Ziemia' in frame(200, 'mine')
    frame(320)
    assert 'Ziemia' in frame(420, expected=(3 if smooth else 7)*48)
    assert 'Drewno' in frame(460, 'place', 4*36+4*48)
    frame(930)
    frame(950, 'mine')
    frame(1200, expected=(3 if smooth else 7)*48)
    page.evaluate('''() => {
        window.preferenceChanged = new Promise(resolve => {
          matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => resolve(true), {once:true});
        });
    }''')
    page.emulate_media(reduced_motion='reduce')
    page.evaluate('preferenceChanged')
    frame(1210)
    assert 'Drewno' in frame(1220, 'place')
    frame(1800, 'mine')
    assert 'Ziemia' in frame(2050)
    assert not errors, errors
    page.close()


with sync_playwright() as pw:
    chrome = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                                args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    for smooth in (False, True):
        check(chrome, smooth)
    chrome.close()
    print('PASS WebGL pickup, rapid build, aim, mute, graphics modes and reduced motion')
