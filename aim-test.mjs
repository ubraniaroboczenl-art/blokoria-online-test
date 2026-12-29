import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const section = (start, end) => html.slice(html.indexOf(start), html.indexOf(end, html.indexOf(start)));
const player = {x:.5, y:1.5, z:6.5, pitch:0, yaw:0};
let wall = null, objects = [];
const none = () => null;
const env = {
  window:{BlokoriaCombat:{canOpen:()=>true}}, blocks:[], chestReason90:()=>'',
  player, journal61:{area:0}, online:{active:true, heart:{unlocked:false}}, inSafeCamp:()=>true,
  inside:()=>true, at:(x,y,z)=>z===wall?1:0, raycastPeer:none, nearestEnemy:none,
  nearestPvpOpponent:none, lostTarget:none, nearbyTreasure:none, alliedPeer:none, isArena:none,
  dynamicGeometry(ray) {
    for(const [z,type,obj,x=0] of objects){
      const data = [x,1,z,0,0,0, x+1,1,z,0,0,0, x+.5,2,z,0,0,0];
      env.inspectMesh(ray,data,0,type,obj);
    }
  }
};
const code = ['NAME','ICON','creatureNames','area61','plot61','protected61'].map(name=>section('const '+name+'=', '\n')).join('\n')
  + '\n' + section('function raycast(distance=6)', 'function nearbyTreasure(')
  + section('function sightRay(distance)', 'function showAim(');
runInNewContext(code, env);
const aim = () => env.inspectWorld(false);
objects = [[3,'heart']];
wall=1;
assert.equal(aim().mode,'heart');
env.online.heart.unlocked=true;
assert.match(aim().label,/Portal/);
wall=4;
assert.match(aim().label,/Trawa/);
assert.equal(aim().h.t,1.5);
assert.equal(aim().h.prev.z,5);
wall=null;
objects.push([5,'rabbit'],[4,'pet','fox'],[5.5,'heart',null,2]);
assert.match(aim().label,/Królik/);
objects.reverse();
assert.match(aim().label,/Królik/);
for (const [type,obj,expected] of [
  ['pet','wolf',/Wilk/],['decoration','Złoty kryształ',/Złoty kryształ/],
  ['peer',{nick:'Iskra'},/Gracz · Iskra/],['mob',{kind:'mane'},/Kryształogrzyw/]
]) {
  objects = [[4,type,obj]];
  assert.match(aim().label, expected);
  assert.equal(aim().mode,'info');
}
objects = [[7,'heart'],[2,'heart',null,2]];
assert.equal(aim().mode,'mine');
assert.equal(aim().h,null);
wall=-5;
assert.equal(aim().mode,'mine');
assert.equal(aim().h,null); // identification must not extend mining reach
assert.match(aim().mineHint,/Za daleko/);
wall=4;
player.y=.5;
assert.equal(aim().mode,'mine');
assert.equal(aim().h,null);
assert.match(aim().mineHint,/Niezniszczalne podłoże/);
player.y=1.5;
assert.equal(aim().mineHint,undefined);
assert.equal(aim().h.y,1);
for(let id=1; id<=10; id++){
  env.online.active=false;
  env.at=(_x,_y,z)=>z===4?id:0;
  player.y=2.5;
  assert.doesNotMatch(aim().label,/undefined/);
  assert.equal(aim().mode,id===10?'chest':'mine');
}
console.log('PASS crosshair: line of sight, nearest mesh, world labels and mining reach');

// A tap frames the indicated goblin briefly, without issuing a swing. Check
// the actual generated triangles from different directions and heights.
const guide={mode:'on',aimId:'mob1',next:1},compass={hidden:false,setPointerCapture(){},classList:{add(){},remove(){}}};
const finger={button:0,pointerId:5};
const goblin={x:20,z:20,hp:3,id:'mob1',kind:'goblin'};
let clear=true;
const scene={
  player,guide,compass,innerWidth:390,innerHeight:844,performance:{now:()=>100},lookPointer:null,radarOpen:false,adventure:{monsters:[goblin]},gameTime:3,
  inSafeCamp:()=>false,isArena:()=>false,huntOpen:()=>true,
  visibleEnemy:()=>clear,surface:()=>4,clamp:(x,a,b)=>Math.max(a,Math.min(x,b)),
  reconnect:{locked:false},document:{hidden:false},running:true,checking:false
};
runInNewContext(section('let pressedMob=', 'function drawGuide(')+
  section('function drawForestGoblin(', 'function dynamicGeometry('),scene);
