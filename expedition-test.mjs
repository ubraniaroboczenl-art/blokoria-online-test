import assert from 'node:assert/strict';
import adventure from './adventure.js';
import trial from './expedition.js';
import heart from './heart.js';
import stream from './room-stream.js';

const now=1234567;
const key='temporary-trial-tag';
function paused(extra={}){
 const ws={expeditionTag:key,state:{x:20.5,z:20.5}};
 const room={members:new Set(),heartAwake:true,defense:{
  phase:'playing',shield:2,light:7,links:3,rune:2,previous:'other',beat:'old',
  opens:now-500,deadline:now+3500
 }};
 const e=adventure.ensure(room).monsters.find(e=>e.kind==='mane');
 Object.assign(e,{hp:6,strikes:0,roar:now+700},extra);
 trial.pause(room,ws,now);
 heart.leave(room,ws);
 adventure.onLeave(ws,room,()=>{});
 assert(!JSON.stringify(room).includes(key));
 return room;
}
const restored=paused();
const back=now+trial.WINDOW_MS-1;
assert(trial.resume(restored,key,back));
const h=heart.state(restored,back);
assert.equal(h.light,7);assert.equal(h.shield,2);assert.equal(h.links,3);
assert.equal(h.duration,4000);assert.notEqual(h.beat,'old');
assert.equal(restored.defense.previous,null);
const lion=room=>adventure.ensure(room).monsters.find(e=>e.kind==='mane');
assert.equal(lion(restored).hp,6);
assert.equal(lion(restored).roar,back+5000);
assert(!trial.resume(restored,key,back));
const missed=paused({roar:now});
assert(trial.resume(missed,key,back));
assert.equal(lion(missed).hp,8);
assert.equal(lion(missed).roar,0);
for(const [tag,delay] of [[key,90000],['different',100],[null,100]]){
 const room=paused();
 assert(!trial.resume(room,tag,now+delay));
 assert(!trial.resume(room,key,back));
 assert.equal(lion(room).hp,9);
 assert.equal(heart.state(room).phase,'idle');
}
const expired=paused();
trial.expire(expired,now+90000);
assert(!trial.resume(expired,key,back));
const peer={room:restored,compact:true};
const state=adventure.snapshot(restored);
assert(Number.isSafeInteger(state.sentAt));
const packet=(s)=>JSON.parse(stream.adventurePacket(peer,s,now));
assert.equal(packet(state).type,'adv_state');
assert.equal(packet({...state,sentAt:state.sentAt+500}).type,'adv_clock');
lion(restored).roar=0;
assert.equal(packet(adventure.snapshot(restored)).type,'adv_state');
console.log('PASS 90 s trial, ownership, expiry, fresh rune, roar, missed shield and compact clocks');
