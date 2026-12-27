"""Exercise menu languages, controls, weekly and daily rewards, power saver."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

origin = 'https://solo.test/'
primary, copy = 'blokoria_save_v1', 'blokoria_solo_copy_v1'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                                 args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page(viewport={'width': 320, 'height': 568}, has_touch=True,
                            is_mobile=True, service_workers='block')
    page.set_default_timeout(45000)
    # Keep physics and periodic writes paused. Trigger saves via real menu,
    # visibility and navigation handlers so checks are independent of frame rate.
    page.add_init_script('const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==="frame"?1:raf(f)')
    page.route('**/*', lambda r: r.abort())
    page.route(origin, lambda r: r.fulfill(body=Path('index.html').read_bytes(), content_type='text/html; charset=utf-8'))
    page.route(origin+'sound-bank.js', lambda r: r.fulfill(path=Path('sound-bank.js')))
    page.route(origin+'combat-geometry.js', lambda r: r.fulfill(body=Path('combat-geometry.js').read_bytes(),content_type='application/javascript'))
    errors, dialogs = [], []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(origin)
    def click(selector):
        page.locator(selector).evaluate("el=>el.click()")
    def saved():
        return page.evaluate('JSON.parse(localStorage.blokoria_save_v1)')
    for lang,label in [('en','Learn the controls'),('nl','Leer de besturing'),('pl','Poznaj sterowanie')]:
        click('[data-lang55='+lang+']')
        assert label in page.inner_text('#training55')
        assert page.evaluate('document.documentElement.lang')==lang
    click('#training55')
    def stage(n):
        page.wait_for_function("n=>document.querySelector('#playground').shadowRoot.querySelector('progress').value===n",arg=n,timeout=10000)
    stage(0)
    controls=[page.locator('[data-n="%s"]'%n).bounding_box() for n in [0,4,3,5]]
    for a,b in zip(controls,controls[1:]):
        assert a['x']+a['width']<=b['x'] or b['y']+b['height']<=a['y'],controls
    def drag(box,dx,dy):
        x,y=box['x']+box['width']/2,box['y']+box['height']/2
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+dx,y+dy,steps=6)
    drag(controls[0],0,-35)
    stage(1);page.mouse.up()
    drag(page.locator('#playground canvas').bounding_box(),80,0)
    stage(2);page.mouse.up()
    for n in range(2,7):
        page.locator('[data-n="%s"]'%n).tap()
        stage(n+1)
    click('#playground .next')
    assert page.query_selector('#sparkCard')
    page.reload()
    click('[data-lang55=en]');click('#training55')
    for n,key in enumerate(['w','ArrowRight','Space','f','1','e','r']):
        page.keyboard.press(key);stage(n+1)
    page.keyboard.press('Escape')
    click('#awards55')
    assert page.is_disabled('#week55')
    click('#day55')
    first=saved()
    assert first['coins']==40 and first['xp']==10,first['coins']
    page.reload()
    assert page.evaluate('document.documentElement.lang')=='en'
    click('#awards55')
    assert page.is_disabled('#day55')
    click('#awardBack')
    for n in range(4):
        click('#goCraft')
        for _ in range(3):click('#makePlank')
        page.evaluate("window.dispatchEvent(new Event('pagehide'))")
        assert saved()['awards55']['work']==3*(n+1)
        page.evaluate("var save=JSON.parse(localStorage.blokoria_save_v1);save.inv[4]=7;localStorage.blokoria_save_v1=JSON.stringify(save)")
        page.reload()
    click('#awards55')
    assert not page.is_disabled('#week55')
    before=saved()
    click('#week55')
    after=saved()
    assert after['coins']==before['coins']+40 and after['xp']==before['xp']+25
    page.reload()
    click('#awards55')
    assert page.is_disabled('#day55') and page.is_disabled('#week55')
    click('#awardBack')
    click('#screenOptions');click('#eco55')
    assert page.get_attribute('#eco55','aria-pressed')=='true'
    assert page.evaluate("document.querySelector('#game').width")<=225
    page.reload();click('#screenOptions')
    assert page.get_attribute('#eco55','aria-pressed')=='true'
    assert not errors,errors
    print('PASS 3 languages, gestures, keys, island, 12 crafts, daily and weekly claims across reloads, reduced resolution')
    browser.close()
