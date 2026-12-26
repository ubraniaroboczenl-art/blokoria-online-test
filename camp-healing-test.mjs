import assert from 'node:assert/strict';
import adventure from './adventure.js';
import healing from './camp-healing.js';
import energy from './expedition-energy.js';
import storage from './room-storage.js';
import terrain from './world-generator.js';

const camp = { x: 20.5, z: 20.5 },
  arena = { x: 34.5, z: 34.5, y: 2.62 };
function player(hp = 2, mobWounds = 3, coins = 40) {
  const profile = storage.sanitizeProfile({ hp, mobWounds });
  profile.progress.coins = coins;
  return { profile, guestKey: 'test', state: camp };
}
for (const ws of [
  player(5),
  player(3, 0),
  player(2, 2, 7),
  { ...player(), guestKey: null },
  { ...player(), state: arena },
]) {
  const before = structuredClone(ws.profile);
  const q = healing.offer(ws);
  assert.ok(q.reason);
  assert.ok(!q.id);
  assert.ok(healing.confirm(ws, q));
  assert.deepEqual(ws.profile, before);
}
{
  const ws = player(1, 3, 8);
  const q = healing.offer(ws);
  assert.equal(q.hearts, 1);
  assert.equal(healing.confirm(ws, q), null);
  assert.equal(ws.profile.hp, 2);
  assert.equal(ws.profile.progress.coins, 0);
}
assert.equal(storage.sanitizeProfile({ hp: 1 }).mobWounds, undefined);
assert.equal(storage.sanitizeProfile({ hp: 4, mobWounds: 5 }).mobWounds, 1);
for (const key of ['hp', 'balance', 'price', 'hearts', 'id']) {
  const ws = player();
  const q = healing.offer(ws);
  const before = structuredClone(ws.profile);
  assert.ok(healing.confirm(ws, { ...q, [key]: 0 }));
  assert.ok(healing.confirm(ws, q));
  assert.deepEqual(ws.profile, before);
}
{
  const ws = player(),
    p = ws.profile.progress;
  const expired = healing.offer(ws);
  const valid = healing.offer(ws);
  assert.notEqual(expired.id, valid.id);
  assert.ok(healing.confirm(ws, expired));
  const old = healing.offer(ws);
  ws.state = arena;
  assert.ok(healing.confirm(ws, old));
  ws.state = camp;
  const changed = healing.offer(ws);
  p.coins++;
  assert.ok(healing.confirm(ws, changed));
  const damage = healing.offer(ws);
  ws.profile.hp--;
  assert.ok(healing.confirm(ws, damage));
  assert.equal(p.coins, 41);
}
{
  const ws = player(1, 3),
    p = ws.profile.progress;
  energy.spend(p, 100);
  p.expedition.loot = 17;
  const q = healing.offer(ws);
  assert.equal(q.price, 16);
  assert.equal(healing.confirm(ws, q), null);
  assert.ok(healing.confirm(ws, q));
  assert.equal(ws.profile.hp, 3);
  assert.equal(p.coins, 24);
  assert.equal(p.expedition.loot, 1);
  const final = healing.offer(ws);
  assert.equal(final.price, 8);
  assert.equal(healing.confirm(ws, final), null);
  assert.equal(ws.profile.hp, 4);
  assert.equal(p.coins, 16);
  assert.ok(healing.offer(ws).reason);
  assert.equal(p.expedition.loot, 0);
  assert.equal(p.expedition.left, 0);
}
{
  const { N, Y, index } = terrain;
  const room = {
    world: new Uint8Array(N * Y * N),
    members: new Set(),
    adventure: adventure.createAdventure(),
  };
  for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) room.world[index(x, 0, z)] = 3;
  const send = () => {};
  function enter(pid, state) {
    const ws = { pid, nick: pid, guestKey: pid, state, room };
    room.members.add(ws);
    adventure.onEnter(ws, room, send);
    ws.profile.shieldUntil = 0;
    return ws;
  }
  const g = room.adventure.monsters[0];
  Object.assign(g, { x: 6.5, z: 5.5, homeX: 6.5, homeZ: 5.5 });
  room.adventure.monsters = [g];
  const ws = enter('victim', { x: 5.5, z: 5.5, y: 2.62 });
  adventure.tick(room, 0, send);
  assert.equal(ws.profile.hp, 4);
  assert.equal(ws.profile.mobWounds, 1);
  assert.ok(healing.offer(ws).reason);
  const other = enter('other', { yaw: Math.PI / 2, x: 32.5, z: 34.5, y: 2.62 });
  ws.state = arena;
  adventure.handle(other, { type: 'adv_pvp_attack', id: ws.pid }, send);
  assert.equal(ws.profile.hp, 3);
  assert.ok(healing.offer(ws).reason);
  ws.state = camp;
  const q = healing.offer(ws);
  assert.equal(q.hearts, 1);
  assert.equal(healing.confirm(ws, q), null);
  assert.equal(ws.profile.hp, 4);
  assert.ok(healing.offer(ws).reason);
  ws.state = { ...arena };
  ws.profile.hp = 1;
  ws.profile.mobWounds = 3;
  other.profile.lastAttack = 0;
  adventure.handle(other, { type: 'adv_pvp_attack', id: ws.pid }, send);
  assert.equal(ws.profile.hp, 5);
  assert.equal(ws.profile.mobWounds, 0);
  ws.state = { x: 5.5, z: 5.5, y: 2.62 };
  ws.profile.hp = 1;
  ws.profile.shieldUntil = 0;
  g.lastStrikeAt = 0;
  adventure.tick(room, 0, send);
  assert.equal(ws.profile.hp, 5);
  assert.equal(ws.profile.mobWounds, 0);
}
console.log(
  'PASS camp healing, mixed PvP and monster wounds, both respawns, one-time offer and protected savings',
);
