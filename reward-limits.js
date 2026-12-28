'use strict';
// All online rooms start with the same terrain. Keep rewards on the character,
// not on a socket, a room code, or a particular device.
const { N, Y } = require('./world-generator');
const CELLS = N * Y * N;
const DAY_MS = 86400000;
const day = (now) => Math.floor(now / DAY_MS);

// Sparse words cover 32 cells each. Even a full day's activity is bounded.
function words(source) {
  const result = {};
  if (!source || typeof source !== 'object' || Array.isArray(source)) return result;
  for (const [k, v] of Object.entries(source)) {
    const i = Number(k);
    if (
      Number.isInteger(i) &&
      i >= 0 &&
      i < CELLS / 32 &&
      String(i) === k &&
      Number.isInteger(v) &&
      v > 0 &&
      v <= 0xffffffff
    )
      result[k] = v;
  }
  return result;
}
function sanitize(raw) {
  if (!Number.isSafeInteger(raw?.day) || raw.day < 0) return undefined;
  const next = {};
  for (const [key, until] of Object.entries(raw.next || {})) {
    if (/^(mob[0-4]|mane|pvp)$/.test(key) && Number.isSafeInteger(until) && until > 0) next[key] = until;
  }
  // Do not expire on read: old backups must still validate on a later day.
  return { day: raw.day, mined: words(raw.mined), placed: words(raw.placed), next };
}
function ledger(progress, now) {
  const prior = progress.rewards;
  if (!prior || prior.day < day(now)) {
    progress.rewards = { day: day(now), mined: {}, placed: {}, next: prior?.next || {} };
  }
  return progress.rewards;
}
function alreadyMined(progress, cell, now) {
  const prior = progress.rewards;
  return !!(prior && prior.day >= day(now) && (prior.mined[cell >>> 5] & (1 << (cell & 31))));
}
function claimCell(progress, kind, cell, now = Date.now()) {
  if (!Number.isInteger(cell) || cell < 0 || cell >= CELLS || !['mined', 'placed'].includes(kind))
    return false;
  const map = ledger(progress, now)[kind],
    i = cell >>> 5,
    bit = 1 << (cell & 31);
  if (map[i] & bit) return false;
  map[i] = ((map[i] || 0) | bit) >>> 0;
  return true;
}
function claimFight(progress, id, now, delay) {
  const next = ledger(progress, now).next;
  if (next[id] > now) return false;
  next[id] = now + delay;
  return true;
}
module.exports = { sanitize, claimCell, claimFight, alreadyMined };
