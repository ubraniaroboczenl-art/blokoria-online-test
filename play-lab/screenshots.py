"""Real LAB gameplay only. Local, fresh profile, no account or invitation codes."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect

out = Path('play-shots')
out.mkdir(exist_ok=True)
root = Path.cwd()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ['CHROMIUM'],
                                 args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page(viewport={'width': 960, 'height': 540}, device_scale_factor=2,
                            has_touch=True, is_mobile=True, service_workers='block')
    page.route('**/*', lambda r: r.abort())
    base = 'https://shots.test/'
    for f in ('index.html', 'sound-bank.js', 'combat-geometry.js'):
        page.route(base+f, lambda r: r.fulfill(path=root/r.request.url.split('/')[-1]))
    page.goto(base+'index.html')
    page.tap('#startGame')
    expect(page.locator('#campReturn')).to_be_visible()
    page.wait_for_timeout(2800)
    def shot(name):
        page.wait_for_timeout(650)
        page.screenshot(path=out/(name+'.png'))
    shot('01-oboz')
    page.tap('#openMenu')
    page.tap('#goCraft')
    expect(page.locator('#makePlank')).to_be_visible()
    shot('02-warsztat')
    page.tap('#back')
    page.tap('#openMenu')
    page.tap('#goMap')
    shot('03-osada')
    page.reload()
    page.tap('#sparkStart')
    expect(page.locator('#sparkCard')).to_be_visible()
    shot('04-wyspa')
    browser.close()
