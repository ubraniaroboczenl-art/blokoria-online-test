"""Verify the entry-menu and gameplay fullscreen buttons on a mobile browser."""
import os
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

with tempfile.TemporaryDirectory() as directory:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port=sock.getsockname()[1]
    origin=f'http://127.0.0.1:{port}/'
    env=dict(os.environ,PORT=str(port),BLOKORIA_DATA_DIR=directory,
             BLOKORIA_DATABASE_URL='',BLOKORIA_REGISTRY_URL='')
    server=subprocess.Popen(['node','server.js'],env=env)
    try:
        for i in range(80):
            if server.poll() is not None:
                raise RuntimeError('Local server exited')
            try:
                with urlopen(origin+'health',timeout=2) as response:
                    if response.status==200:
                        break
            except OSError:
                time.sleep(.1)
        else:
            raise TimeoutError('Local server unavailable')
        with sync_playwright() as pw:
            browser=pw.chromium.launch(
                executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),
                args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
            android=browser.new_context(
                viewport={'width':390,'height':844},is_mobile=True,
                has_touch=True,service_workers='block')
            page=android.new_page()
            errors=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.goto(origin)
            expect(page.locator('#quickFullscreenMenu')).to_be_visible()
            page.tap('#quickFullscreenMenu')
            page.wait_for_function('!!document.fullscreenElement',timeout=8000)
            expect(page.locator('#quickFullscreenMenu')).to_contain_text('Wyłącz')
            page.tap('#startGame')
            expect(page.locator('#quickFullscreenHud')).to_be_visible()
            page.tap('#quickFullscreenHud')
            page.wait_for_function('!document.fullscreenElement',timeout=8000)
            page.tap('#openMenu')
            expect(page.locator('#quickFullscreenMenu')).to_contain_text('Pełny ekran')
            assert not errors,errors
            android.close()
            iphone=browser.new_context(viewport={'width':390,'height':844},
                is_mobile=True,has_touch=True,service_workers='block',
                user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1')
            iphone.add_init_script("""
                Object.defineProperty(document,'fullscreenEnabled',{get:()=>false,configurable:true});
                Object.defineProperty(document,'webkitFullscreenEnabled',{get:()=>false,configurable:true});
            """)
            page=iphone.new_page()
            page.goto(origin)
            page.tap('#quickFullscreenMenu')
            expect(page.locator('#quickFullscreenHint')).to_contain_text('Dodaj do ekranu')
            assert not page.evaluate('!!document.fullscreenElement')
            iphone.close()
            browser.close()
            print('PASS mobile full-screen enter, exit, HUD shortcut and iPhone guidance')
    finally:
        server.terminate()
        server.wait(timeout=12)
