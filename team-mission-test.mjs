import assert from 'node:assert/strict';
import mission from './team-mission.js';
import economy from './online-economy.js';
import adventure from './adventure.js';
import protection from './block-protection.js';
import terrain from './world-generator.js';

const send = (p, msg) => p.messages.push(msg);
function room() {
  return { world: terrain.createWorld(), members: new Set(), adventure: adventure.createAdventure() };
}
function join(r, id, progress = economy.freshProgress()) {
  const p = {
    guestKey: id.repeat(64),
    pid: id,
    nick: id,
    messages: [],
    room: r,
    state: { yaw: Math.PI, x: 10.5, y: 4.62, z: 15.5 },
  };
  r.members.add(p);
  adventure.onEnter(p, r, send, progress);
  return p;
}
function supply(r, miner, builder) {
  for (let i = 0; i < 8; i++) assert.ok(mission.record(r, 'mined', [miner], send));
  for (let i = 0; i < 6; i++) assert.ok(mission.record(r, 'placed', [builder], send));
}
function report(p) {
  return p.messages.findLast((m) => m.type === 'mission_state');
}
{
  const r = room(),
    a = join(r, 'a'),
    otherDevice = join(r, 'a', a.profile.progress),
    anon = join(r, '');
  mission.sync(r, send);
  assert.equal(report(a).players, 1);
  assert.equal(report(a).occupied, 3);
  assert.equal(mission.record(r, 'mined', [a], send), false);
  assert.equal(mission.record(r, 'placed', [otherDevice], send), false);
  r.members.delete(otherDevice);
  const b = join(r, 'b');
  assert.equal(mission.record(r, 'placed', [anon], send), false);
  assert.equal(mission.record(r, 'claimed', [b], send), false);
  supply(r, a, a);
  assert.ok(mission.record(r, 'defeated', [a], send));
  assert.ok(!report(a).complete);
  assert.equal(report(a).helpers, 1);
  assert.ok(!mission.record(r, 'defeated', [a], send));
  assert.ok(mission.record(r, 'placed', [b], send));
  assert.equal(report(a).placed, 6);
  assert.ok(report(a).complete && report(a).paidNow && report(b).paidNow);
  assert.equal(anon.profile.progress.coins, 25);
  assert.equal(a.profile.progress.coins, 65);
  assert.equal(b.profile.progress.xp, 25);
  assert.equal(b.profile.progress.stats.defeated, 0);
  assert.ok(!mission.record(r, 'mined', [b], send));
  const saved = JSON.parse(JSON.stringify(protection.encode(r)));
  assert.deepEqual(protection.decode(saved).guardians, r.guardians);
  const restored = economy.sanitizeProgress(JSON.parse(JSON.stringify(a.profile.progress)));
  assert.ok(restored.guardiansClaimed);
  assert.ok(!mission.grant(protection.decode(saved), a.guestKey, restored));
  const second = room(),
    same = join(second, 'a', restored),
    friend = join(second, 'd');
  supply(second, same, friend);
  assert.ok(mission.record(second, 'defeated', [friend], send));
  assert.ok(!report(same).paidNow && report(friend).paidNow);
  assert.equal(restored.coins, 65);
  assert.equal(restored.xp, 25);
  assert.equal(friend.profile.progress.coins, 65);
  console.log(
    'PASS Guardians requires two characters, waits for a second helper and pays once across saved rooms',
  );
}
{
  const r = room(),
    a = join(r, 'a'),
    b = join(r, 'b'),
    c = join(r, 'c'),
    d = join(r, 'd');
  supply(r, a, b);
  for (const p of [c, d, c]) {
    p.profile.lastAttack = 0;
    adventure.handle(p, { type: 'adv_mob_attack', id: 'mob0' }, send);
  }
  for (const p of r.members) {
    const m = report(p);
    assert.ok(m.complete && m.helped && m.paidNow);
    assert.equal(m.helpers, 4);
    assert.equal(m.defeated, 1);
    assert.equal(p.messages.filter((m) => m.type === 'mission_state' && m.paidNow).length, 1);
    assert.equal(p.profile.progress.coins, p === c || p === d ? 77 : 65);
    assert.equal(p.profile.progress.stats.defeated, p === c || p === d ? 1 : 0);
    assert.ok(!JSON.stringify(p.messages).includes(a.guestKey));
  }
  console.log(
    'PASS both fighters share the final objective, one kill counts once and the private helper list stays on the server',
  );
}
{
  const old = protection.decode({});
  assert.deepEqual(old.guardians, { mined: 0, placed: 0, defeated: 0, helpers: [] });
  assert.deepEqual(economy.sanitizeProgress(economy.freshProgress()), economy.freshProgress());
  assert.deepEqual(
    mission.decode({
      mined: 20,
      placed: -1,
      defeated: 3,
      helpers: ['bad', 'f'.repeat(64), 'f'.repeat(64)],
    }),
    { mined: 0, placed: 0, defeated: 0, helpers: ['f'.repeat(64)] },
  );
  console.log('PASS old saves import without a claim and impossible counters do not grant an award');
}

{
 const r=room(),a=join(r,'a'),b=join(r,'b');
 a.guardianTag='guardian:one';b.guardianTag='guardian:two';
 Object.assign(a.profile.progress,{coins:999993,xp:999997});
 supply(r,a,b);
 const sent=[];
 mission.record(r,'defeated',[b],(member,msg,kind,privateFields)=>{
   if(msg.type==='adv_progress')sent.push({member,privateFields});
 });
 assert.equal(sent.length,2);
 const first=mission.resume(a.guardianTag,true),second=mission.resume(b.guardianTag,true);
 assert.deepEqual(first.guardianBonus,{coins:7,xp:3});
 assert.deepEqual(second.guardianBonus,{coins:40,xp:25});
 assert.notEqual(first.guardianId,second.guardianId);
 assert.deepEqual(sent.find(s=>s.member===a).privateFields,first);
 assert.equal(mission.settle(a,a.profile.progress),null);
 assert.deepEqual(mission.resume(a.guardianTag,true),first);
 assert.equal(mission.resume('guardian:elsewhere',true),null);
 assert.equal(mission.resume(a.guardianTag,false),null);
 assert.equal(mission.resume(a.guardianTag,true),null);
 assert.deepEqual(mission.resume(b.guardianTag,true),second);
 mission.resume(b.guardianTag,false);
}
console.log('PASS private Guardians payouts use actual credited amounts and survive only verified returns');
