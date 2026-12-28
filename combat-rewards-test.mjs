import assert from 'node:assert/strict';
import receipt from './battle-receipt.js';
import adventure from './adventure.js';
import combat from './combat-geometry.js';
import economy from './online-economy.js';
import limits from './reward-limits.js';
import terrain from './world-generator.js';

const { N, Y, index } = terrain;
const day = 86400000;
const progress = economy.freshProgress();
assert.deepEqual(economy.sanitizeProgress(progress), progress);
for (const k of [0, 31, 32, N * N * Y - 1]) {
  assert.ok(limits.claimCell(progress, 'mined', k, day - 1));
  assert.ok(!limits.claimCell(progress, 'mined', k, day - 1));
  assert.ok(limits.claimCell(progress, 'placed', k, day - 1));
}
assert.ok(!limits.claimCell(progress, 'mined', N * N * Y, day));
assert.ok(limits.claimFight(progress, 'mob4', day - 1, 40000));
const restored = economy.sanitizeProgress(JSON.parse(JSON.stringify(progress)));
assert.deepEqual(restored, progress);
assert.ok(!limits.claimCell(restored, 'mined', 31, day - 1));
assert.ok(limits.claimCell(restored, 'mined', 31, day));
assert.equal(Object.keys(restored.rewards.placed).length, 0);
assert.ok(!limits.claimFight(restored, 'mob4', day, 40000));
assert.ok(limits.claimFight(restored, 'mob4', day + 39999, 40000));
assert.ok(!('rewards' in economy.state({ progress })));
console.log('PASS daily claims survive a save, reset at UTC midnight and keep running fight timers');

function createRoom() {
  const world = new Uint8Array(N * Y * N);
  for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) world[index(x, 0, z)] = 3;
  return { world, members: new Set(), adventure: adventure.createAdventure() };
}
const send = (peer, m) => peer.inbox.push(m);
const point = (x, z) => ({ x, z, y: 2.62 });
function join(room, id, x, z, shared) {
  const peer = { pid: id, nick: id, state: { ...point(x, z), yaw: Math.PI / 2 }, room, inbox: [] };
  room.members.add(peer);
  adventure.onEnter(peer, room, send, shared);
  peer.profile.shieldUntil = 0;
  return peer;
}
function strike(player, enemy, type = 'adv_mob_attack') {
  player.profile.lastAttack = 0;
  adventure.handle(player, { type, id: enemy }, send);
}
{
  const { world } = createRoom();
  const p = point(5.5, 5.5);
  assert.ok(combat.canOpen(world, p, 7, 1, 5));
  assert.ok(!combat.canOpen(world, p, 8, 1, 5));
  assert.ok(!combat.canHit(world, p, point(9, 5.5), 'mob'));
  assert.ok(!combat.canHit(world, { ...p, y: 15 }, point(7, 5.5), 'mob'));
  assert.ok(combat.canHit(world, p, point(7.5, 7.5), 'mob'));
  world[index(6, 1, 5)] = 4;
  assert.ok(!combat.canHit(world, p, point(7.5, 7.5), 'mob')); // touches only the corner
  assert.ok(!combat.canOpen(world, p, 7, 1, 5));
  world[index(6, 1, 5)] = 0;
  world[index(7, 2, 5)] = 3;
  assert.ok(!combat.canHit(world, p, point(7.5, 5.5), 'mob'));
  assert.ok(!combat.canHit(world, p, point(7.5, 5.5), 'pvp'));
  console.log('PASS melee range, height, corner and obstructed treasure checks');
}
{
  const shared = economy.freshProgress();
  for (const repeat of [false, true]) {
    const room = createRoom(),
      a = join(room, 'a', 5.8, 5.5, shared),
      b = join(room, 'b', 4.5, 5.5);
    const goblin = room.adventure.monsters[0];
    Object.assign(goblin, { x: 7.2, z: 5.5, hp: 2 });
    room.world[index(6, 1, 5)] = 4;
    strike(a, goblin.id);
    assert.equal(goblin.hp, 2);
    assert.equal(goblin.hits.size, 0);
    adventure.tick(room, 0, send);
    assert.equal(a.profile.hp, 5);
    room.world[index(6, 1, 5)] = 0;
    adventure.tick(room, 0, send);
    assert.equal(a.profile.hp, 4);
    strike(b, goblin.id);
    assert.equal(goblin.hp, 1);
    strike(a, goblin.id);
    assert.equal(goblin.hp, 0);
    assert.equal(shared.coins, 37);
    assert.equal(shared.inv[6],1);
    assert.equal(shared.xp, 9);
    assert.equal(shared.stats.defeated, 1);
    assert.equal(a.profile.mobKills, repeat ? 0 : 1);
    assert.equal(a.inbox.filter((m) => m.type === 'adv_reward').length, repeat ? 0 : 1);
    assert.equal(b.profile.progress.coins, 37);
  }
  console.log(
    'PASS wall blocks attacks both ways and each teammate has a separate monster timer across rooms',
  );
}
{
  const shared = economy.freshProgress();
  for (const repeat of [false, true]) {
    const room = createRoom(),
      a = join(room, 'a', 32.5, 34.5, shared),
      b = join(room, 'b', 34.5, 34.5);
    room.world[index(33, 1, 34)] = 4;
    b.profile.hp = 1;
    strike(a, b.pid, 'adv_pvp_attack');
    assert.equal(b.profile.hp, 1);
    room.world[index(33, 1, 34)] = 0;
    strike(a, b.pid, 'adv_pvp_attack');
    assert.equal(b.profile.hp, 5);
    assert.ok(b.inbox.some((m) => m.type === 'teleported'));
    assert.equal(a.profile.score, repeat ? 0 : 25);
    assert.equal(shared.coins, 45);
    assert.equal(shared.xp, 20);
    assert.equal(shared.stats.defeated, 0);
  }
  console.log(
    'PASS walls shield arena players, repeated victory still respawns opponent and PvP does not count as a monster quest',
  );
}

