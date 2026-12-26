import assert from 'node:assert/strict';
import receipt from './battle-receipt.js';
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
    battleTag: 'local-'+mode,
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
  const event=player.inbox.find(m=>m.type==='notice'&&m.battleId);
  assert.deepEqual(event.defeat,{engaged:mode==='engaged',loot:40,loss:540-expected,balance:expected});
  const snapshot=structuredClone(p);
  assert.equal(energy.view(p).left,95);
  for(let n=0;n<2;n++){
    const returned=receipt.onEntry(player.battleTag,true);
    assert.equal(returned.battleId,event.battleId);
    assert.deepEqual(returned.defeat,event.defeat);
    assert.deepEqual(p,snapshot);
  }
  receipt.acknowledge(player.battleTag,event.battleId);
  assert.equal(receipt.onEntry(player.battleTag,true),undefined);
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

// Compare every mix shown by the calculator against real server payouts.
// Completed quests isolate the repeatable part of the economy.
for (let fights = 0; fights <= 8; fights++) {
  const profile = {}, p = economy.ensure(profile);
  p.questStep = 7;
  const now = Date.now();
  for (let n = 0; n < 100; n++) economy.mined(profile, 2);
  assert.equal(p.coins, 125);
  assert.equal(p.xp, 400);
  const start = p.coins;
  assert.equal(energy.purchase(p, offer(p, now), now), null);
  const blocks = 40 - 5 * fights;
  for (let n = 0; n < blocks; n++) economy.mined(profile, 2);
  for (let n = 0; n < fights; n++)
    assert.ok(economy.battleReward(profile, energy.rules.monsterCoins, 9));
  assert.equal(p.coins - start, -40 + 7 * fights);
  assert.equal(energy.view(p).left, 0);
  assert.equal(energy.lose(p), Math.floor(12 * fights / 5));
  assert.ok(p.coins >= start - 80 + blocks);
}
{
  const now = 86400000 * 10 - 1;
  for (const loot of [0, 4, 5, 79, 80, 84, 85, 96, 100, 120, 180, 240]) {
    const p = { coins: 300, expedition: { day: 9, left: 4, packs: 0, loot } };
    const q = { ...offer(p, now), loot };
    const before = structuredClone(p);
    assert.ok(energy.purchase(p, { ...q, loot: loot + 1 }, now));
    assert.deepEqual(p, before);
    const v = energy.view(p, now);
    assert.equal(energy.purchase(p, q, now), null);
    assert.equal(energy.view(p, now).risk, v.riskAfterPack);
    assert.equal(energy.lose(p, now), Math.min(20, Math.floor(Math.max(0, loot - 80) / 5)));
    assert.equal(energy.view(p, now + 1).risk, 0);
    assert.equal(energy.view(p, now + 1).left, 100);
  }
  // 20 regular wins, then two packs of eight wins. No quests, costs or defeats.
  const profile = {}, p = economy.ensure(profile);
  p.questStep = 7;
  for (let pack = 0; pack <= 2; pack++) {
    if (pack) assert.equal(energy.purchase(p, offer(p, Date.now())), null);
    for (let n = 0; n < (pack ? 8 : 20); n++)
      assert.ok(economy.battleReward(profile, energy.rules.monsterCoins, 9));
    assert.equal(p.coins, 25 + 240 + 16 * pack);
    assert.equal(energy.view(p).left, 0);
  }
  assert.equal(p.xp, 324);
  assert.ok(energy.purchase(p, offer(p, Date.now())));
  assert.equal(p.coins, 297);
  assert.equal(energy.lose(p), 20);
  assert.equal(energy.lose(p), 20);
  assert.equal(p.coins, 257);
}
console.log('PASS nine pack strategies, full day, protected funds, changed offer and projected risk');
