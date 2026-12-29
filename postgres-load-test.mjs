// Local disposable PostgreSQL only. Every run creates its own empty database.
// The game receives real WebSocket actions and never sees the expected saves.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { setTimeout as wait } from 'node:timers/promises';
import { WebSocket } from 'ws';
import pg from 'pg';
import storage from './room-storage.js';
import worldGenerator from './world-generator.js';
const { createWorld, index } = worldGenerator;

const url = new URL(process.env.BLOKORIA_TEST_POSTGRES_URL);
assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname) && !url.search, 'Local test database required');
const admin = new pg.Client({ connectionString: url.href });
const name = 'blokoria_load_' + randomBytes(8).toString('hex');
url.pathname = '/' + name;
const db = new pg.Client({ connectionString: url.href });
const terrain = createWorld(),
  sites = [];
for (let x = 14; x <= 26; x++)
  for (let z = 14; z <= 26; z++) {
    if (Math.hypot(x - 20, z - 20) <= 7 && terrain[index(x, 3, z)] === 1 && !terrain[index(x, 4, z)])
      sites.push({ x, y: 3, z });
  }
assert.ok(sites.length >= 48);
const rooms = Array.from({ length: 20 }, (_, r) => ({
  r,
  world: Buffer.from(terrain),
  owners: {},
  edits: 0,
  players: Array.from({ length: 4 }, (_, n) => {
    const token = randomBytes(32).toString('hex');
    return { token, key: storage.guestKey(token), nick: 'R' + r + 'P' + n, wins: 0, bonuses: 0, n };
  }),
}));
const players = rooms.flatMap((room) => room.players);
const errors = [],
  latencies = [];