// On the actual LAB map one chest and the golem are surrounded by leaves.
// There must be a possible approach from outside each target cell.
{
  const world = terrain.createWorld();
  const spots = [],
    players = [];
  for (let x = 0; x < N; x++)
    for (let z = 0; z < N; z++) {
      let y = Y - 1;
      while (y > 0 && [0, 5].includes(world[index(x, y, z)])) y--;
      if (world[index(x, y, z)] === 10) spots.push({ x, y, z });
      players.push({ x: x + 0.5, y: y + 2.62, z: z + 0.5 });
    }
  assert.equal(spots.length, 5);
  const differentCell = (p, t) =>
    Math.floor(p.x) !== Math.floor(t.x) || Math.floor(p.z) !== Math.floor(t.z);
  for (const t of spots)
    assert.ok(players.some((p) => differentCell(p, t) && combat.canOpen(world, p, t.x, t.y, t.z)));
  for (const m of adventure.createAdventure().monsters) {
    assert.ok(
      players.some(
        (p) =>
          differentCell(p, m) &&
          !adventure.inArena(p) &&
          Math.hypot(p.x - 20.5, p.z - 20.5) >= 6.25 &&
          combat.canHit(world, p, m, 'mob'),
      ),
      m.id,
    );
  }
  console.log('PASS every original chest and monster can be reached from a nearby cell');
}
{
  const tag='room/device A';
  const first=receipt.record(tag,'first');
  const second=receipt.record(tag,'second');
  assert.deepEqual(receipt.record(null,'legacy'),{});
  assert.equal(receipt.onEntry('room/device B',true),undefined);
  receipt.acknowledge('room/device B',second.battleId);
  receipt.acknowledge(tag,first.battleId);
  const replay=receipt.onEntry(tag,true);
  assert.deepEqual(replay,{...second,type:'battle_return',message:'second'});
  assert.deepEqual(receipt.onEntry(tag,true),replay);
  receipt.acknowledge(tag,second.battleId);
  assert.equal(receipt.onEntry(tag,true),undefined);
  receipt.record(tag,'expired');
  assert.equal(receipt.onEntry(tag,true,Date.now()+300001),undefined);
  receipt.record(tag,'fresh session');
  assert.equal(receipt.onEntry(tag,false),undefined);
  assert.equal(receipt.onEntry(tag,true),undefined);
  console.log('PASS isolated battle receipts, late and lost acknowledgements, timeout, fresh join');
}
for (const low of [false,true]) {
  const room=createRoom(), p=economy.freshProgress();
  const a=join(room,'a',5.8,5.5,p);
  a.battleTag='own';
  const goblin=room.adventure.monsters[0];
  Object.assign(goblin,{x:7.2,z:5.5,hp:1});
  if(low)p.expedition={day:Math.floor(Date.now()/86400000),left:4,packs:0,loot:0};
  else Object.assign(p,{coins:999995,xp:999998});
  strike(a,goblin.id);
  const saved=structuredClone(p);
  const result=receipt.onEntry(a.battleTag,true);
  assert.match(result.message,low?/Poniżej 5 energii/:/\+5 monet, \+2 XP/);
  assert.equal(a.inbox.filter(m=>m.battleId===result.battleId).length,1);
  receipt.acknowledge(a.battleTag,result.battleId);
  assert.deepEqual(p,saved);
  assert.equal(p.stats.defeated,1);
  assert.equal(p.coins,low?25:1000000);
  assert.equal(p.xp,low?0:1000000);
}
{
 const p=economy.freshProgress();
 p.inv[6]=9999;
 assert.equal(economy.trophy(p,2),1);
 assert.equal(economy.settleBattle({progress:p},12,9).crystals,0);
 assert.equal(p.inv[6],10000);
 p.inv[6]=0;
 assert.equal(economy.settleBattle({progress:p},20,20,false).crystals,0);
 assert.equal(p.inv[6],0);
 assert.ok(limits.claimFight(p,'mane',day,day));
 assert.ok(!limits.claimFight(economy.sanitizeProgress(p),'mane',day+500,day));
}
console.log('PASS truthful battle results at balance caps and without energy');

