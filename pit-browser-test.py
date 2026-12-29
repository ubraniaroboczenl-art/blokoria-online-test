"""Headless pit escape tests. PIT_HTML may point to a packaged client."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
origin='https://atlas.test/'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 p=b.new_page(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True,service_workers='block')
 p.set_default_timeout(12000)
 errors=[]
 p.on('pageerror',lambda ex:(errors.append(str(ex)),print('PAGE ERROR',str(ex)[:180])))
 p.add_init_script('const raf=requestAnimationFrame;window.requestAnimationFrame=f=>f.name==="frame"?1:raf(f)')
 def route(r):
  name=r.request.url.split('/')[-1]
  if not name:r.fulfill(body=html,content_type='text/html; charset=utf-8')
  elif name in ['combat-geometry.js','sound-bank.js']:r.fulfill(path=Path(name),content_type='application/javascript')
  else:r.abort()
 p.route('**/*',route)
 e=p.evaluate
 html=Path(os.environ.get('PIT_HTML','index.html')).read_text().replace('let hadSave=recover();','''window.pit={
  stand(x,z){Object.assign(player,{x:x+.5,z:z+.5,y:surface(x,z)+1.62,ground:true,vy:0,yaw:0,pitch:-1.34})},
  dig(){player.pitch=-1.34;player.yaw=0;mine();this.wait();return this.state()},
  state:()=>[player.x,player.y,player.z,player.ground,stats.mined,player.pitch,view()[5],running,area61()],
  wait(){for(let i=0;i<24;i++)physics(.05)},
  steps(n){for(let i=0;i<n;i++)physics(.05)},surface,at,put,travel61,save:persist,
  water(){let v=[];water83(v,()=>true);return v.length},exit:pitExit84,items:()=>JSON.stringify([inv,stats,xp,coins]),close,online
 };let hadSave=recover();''')
 p.goto(origin)
 e('document.querySelector("#startGame").click()')
 assert e('pit.stand(20,20);pit.state()')[1]==5.62
 assert e('pit.dig();pit.exit()') is None
 p.keyboard.press('Space')
 assert not e('pit.state()[3]')
 e('pit.wait()')
 assert e('pit.dig();pit.dig()')[:5]==[20.5,2.62,20.5,True,3]
 assert 'SKOK' in p.locator('#toast').text_content()
 before=e('pit.items()')
 p.keyboard.down('w')
 p.keyboard.press('Space')
 p.keyboard.up('w')
 result=e('pit.wait();pit.state()')
 assert result[:5]==[20.5,5.62,19.5,True,3] and result[6]>.95,result
 assert e('pit.items()')==before and e('pit.surface(20,20)')==1
 print('PASS normal jump, digging three blocks, keyboard climb, camera and inventory')
 p.reload()
 e('document.querySelector("#startGame").click()')
 assert e('pit.state()')[:3]==result[:3] and e('pit.items()')==before
 e('pit.stand(20,20)')
 p.locator('#campReturn').tap()
 assert e('pit.state()[1]')==5.62 and e('pit.surface(20,20)')==1
 e('pit.stand(20,20);pit.put(20,5,20,3)')
 assert e('pit.exit()') is None
 e('pit.put(20,5,20,0);pit.online.active=true')
 assert e('pit.exit()') is None
 e('pit.online.active=false')
 assert e('pit.exit()') is not None
 print('PASS resume, safe camp, roof and online exclusions')
 # Wider hole next to the waterfall. Use a real touch on the jump button.
 e('pit.stand(-12,19);pit.dig();pit.dig();pit.dig()')
 assert e('pit.state()[1]')==2.62
 e('for(let y=1;y<4;y++)pit.put(-12,y,18,0)')
 assert e('pit.exit()') is not None
 p.locator('#jump').tap()
 assert e('pit.state()[1]')>=4.62
 e('pit.stand(-21,15)')
 vertices=e('pit.water()')
 assert vertices>0
 assert e('pit.dig()[1]')==2.62
 assert e('pit.water()')<vertices and e('pit.exit()') is None
 p.keyboard.down('w')
 e('pit.steps(5)')
 p.keyboard.up('w')
 assert e('pit.state()[1]')==3.62
 print('PASS touch escape on shore and walk from shallow lake bed without floating water')
 e('pit.save();let d=JSON.parse(localStorage.blokoria_save_v1);d.player.pitch=Math.PI;localStorage.blokoria_save_v1=JSON.stringify(d)')
 p.reload()
 assert e('pit.state()[5]')==1.34 and e('pit.state()[6]')>0
 assert not errors,errors
 print('PASS invalid saved camera angle corrected')
 b.close()