let child, port;
async function until(check, label) {
  const end = performance.now() + 12000;
  while (!check()) {
    assert.deepEqual(errors, []);
    if (performance.now() > end) throw Error('Timeout: ' + label);
    await wait(15);
  }
  assert.deepEqual(errors, []);
}
async function start() {
  const listener = createServer().listen(0, '127.0.0.1');
  await once(listener, 'listening');
  port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  child = spawn(process.execPath, ['server.js'], {
    cwd: new URL('./', import.meta.url),
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, PORT: String(port), BLOKORIA_DATA_DIR: '', BLOKORIA_DATABASE_URL: url.href },
  });
  let log = '';
  child.stdout.on('data', (chunk) => {
    log += chunk;
  });
  child.stderr.on('data', () => errors.push('Unexpected server error'));
  await until(() => log.includes('http://localhost:' + port), 'server startup');
}
async function stop(signal = 'SIGTERM') {
  if (!child) return;
  for (const p of players) p.stopping = true;
  if (child.exitCode !== null || child.signalCode !== null) {
    child = null;
    throw Error('Test server exited unexpectedly');
  }
  const done = once(child, 'exit');
  child.kill(signal);
  const [code, reason] = await done;
  child = null;
  if (signal === 'SIGTERM') assert.equal(code, 0);
  else assert.equal(reason, signal);
  for (const p of players) p.ws?.terminate();
}
function send(p, m) {
  p.ws.send(JSON.stringify(m));
}
async function enter(room, p) {
  const socket = new WebSocket('ws://127.0.0.1:' + port + '/ws');
  Object.assign(p, {
    ws: socket,
    stopping: false,
    welcome: null,
    state: null,
    progress: null,
    mission: null,
    updates: 0,
    acks: [],
  });
  socket.on('error', () => errors.push('Socket error ' + p.nick));
  socket.on('close', () => {
    if (p.ws === socket && !p.stopping) errors.push('Disconnect ' + p.nick);
  });
  socket.on('message', (raw) => {
    const m = JSON.parse(raw);
    switch (m.type) {
      case 'welcome':
        p.welcome = m;
        p.view = Buffer.from(m.world, 'base64');
        break;
      case 'adv_state':
        p.state = m;
        break;
      case 'adv_progress':
        p.progress = m;
        break;
      case 'mission_state':
        p.mission = m;
        if (m.paidNow) p.bonuses++;
        break;
      case 'teleported':
        p.portal = m.portal;
        break;
      case 'adv_reward':
        p.wins++;
        break;
      case 'block': {
        const k = index(m.x, m.y, m.z);
        p.view[k] = m.id;
        p.updates++;
        const ack = p.acks[0];
        if (ack && ack.k === k && ack.id === m.id) {
          latencies.push(performance.now() - ack.sent);
          p.acks.shift();
        }
        break;
      }
      case 'error':
      case 'position_fix':
      case 'block_reject':
        errors.push(p.nick + ' ' + m.type);
        break;
    }
  });
  await once(socket, 'open');
  send(p, {
    type: room.code ? 'join' : 'create',
    code: room.code,
    nick: p.nick,
    guestToken: p.token,
    compact: true,
    resumeTag: p.resumeTag,
  });
  await until(() => p.mission && p.progress && p.state && p.welcome, 'enter ' + p.nick);
  room.code ??= p.welcome.code;
  p.resumeTag ??= p.welcome.resumeTag;
  assert.match(p.resumeTag, /^[0-9a-f]{64}$/);
  assert.equal(p.welcome.resumeTag, p.resumeTag);
  assert.equal(p.welcome.code, room.code);
  assert.ok(p.view.equals(room.world), 'wrong terrain on entry ' + p.nick);
  if (p.saved) assert.deepEqual(p.progress, p.saved, 'progress mismatch ' + p.nick);
  else assert.equal(p.progress.coins, 25);
}
async function connectAll() {
  await start();
  await Promise.all(
    rooms.map(async (room) => {
      room.edits = 0;
      if (room.code) await Promise.all(room.players.map((p) => enter(room, p)));
      else {
        await enter(room, room.players[0]);
        await Promise.all(room.players.slice(1).map((p) => enter(room, p)));
      }
    }),
  );
  await until(
    () => players.every((p) => p.state.profiles.length === 4 && p.mission.players === 4),
    'full rooms',
  );
  assert.equal(new Set(rooms.map((r) => r.code)).size, rooms.length);
  for (const p of players)
    if (p.saved) {
      const mine = p.state.profiles.find((q) => q.id === p.welcome.id);
      assert.equal(mine.mobKills, p.wins);
      assert.ok(p.mission.complete && p.mission.helped);
      assert.equal(p.bonuses, 1);
    }
}
function edit(room, p, site, id) {
  const k = index(site.x, site.y, site.z);
  room.world[k] = id;
  room.owners[k] = id ? p.key : null;
  room.edits++;
  p.acks.push({ k, id, sent: performance.now() });
  send(p, { type: 'block', ...site, id });
}
async function build(room, p, round, side) {
  // Six new cells per builder, then three reuses of each. Reuse must
  // refund materials without a second payout, even as the DB flushes.
  for (let turn = 0; turn < 24; turn++) {
    const site = sites[(room.r + 12 * round + 6 * side + (turn % 6)) % sites.length];
    edit(room, p, site, 0);
    await wait(430);
    edit(room, p, site, 2);
    await wait(490);
  }
}
const goblin = (p) => p.state.monsters.find((m) => m.id === 'mob0');
async function fight(a, b) {
  const team = [a, b],
    before = a.wins;
  await until(() => team.every((p) => goblin(p).hp === 3), 'goblin respawn');
  for (const p of team) send(p, { type: 'adv_portal', where: 'las' });
  await until(() => team.every((p) => p.portal === 'las'), 'forest');
  await wait(520);
  for (const p of team) send(p, { type: 'player', x: 10.5, y: 4.62, z: 15.5, yaw: 3.14 });
  for (const [i, p] of [a, b, a].entries()) {
    if (i === 2) await wait(750);
    send(p, { type: 'adv_mob_attack', id: 'mob0' });
    await until(() => goblin(p).hp === 2 - i, 'monster hit ' + p.nick);
  }
  await until(() => team.every((p) => p.wins === before + 1), 'kill and assist');
  await wait(4100);
  for (const p of team) send(p, { type: 'adv_portal', where: 'oboz' });
  await until(() => team.every((p) => p.portal === 'oboz'), 'camp');
}
async function round(n) {
  await Promise.all(
    rooms.map(async (room) => {
      const [a, b, c, d] = room.players;
      const [left, right, hunter, helper] = n % 2 ? [c, d, a, b] : [a, b, c, d];
      await Promise.all([build(room, left, n, 0), build(room, right, n, 1), fight(hunter, helper)]);
    }),
  );
  await until(
    () => rooms.every((r) => r.players.every((p) => p.updates === r.edits && !p.acks.length)),
    'block acknowledgments',
  );
  for (const room of rooms)
    for (const p of room.players) {
      assert.ok(p.view.equals(room.world), 'incorrect room broadcast ' + p.nick);
      assert.ok(p.mission.complete && p.mission.helpers === 4);
      assert.equal(p.bonuses, 1);
    }
  console.log(
    'PASS mixed round',
    n + 1,
    'confirmed edits',
    latencies.length,
    'rewards',
    players.reduce((s, p) => s + p.wins, 0),
  );
}
async function checkpoint(stage) {
  // A distinct inventory per role and varying recipe counts across rooms.
  for (const room of rooms)
    for (const p of room.players) {
      p.crafts = stage === 1 ? 0 : ((room.r + p.n) % 3) + 1;
      for (let i = 0; i < p.crafts; i++) send(p, { type: 'adv_craft', recipe: 'planks' });
    }
  await until(() => players.every((p) => p.progress.stats.crafted === p.crafts * 4), 'crafting');
  for (const p of players) {
    const s = p.progress,
      quests = stage === 2 ? 2 : 0;
    assert.equal(p.wins, stage);
    assert.ok(s.guardiansClaimed);
    assert.equal(s.questStep, quests);
    assert.equal(s.stats.mined, 6 * stage);
    assert.equal(s.stats.placed, 6 * stage);
    assert.equal(s.stats.defeated, stage);
    assert.equal(s.coins, 25 + 40 + 24 * stage + 30 * quests + p.crafts);
    assert.equal(s.xp, 25 + 51 * stage + 20 * quests + 4 * p.crafts);
    assert.equal(s.energy.left, 100 - 17 * stage - p.crafts);
    assert.equal(s.inv[2], 8);
    assert.equal(s.inv[4], 7 - 2 * p.crafts);
    assert.equal(s.inv[8], 4 * p.crafts);
    p.saved = p.progress;
  }
}
async function verifyDatabase() {
  const worlds = await db.query('SELECT code,world,room_security FROM blokoria_room_saves');
  const wallets = await db.query('SELECT principal_key,progress,revision FROM blokoria_player_progress');
  assert.equal(worlds.rowCount, rooms.length);
  assert.equal(wallets.rowCount, players.length);
  for (const room of rooms) {
    const row = worlds.rows.find((r) => r.code === room.code);
    assert.ok(row.world.equals(room.world), 'wrong saved world ' + room.r);
    assert.deepEqual(row.room_security.marks, room.owners);
    for (const p of room.players) {
      const entry = wallets.rows.find((r) => r.principal_key === p.key);
      assert.ok(entry.revision > 0);
      assert.equal(entry.progress.coins, p.saved.coins);
      assert.equal(entry.progress.xp, p.saved.xp);
      assert.deepEqual(entry.progress.inv, p.saved.inv);
    }
  }
  console.log(
    'PASS database verified',
    worlds.rowCount,
    'worlds,',
    wallets.rowCount,
    'profiles,',
    rooms.length * Object.keys(rooms[0].owners).length,
    'block owners',
  );
}
await admin.connect();
try {
  await admin.query('CREATE DATABASE ' + name);
  try {
    await db.connect();
    const footprint = async () => Number((await db.query('SELECT pg_database_size(current_database()) AS bytes')).rows[0].bytes);
    const baseline = await footprint();
    await connectAll();
    console.log('Connected', rooms.length, 'rooms,', players.length, 'players');
    await round(0);
    await round(1);
    await checkpoint(1);
    // Verify a completed background save before simulating a process crash.
    await wait(1200);
    await verifyDatabase();
    await stop('SIGKILL');
    await connectAll();
    console.log('PASS all players resumed after a confirmed save and abrupt server stop');
    await round(2);
    await round(3);
    await checkpoint(2);
    console.log(
      'PASS balances, energy, one mission payout per player, and',
      players.reduce((sum, p) => sum + p.crafts, 0),
      'crafts',
    );
    // Shut down immediately after the final crafting replies.
    await stop();
    await verifyDatabase();
    await connectAll();
    assert.equal(latencies.length, rooms.length * 4 * 2 * 24 * 2);
    latencies.sort((a, b) => a - b);
    console.log(
      'PASS all players resumed after graceful shutdown, confirmed edits',
      latencies.length,
      'local p95 ms',
      latencies[Math.ceil(latencies.length * 0.95) - 1].toFixed(1),
    );
    await stop();
    assert.deepEqual(errors, []);
    console.log('Local PostgreSQL load including schema, growth in bytes:', (await footprint()) - baseline);
  } finally {
    await stop();
    await db.end();
    await admin.query('DROP DATABASE ' + name);
  }
} finally {
  await admin.end();
}
