import assert from 'node:assert/strict';
import heart from './heart.js';
import protection from './block-protection.js';
import adventure from './adventure.js';
import terrain from './world-generator.js';
const room={members:new Set(),world:terrain.createWorld()};
const make=(ch,enabled=true)=>{
 const p={guestKey:ch.repeat(64),state:{x:20,z:20},room,profile:{},heartClient:enabled,events:[]};
 room.members.add(p);
 return p;
};
const a=make('a'),b=make('b'),legacy=make('c',false);
let now=10000;
const send=(p,event)=>p.events.push(event);
const start=()=>heart.act(a,{type:'heart_start'},send,now);
const portal=()=>adventure.handle(a,{type:'adv_portal',where:'dolina'},send,()=>{});
const hit=(p,beat,rune)=>heart.act(p,{type:'heart_hit',beat,rune},send,now);
portal();
assert.equal(a.events.at(-1).type,'notice');
a.state.x=31;
start();
assert.equal(room.defense,undefined);
a.state.x=20;
start();
const first=heart.state(room,now);
start();
assert.equal(first.beat,heart.state(room,now).beat);
hit(a,first.beat,first.rune);
assert.equal(room.defense.light,0);
now+=800;
hit(a,first.beat,(first.rune+1)%3);
assert.equal(a.events.at(-1).type,'heart_miss');
hit(a,first.beat,first.rune);
hit(b,'fake',first.rune);
assert.equal(room.defense.light,0);
for(let i=0;i<3;i++){
 now=room.defense.deadline;
 const h=heart.state(room,now);
 hit(a,h.beat,h.rune);
}
assert.equal(heart.state(room,now).phase,'lost');
assert(!room.heartAwake);
for(const coop of [true,false]){
 start();
 for(let i=0;i<9;i++){
  const h=heart.state(room,now);
  assert.equal(h.light,i);
  now=room.defense.opens;
  const p=coop&&i%2?b:a;
  assert.equal(hit(p,h.beat,h.rune),i===8);
  hit(p===a?b:a,h.beat,h.rune);
  assert.equal(room.defense.light,i+1);
 }
 const won=heart.state(room,now);
 assert.equal(won.phase,'won');
 assert.equal(won.links,coop?8:0);
 assert.equal(won.shield,coop?4:3);
 assert.deepEqual(b.events.at(-1),won);
}
assert.equal(legacy.events.length,0);
assert(!JSON.stringify(a.events).includes(b.guestKey));
const saved=protection.encode(room);
assert(!JSON.stringify(saved).includes(a.guestKey));
assert.equal(protection.decode({heartAwake:'true'}).heartAwake,false);
assert.equal(protection.decode(saved).heartAwake,true);
assert(heart.state(protection.decode(saved)).unlocked);
start();
room.members.clear();heart.leave(room,a);
assert.equal(heart.state(room).phase,'idle');
assert(heart.state(room).unlocked);
portal();
assert.equal(a.events.at(-1).portal,'dolina');
assert.equal(a.state.z,36.5);
console.log('PASS Heart: camp, timeouts, forged and repeated hits, solo, alternating allies, old clients, saved unlock and portal');
