import assert from 'node:assert/strict';
import geometry from './combat-geometry.js';
import terrain from './world-generator.js';
import adventure from './adventure.js';
import movement from './movement.js';

const point = (x, z, yaw = 0) => ({x, y: 2.62, z, yaw});
const flat = () => {
  const world = new Uint8Array(terrain.N * terrain.Y * terrain.N);
  for (let x=0; x<terrain.N; x++) for (let z=0; z<terrain.N; z++)
    world[terrain.index(x,0,z)] = 3;
  return world;
};

const {aimScore, displayed, moveAvatar} = geometry;
for (const kind of ['pvp','mob']) {
  const origin = point(7,7);
  assert.equal(aimScore(origin,point(7,6),kind),1);
  assert.equal(aimScore(origin,point(7,8),kind),-1);
  assert.equal(aimScore(origin,point(6,7),kind),-1);
  assert.equal(aimScore(origin,origin,kind),-1);
  assert.equal(aimScore({...origin,yaw:NaN},point(7,6),kind),-1);
  for (const yaw of [Math.PI,-Math.PI,3*Math.PI])
    assert.ok(aimScore({...origin,yaw},point(7,8),kind)>.999);
  const angle=Math.acos(kind==='pvp'?.35:.42);
  for (const side of [-1,1]) {
    const target = a => point(7+side*Math.sin(a),7-Math.cos(a));
    assert.ok(aimScore(origin,target(angle-.001),kind)>0);
    assert.equal(aimScore(origin,target(angle+.001),kind),-1);
  }
  // Client sends yaw to two decimal places. Changing the camera across
  // the threshold must yield the same result as its transmitted value.
  const test = point(7+Math.sin(angle),7-Math.cos(angle));
  assert.equal(aimScore({...origin,yaw:.004},test,kind),aimScore(origin,test,kind));
}
console.log('PASS horizontal cones, overlap, angle wrap, invalid heading and wire rounding');

const send=(p,msg)=>p.inbox.push(msg);
for (const pvp of [false,true]) {
  const room={world:flat(),adventure:adventure.createAdventure(),members:new Set()};
  function join(pid,x,z) {
    const p={pid,nick:pid,guestKey:pid,room,state:point(x,z),inbox:[]};
    room.members.add(p);
    adventure.onEnter(p,room,send);
    p.profile.shieldUntil=0;
    movement.relocate(p,x,z,0);
    return p;
  }
  const pos=pvp?33:6, a=join('a',pos,pos);
  const mob=room.adventure.monsters[0];
  Object.assign(mob,point(pos,pos+2));
  const b=pvp?join('b',pos,pos+2):null;
  const target=pvp?b.profile:mob, hp=target.hp;
  const attack={type:pvp?'adv_pvp_attack':'adv_mob_attack',id:pvp?b.pid:mob.id,yaw:Math.PI};
  // Neither a forged heading on the action nor an invalid move can turn a player.
  assert.equal(movement.move(a,point(pos+6,pos,Math.PI),0),false);
  adventure.handle(a,attack,send);
  assert.equal(target.hp,hp);
  assert.equal(mob.hits.size,0);
  assert.ok(a.inbox.some(m=>m.type==='notice'&&m.message.includes('wyceluj')));
  assert.ok(!a.inbox.some(m=>m.type==='adv_event'));
  assert.ok(movement.move(a,point(pos,pos,Math.PI),1000));
  a.profile.lastAttack=0;
  adventure.handle(a,{...attack,yaw:0},send);
  assert.equal(target.hp,hp-1);
  adventure.handle(a,attack,send);
  assert.equal(target.hp,hp-1);
  if (!pvp) assert.ok(mob.hits.has(a.pid));
}
console.log('PASS only accepted movement sets direction for mob and PvP damage, assist and cooldown');

const world=flat();
const p=point(10,10);
let now=0,stopped=0,oldStopped=0;
const gaps=[160,210,180,240,15,170,215,150,230,20,180,210];
for (const gap of gaps) {
  const before=displayed(p,now).x;
  const end=p.x+gap*.004;
  moveAvatar(world,p,point(end,10),now,false);
  assert.equal(p.x,end);
  assert.equal(displayed(p,now).x,before);
  assert.ok(p.motion.duration<=240);
  let prev=before;
  for(let t=1;t<=gap;t++) {
    const x=displayed(p,now+t).x;
    assert.ok(x>=prev&&x<=end);
    if(x===prev)stopped++;
    if(t>110)oldStopped++;
    prev=x;
  }
  now+=gap;
}
assert.ok(stopped<oldStopped/2);
assert.equal(displayed(p,now+250).x,p.x);
console.log('PASS delayed and burst motion, held time (ms) at 4 blocks/s:',oldStopped,'->',stopped);
const q=point(12.5,12.5);
moveAvatar(world,q,point(13.5,12.5),0,false);
const midway=displayed(q,70).x;
moveAvatar(world,q,point(13.5,12.5,1.3),70,false);
assert.equal(displayed(q,70).x,midway);
assert.equal(q.motion.at,0);
moveAvatar(world,q,point(14.5,12.5),71,true);
assert.equal(q.motion,null);
moveAvatar(world,q,point(19.5,12.5),180,false);
assert.equal(q.motion,null);
for (const y of [1,2]) world[terrain.index(20,y,12)]=3;
moveAvatar(world,q,point(21.5,12.5),300,false);
assert.equal(q.motion,null);
assert.equal(displayed(q,300).x,21.5);
console.log('PASS turning in place, immediate arena/portal change, large discontinuity and wall');
