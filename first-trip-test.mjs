import assert from 'node:assert/strict';
import adventure from './adventure.js';
import world from './world-generator.js';
import combat from './combat-geometry.js';
import economy from './online-economy.js';
import equipment from './equipment.js';
import protection from './block-protection.js';
import limits from './reward-limits.js';
import trip from './first-trip.js';

const room={world:world.createWorld(),members:new Set(),blockMarks:new Map(),plots:{}};
const ws={room,pid:'one',nick:'Iskra',state:{x:20.5,y:5.62,z:20.5,yaw:0}};
room.members.add(ws);
const p=economy.freshProgress();
const send=()=>{};
adventure.onEnter(ws,room,send,p);
const day=86400000;
const hint=()=>trip.campSurfaces(ws,day);
const before=structuredClone(p);
const points=hint();
assert.ok(points.length>=8);
assert.deepEqual(before,p);
const key=([x,y,z])=>world.index(x,y,z);
const [used,built,occupied,chest]=points;
limits.claimCell(p,'mined',key(used),day);
protection.placed(room,key(built),ws);
room.members.add({state:{x:occupied[0]+.5,z:occupied[2]+.5}});
room.world[key(chest)]=10;
const after=hint().map(key);
for(const point of [used,built,occupied,chest])assert.ok(!after.includes(key(point)));
assert.ok(trip.campSurfaces(ws,2*day).map(key).includes(key(used)));
assert.equal(p.rewards.day,1);
room.members.clear();
room.members.add(ws);
for (let i=0;i<8;i++){
  const block=hint().find(c=>c[3]===1);
  assert.ok(block);
  assert.ok(limits.claimCell(p,'mined',key(block),day));
  room.world[key(block)]=0;
  economy.mined(ws.profile,block[3]);
}
assert.deepEqual(hint(),[]);
assert.deepEqual([p.coins,p.xp,p.expedition.left],[63,52,92]);
const quote=equipment.view(p).next.blade;
assert.equal(equipment.upgrade(p,quote),null);
assert.ok(equipment.upgrade(p,quote));
assert.deepEqual([p.coins,p.inv[3],p.inv[4]],[23,2,5]);

// Follow the same compass route on the mined world and check the first fight.
// No movement or profile data is sent to any external server.
const zone=q=>!adventure.inArena(q);
let ready;
for(let i=0;i<40;i++){
  const step=combat.approach(room.world,ws.state,room.adventure.monsters,
      {canEnter:zone,canFight:q=>zone(q)&&!adventure.inCamp(q)});
  assert.ok(step);
  if(step.ready){ready=step.mob;break}
  assert.ok(combat.canWalk(room.world,ws.state,step.waypoint,zone));
  const {x,z}=step.waypoint;
  Object.assign(ws.state,{x,z,y:combat.surface(room.world,x,z)+1.62});
}
assert.equal(ready?.kind,'goblin');
ws.state.yaw=Math.atan2(ready.x-ws.state.x,ws.state.z-ready.z);
for(const remaining of [1,0]){
  ws.profile.lastAttack=0;
  adventure.handle(ws,{type:'adv_mob_attack',id:ready.id},send);
  assert.equal(ready.hp,remaining);
}
assert.deepEqual([p.coins,p.xp,p.expedition.left,p.stats.defeated],[35,61,87,1]);
// A late repeated tap after the cooldown must not repay the same defeat.
const settled=structuredClone(p);
ws.profile.lastAttack=0;
adventure.handle(ws,{type:'adv_mob_attack',id:ready.id},send);
assert.deepEqual(p,settled);
assert.equal(ready.hp,0);
assert.deepEqual(economy.sanitizeProgress(p),p);
console.log('PASS camp exclusions, no double spending, route to goblin, two hits and first reward');
