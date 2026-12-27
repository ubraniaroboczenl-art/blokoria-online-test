"""Public LAB notice and local Android text, without real accounts or keys."""
import os
import socket
import subprocess
import tempfile
import time
from pathlib import Path
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect


def check(origin, assets):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                                     args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
        context = browser.new_context(viewport={'width': 390, 'height': 844},
                                      has_touch=True, is_mobile=True, service_workers='block')
        errors, sockets = [], []
        def watch(page):
            page.on('websocket', lambda ws: sockets.append(ws.url))
            page.on('pageerror', lambda e: errors.append(str(e)))
        context.on('page', watch)
        context.set_default_timeout(15000)
        page = context.new_page()
        page.goto(origin)
        page.tap('#goOnline')
        page.fill('#onlineNick', 'GraczLAB')
        page.fill('#onlineCode', 'A123BC')
        page.tap('#dataSummary')
        with context.expect_page() as tab:
            page.tap('#privacyPage')
        info = tab.value
        info.wait_for_url(origin + '/prywatnosc.html')
        expect(info.locator('h1')).to_have_text('Prywatność i dane gracza')
        assert info.evaluate('!window.opener && !document.referrer')
        text = info.locator('section').all_inner_texts()
        assert len(text) == 6
        for width in [320, 390, 844, 1280]:
            info.set_viewport_size({'width': width, 'height': 780})
            assert info.evaluate('document.documentElement.scrollWidth <= innerWidth')
            if width == 390 and os.getenv('LAB_SCREENSHOT'):
                info.screenshot(path=os.environ['LAB_SCREENSHOT'], full_page=True)
        info.tap('.action')
        info.wait_for_url(origin + '/usun-postac.html')
        expect(info.locator('#check')).to_be_disabled()
        assert info.input_value('#secret') == ''
        info.tap('a[href="/prywatnosc.html"]')
        info.wait_for_url(origin + '/prywatnosc.html')
        info.close()
        expect(page.locator('#onlineNick')).to_have_value('GraczLAB')
        expect(page.locator('#onlineCode')).to_have_value('A123BC')
        with context.expect_page() as tab:
            page.tap('#erasePage')
        form = tab.value
        form.wait_for_url(origin + '/usun-postac.html')
        assert form.evaluate('!window.opener && !document.referrer')
        form.close()
        assert page.evaluate('!localStorage.blokoria_lab_guest_token_v1')
        print('PASS web links, empty deletion form, no referrer, nickname and room preserved')
        page.close()
        mobile = context.new_page()
        mobile.route(origin+'/', lambda r: r.fulfill(body=(assets/'index.html').read_bytes(),
                                                      content_type='text/html; charset=utf-8'))
        mobile.goto(origin)
        context.set_offline(True)
        mobile.tap('#dataSummary')
        mobile.tap('#privacyPage')
        expect(mobile.locator('#offlinePrivacy')).to_have_attribute('open', '')
        assert mobile.locator('#offlinePrivacy section').all_inner_texts() == text
        assert mobile.locator('#erasePage').evaluate('el=>el.href') == origin + '/usun-postac.html'
        for width in [320, 390, 844]:
            mobile.set_viewport_size({'width': width, 'height': 760})
            assert mobile.locator('#panel').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        assert mobile.evaluate('!localStorage.blokoria_lab_guest_token_v1')
        # Synthetic codes stay on this page. Simulate the timer and the
        # background event without waiting or connecting to a real room.
        context.set_offline(False)
        secret=context.new_page()
        fake="""window.secretScene=kind=>{
          online.active=true;online.code='ABC123';
          online.socket={readyState:1,send:packet=>window.sent=JSON.parse(packet)};
          if(kind==='key')showRescueKey('ABCD-0123-4567-89AB-CDEF-0123-4567-89AB');
          else showDeviceCode('ABCD-0123-4567-89AB-CDEF');
        };
        window.exitSecret=()=>open('<p>OK</p>');
        """
        client=Path('index.html').read_text().replace('let hadSave=recover();',fake+'let hadSave=recover();')
        secret.route(origin+'/',lambda r:r.fulfill(body=client,content_type='text/html; charset=utf-8'))
        secret.add_init_script("""window.requestAnimationFrame=()=>1;window.setInterval=()=>1;
          const original=setTimeout;
          window.setTimeout=(fn,ms,...a)=>ms===30000?(window.hideTimer=fn,1):original(fn,ms,...a);
          Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.copied=text}});
        """)
        secret.goto(origin)
        secret.tap('#goOnline')
        assert secret.get_attribute('#deviceLinkCode','type')=='password'
        secret.set_viewport_size(dict(width=320,height=568))
        for kind,action in [('key','#activateRescue'),('code','#copyDeviceCode')]:
            secret.evaluate('k=>secretScene(k)',kind)
            assert secret.is_disabled(action) and 'ABCD' not in secret.locator('#panel').inner_html()
            secret.tap('#toggleSecret')
            assert 'ABCD' in secret.inner_text('#panel') and secret.is_enabled(action)
            assert secret.locator('#panel').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            secret.evaluate('window.hideTimer()')
            assert 'ABCD' not in secret.inner_text('#panel')
            secret.tap('#toggleSecret')
            secret.evaluate("window.dispatchEvent(new Event('pagehide'))")
            assert 'ABCD' not in secret.inner_text('#panel')
            secret.tap('#toggleSecret')
            secret.tap(action)
            assert 'ABCD' not in secret.inner_text('#panel')
            if kind=='code':
                assert secret.evaluate('window.copied')=='ABCD-0123-4567-89AB-CDEF'
                assert secret.is_disabled(action)
            else:
                assert secret.evaluate('window.sent.type')=='recovery_activate'
                assert secret.evaluate('window.sent.code')=='ABCD-0123-4567-89AB-CDEF-0123-4567-89AB'
            secret.evaluate('exitSecret()')
            assert secret.locator('#toggleSecret').count()==0
            assert secret.evaluate("![localStorage,sessionStorage].some(s=>JSON.stringify(s).includes('0123-4567'))")
        print('PASS synthetic transfer code, recovery key, timeout, backgrounding and activation')
        assert not errors and not sockets, (errors, sockets)
        print('PASS matching Android notice offline, no identifier or socket, mobile widths')
        browser.close()


with tempfile.TemporaryDirectory() as work:
    folder = Path(work)
    subprocess.run(['python3', 'android-lab/prepare.py', work], check=True)
    env = {k:v for k,v in os.environ.items() if not k.startswith('BLOKORIA_') and k!='DATABASE_URL'}
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    origin = 'http://127.0.0.1:' + str(port)
    server = subprocess.Popen(['node', 'server.js'], env=dict(env, PORT=str(port), HOST='127.0.0.1'))
    try:
        for _ in range(60):
            try:
                with urlopen(origin+'/health', timeout=1) as response:
                    if response.status == 200 and server.poll() is None:
                        break
            except OSError:
                time.sleep(.1)
        else:
            raise RuntimeError('No local server')
        for path in ['/prywatnosc.html', '/usun-postac.html']:
            with urlopen(origin+path) as response:
                assert response.headers['Referrer-Policy'] == 'no-referrer'
                assert "frame-ancestors 'none'" in response.headers['Content-Security-Policy']
                if path == '/usun-postac.html':
                    assert response.headers['Cache-Control'] == 'no-store'
        check(origin, folder/'assets')
    finally:
        server.terminate()
        server.wait(timeout=12)
