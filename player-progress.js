'use strict';
// The identity is the server-resolved character key, never a nickname or device token.
const economy = require('./online-economy');
const { randomUUID } = require('node:crypto');
const schema = `CREATE TABLE IF NOT EXISTS blokoria_player_progress (
 principal_key CHAR(64) PRIMARY KEY,
 progress JSONB NOT NULL,
 revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0),
 session_epoch TEXT NOT NULL DEFAULT '',
 legacy JSONB NOT NULL DEFAULT '{}'::jsonb
)`;

// Keep the highest remaining stack and the earned surplus in each other room.
// We cannot tell which of the remaining blocks came from a starter pack.
function combineStacks(stacks, starter) {
  let peak = 0,
    surplus = 0;
  for (const n of stacks) {
    peak = Math.max(peak, n);
    surplus += Math.max(0, n - starter);
  }
  return Math.min(starter, peak) + surplus;
}
function mergeLegacy(legacy) {
  const records = Object.values(legacy).map(economy.sanitizeProgress);
  if (!records.length) return economy.freshProgress();
  if (records.length === 1) return records[0];
  const p = economy.freshProgress();
  p.coins = combineStacks(
    records.map((r) => r.coins),
    p.coins,
  );
  for (const id of Object.keys(p.inv)) {
    p.inv[id] = combineStacks(
      records.map((r) => r.inv[id]),
      p.inv[id],
    );
  }
  let paid = 0;
  for (const r of records) {
    p.xp += r.xp;
    for (const name of Object.keys(p.stats)) p.stats[name] += r.stats[name];
    paid += r.questStep;
    p.questStep = Math.max(p.questStep, r.questStep);
  }
  // Quests are linear. Keep one reward per completed step and award any
  // newly completed steps exactly once after combining the counters.
  const duplicates = paid - p.questStep;
  p.coins = Math.max(0, p.coins - duplicates * economy.QUEST_COINS);
  p.xp = Math.max(0, p.xp - duplicates * economy.QUEST_XP);
  economy.advance(p);
  return economy.sanitizeProgress(p);
}

function postgresProgress(pool) {
  const entries = new Map(),
    loading = new Map();
  async function read(key) {
    const existing = await pool.query(
      'SELECT progress,revision,session_epoch FROM blokoria_player_progress WHERE principal_key=$1',
      [key],
    );
    if (existing.rowCount) return existing.rows[0];
    const { rows } = await pool.query(
      `SELECT code,guest_profiles -> ($1::text) -> 'progress' AS progress
   FROM blokoria_room_saves WHERE guest_profiles ? $1`,
      [key],
    );
    const legacy = Object.fromEntries(rows.filter((r) => r.progress).map((r) => [r.code, r.progress]));
    const initial = mergeLegacy(legacy);
    const added = await pool.query(
      `INSERT INTO blokoria_player_progress(principal_key,progress,legacy,session_epoch)
   VALUES ($1,$2,$3,$4) ON CONFLICT(principal_key) DO NOTHING RETURNING progress,revision,session_epoch`,
      [key, initial, legacy, randomUUID()],
    );
    if (added.rowCount) return added.rows[0];
    // A concurrent first visit already published the canonical balance.
    return (
      await pool.query('SELECT progress,revision,session_epoch FROM blokoria_player_progress WHERE principal_key=$1', [
        key,
      ])
    ).rows[0];
  }
  function progressFor(key) {
    if (entries.has(key)) return entries.get(key).value;
    if (!loading.has(key)) {
      const pending = read(key)
        .then((row) => {
          const value = economy.sanitizeProgress(row.progress);
          entries.set(key, { value, epoch: row.session_epoch, revision: row.revision, saved: JSON.stringify(value) });
          return value;
        })
        .finally(() => loading.delete(key));
      loading.set(key, pending);
    }
    return loading.get(key);
  }
  // Capture the same instant as the world snapshots, before any async I/O.
  function snapshot(keys) {
    const changes = [];
    for (const key of keys) {
      const entry = entries.get(key);
      const json = JSON.stringify(economy.sanitizeProgress(entry.value));
      if (json !== entry.saved) changes.push({ key, entry, json });
    }
    return changes;
  }
  async function write(db, changes) {
    for (const { key, entry, json } of changes) {
      const result = await db.query(
        `UPDATE blokoria_player_progress SET progress=$2,revision=revision+1
    WHERE principal_key=$1 AND revision=$3`,
        [key, json, entry.revision],
      );
      if (!result.rowCount)
        throw Error('Stale character revision, refusing to overwrite newer progress');
    }
  }
  function committed(changes) {
    for (const { entry, json } of changes) {
      entry.saved = json;
      entry.revision++;
    }
  }
  // Check only the batch whose COMMIT reply was lost. Row locks wait out
  // any in-flight commit. Never accept another writer's conflicting balance.
  async function reconcile(db, changes) {
    let applied = 0;
    for (const { key, entry, json } of changes) {
      const { rows } = await db.query(
        'SELECT revision, progress=$2::jsonb AS matches FROM blokoria_player_progress WHERE principal_key=$1 FOR UPDATE',
        [key, json],
      );
      const row = rows[0];
      if (row?.revision === entry.revision) continue;
      if (row?.revision !== entry.revision + 1 || !row.matches)
        throw Error('Conflicting character revision during save recovery');
      applied++;
    }
    if (applied && applied !== changes.length) throw Error('Inconsistent save batch');
    if (applied) committed(changes);
  }
  function forget(key) { entries.delete(key); }
  function epoch(key) { return entries.get(key)?.epoch || ''; }
  return { progressFor, snapshot, write, committed, reconcile, forget, epoch };
}
module.exports = { schema, mergeLegacy, postgresProgress };
