import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html=readFileSync('index.html','utf8');
const env={
  gl:{createBuffer:()=>({})},performance:{now:()=>0},document:{hidden:false},
  running:true,journeyPaused:false,smoothGraphics:false,STARTSEED:121,
  player:{x:0,y:2,z:5,yaw:0,pitch:.1},inside:x=>x>=0,idx:x=>x,
  at:(x,y,z)=>y<1?1:0,matchMedia:()=>({matches:false,addEventListener(){}})
};
const helpers=['const COLORS=', 'const FACES=', 'function drawCube(', 'function rnd(', 'const PICKUP_DELAY=']
  .map(prefix=>html.split('\n').find(s=>s.startsWith(prefix))).join('\n');
const fx=runInNewContext(helpers+'\nlet '+html.slice(html.indexOf('blockFx=(()=>{'),html.indexOf('function updateResolution()'))+
  '\n;({ ...blockFx, mine:(x,gain=true)=>blockFx.add(x,1,1,1,false,gain,PICKUP_DELAY) })',env);
function frame(t,chips,stars,build=false){
  const v=[],light=[];
  fx.draw(v,light,t);
  assert.equal(v.length,6*(chips*24+(build&&t<360?36:0)));
  assert.equal(light.length,6*(stars*48+(build?144:0)));
  assert.ok(v.every(Number.isFinite)&&light.every(Number.isFinite));
  return v;
}
fx.mine(1);
frame(100,11,0);
frame(130,11,0);
const flying=frame(300,11,7);
assert.deepEqual(frame(300,11,7),flying);
frame(679,11,0);
frame(680,0,0);
fx.mine(1,false);
frame(320,11,0);
fx.add(1,1,1,4,true,false,0);
frame(200,0,4,true);
frame(400,0,4,true);
frame(460,0,0);
for(let i=1;i<=30;i++)fx.mine(i);
frame(240,44,28);
fx.clear();
env.smoothGraphics=true;
for(let i=1;i<=30;i++)fx.mine(i);
frame(240,10,6);
fx.clear();
fx.mine(-1);
env.document.hidden=true;
fx.mine(1);
env.document.hidden=false;
env.journeyPaused=true;
fx.mine(2);
env.journeyPaused=false;
env.running=false;
fx.mine(3);
frame(240,0,0);
console.log('PASS block fragments, pickup timing, replacement, limits, expiry and paused pages');
