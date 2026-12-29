"""Exercise the actual Web client with synthetic, isolated solo worlds."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

origin = 'https://solo.test/'
primary, copy = 'blokoria_save_v1', 'blokoria_solo_copy_v1'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                                 args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page(viewport={'width': 390, 'height': 820}, has_touch=True,
                            is_mobile=True, service_workers='block')
    page.set_default_timeout(45000)
    # Keep physics and periodic writes paused. Trigger saves via real menu,
    # visibility and navigation handlers so checks are independent of frame rate.
    page.add_init_script('window.requestAnimationFrame=()=>1')
    page.route('**/*', lambda r: r.abort())
    page.route(origin, lambda r: r.fulfill(body=Path('index.html').read_bytes(), content_type='text/html; charset=utf-8'))
    page.route(origin+'sound-bank.js', lambda r: r.fulfill(path=Path('sound-bank.js')))
    page.route(origin+'combat-geometry.js', lambda r: r.fulfill(body=Path('combat-geometry.js').read_bytes(),content_type='application/javascript'))
    errors, dialogs = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    def answer(d):
        dialogs.append(d.type)
        d.accept()
    page.on('dialog', answer)
    def click(name):
        page.eval_on_selector('#'+name, 'el=>el.click()')
    def data(key):
        return page.evaluate('k=>localStorage.getItem(k)',key)
    def change(key,value):
        page.evaluate('([k,v])=>localStorage.setItem(k,v)',[key,value])
    def save():
        page.evaluate("window.dispatchEvent(new Event('pagehide'))")
    def swap():
        click('soloCopies')
        with page.expect_navigation():
            click('restoreCopy')
    def upload(obj):
        page.set_input_files('#saveFileInput',dict(name='test.json',mimeType='application/json',
                             buffer=json.dumps(obj).encode()))
    page.goto(origin)
    assert data(primary) is None
    save()
    original=data(primary)
    assert original and data(copy)==original
    click('goCraft');click('makePlank');click('back');click('openMenu')
    made=json.loads(data(primary))
    assert made['inv']['8']==4 and made['coins']==26 and made['xp']==4
    assert data(copy)==original
    click('soloCopies')
    for w,h in [(320,640),(844,390),(390,820)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert page.eval_on_selector('#panel','e=>e.scrollWidth<=e.clientWidth+1')
    if shot:=os.getenv('SOLO_SCREENSHOT'):
        page.screenshot(path=shot)
    click('copyBack')
    swap()
    assert json.loads(data(primary))['coins']==25 and json.loads(data(copy))['coins']==26
    swap()
    assert json.loads(data(primary))['coins']==26 and json.loads(data(copy))['coins']==25
    print('PASS two save slots, two-way restore, inventory and narrow viewport')
    before=[data(primary),data(copy)]
    dialogs.clear()
    upload(dict(made,stats={'placed':'bad'}))
    page.wait_for_timeout(400)
    assert dialogs==['alert'] and before==[data(primary),data(copy)]
    with page.expect_navigation():
        upload(dict(made,coins=89))
    assert json.loads(data(primary))['coins']==89 and json.loads(data(copy))['coins']==26
    # Fail the second write, after the old world was promoted to the backup.
    before=[data(primary),data(copy)]
    page.evaluate('''() => {
        const set=Storage.prototype.setItem;
        Storage.prototype.setItem=function(k,v){
            if (k==='blokoria_save_v1') throw new DOMException('Full','QuotaExceededError');
            return set.call(this,k,v);
        };
    }''')
    dialogs.clear()
    upload(dict(made,coins=50))
    page.wait_for_timeout(400)
    assert dialogs==['confirm','alert'] and before==[data(primary),data(copy)],dialogs
    page.reload()
    change(primary,'broken')
    save()
    assert data(primary)=='broken'
    page.reload()
    assert 'Odzyskano' in page.inner_text('#soloStatus')
    save()
    assert json.loads(data(primary))['coins']==26
    future=json.dumps(dict(made,version=2))
    change(primary,future)
    page.reload();save()
    assert data(primary)==future and 'nowszej' in page.inner_text('#soloStatus')
    change(primary,'bad primary');change(copy,'bad copy')
    page.reload();save()
    assert [data(primary),data(copy)]==['bad primary','bad copy']
    print('PASS file replacement, corrupted primary, corrupted pair, newer format and stale window')
    change(primary,original);change(copy,original)
    page.reload()
    page.evaluate("""() => {
        const set=Storage.prototype.setItem;
        Storage.prototype.setItem=function(k,v){
            if (k.startsWith('blokoria_')) throw new DOMException('Full','QuotaExceededError');
            return set.call(this,k,v);
        };
    }""")
    save()
    assert data(primary)==original and data(copy)==original
    assert 'Nie zapisano' in page.inner_text('#soloStatus')
    assert page.locator('#campReturn').get_attribute('data-warning') is not None
    assert not data('blokoria_lab_guest_token_v1')
    page.reload()  # clear only the synthetic quota exception
    change(copy,future)
    page.reload();save()
    assert data(copy)==future and 'chroniona' in page.inner_text('#soloStatus')
    change(copy,original)
    away=dict(made,player=dict(made['player'],x=8.5,z=10.5))
    for keyboard in (True,False):
        change(primary,json.dumps(away))
        page.reload();click('startGame')
        if keyboard:
            page.keyboard.press('r')
        else:
            click('campReturn')
        home=json.loads(data(primary))
        assert home['player']['x']==home['player']['z']==20.5,home['player']
        for field in ('inv','hp','coins','xp','w'):
            assert home[field]==away[field],field
    print('PASS camp return by button and R, inventory intact, future checkpoint protected')
    click('openMenu');click('familyOptions')
    for el in ['#pin55','#repeat55']:
        page.eval_on_selector(el,"e=>e.value='4826'")
    click('familyApply')
    page.wait_for_function("()=>!!document.querySelector('#familyOptions')",polling=50)
    assert data('blokoria_family_solo_v1').startswith('pin.')
    page.reload()
    assert not page.is_visible('#goOnline') and not page.is_visible('#resetWorld')
    click('goOnline')
    assert not page.query_selector('#onlineNick')
    click('familyOptions')
    page.eval_on_selector('#pin55',"e=>e.value='1234'");click('familyApply')
    page.wait_for_function("()=>document.querySelector('#familyNote').innerText.includes('PIN')",polling=50)
    assert data('blokoria_family_solo_v1').startswith('pin.')
    page.reload();click('familyOptions')
    page.eval_on_selector('#pin55',"e=>e.value='4826'");click('familyApply')
    assert 'Odczekaj' in page.inner_text('#familyNote')
    page.wait_for_timeout(5100);click('familyApply')
    page.wait_for_function("()=>!!document.querySelector('#familyOptions')",polling=50)
    assert page.is_visible('#goOnline') and not data('blokoria_family_solo_v1')
    change('blokoria_family_solo_v1','1');page.reload();click('familyOptions')
    page.eval_on_selector('#adultAnswer',"e=>e.value='0'");click('familyApply')
    assert 'opiekunem' in page.inner_text('#familyNote')
    a,b=map(int,page.inner_text('#adultTask').split('×'))
    page.eval_on_selector('#adultAnswer','(e,v)=>e.value=v',str(a*b));click('familyApply')
    assert page.is_visible('#goOnline') and not data('blokoria_lab_guest_token_v1')
    print('PASS persistent family mode, online guard and adult unlock')
    page.reload()
    with page.expect_navigation():
        click('resetWorld')
    assert data(primary) is None and data(copy) is None
    assert not errors,errors
    print('PASS quota warning, no online credentials and intentional reset clears both slots')
    browser.close()
