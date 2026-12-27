"""Measure the 3D buffer independently of the touch controls on a local game."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect


def test(browser, density, width, height):
    page = browser.new_page(viewport=dict(width=width, height=height),
                            device_scale_factor=density, is_mobile=True, has_touch=True,
                            service_workers='block')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    origin = 'https://local.test/'
    def serve(route):
        name = route.request.url.removeprefix(origin).split('?')[0] or 'index.html'
        if name in ('index.html', 'combat-geometry.js', 'sound-bank.js'):
            return route.fulfill(path=Path(name))
        route.abort()
    page.route('**/*', serve)
    page.goto(origin)

    def shot(name):
        folder = os.getenv('GRAPHICS_SHOTS')
        if folder and density == 2:
            page.screenshot(path=Path(folder)/(name+'.png'), scale='css')

    def check(smooth):
        page.wait_for_function("""smooth=>{
          const el=document.querySelector('#game'), gl=el.getContext('webgl');
          const d=Math.min(devicePixelRatio,1.7);
          const pixels=n=>Math.floor(Math.floor(n*d)*(smooth?0.7:1));
          const w=pixels(innerWidth), h=pixels(innerHeight);
          const v=gl.getParameter(gl.VIEWPORT);
          return gl.drawingBufferWidth===w && gl.drawingBufferHeight===h &&
            v[2]===w && v[3]===h && el.clientWidth===innerWidth && el.clientHeight===innerHeight;
        }""", arg=smooth)
        w,h = page.locator('#game').evaluate('e=>[e.width,e.height]')
        if page.locator('#screenPanel').count():
            expect(page.locator('#scenePixels')).to_have_text(f'{w} × {h}')
            expect(page.locator('#graphicsSmooth')).to_have_attribute('aria-pressed', str(smooth).lower())
            expect(page.locator('#graphicsStandard')).to_have_attribute('aria-pressed', str(not smooth).lower())
            assert page.locator('#panel').evaluate('e=>e.scrollWidth<=e.clientWidth')
        print('smooth' if smooth else 'standard',page.viewport_size,density,w,h)
        return w*h

    def layout():
        return page.evaluate("""()=>['.cross','#target','#joystick','#jump','#mine','#place','.hotbar'].map(s=>{
            const e=document.querySelector(s), b=e.getBoundingClientRect();
            return [b.x,b.y,b.width,b.height,getComputedStyle(e).fontSize];
        })""")

    full=check(False)
    page.tap('#screenOptions')
    page.tap('[data-size-option="large"]')
    check(False)
    shot('standard')
    page.tap('#screenDone')
    expect(page.locator('#target')).to_contain_text(' m',timeout=15000)
    aim=page.locator('#target').inner_text()
    before=layout()
    shot('world')
    page.tap('#openMenu')
    page.tap('#screenOptions')
    page.tap('#graphicsSmooth')
    reduced=check(True)
    assert 0.48 < reduced/full <= 0.49
    shot('smooth')
    page.tap('#screenDone')
    expect(page.locator('#target')).to_have_text(aim,timeout=15000)
    assert before==layout(), (before,layout())
    shot('light')
    page.evaluate("document.dispatchEvent(new Event('freeze'));window.dispatchEvent(new Event('pagehide'))")
    page.reload()
    check(True)
    page.tap('#screenOptions')
    expect(page.locator('[data-size-option="large"]')).to_have_attribute('aria-pressed','true')
    page.set_viewport_size(dict(width=748,height=320))
    check(True)
    assert page.locator('#screenDone').evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight')
    shot('landscape')
    page.tap('#screenDone')
    expect(page.locator('#target')).to_have_text(aim,timeout=15000)
    x,y,w,h,_=layout()[0]
    assert abs(x+w/2-374)<1 and abs(y+h/2-160)<1
    shot('play')
    page.tap('#openMenu')
    page.tap('#screenOptions')
    page.tap('#graphicsStandard')
    check(False)
    page.reload()
    assert check(False)>0
    page.evaluate("""()=>{
      localStorage.blokoria_graphics_v1='invalid';
    }""")
    page.reload()
    check(False)
    page.evaluate("""()=>{
      const put=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k==='blokoria_graphics_v1')throw new Error('test storage unavailable');
        return put.call(this,k,v);
      };
    }""")
    page.tap('#screenOptions')
    page.tap('#graphicsSmooth')
    check(True)
    expect(page.locator('#graphicsWarning')).to_contain_text('Nie udało')
    assert not errors, errors
    page.close()


with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),
                               args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    test(browser,2,390,844)
    test(browser,1,320,568)
    browser.close()
    print('PASS 3D resolution, HUD geometry, aiming, rotation, persistence, reset and unavailable storage')
