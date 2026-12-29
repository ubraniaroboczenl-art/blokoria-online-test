// Fourteen days per character. Keep attempted actions identical in each pair,
// including play after energy runs out. Durations are inputs, not telemetry.
import assert from 'node:assert/strict';
import economy from './online-economy.js';
import energy from './expedition-energy.js';
import limits from './reward-limits.js';
import equipment from './equipment.js';
import healing from './camp-healing.js';
import terrain from './world-generator.js';

let now;
function campaign(style, maxPacks) {
  const profile = {progress: economy.freshProgress()};
  let p = profile.progress;
  const world = terrain.createWorld(), cells = new Map(), exhausted = [];
  for (let k = 0; k < world.length; k++) {
    if (Math.floor(k / terrain.N) % terrain.Y === 0) continue;
    if (!cells.has(world[k])) cells.set(world[k], []);
    cells.get(world[k]).push(k);
  }
  const totals = {income: 0, losses: 0, supplies: 0, packs: 0, paidWins: 0, wins: 0};
  function reload() {
    const saved = economy.sanitizeProgress(JSON.parse(JSON.stringify(p)));
    assert.deepEqual(saved, p);
    profile.progress = p = saved;
  }
  function reject(attempt) {
    const before = structuredClone(p);
    assert.ok(attempt());
    assert.deepEqual(p, before);
  }
  function quote() {
    const {day, loot, left, packs} = energy.view(p);
    return {day, loot, left, packs, balance: p.coins, price: 80, amount: 40};
  }
  for (let day = 1; day <= 14; day++) {
    const start = now = Date.UTC(2026, 0, day, 12);
    const daily = energy.view(p);
    assert.deepEqual([daily.left, daily.loot, daily.packs], [100, 0, 0]);
    let spent = 0;
    function action(seconds, cost, perform) {
      now += seconds * 1000;
      const first = energy.view(p);
      if (!first.left && first.packs < maxPacks) {
        const order = quote();
        assert.equal(energy.purchase(p, order), null);
        totals.packs++;
        reload();
        reject(() => energy.purchase(p, order));
      }
      const before = energy.view(p), balance = p.coins, xp = p.xp, step = p.questStep;
      const active = before.left >= cost;
      perform(active);
      if (!active) {
        assert.equal(p.coins - balance, (p.questStep - step) * 30);
        assert.equal(p.xp - xp, (p.questStep - step) * 20);
      }
      totals.income += p.coins - balance;
      spent += active ? cost : 0;
      assert.equal(energy.view(p).left, 100 + 40 * before.packs - spent);
      if (spent === 100 && active) exhausted.push((now - start) / 1000);
    }
    function block(id) {
      // A given terrain cell is never mined twice, even on another day.
      const build = id === 0, kind = build ? 'placed' : 'mined', k = cells.get(id).pop();
      assert.equal(world[k], id);
      action(id === 10 ? 45 : id === 6 ? 20 : build ? 5 : 4, id === 10 ? 5 : 1, () => {
        assert.ok(limits.claimCell(p, kind, k));
        assert.ok(build ? economy.placed(profile, 2) : economy.mined(profile, id));
        world[k] = build ? 2 : 0;
        if (spent === 0) reload();
        assert.equal(limits.claimCell(p, kind, k), false);
      });
    }
    function win() {
      action(40, 5, active => {
        assert.ok(limits.claimFight(p, 'mob0', now, 20000));
        const grant = economy.settleBattle(profile, 12, 9);
        assert.equal(grant.earned, active);
        totals.paidWins += Number(active);
        totals.wins++;
        if (totals.wins % 4 === 0) reload();
        assert.equal(limits.claimFight(p, 'mob0', now + 19999, 20000), false);
      });
    }
    function defeat() {
      now += 35000;
      const before = structuredClone(p), loss = Math.min(20, Math.floor(energy.view(p).loot / 5));
      assert.equal(energy.lose(p), loss);
      totals.losses += loss;
      before.coins -= loss;
      before.expedition.loot -= loss;
      assert.deepEqual(p, before);
    }
    function upgrade() {
      const order = equipment.view(p).next.blade;
      assert.equal(equipment.upgrade(p, order), null);
      totals.supplies += order.price;
      reload();
      reject(() => equipment.upgrade(p, order));
    }
    if (style === 'builder') {
      for (let i = 0; i < 90; i++) { block(1); block(0); }
    } else if (style === 'explorer') {
      for (let round = 0; round < 9; round++) {
        // Always 10 non-combat energy per round. Early treasure replaces
        // five normal actions. Recipes use the wood actually in the backpack.
        if (round === 0 && day <= 5) block(10);
        else { block(1); block(1); block(1); block(0); block(0); }
        if (round < 2) {
          block(4); block(4);
          action(8, 1, () => assert.ok(economy.craft(profile, 'planks')));
        } else { block(1); block(1); block(0); }
        block(round === 0 || (day === 1 && round < 3) ? 6 : 1);
        block(0);
        win(); win();
        if (day === 1 && [0, 3].includes(round)) upgrade();
        if (round === 2 || round === 7) defeat();
      }
    } else {
      for (let i = 1; i <= 36; i++) {
        win();
        if (i % 4 === 3) defeat();
      }
    }
    if (style !== 'builder') {
      const peer = {state: {x: 20.5, z: 20.5}, guestKey: 'test',
        profile: {progress: p, hp: 3, maxHp: 5, mobWounds: 2}};
      const offer = healing.offer(peer);
      assert.equal(healing.confirm(peer, offer), null);
      totals.supplies += offer.price;
      reject(() => healing.confirm(peer, offer));
    }
    assert.equal(spent, 100 + maxPacks * 40);
    assert.equal(energy.view(p).left, 0);
    if (maxPacks === 2) reject(() => energy.purchase(p, quote()));
    assert.equal(p.coins, 25 + totals.income - totals.losses - totals.supplies - totals.packs * 80);
    reload();
  }
  assert.equal(exhausted.length, 14);
  return {style, ...totals, coins: p.coins, xp: p.xp, quests: p.questStep,
    seconds: [Math.min(...exhausted), Math.max(...exhausted)], stats: p.stats, inv: p.inv};
}

const clock = Date.now;
try {
  Date.now = () => now;
  // Snapshot the published figures independently of the simulation.
  // Columns are income, losses, upgrades/healing, closing wallet, XP, paid wins.
  for (const [style, time, a, b] of [
    ['builder', [450, 450], [1460, 0, 0, 1485, 4940, 0], [2580, 0, 0, 365, 8860, 0]],
    ['explorer', [677, 732], [2788, 455, 384, 1974, 4076, 140], [4692, 247, 384, 1846, 7100, 252]],
    ['hunter', [975, 975], [3360, 2254, 224, 907, 2520, 280], [6048, 2240, 224, 1369, 4536, 504]],
  ]) {
    const free = campaign(style, 0), extended = campaign(style, 2);
    assert.deepEqual(free.stats, extended.stats);
    assert.deepEqual(free.inv, extended.inv);
    assert.deepEqual(free.seconds, extended.seconds);
    assert.deepEqual(free.seconds, time);
    for (const [result, expected, packs] of [[free, a, 0], [extended, b, 28]]) {
      const {income, losses, supplies, coins, xp, paidWins} = result;
      assert.deepEqual([income, losses, supplies, coins, xp, paidWins], expected);
      assert.equal(result.packs, packs);
      console.log('PASS 14 days', {style, packs, time, coins, xp, losses, paidWins});
    }
  }
} finally {
  Date.now = clock;
}
