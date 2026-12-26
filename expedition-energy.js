'use strict';
// Server clock, one wallet per resolved character. No payment API or real currency.
const DAY = 86400000;
const rules = Object.freeze({
  daily: 100,
  action: 1,
  prize: 5,
  pack: 40,
  price: 80,
  maxPacks: 2,
  threshold: 10,
  lossPercent: 20,
  lossCap: 20,
});
const day = (now) => Math.floor(now / DAY);
const capacity = (packs) => rules.daily + packs * rules.pack;
function sanitize(raw, balance) {
  if (!Number.isSafeInteger(raw?.day) || raw.day < 0) return undefined;
  const bounded = (n, max) => (Number.isSafeInteger(n) ? Math.min(max, Math.max(0, n)) : 0);
  const packs = bounded(raw.packs, rules.maxPacks);
  return {
    day: raw.day,
    packs,
    left: bounded(raw.left, capacity(packs)),
    loot: bounded(raw.loot, balance),
  };
}
function current(p, now) {
  const stored = p.expedition;
  return stored && stored.day >= day(now)
    ? stored
    : { day: day(now), left: rules.daily, packs: 0, loot: 0 };
}
function risk(e) {
  return Math.min(rules.lossCap, Math.floor((e.loot * rules.lossPercent) / 100));
}
function view(p, now = Date.now()) {
  const e = current(p, now);
  return { ...e, risk: risk(e), rules };
}
function spend(p, amount, now = Date.now()) {
  const e = current(p, now);
  if (!Number.isSafeInteger(amount) || amount <= 0 || e.left < amount) return false;
  e.left -= amount;
  p.expedition = e;
  return true;
}
function lose(p, now = Date.now()) {
  const e = current(p, now),
    lost = Math.min(p.coins, risk(e));
  if (lost) {
    p.coins -= lost;
    e.loot -= lost;
  }
  return lost;
}
function purchase(p, quote, now = Date.now()) {
  const e = current(p, now);
  // Day and pack count identify a single offer, also on another linked device.
  if (
    quote.balance !== p.coins ||
    quote.left !== e.left ||
    quote.day !== e.day ||
    quote.packs !== e.packs ||
    quote.price !== rules.price ||
    quote.amount !== rules.pack
  )
    return 'Oferta się zmieniła. Sprawdź saldo.';
  if (e.packs >= rules.maxPacks) return 'Dzienny limit doładowań wykorzystany.';
  if (e.left > rules.threshold) return 'Masz jeszcze zapas energii.';
  if (p.coins < rules.price) return 'Za mało monet. Jutro energia odnowi się bezpłatnie.';
  p.coins -= rules.price;
  // Spend the at-risk part first so it can never expose older coins to a loss.
  e.loot = Math.max(0, e.loot - rules.price);
  e.left += rules.pack;
  e.packs++;
  p.expedition = e;
  return null;
}
module.exports = { rules, day, view, sanitize, spend, lose, purchase };