// A separate wallet, eligibility, receipt and energy budget for each hunter.
for(const exhausted of [false,true]){
  const room=createRoom();
  const a=join(room,'a',5.8,5.5), b=join(room,'b',5.5,5.5);
  a.battleTag='assist';b.battleTag='finish';
  const pa=a.profile.progress,pb=b.profile.progress;
  if(exhausted)pa.expedition={day:Math.floor(Date.now()/86400000),left:4,packs:0,loot:0};
  pb.coins=68;
  const g=room.adventure.monsters[0];
  Object.assign(g,{x:7.2,z:5.5,hp:2});
  strike(a,g.id);strike(b,g.id);
  const ar=receipt.onEntry(a.battleTag,true),br=receipt.onEntry(b.battleTag,true);
  assert.notEqual(ar.battleId,br.battleId);
  assert.deepEqual([ar.hunt.crystals,br.hunt.crystals,pa.inv[6],pb.inv[6]],[1,1,1,1]);
  assert.equal(ar.hunt.role,'assist');
  assert.equal(br.hunt.role,'finish');
  assert.equal(ar.hunt.cost,exhausted?0:5);
  assert.equal(ar.hunt.coins,exhausted?0:12);
  assert.deepEqual([pa.coins,pa.xp,pa.expedition.left],exhausted?[25,0,4]:[37,9,95]);
  assert.deepEqual([pb.coins,pb.xp,pb.expedition.left],[80,9,95]);
  assert(!a.inbox.some(m=>m.battleId===br.battleId));
  assert(!b.inbox.some(m=>m.battleId===ar.battleId));
  const other=structuredClone(pb);
  receipt.acknowledge(a.battleTag,br.battleId);
  assert.deepEqual(receipt.onEntry(a.battleTag,true),ar);
  receipt.acknowledge(a.battleTag,ar.battleId);
  assert.equal(receipt.onEntry(a.battleTag,true),undefined);
  assert.deepEqual(receipt.onEntry(b.battleTag,true),br);
  receipt.acknowledge(b.battleTag,br.battleId);
  // One more encounter. Only the assisting player gets knocked out.
  const next=room.adventure.monsters[1];
  Object.assign(next,{x:6.5,z:5.5,hp:3});
  a.profile.hp=1;
  strike(a,next.id);
  adventure.tick(room,0,send);
  const loss=receipt.onEntry(a.battleTag,true);
  assert.equal(loss.defeat.loss,exhausted?0:2);
  assert.equal(pa.coins,exhausted?25:35);
  assert.equal(receipt.onEntry(b.battleTag,true),undefined);
  assert.deepEqual(pb,other);
  receipt.acknowledge(a.battleTag,loss.battleId);
}
console.log('PASS two hunters, separate earnings, receipts, energy and subsequent defeat');
