import assert from 'node:assert/strict';
import adventure from './adventure.js';
import economy from './online-economy.js';
import energy from './expedition-energy.js';
import mission from './team-mission.js';
import terrain from './world-generator.js';

const send = (peer, message, activity, fields) => peer.inbox.push({ ...message, ...fields });
function room() {
  const { N, Y, index } = terrain;
  const world = new Uint8Array(N * Y * N);
  for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) world[index(x, 0, z)] = 3;
  return { world, members: new Set(), adventure: adventure.createAdventure() };
}
function join(r, id, progress = economy.freshProgress()) {
  const peer = {
    room: r, guestKey: id.repeat(64), pid: id, nick: id, inbox: [],
    state: { x: 5.5, y: 2.62, z: 5.5, yaw: Math.PI / 2 },
  };
  r.members.add(peer);
  adventure.onEnter(peer, r, send, progress);
  peer.inbox.length = 0;
  return peer;
}
function restore(p) {
  const restored = economy.sanitizeProgress(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(restored, p);
  return restored;
}

// A second device in another room submits its order after the last slots were filled.
function workshop(left, recipe, id, size, coins, xp) {
  for (let slots = size; slots >= 0; slots--) {
    const p = economy.freshProgress();
    p.expedition = { day: 10, left, packs: 0, loot: 0 };
    Object.assign(p.inv, { 8: 4, 6: 4, [id]: 10000 - slots });
    const first = join(room(), 'a', p), second = join(room(), 'a', p);
    const order = { type: 'adv_craft', recipe };
    if (slots === size) {
      adventure.handle(first, order, send);
      assert.equal(first.inbox.filter(m => m.type === 'adv_progress').length, 1);
      assert.equal(p.inv[id], 10000);
      assert.equal(p.stats.crafted, size);
      assert.equal(p.coins, left ? 25 + coins : 25);
      assert.equal(p.xp, left ? xp : 0);
      assert.equal(p.expedition.left, 0);
      if (recipe === 'planks') assert.equal(p.inv[4], 5);
      else assert.deepEqual([p.inv[6], p.inv[8]], [2, 2]);
    }
    const before = restore(p);
    adventure.handle(second, order, send);
    assert.deepEqual(p, before);
    assert.equal(second.inbox.length, 1);
    assert.equal(second.inbox[0].type, 'notice');
    assert.match(second.inbox[0].message, /Zrób miejsce/);
  }
}

// A kill finishes both a personal quest and Guardians. Only fresh hunting coins
// become exposed, even when both one-time awards arrive with the last hit.
function finalBlow(left) {
  const r = room(), a = join(r, 'a'), b = join(r, 'b');
  const p = a.profile.progress;
  p.coins = 200;
  p.expedition = { day: 10, left, packs: 0, loot: 108 };
  p.questStep = 5;
  Object.assign(p.stats, { mined: 8, placed: 6, crystals: 3, crafted: 8, treasures: 2, defeated: 1 });
  for (let i = 0; i < 8; i++) mission.record(r, 'mined', [a], send);
  for (let i = 0; i < 6; i++) mission.record(r, 'placed', [b], send);
  a.battleTag = 'hunter';
  a.guardianTag = 'guard';
  const goblin = r.adventure.monsters[0];
  Object.assign(goblin, { x: 6.5, z: 5.5, hp: 1 });
  adventure.handle(a, { type: 'adv_mob_attack', id: goblin.id }, send);
  const rewarded = left === 5;
  assert.equal(p.questStep, 6);
  assert.equal(p.guardiansClaimed, true);
  assert.deepEqual([p.coins, p.xp], rewarded ? [282, 54] : [270, 45]);
  assert.deepEqual([p.expedition.left, p.expedition.loot], rewarded ? [0, 120] : [left, 108]);
  const events = a.inbox.filter(m => m.type === 'adv_progress');
  assert.equal(events.length, 2);
  assert.equal(events[0].hunt.cost, rewarded ? 5 : 0);
  assert.equal(events[0].hunt.totalCoins, rewarded ? 42 : 30);
  assert.deepEqual(events[1].guardianBonus, { coins: 40, xp: 25 });
  assert.equal(b.profile.progress.coins, 65);
  assert.equal(energy.view(b.profile.progress).loot, 0);
  assert.equal(mission.settle(a, restore(p)), null);
  return restore(p);
}

function defeat(p, expected) {
  const r = room(), a = join(r, 'a', p);
  Object.assign(a.profile, { hp: 1, shieldUntil: 0 });
  a.battleTag = 'defeat';
  const goblin = r.adventure.monsters[0];
  Object.assign(goblin, { x: 6.5, z: 5.5 });
  const before = restore(p), loot = energy.view(p).loot;
  adventure.handle(a, { type: 'adv_mob_attack', id: goblin.id }, send);
  adventure.tick(r, 0, send);
  assert.deepEqual(a.inbox.find(m => m.defeat)?.defeat,
    { engaged: true, loot, loss: expected, balance: before.coins - expected });
  before.coins -= expected;
  before.expedition.loot -= expected;
  assert.deepEqual(p, before);
  return restore(p);
}

const clock = Date.now;
let now = 11 * 86400000 - 1;
try {
  Date.now = () => now;
  for (const left of [0, 1]) {
    workshop(left, 'planks', 8, 4, 1, 4);
    workshop(left, 'light', 9, 1, 2, 6);
  }
  console.log('PASS full recipes or no charge across devices, including the last four stack slots');
  for (const left of [0, 4, 5]) {
    now = 11 * 86400000 - 1;
    const p = defeat(defeat(finalBlow(left), 20), left === 5 ? 20 : 17);
    const quote = { ...energy.view(p), balance: p.coins, price: 80, amount: 40 };
    assert.equal(energy.purchase(p, quote), null);
    const after = restore(p);
    assert.equal(after.coins, left === 5 ? 162 : 153);
    assert.equal(energy.view(after).loot, 0);
    assert.ok(energy.purchase(p, quote));
    assert.deepEqual(p, after);
    now++;
    assert.equal(energy.view(p).left, 100);
    assert.equal(energy.view(p).packs, 0);
    assert.equal(energy.view(p).risk, 0);
    assert.equal(economy.awardGuardians(p), false);
    assert.deepEqual(p, after);
  }
  console.log('PASS last hit with 0/4/5 energy, two mission payouts, repeated defeats, purchase and UTC reset');
} finally {
  Date.now = clock;
}
