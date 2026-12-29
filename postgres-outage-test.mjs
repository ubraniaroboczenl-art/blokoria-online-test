// Only interrupt connections to a brand-new database inside a local test cluster.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { setTimeout as wait } from 'node:timers/promises';
import { WebSocket } from 'ws';
import pg from 'pg';
import storage from './room-storage.js';
import world from './world-generator.js';

const url = new URL(process.env.BLOKORIA_TEST_POSTGRES_URL);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname) && !url.search, 'Local test database required');
const admin = new pg.Client({ connectionString: url.href });
const name = 'blokoria_outage_' + randomBytes(8).toString('hex');
url.pathname = '/' + name;
const db = new pg.Client({ connectionString: url.href });
const token = randomBytes(32).toString('hex'),
  identity = storage.guestKey(token);
let game,
  port,
  log = '',
  interrupted = false;
async function until(check, label) {
  const deadline = Date.now() + 14000;
  while (!(await check())) {
    if (game && (game.exitCode !== null || game.signalCode !== null))
      throw Error('Game process stopped during ' + label);
    if (Date.now() > deadline) throw Error('Timed out waiting for ' + label);
    await wait(35);
  }
}
async function start() {
  const listener = createServer().listen(0, '127.0.0.1');
  await once(listener, 'listening');
  port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  log = '';
  game = spawn(process.execPath, ['server.js'], {
    cwd: new URL('./', import.meta.url),
    env: { ...process.env, BLOKORIA_DATABASE_URL: url.href, BLOKORIA_DATA_DIR: '', BLOKORIA_DB_REFERENCE_BYTES: '1234567', PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  for (const pipe of [game.stdout, game.stderr])
    pipe.on('data', (data) => {
      log += data;
    });
  await until(() => log.includes('http://localhost:' + port), 'startup');
}
async function stop(restore = false) {
  if (!game || game.exitCode !== null || game.signalCode !== null) return;
  const done = once(game, 'exit');
  game.kill('SIGTERM');
  if (restore) {
    await wait(850);
    await resume();
  }
  const [code] = await done;
  game = null;
  assert.equal(code, 0, 'clean shutdown');
}
async function interrupt() {
  await admin.query('ALTER DATABASE ' + name + ' ALLOW_CONNECTIONS false');
  interrupted = true;
  await admin.query('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1 AND pid<>$2', [
    name,
    db.processID,
  ]);
}
async function resume() {
  if (interrupted) await admin.query('ALTER DATABASE ' + name + ' ALLOW_CONNECTIONS true');
  interrupted = false;
}
async function enter(code) {
  const ws = new WebSocket('ws://127.0.0.1:' + port + '/ws'),
    inbox = [];
  ws.on('message', (raw) => inbox.push(JSON.parse(raw)));
  const send = (m) => ws.send(JSON.stringify(m));
  async function read(type, pred = () => true) {
    const matches = (m) => m.type === type && pred(m);
    await until(() => inbox.some(matches), type);
    return inbox.splice(inbox.findIndex(matches), 1)[0];
  }
  await once(ws, 'open');
  send({ type: code ? 'join' : 'create', nick: 'Tester', code, guestToken: token, compact: true });
  const welcome = await read('welcome'),
    progress = await read('adv_progress');
  return { send, read, welcome, progress, ws };
}
async function wallet() {
  const { rows } = await db.query(
    'SELECT progress,revision FROM blokoria_player_progress WHERE principal_key=$1',
    [identity],
  );
  return rows[0];
}
async function status() {
  const r = await fetch('http://127.0.0.1:' + port + '/status.json');
  assert.equal(r.headers.get('cache-control'), 'no-store');
  const data = await r.json();
  assert.equal(r.status, data.ok ? 200 : 503);
  for (const secret of [token, identity, name, url.href]) assert(!JSON.stringify(data).includes(secret));
  assert.doesNotMatch(JSON.stringify(data), /capacity|reference_bytes|projection_14d|CRITICAL/i);
  return data;
}
async function scenario() {
  await start();
  await until(async () => (await status()).ok, 'first readiness check');
  await until(() => log.includes('[lab-capacity] CRITICAL bytes='), 'private threshold warning');
  assert.match(log, /reference_bytes=1234567/);
  const health = await fetch('http://127.0.0.1:' + port + '/health');
  assert.equal(health.status, 200);
  assert.doesNotMatch(await health.text(), /capacity|reference_bytes|projection_14d|CRITICAL/i);
  assert.equal((await fetch('http://127.0.0.1:' + port + '/capacity-monitor.js')).status, 404);
  console.log('PASS private capacity warning, normal public health');
  const a = await enter(),
    b = await enter();
  const mine = { type: 'block', x: 18, y: 3, z: 18, id: 0 };
  a.send(mine);
  await a.read('adv_progress', (p) => p.coins === 26);
  assert.equal(a.welcome.canSave, true);
  a.send({type:'checkpoint',id:1});
  assert.equal((await a.read('checkpoint_result',m=>m.id===1)).ok,true);
  assert.equal((await wallet()).progress.coins,26);
  console.log('PASS checkpoint confirmed only after durable progress');
  await interrupt();
  await wait(300);
  assert.equal(game.exitCode, null, 'Loss of an idle PostgreSQL connection crashed the game');
  console.log('PASS idle PostgreSQL disconnect did not end the game');
  const block = (x, z, id = 0, y = 3) => ({ type: 'block', x, y, z, id });
  for (let x = 18; x < 22; x++) for (let z = 18; z < 20; z++) if (x !== 18 || z !== 18) a.send(block(x, z));
  await Promise.all([a, b].map((p) => p.read('save_status', (s) => s.delayed)));
  assert.equal((await status()).saves, 'delayed');
  b.send({type:'checkpoint',id:2});
  assert.equal((await b.read('checkpoint_result',m=>m.id===2)).ok,false);
  console.log('PASS no false checkpoint receipt during outage');
  assert.equal((await fetch('http://127.0.0.1:' + port + '/health')).status, 200);
  await until(async () => (await status()).database === 'unavailable', 'failed readiness check');
  const initial = await a.read('adv_progress', (p) => p.stats.mined === 8);
  assert.equal(initial.coins, 63);
  b.send(block(19, 22, 4, 4));
  const offer = await a.read('adv_progress', (p) => p.coins === 64);
  const order = { ...offer.gear.next.blade, type: 'gear_upgrade' };
  a.send(order);
  assert.ok((await a.read('gear_result')).ok);
  b.send(order);
  assert.equal((await b.read('gear_result')).ok, false);
  const last = await b.read('adv_progress', (p) => p.gear.blade === 1);
  assert.equal(last.coins, 24);
  assert.equal(last.xp, 55);
  assert.equal(last.inv[4], 4);
  assert.equal(last.inv[3], 2);
  await wait(1800); // Keep the database unavailable through at least one retry.
  assert.equal((await wallet()).progress.coins, 26);
  const codes = [a.welcome.code, b.welcome.code];
  async function checkWorlds() {
    const { rows } = await db.query('SELECT code,world FROM blokoria_room_saves');
    assert.equal(rows.length, 2);
    for (const [i, code] of codes.entries()) {
      const bytes = rows.find((r) => r.code === code).world;
      assert.equal(bytes[world.index(21, 3, 19)], i === 0 ? 0 : 1);
      assert.equal(bytes[world.index(19, 4, 22)], i === 1 ? 4 : 0);
    }
  }
  const since = performance.now();
  await resume();
  await Promise.all([a, b].map((p) => p.read('save_status', (s) => !s.delayed)));
  await checkWorlds();
  assert.equal((await wallet()).progress.coins, 24);
  console.log(
    'PASS queued edits in two rooms, one mission payout and one sword purchase, recovery ms',
    Math.round(performance.now() - since),
  );

  await until(async () => (await status()).ok, 'recovered readiness');
  console.log('PASS public status detects delayed saves and PostgreSQL loss while HTTP remains live, then recovers');

  // Block a world write after the character update, then break the connection.
  // PostgreSQL must roll back BOTH changes before the retry.
  await db.query('BEGIN');
  try {
    await db.query('LOCK TABLE blokoria_room_saves IN SHARE MODE');
    a.send(block(21, 22, 2, 4));
    await a.read('adv_progress', (p) => p.stats.placed === 2);
    await until(
      async () =>
        Number(
          (
            await admin.query(
              "SELECT COUNT(*) FROM pg_stat_activity WHERE datname=$1 AND wait_event_type='Lock' AND query LIKE 'INSERT INTO blokoria_room_saves%'",
              [name],
            )
          ).rows[0].count,
        ) > 0,
      'in-flight write',
    );
    await interrupt();
    await a.read('save_status', (s) => s.delayed);
  } finally {
    await db.query('ROLLBACK');
  }
  assert.equal((await wallet()).progress.coins, 24);
  b.send({ type: 'adv_craft', recipe: 'planks' });
  const crafted = await a.read('adv_progress', (p) => p.stats.crafted === 4);
  assert.equal(crafted.coins, 26);
  await resume();
  await a.read('save_status', (s) => !s.delayed);
  assert.equal((await wallet()).progress.coins, 26);
  console.log('PASS transaction rollback, later crafting and fresh retry');

  // Hold a write long enough to show the warning, while keeping the sockets open.
  await db.query('BEGIN');
  try {
    await db.query('LOCK TABLE blokoria_room_saves IN SHARE MODE');
    a.send({ type: 'adv_team', team: 'blue' });
    await a.read('save_status', (s) => s.delayed);
    await wait(3000); // Exceed the server statement timeout.
  } finally {
    await db.query('ROLLBACK');
  }
  await a.read('save_status', (s) => !s.delayed);
  const team = await db.query(
    "SELECT guest_profiles -> ($1::text) ->> 'team' AS team FROM blokoria_room_saves WHERE code=$2",
    [identity, codes[0]],
  );
  assert.equal(team.rows[0].team, 'blue');
  console.log('PASS slow database warning, statement timeout and save retry');

  // A short outage can also overlap a deploy.
  await interrupt();
  a.send(block(20, 21, 3, 4));
  const final = await b.read('adv_progress', (p) => p.stats.placed === 3);
  assert.equal(final.coins, 27);
  await a.read('save_status', (s) => s.delayed);
  await stop(true);
  await checkWorlds();
  const saved = (await wallet()).progress;
  assert.equal(saved.coins, 27);
  assert.equal(saved.gear.blade, 1);
  await start();
  for (const [i, code] of codes.entries()) {
    const p = await enter(code);
    assert.deepEqual(p.progress, final);
    const bytes = Buffer.from(p.welcome.world, 'base64');
    assert.equal(bytes[world.index(21, 4, 22)], i === 0 ? 2 : 0);
    assert.equal(bytes[world.index(20, 4, 21)], i === 0 ? 3 : 0);
    assert.equal(p.welcome.saveDelayed, false);
  }
  await stop();
  console.log('PASS database recovery during shutdown and exact balances after restart');
}
// Test only: let the real database commit but simulate a lost response at the
// driver boundary. The original request must not be blindly repeated.
async function lostReply() {
  const { createPostgresRoomStore } = await import('./postgres-room-storage.js');
  const status = [];
  const store = createPostgresRoomStore(url.href, (value) => status.push(value));
  const original = pg.Client.prototype.query;
  try {
    await store.load();
    const room = await store.findRoom(
      (await db.query('SELECT code FROM blokoria_room_saves LIMIT 1')).rows[0].code,
    );
    const p = await store.progressFor(identity);
    room.members.add({ guestKey: identity, profile: { progress: p } });
    const before = await wallet();
    let lost = false;
    pg.Client.prototype.query = function (sql, ...args) {
      const result = original.call(this, sql, ...args);
      if (this !== db && !lost && sql === 'COMMIT') {
        lost = true;
        return result.then(() => {
          throw Error('Simulated lost COMMIT response');
        });
      }
      return result;
    };
    p.coins += 2;
    store.schedule(room);
    await until(() => status[0] === true, 'lost reply');
    assert.equal((await wallet()).revision, before.revision + 1);
    p.coins += 3;
    store.schedule(room);
    await until(() => status[1] === false, 'reconciled commit');
    const after = await wallet();
    assert.equal(after.revision, before.revision + 2);
    assert.equal(after.progress.coins, before.progress.coins + 5);
    console.log('PASS lost COMMIT acknowledgement resolved before next save');
  } finally {
    pg.Client.prototype.query = original;
    await store.flush([]);
  }
}

async function checkConflict() {
  const progress = (await import('./player-progress.js')).default.postgresProgress(db);
  const p = await progress.progressFor(identity);
  p.coins++;
  const changes = progress.snapshot([identity]);
  await db.query('BEGIN');
  try {
    await db.query(
      "UPDATE blokoria_player_progress SET revision=revision+1,progress=jsonb_set(progress,'{coins}','999'::jsonb) WHERE principal_key=$1",
      [identity],
    );
    await assert.rejects(progress.reconcile(db, changes), /Conflicting character/);
    await assert.rejects(progress.write(db, changes), /Stale character/);
    assert.equal((await wallet()).progress.coins, 999);
    console.log('PASS conflicting revision is never overwritten');
  } finally {
    await db.query('ROLLBACK');
  }
}

await admin.connect();
try {
  await admin.query('CREATE DATABASE ' + name);
  try {
    await db.connect();
    await scenario();
    await lostReply();
    await checkConflict();
  } finally {
    await resume();
    await stop();
    await db.end();
    await admin.query('DROP DATABASE ' + name);
  }
} finally {
  await admin.end();
}
