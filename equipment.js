'use strict';

const energy = require('./expedition-energy');
const recipes = {
  blade: [
    { name: 'Kamienny miecz', price: 40, cost: { 3: 3, 4: 2 } },
    { name: 'Kryształowy miecz', price: 120, cost: { 6: 3, 8: 4 } },
  ],
  armor: [
    { name: 'Kamienna zbroja', price: 45, cost: { 3: 5, 4: 2 } },
    { name: 'Kryształowa zbroja', price: 110, cost: { 3: 6, 6: 3 } },
  ],
};
const period = [0, 4, 3];
function sanitize(raw) {
  const level = (v) => (v === 1 || v === 2 ? v : 0);
  const blade = level(raw?.blade),
    armor = level(raw?.armor);
  if (!blade && !armor) return undefined;
  const charge =
    Number.isSafeInteger(raw.charge) && raw.charge >= 0 && raw.charge < period[armor] ? raw.charge : 0;
  return { blade, armor, charge };
}
function preview(p, slot) {
  if (typeof slot !== 'string' || !Object.hasOwn(recipes, slot)) return null;
  const level = p.gear?.[slot] || 0;
  const recipe = recipes[slot][level];
  if (!recipe) return null;
  const stock = Object.fromEntries(Object.keys(recipe.cost).map((id) => [id, p.inv[id]]));
  return { ...recipe, slot, level, stock, balance: p.coins };
}
function view(p) {
  const { blade = 0, armor = 0, charge = 0 } = p.gear || {};
  return {
    blade,
    armor,
    charge,
    period: period[armor],
    next: { blade: preview(p, 'blade'), armor: preview(p, 'armor') },
  };
}
// Levels only increase. After one spend succeeds the former quote is invalid,
// including in a second room or on a linked device sharing this same object.
function upgrade(p, m, now = Date.now()) {
  const q = preview(p, m.slot);
  if (
    !q ||
    q.level !== m.level ||
    q.balance !== m.balance ||
    q.price !== m.price ||
    Object.keys(q.cost).some((id) => m.cost?.[id] !== q.cost[id] || m.stock?.[id] !== q.stock[id])
  )
    return 'Oferta się zmieniła. Sprawdź poziom i zasoby.';
  if (p.coins < q.price || Object.keys(q.cost).some((id) => q.stock[id] < q.cost[id]))
    return 'Brakuje monet lub materiałów.';
  energy.debit(p, q.price, now);
  for (const [id, n] of Object.entries(q.cost)) p.inv[id] -= n;
  const gear = (p.gear ??= { blade: 0, armor: 0, charge: 0 });
  gear[q.slot]++;
  // If the previous armor had a block ready, keep it ready.
  if (q.slot === 'armor') gear.charge = Math.min(gear.charge, period[gear.armor] - 1);
  return null;
}
function power(p, kind) {
  const level = p?.gear?.blade;
  if (!level) return 1;
  return level === 2 && (kind === 'boss' || kind === 'golem') ? 3 : 2;
}
function block(p) {
  const gear = p?.gear;
  if (!gear?.armor) return false;
  if (++gear.charge < period[gear.armor]) return false;
  gear.charge = 0;
  return true;
}
module.exports = { sanitize, view, upgrade, power, block };
