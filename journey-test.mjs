import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import economy from './online-economy.js';
import energy from './expedition-energy.js';

// Test exactly the counters shipped in the single-file web and Android client.
const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const code = html.slice(html.indexOf('function newJourney(){'), html.indexOf('// End of session counters'));
const { newJourney, journeyClock: clock, journeyUpdate: update, journeyTime: format } =
  runInNewContext(code + '\n({newJourney, journeyClock, journeyUpdate, journeyTime})');

const t = newJourney();
clock(t, 0, true, true);
clock(t, 3000, false);
clock(t, 200000, false);
clock(t, 300000, true, true);
clock(t, 380000, true); // no input for over a minute
assert.equal(t.elapsed, 63000);
clock(t, 400000, true, true);
clock(t, 401000, false);
assert.equal(format(t.elapsed), '00:01:04');
assert.equal(format(3723000), '01:02:03');

const j = newJourney(), profile = {}, p = economy.ensure(profile);
const record = activity => {
  const snapshot = economy.state(profile);
  update(j, { ...snapshot, activity });
  assert.equal(j.first + j.earned - j.spent - j.lost + j.other, p.coins);
  update(j, snapshot); // opening the shop or resuming must not repay the last event
};
record();
assert.equal(j.first, 25);
for (let i = 0; i < 10; i++) {
  assert.ok(economy.battleReward(profile, 12, 9));
  record('play');
}
assert.equal(energy.lose(p), 20);
record('defeat');
for (let i = 0; i < 40; i++) {
  economy.mined(profile, 2);
  record('play');
}
assert.equal(j.earned, 190); // includes one personal quest
assert.equal(j.xp, 270);
assert.equal(j.lost, 20);
assert.equal(j.used, 90);
const q = { ...energy.view(p), balance: p.coins, price: 80, amount: 40 };
assert.equal(energy.purchase(p, q), null);
record('shop');
assert.ok(energy.purchase(p, q));
record();
assert.equal(j.spent, 80);
assert.equal(j.added, 40);
assert.equal(j.synced, false);
energy.debit(p, 8);
record(); // another room, or a reply missed during disconnect
assert.equal(j.spent, 80);
assert.equal(j.other, -8);
assert.equal(j.synced, true);
assert.equal(energy.lose(p), 2);
record('defeat');
assert.equal(j.lost, 22);
const first = economy.state(profile);
const reset = { ...first, energy: { ...first.energy, day: first.energy.day + 1, packs: 0, left: 100 } };
update(j, reset);
update(j, reset);
assert.equal(j.days, 1);
assert.equal(j.used, 90);
assert.equal(j.added, 40);
update(j, { ...reset, activity: 'play', energy: { ...reset.energy, left: 99 }, coins: reset.coins+1 });
assert.equal(j.used, 91);
assert.equal(j.earned, 191);
assert.equal(j.other, -8);
assert.equal(newJourney().first, 0);
console.log('PASS journey time, idle, repeat snapshots, battle, losses, quests, purchases, other sessions and midnight');

// A server-confirmed loss may arrive first in a live update or on return.
// Never classify a different room's simultaneous change as a local loss.
for (const delivered of [true,false]) {
  for (const elsewhere of [0,5,-4]) {
    const trip = newJourney();
    const start = {...first,coins:37};
    update(trip,start);
    const lossId='first-loss';
    if(delivered)update(trip,{...start,coins:35,activity:'defeat',lossId});
    const returned={...start,coins:35+elsewhere,lossId,recoveredLoss:2};
    update(trip,returned);
    update(trip,returned);
    assert.equal(trip.lost,2);
    assert.equal(trip.other,elsewhere);
    assert.equal(trip.synced,elsewhere!==0);
    assert.equal(trip.before.coins,trip.first-trip.lost+trip.other);
    update(trip,{...returned,coins:33+elsewhere,lossId:'next-loss'});
    assert.equal(trip.lost,4);
  }
}
console.log('PASS missed and repeated losses with independent wallet changes');
