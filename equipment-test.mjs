import assert from 'node:assert/strict';
import gear from './equipment.js';
import economy from './online-economy.js';
import energy from './expedition-energy.js';
import adventure from './adventure.js';
import storage from './room-storage.js';
import terrain from './world-generator.js';

function supplied() {
  const p = economy.freshProgress();
  p.coins = 350;
  Object.assign(p.inv, { 3: 20, 4: 7, 6: 8, 8: 4 });
  energy.spend(p, 100);
  p.expedition.loot = 90;
  return p;
}
const issue = (p, slot) => structuredClone(gear.view(p).next[slot]);
const buy = (p, slot) => assert.equal(gear.upgrade(p, issue(p, slot)), null);
const p = supplied();
assert.equal(gear.power(p, 'boss'), 1);
assert.ok(!gear.block(p));
assert.deepEqual(economy.sanitizeProgress(p), p);
assert.equal(gear.sanitize({ blade: 3, armor: 200, charge: 500 }), undefined);
assert.deepEqual(gear.sanitize({ blade: 1, armor: 2, charge: 3 }), { blade: 1, armor: 2, charge: 0 });
for (const patch of [
  { price: 0 },
  { cost: {} },
  { level: 1 },
  { balance: 40 },
  { stock: null },
  { slot: '__proto__' },
  { slot: ['blade'] },
  { slot: 'armor' },
]) {
  const before = structuredClone(p);
  assert.ok(gear.upgrade(p, { ...issue(p, 'blade'), ...patch }));
  assert.deepEqual(p, before);
}
for (const missing of ['coins', 3, 4]) {
  const poor = supplied();
  if (missing === 'coins') poor.coins = 39;
  else poor.inv[missing] = 1;
  const before = structuredClone(poor);
  assert.ok(gear.upgrade(poor, issue(poor, 'blade')));
  assert.deepEqual(poor, before);
}
const first = issue(p, 'blade');
buy(p, 'blade');
assert.ok(gear.upgrade(p, first));
assert.equal(p.coins, 310);
assert.equal(p.inv[3], 17);
assert.equal(p.inv[4], 5);
assert.equal(p.expedition.loot, 50);
assert.equal(gear.power(p, 'goblin'), 2);
buy(p, 'armor');
assert.equal(p.expedition.loot, 5);
for (let i = 0; i < 3; i++) assert.equal(gear.block(p), false);
assert.ok(gear.block(p));
for (let i = 0; i < 3; i++) assert.equal(gear.block(p), false);
buy(p, 'armor');
assert.ok(gear.block(p));
buy(p, 'blade');
assert.equal(gear.power(p, 'boss'), 3);
assert.equal(gear.power(p, 'golem'), 3);
assert.equal(gear.power(p, 'goblin'), 2);
assert.equal(p.coins, 35);
assert.equal(p.expedition.loot, 0);
assert.equal(p.expedition.left, 0);
assert.deepEqual(economy.sanitizeProgress(p), p);
assert.equal(storage.sanitizeProfile({ progress: p }).progress.gear, undefined);
for (const slot of ['blade', 'armor']) {
  assert.equal(issue(p, slot), null);
  assert.ok(gear.upgrade(p, { slot, level: 2 }));
}
console.log('PASS equipment levels, recipes, funds, forged and replayed offers, loot and legacy saves');

const { N, Y, index } = terrain;
const room = {
  world: new Uint8Array(N * Y * N),
  members: new Set(),
  adventure: adventure.createAdventure(),
};
for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) room.world[index(x, 0, z)] = 3;
const send = (peer, m) => peer.inbox.push(m);
function join(pid, progress, x, z) {
  const ws = { pid, nick: pid, guestKey: pid, state: { x, z, y: 2.62, yaw: pid === 'rival' ? -Math.PI / 2 : Math.PI / 2 }, room, inbox: [] };
  room.members.add(ws);
  adventure.onEnter(ws, room, send, progress);
  ws.profile.shieldUntil = 0;
  return ws;
}
const equipped = join('knight', p, 5.5, 5.5);
const g = room.adventure.monsters.find((m) => m.kind === 'boss');
Object.assign(g, { x: 6.5, z: 5.5, homeX: 6.5, homeZ: 5.5 });
room.adventure.monsters = [g];
adventure.handle(equipped, { type: 'adv_mob_attack', id: g.id, power: 100 }, send);
assert.equal(g.hp, g.maxHp - 3);
for (const hp of [4, 3, 3]) {
  g.lastStrikeAt = 0;
  adventure.tick(room, 0, send);
  assert.equal(equipped.profile.hp, hp);
}
assert.equal(equipped.profile.mobWounds, 2);
assert.equal(equipped.inbox.filter((m) => m.kind === 'blocked').length, 1);
const [visible] = adventure.snapshot(room).profiles;
assert.equal(visible.blade, 2);
assert.equal(visible.armor, 2);
assert.equal(visible.gear, undefined);
assert.equal(visible.inv, undefined);
equipped.state = { yaw: Math.PI / 2, x: 32.5, z: 34.5, y: 2.62 };
const other = join('rival', economy.freshProgress(), 34.5, 34.5);
p.gear.charge = 2;
equipped.profile.lastAttack = 0;
adventure.handle(equipped, { type: 'adv_pvp_attack', id: other.pid }, send);
adventure.handle(other, { type: 'adv_pvp_attack', id: equipped.pid }, send);
assert.equal(other.profile.hp, 4);
assert.equal(equipped.profile.hp, 2);
assert.equal(p.gear.charge, 2);
assert.equal(equipped.profile.mobWounds, 2);
console.log('PASS equipment PvE damage and armor, PvP parity and private inventory');