for(const [x,z,height] of [[1,0,1.62],[-1,0,1.62],[0,-3,1.62],[0,2,2.62],[1,1,.62]]){
  Object.assign(player,{x:20+x,y:4+height,z:20+z,yaw:0,pitch:0});
  compass.onpointerdown(finger);
  compass.onpointerup(finger);
  compass.onclick({detail:1});
  assert.equal(player.yaw,Math.atan2(-x||0,z));
  const vertices=[];
  scene.drawForestGoblin(vertices,goblin);
  assert(vertices.every(Number.isFinite));
  const ray=env.sightRay(6);
  env.inspectMesh(ray,vertices,0,'mob',goblin);
  assert.equal(ray.hit?.obj,goblin);
}
function rejectTurn(){
  player.yaw=.17;player.pitch=.31;
  compass.onpointerup(finger);
  compass.onclick({detail:1});
  assert.deepEqual([player.yaw,player.pitch],[.17,.31]);
}
clear=false;
rejectTurn();
clear=true;
compass.onpointercancel(finger);
rejectTurn();
compass.onpointerdown(finger);
goblin.hp=0;
rejectTurn();
goblin.hp=3;
scene.reconnect.locked=true;
rejectTurn();
scene.reconnect.locked=false;
guide.aimId=goblin.id='mob2';
rejectTurn();
console.log('PASS touch compass, goblin mesh, obstacle, cancelled tap, lost connection and changed target');

// A slow frame may cross the threshold in a single step.
function press(){
 scene.cancelFocus();
 player.yaw=.12;player.pitch=.34;
 compass.onpointerdown(finger);
 scene.updateFocus(379);
 assert.equal(player.yaw,.12);
 scene.updateFocus(600);
 assert.notEqual(player.yaw,.12);
}
press();
goblin.x+=.25;
scene.updateFocus(710);
assert.equal(player.yaw,Math.atan2(goblin.x-player.x,player.z-goblin.z));
compass.onpointerup(finger);
goblin.x-=.25;
rejectTurn();
for(const [stop,restore] of [
 [()=>clear=false,()=>clear=true],
 [()=>scene.innerWidth=920,()=>scene.innerWidth=390],
 [()=>scene.document.hidden=true,()=>scene.document.hidden=false],
 [()=>scene.radarOpen=true,()=>scene.radarOpen=false],
 [()=>scene.reconnect.locked=true,()=>scene.reconnect.locked=false],
 [()=>goblin.hp=0,()=>goblin.hp=3],
 [()=>guide.aimId='mob3',()=>guide.aimId=goblin.id],
 [()=>compass.onpointercancel(finger),()=>{}],
 [()=>compass.onlostpointercapture(finger),()=>{}]
]){
 press();stop();
 player.yaw=.22;
 scene.updateFocus(850);restore();
 scene.updateFocus(1050);
 assert.equal(player.yaw,.22);
 rejectTurn();
}
console.log('PASS held compass: delayed frame, moving monster, release, loss of sight, cancellation and no retarget');

// A tap follows only the chosen monster, for at most 1150 ms.
scene.cancelFocus();
compass.onpointerdown(finger);
compass.onpointerup(finger);
goblin.x+=.6;
scene.updateFocus(1200);
assert.equal(player.yaw,Math.atan2(goblin.x-player.x,player.z-goblin.z));
const lastAngle=player.yaw;
goblin.x+=.5;
scene.updateFocus(1250);
assert.equal(player.yaw,lastAngle);
for(const [stop,restore] of [
 [()=>clear=false,()=>clear=true],
 [()=>scene.cancelFocus(),()=>{}],
 [()=>scene.innerWidth=920,()=>scene.innerWidth=390],
 [()=>guide.aimId='mob3',()=>guide.aimId=goblin.id],
 [()=>scene.document.hidden=true,()=>scene.document.hidden=false],
 [()=>goblin.hp=0,()=>goblin.hp=3]
]){
 compass.onpointerdown(finger);
 compass.onpointerup(finger);
 stop();player.yaw=.11;scene.updateFocus(180);
 restore();scene.updateFocus(320);
 assert.equal(player.yaw,.11);
}
console.log('PASS short compass lock, expiry, camera override, stale target and interruption');
