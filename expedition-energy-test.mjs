import assert from 'node:assert/strict';
import adventure from './adventure.js';
import economy from './online-economy.js';
import energy from './expedition-energy.js';
import terrain from './world-generator.js';

const offer = (p, now) => {
  const { day, left, packs } = energy.view(p, now);
  return { day, left, packs, balance: p.coins, price: 80, amount: 40 };
};
{
  const now = 86400000 - 1;
  const p = economy.sanitizeProgress({ coins: 180 });
  assert.equal(energy.view(p, now).left, 100);
  assert.ok(energy.purchase(p, offer(p, now), now));
  for (const n of [0, -5, 0.5, 101, NaN]) assert.equal(energy.spend(p, n, now), false);
  assert.ok(energy.spend(p, 90, now));
  p.expedition.loot = 50;
  assert.equal(energy.view(p, now).risk, 10);
  const first = offer(p, now);
  assert.equal(energy.purchase(p, first, now), null);
  assert.ok(energy.purchase(p, first, now));
  assert.equal(energy.lose(p, now), 0);
  assert.equal(p.coins, 100);
  assert.equal(p.expedition.left, 50);
  assert.ok(energy.spend(p, 40, now));
  assert.equal(energy.purchase(p, offer(p, now), now), null);
  assert.ok(energy.spend(p, 40, now));
  p.coins = 120;
  assert.ok(energy.purchase(p, offer(p, now), now));
  assert.equal(p.coins, 120);
  p.expedition.loot = 110;
  assert.equal(energy.view(p, now).risk, 20);
  const expired = offer(p, now);
  assert.equal(energy.lose(p, now + 1), 0);
  assert.equal(energy.view(p, now + 1).left, 100);
  assert.equal(energy.view(p, now + 1).packs, 0);
  assert.ok(energy.spend(p, 90, now + 1));
  assert.ok(energy.purchase(p, expired, now + 1));
  p.coins = 79;
  assert.ok(energy.purchase(p, offer(p, now + 1), now + 1));
  assert.equal(p.coins, 79);
  assert.deepEqual(energy.sanitize({ day: 3, packs: 8, left: 555, loot: 400 }, 42), {
    day: 3,
    packs: 2,
    left: 180,
    loot: 42,
  });
}
{
  const profile = {},
    p = economy.ensure(profile);
  assert.equal(economy.craft(profile, 'bad'), false);
  assert.equal(economy.placed(profile, 9), false);
  assert.ok(economy.placed(profile, 2, false));
  assert.equal(energy.view(p).left, 100);
  economy.mined(profile, 2);
  economy.placed(profile, 2);
  economy.craft(profile, 'planks');
  economy.mined(profile, 10);
  assert.equal(energy.view(p).left, 92);
  economy.battleReward(profile, 12, 9, true);
  economy.battleReward(profile, 12, 9, false);
  assert.equal(energy.view(p).left, 82);
  assert.equal(energy.lose(p), 2);
  assert.equal(energy.view(p).loot, 10);
  assert.ok(energy.spend(p, 78));
  const before = structuredClone(p);
  assert.equal(economy.mined(profile, 10), false);
  assert.deepEqual(p, before);
  assert.equal(economy.battleReward(profile, 40, 28, true), false);
  assert.ok(energy.spend(p, 4));
  economy.mined(profile, 6);
  economy.placed(profile, 2);
  economy.craft(profile, 'light');
  assert.equal(p.inv[9], 1);
  assert.equal(p.coins, before.coins);
  assert.equal(p.xp, before.xp);
  p.stats.mined = 7;
  economy.mined(profile, 2);
  assert.equal(p.coins, before.coins + 30);
  assert.equal(p.xp, before.xp + 20);
  assert.ok(economy.awardGuardians(p));
  assert.equal(energy.view(p).loot, 10);
  p.coins = 999999;
  delete p.expedition;
  economy.battleReward(profile, 40, 28, true);
  assert.equal(energy.view(p).loot, 1);
  assert.equal(energy.lose(p), 0);
}
for (const mode of ['passive', 'expired', 'engaged']) {
  const { N, Y, index } = terrain;
  const room = {
    world: new Uint8Array(N * Y * N),
    members: new Set(),
    adventure: adventure.createAdventure(),
  };
  for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) room.world[index(x, 0, z)] = 3;
  const g = room.adventure.monsters[0];
  Object.assign(g, { x: 6.5, z: 5.5, homeX: 6.5, homeZ: 5.5 });
  room.adventure.monsters = [g];
  const player = {
    pid: 'tester',
    nick: 'tester',
    room,
    state: { x: 5.5, z: 5.5, y: 2.62, yaw: Math.PI / 2 },
    inbox: [],
  };
  room.members.add(player);
  const send = (peer, msg) => peer.inbox.push(msg);
  adventure.onEnter(player, room, send);
  player.profile.hp = 1;
  player.profile.shieldUntil = 0;
  const p = player.profile.progress;
  p.coins = 500;
  economy.battleReward(player.profile, 40, 28, true);
  const inventory = structuredClone(p.inv);
  if (mode !== 'passive') {
    adventure.handle(player, { type: 'adv_mob_attack', id: g.id }, send);
    assert.ok(g.hits.has(player.pid));
    if (mode === 'expired') g.hits.set(player.pid, Date.now() - 20000);
  }
  adventure.tick(room, 0, send);
  assert.equal(player.profile.hp, 5);
  assert.ok(player.inbox.some((m) => m.type === 'teleported'));
  const expected = mode === 'engaged' ? 532 : 540;
  assert.equal(p.coins, expected);
  assert.equal(p.xp, 28);
  assert.deepEqual(p.inv, inventory);
  assert.equal(g.hits.has(player.pid), false);
  if (mode === 'engaged')
    assert.ok(player.inbox.some((m) => m.type === 'adv_progress' && m.coins === 532));
  adventure.tick(room, 500, send);
  assert.equal(p.coins, expected);
}
console.log(
  'PASS energy reset, limits, confirmed refills, chest and mission rules, active defeat loss only, passive and old balances protected',
);
