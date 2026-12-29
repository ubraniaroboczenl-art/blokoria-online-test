"""Local integration test of the embedded client. Optional LAB_OLD_HTML is an unmodified v80 client."""
from pathlib import Path
import os,json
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
 original=Path('index.html').read_text()
 def load(code,script):
  global html
  html=code.replace('let hadSave=recover();',script+';let hadSave=recover();')
  p.goto(origin)
  assert not errors,errors
 def shot(name):
  if os.getenv('LAB_SHOTS'):
   p.wait_for_timeout(200)
   p.screenshot(path=str(Path(os.getenv('LAB_SHOTS'))/(name+'.png')))
 if os.getenv('LAB_OLD_HTML'):
  load(Path(os.environ['LAB_OLD_HTML']).read_text(),'''window.old=()=>{
   put(2,12,3,9);xp=75;travel61(1);put(11,14,24,8);travel61(2);put(4,17,5,4);persist();
   return JSON.parse(localStorage.getItem(SAVE_KEY))}''')
  old=e('old()')
  assert old['contentVersion']==7
  p.add_init_script('if(!sessionStorage.init83){sessionStorage.init83="1";localStorage.setItem("blokoria_save_v1",'+json.dumps(json.dumps(old,separators=(',',':')))+')}')
 load(original,'''window.world={
  at,put,inside,render,readSolo,soloData,travel61,valid:()=>!!readSolo(soloData()),save:persist,
  where:()=>[area61(),player.x,player.z,xp,coins,openedChests.length,soloBlocked],
  set:()=>{xp=75;put(2,12,3,9);persist()},
  step:(x,z,yaw,count)=>{
   Object.assign(player,{x,z,yaw,pitch:-.12,y:surface(x,z)+1.62,vy:0,ground:true});
   pressed.KeyW=true;for(let i=0;i<count;i++)physics(.05);pressed.KeyW=false;
  },
  point:(k)=>{const [x,z]=sites83[area61()][k];let d=[14,11,15,12][k];
   Object.assign(player,{x:x+.5,z:z+d+.5,yaw:0,pitch:k===3?.07:.05,y:surface(x,z+d)+1.62,vy:0,ground:true});render()},
  test:()=>{
   const i=area61(),a=finds83[i],before=coins;
   for(const [x,z] of a)if(at(x,4,z)!==10)throw Error('missing chest '+i+' '+x+','+z);
   const [x,z]=a[0];openTreasureBlock(x,4,z);
   if(at(x,4,z)||coins<before+35)throw Error('reward');
   const [cx,cz]=sites83[i][2];
   for(let b=-10;b<=10;b++)if(!canWalk61(cx+.5,cz+b+.5,4))throw Error('tunnel '+i+' '+b);
   put(-35,14,74,i+1);put(77,14,-39,8);
   return persist()
  },
  check:()=>{const [x,z]=finds83[area61()][0];return at(x,4,z)===0&&at(-35,14,74)===area61()+1&&at(77,14,-39)===8},
  map:mapMenu,menu:()=>menu(false),book:()=>homePanel61('atlas'),
  metrics:()=>[meshes83.size,cells83.size,solidFaces,leafFaces,gl.getError(),soloData().length],
  rollback:()=>{const save=Storage.prototype.setItem;let n=0;Storage.prototype.setItem=function(k,v){
    if(k===SAVE_KEY&&++n===2)throw Error('full');return save.call(this,k,v)
   };try{travel61(4)}finally{Storage.prototype.setItem=save}},
  corrupt:()=>{let d=JSON.parse(soloData());d.journal61.wild83[0]['-1']=3;return readSolo(JSON.stringify(d))===null},
  online:()=>{online.active=true;return !inside(-1,4,0)&&!inside(40,4,0)&&inside(39,4,0)&&blocks.length===30400&&!persist()}
 }''')
 if os.getenv('LAB_OLD_HTML'):
  assert e('world.where()[0]===2&&world.at(4,17,5)===4&&world.valid()')
  e('world.travel61(1)')
  assert e('world.at(11,14,24)===8')
  e('world.travel61(0)')
  assert e('world.at(2,12,3)===9&&world.where()[3]===75')
  print('PASS real v7 migration across three cores')
 else:e('world.set()')
 assert e('world.inside(-40,1,-40)&&world.inside(79,1,79)&&!world.inside(80,1,79)&&!world.inside(1,1,-41)')
 e('world.step(38.5,20.5,Math.PI/2,36)')
 assert e('world.where()[1]')>41,e('world.where()')
 e('world.step(-36.5,20.5,-Math.PI/2,45);world.render();world.save()')
 assert -39.4<=e('world.where()[1]')<-39
 p.reload()
 assert e('world.where()[1]')<-39
 print('PASS seamless crossing, edge clamp and negative coordinates after reload')
 for i in [0,1,2,3,4,5]:
  e('world.book()')
  assert p.locator('[data-land]').count()==6
  e(f'document.querySelector("#visit61-{i}").click()')
  assert e('world.where()[0]')==i,e('world.where()')
  e('world.render()')
  if i>=3:shot('spawn'+str(i))
  e('world.map()')
  assert p.locator('.sites83 div').count()==4
  assert e('document.querySelector("#panel").scrollWidth<=document.querySelector("#panel").clientWidth+1')
  if i==0:shot('map')
  e('document.querySelector("#mapBack").click()')
  if i==0:
   for j in range(4):
    e(f'world.point({j})')
    shot('site'+str(j))
  assert e('world.test() && world.check() && world.valid()')
  m=e('world.metrics()')
  assert m[0]<=81 and m[2]>500 and m[4]==0,m
  print('PASS',i,'meshes, tiles, solids, leaves, GL error, save size',m)
 p.reload()
 for i in range(6):
  e(f'world.travel61({i})')
  assert e('world.check()&&world.valid()'),i
 prior=e('world.where()')
 e('world.rollback()')
 assert e('world.where()')==prior and e('world.check()&&world.corrupt()')
 for lang,word in [('nl','Waterval'),('en','Waterfall'),('pl','Wodospad')]:
  e(f'''world.menu();document.querySelector('[data-lang55="{lang}"]').click();world.map()''')
  assert word in p.locator('.sites83').inner_text()
 assert e('world.online()')
 assert not errors,errors
 print('PASS all edits, chests, failed travel, malformed save, PL/EN/NL and isolated online grid')
 b.close()
