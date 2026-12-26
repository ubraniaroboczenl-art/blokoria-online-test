import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const section = (start, end) => html.slice(html.indexOf(start), html.indexOf(end, html.indexOf(start)));
const player = {x:.5, y:1.5, z:6.5, pitch:0, yaw:0};
let wall = null, objects = [];
const none = () => null;
const env = {
  player, online:{active:true, heart:{unlocked:false}}, inSafeCamp:()=>true,
  inside:()=>true, at:(x,y,z)=>z===wall?1:0, raycastPeer:none, nearestEnemy:none,
  nearestPvpOpponent:none, lostTarget:none, nearbyTreasure:none, alliedPeer:none, isArena:none,
  dynamicGeometry(ray) {
    for(const [z,type,obj,x=0] of objects){
      const data = [x,1,z,0,0,0, x+1,1,z,0,0,0, x+.5,2,z,0,0,0];
      env.inspectMesh(ray,data,0,type,obj);
    }
  }
};
const code = ['NAME','ICON','creatureNames'].map(name=>section('const '+name+'=', '\n')).join('\n')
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
assert.equal(aim().mode,'info'); // identification must not extend mining reach
for(let id=1; id<=10; id++){
  env.online.active=false;
  env.at=(_x,_y,z)=>z===4?id:0;
  player.y=2.5;
  assert.doesNotMatch(aim().label,/undefined/);
  assert.equal(aim().mode,id===10?'chest':'mine');
}
console.log('PASS crosshair: line of sight, nearest mesh, world labels and mining reach');
