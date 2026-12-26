import assert from 'node:assert/strict';
import adventure from './adventure.js';
import protection from './block-protection.js';
import generator from './world-generator.js';
const {createWorld,index}=generator;

const send=()=>{};
const room={world:createWorld(),members:new Set()};
function join(pid){
 const ws={pid,room,maneClient:true,state:{x:20.5,y:3.62,z:20.5,yaw:0}};
 room.members.add(ws);
 adventure.onEnter(ws,room,send);
 return ws;
}
const a=join(1),b=join(2),c=join(3),d=join(4);
const lion=()=>adventure.ensure(room).monsters.find(e=>e.kind==='mane');
assert.equal(lion(),undefined);
assert.equal(protection.decode({maneWon:true}).maneWon,false);
room.heartAwake=true;
const e=lion();
for(const p of room.members){
 adventure.handle(p,{type:'adv_portal',where:'dolina'},send,send);
 const {x,z}=p.state;
 p.state.yaw=Math.atan2(e.x-x,z-e.z);
}
assert.equal(new Set([...room.members].map(p=>p.state.x)).size,4);
function strike(p=a){
 p.profile.lastAttack=0;
 adventure.handle(p,{type:'adv_mob_attack',id:'mane',power:999},send);
}
function guard(p,roar){
 adventure.handle(p,{type:'adv_mane_guard',roar},send);
}
const before=JSON.stringify(a.profile.progress);
strike();strike(b);strike(c);
assert.equal(e.hp,6);
assert(e.roar>Date.now());
const first=e.roar;
strike(d);
assert.equal(e.hp,6);
guard(b,first-1);
a.state.yaw=Math.PI;
guard(a,first);
a.state.yaw=0;
const wall=index(17,2,35);
const floor=room.world[wall];
room.world[wall]=2;
guard(a,first);
room.world[wall]=floor;
assert.equal(e.roar,first);
e.roar=Date.now()-1;
guard(a,e.roar);
assert.equal(e.hp,8);
assert.equal(e.roar,0);
adventure.tick(room,500,send);
assert.equal(e.hp,8);
strike(d);strike();strike();
guard(c,e.roar);
assert.equal(e.roar,0);
assert.equal(e.hp,5);
strike();strike();strike();
e.roar=Date.now()-1;
adventure.tick(room,500,send);
assert.equal(e.hp,4);
assert(!protection.encode(room).maneWon);
assert.equal(JSON.stringify(a.profile.progress),before);
for(const p of room.members){room.members.delete(p);adventure.onLeave(p,room,send)}
assert.equal(lion().hp,9);
assert(!lion().roar);
console.log('PASS Mane: four landing spots, blocked and timed-out shields, one heal, empty-room reset, no spending');
