import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import adventure from './adventure.js';
import terrain from './world-generator.js';

const {N,Y,index}=terrain;
const room={world:new Uint8Array(N*Y*N),members:new Set(),adventure:adventure.createAdventure()};
for(let x=0;x<N;x++)for(let z=0;z<N;z++)room.world[index(x,0,z)]=3;
const send=(peer,m)=>peer.inbox.push(m);
function enter(pid){
  const peer={room,pid,nick:pid,inbox:[],state:{x:5.8,z:5.5,y:2.62,yaw:Math.PI/2}};
  room.members.add(peer);
  adventure.onEnter(peer,room,send);
  return peer;
}
const a=enter('a'),b=enter('b'),enemy=room.adventure.monsters[0];
Object.assign(enemy,{x:7.2,z:5.5,hp:2});
function check(swing,outcome,ready=true){
  if(ready)a.profile.lastAttack=0;
  a.inbox=[];
  adventure.handle(a,{type:'adv_mob_attack',id:enemy.id,swing,power:200},send);
  const receipts=a.inbox.filter(m=>m.type==='adv_strike');
  assert.deepEqual(receipts,outcome?[{type:'adv_strike',swing,outcome}]:[]);
}
room.world[index(6,1,5)]=4;
check(1,'blocked');
check(2,'wait',false);
check(undefined,null);
assert.ok(a.inbox.some(m=>m.type==='notice'));
check({},null);
room.world[index(6,1,5)]=0;
a.state.yaw=-Math.PI/2;
check(3,'miss');
a.state.x=2;
check(4,'far');
assert.equal(enemy.hits.size,0);
a.state.x=5.8;a.state.yaw=Math.PI/2;
check(5,'hit');
assert.equal(enemy.hp,1);
check(6,'hit');
assert.equal(enemy.hp,0);
assert.equal(a.inbox.filter(m=>m.type==='adv_reward').length,1);
check(7,'gone');
assert.ok(!b.inbox.some(m=>m.type==='adv_strike'));
console.log('PASS private server decisions, old client, cooldown, obstacle, aim, distance and kill');

// Replay delayed and lost replies against the actual inline HUD with a manual clock.
const html=readFileSync('index.html','utf8');
const code=html.slice(html.indexOf('let swingSerial='),html.indexOf('const guide={mode:'));
const online={strikeFeedback:true,id:'a',energy:{left:10}};
const sent=[],timers=new Map(),notes=[];
let now=0,connected=true;
const hud=vm.runInNewContext(code+';({sendSwing,finishSwing,resetSwing,combatTarget})',{
  online,creatureNames:{},performance:{now:()=>now},toast:x=>notes.push(x),
  emitOnline:m=>{sent.push(m);return connected},
  setTimeout:(f,ms)=>{timers.set(f,now+ms);return f},clearTimeout:f=>timers.delete(f)
});
const target={id:'g',hp:2,maxHp:3,fighters:['a']};
const label=()=>hud.combatTarget(target);
hud.sendSwing('g');
assert.match(label(),/w drodze/);
assert.doesNotMatch(hud.combatTarget({...target,id:'b'}),/w drodze/);
now+=700;
hud.sendSwing('g');
hud.finishSwing(1,'hit');
assert.match(label(),/w drodze/);
hud.finishSwing(2,'miss');
hud.finishSwing(2,'hit');
assert.match(label(),/Chybienie/);
assert.equal(timers.size,0);
now+=2000;
hud.sendSwing('g');
assert.equal(timers.size,1);
now+=4000;
for(const [f,due] of timers)if(due<=now)f();
assert.match(label(),/Brak potwierdzenia/);
assert.equal(sent.length,3);
hud.sendSwing('g');
hud.resetSwing();
hud.finishSwing(4,'hit');
assert.doesNotMatch(label(),/Trafienie/);
assert.equal(timers.size,0);
hud.sendSwing('g');
hud.finishSwing(5,'hit');
assert.match(label(),/Trafienie/);
online.energy.left=0;
assert.match(label(),/Bez monet/);
connected=false;
hud.sendSwing('g');
assert.match(notes.at(-1),/Nie wysłano/);
online.strikeFeedback=false;
hud.sendSwing('g');
assert.ok(!('swing' in sent.at(-1)));
console.log('PASS late, duplicate, lost and failed swings, old server, energy warning, reconnect reset');
