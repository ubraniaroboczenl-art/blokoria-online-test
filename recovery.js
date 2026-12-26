'use strict';
const { createHash, randomBytes } = require('node:crypto');
const { validKey } = require('./device-links');
const guard = require('./restore-guard');

// Only a digest is kept while the player writes the key down. An interrupted
// setup must leave an existing key intact.
const schema = `CREATE TABLE IF NOT EXISTS blokoria_recovery_keys (
 principal_key CHAR(64) PRIMARY KEY,
 key_hash CHAR(64) NOT NULL UNIQUE,
 room_code CHAR(6) NOT NULL
)`;
function digest(code) {
  if (typeof code !== 'string' || code.length > 64) return null;
  const raw = code.replace(/[\s-]/g, '').toUpperCase();
  if (!/^[A-F0-9]{32}$/.test(raw)) return null;
  return createHash('sha256')
    .update('blokoria-recovery-v1:' + raw)
    .digest('hex');
}
function prepare() {
  const code = randomBytes(16).toString('hex').toUpperCase().match(/.{4}/g).join('-');
  return { code, hash: digest(code) };
}

// Pairing and recovery both change who can act as a character. Serialize only
// these infrequent operations, including invalidation of pending pairing codes.
async function transaction(pool, work, { changesIdentity = true } = {}) {
  const db = await pool.connect();
  let discard = false;
  try {
    await db.query('BEGIN');
    await db.query('SELECT pg_advisory_xact_lock(28640, 2)');
    const result = await work(db);
    // Update the restore fence in the SAME transaction as any identity
    // change. The read-only lost-reply probe does not alter identity.
    const finish = result.ok && changesIdentity && await guard.advance(db);
    await db.query(result.ok ? 'COMMIT' : 'ROLLBACK');
    // A confirmed primary commit must be reported to the game even if the
    // registry goes offline. Its pending record blocks further changes.
    if (finish) await finish().catch(() => console.error('[registry] check pending change before recovery'));
    return result;
  } catch (error) {
    // On a timeout the session may still have an open transaction.
    discard = true;
    throw error;
  } finally {
    db.release(discard);
  }
}
async function resolve(db, device) {
  if (!validKey(device)) return null;
  const { rows } = await db.query(
    'SELECT principal_key FROM blokoria_device_bindings WHERE device_key=$1',
    [device],
  );
  return rows[0]?.principal_key ?? device;
}
async function unavailable(db, device) {
  const result = await db.query(
    'SELECT 1 FROM blokoria_device_bindings WHERE device_key=$1 OR principal_key=$1 LIMIT 1',
    [device],
  );
  if (result.rowCount) return 'already-linked';
  const used = await db.query(
    `SELECT 1 FROM blokoria_recovery_keys WHERE principal_key=$1
 UNION ALL SELECT 1 FROM blokoria_player_progress WHERE principal_key=$1
 UNION ALL SELECT 1 FROM blokoria_room_saves WHERE guest_profiles ? $1 OR room_security->>'ownerKey'=$1
 LIMIT 1`,
    [device],
  );
  return used.rowCount ? 'already-played' : null;
}
function createRecovery(pool) {
  async function activateRecovery(device, principal, hash, room) {
    if (!validKey(principal) || !validKey(hash) || !/^[A-F0-9]{6}$/.test(room)) return { ok: false };
    return transaction(pool, async (db) => {
      if ((await resolve(db, device)) !== principal) return { ok: false };
      await db.query(
        `INSERT INTO blokoria_recovery_keys(principal_key,key_hash,room_code)
    VALUES ($1,$2,$3) ON CONFLICT(principal_key) DO UPDATE
    SET key_hash=EXCLUDED.key_hash,room_code=EXCLUDED.room_code`,
        [principal, hash, room],
      );
      return { ok: true };
    });
  }
  async function recoverAvatar(code, device) {
    const hash = digest(code);
    if (!hash || !validKey(device)) return { ok: false, reason: 'invalid' };
    return transaction(pool, async (db) => {
      const { rows } = await db.query(
        'DELETE FROM blokoria_recovery_keys WHERE key_hash=$1 RETURNING principal_key,room_code',
        [hash],
      );
      if (!rows.length) return { ok: false, reason: 'invalid' };
      const { principal_key: principal, room_code: room } = rows[0];
      if (principal === device) return { ok: false, reason: 'same' };
      const reason = await unavailable(db, device);
      if (reason) return { ok: false, reason }; // rollback preserves the key
      await db.query('DELETE FROM blokoria_link_codes WHERE principal_key=$1', [principal]);
      // A never-linked browser defaults to its own device hash. Override that
      // fallback for the original phone as well as retiring all linked devices.
      // Preserve unrelated mappings on subsequent recoveries.
      await db.query(
        `INSERT INTO blokoria_device_bindings(device_key,principal_key,created_at)
    VALUES ($1,$1,$2) ON CONFLICT(device_key) DO NOTHING`,
        [principal, Date.now()],
      );
      const old = await db.query(
        'SELECT device_key FROM blokoria_device_bindings WHERE principal_key=$1',
        [principal],
      );
      for (const { device_key } of old.rows) {
        await db.query('UPDATE blokoria_device_bindings SET principal_key=$1 WHERE device_key=$2', [
          randomBytes(32).toString('hex'),
          device_key,
        ]);
      }
      await db.query(
        'INSERT INTO blokoria_device_bindings(device_key,principal_key,created_at) VALUES ($1,$2,$3)',
        [device, principal, Date.now()],
      );
      return { ok: true, principal, room };
    });
  }
  return { activateRecovery, recoverAvatar };
}
module.exports = { schema, digest, prepare, transaction, resolve, unavailable, createRecovery };
