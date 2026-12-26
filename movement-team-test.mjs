import assert from 'node:assert/strict';
import terrain from './world-generator.js';
import movement from './movement.js';
import adventure from './adventure.js';
import combat from './combat-geometry.js';
const { N, Y, index } = terrain;
const position = (x, z) => ({ x, z, y: 2.62, yaw: 0 });
function room() {
  const world = new Uint8Array(N * Y * N);
  for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) world[index(x, 0, z)] = 3;
  return { world, adventure: adventure.createAdventure(), members: new Set() };
}
function wall(r, x, z, id = 3) {
  for (let y = 1; y <= 2; y++) r.world[index(x, y, z)] = id;
}
const send = (p, m) => p.inbox.push(m);
function join(r, pid, x, z) {
  const p = { pid, nick: pid, room: r, state: position(x, z), inbox: [] };
  r.members.add(p);
  adventure.onEnter(p, r, send);
  p.profile.shieldUntil = 0;
  return p;
}
function attack(p, mob) {
  p.state.yaw = Math.atan2(mob.x - p.state.x, p.state.z - mob.z);
  p.profile.lastAttack = 0;
  adventure.handle(p, { type: 'adv_mob_attack', id: mob.id }, send);
}
function spawn(r, x, z, hp = 3) {
  const m = r.adventure.monsters[0];
  Object.assign(m, { x, z, homeX: x, homeZ: z, hp, maxHp: hp });
  r.adventure.monsters = [m];
  return m;
}
{
  const r = room(),
    p = join(r, 'runner', 5.5, 5.5);
  movement.relocate(p, 5.5, 5.5, 0);
  assert.ok(movement.move(p, position(6.5, 5.5), 0));
  for (let n = 0; n < 15; n++) assert.equal(movement.move(p, position(7.5, 5.5), 0), false);
  assert.equal(p.state.x, 6.5);
  // Packets may arrive in pairs. A real sprint still fits the budget.
  for (let i = 1; i <= 24; i++)
    assert.ok(movement.move(p, position(6.5 + i * 0.6, 5.5), Math.ceil(i / 2) * 200));
  assert.equal(movement.move(p, position(32, 5.5), 50000), false);
  movement.relocate(p, 5.5, 5.5, 50000);
  assert.equal(movement.move(p, position(8.5, 5.5), 50000), false);
  wall(r, 6, 5);
  assert.equal(movement.move(p, position(7.5, 5.5), 51000), false);
  assert.equal(movement.move(p, { ...position(7.5, 5.5), y: 24 }, 51000), false);
  assert.equal(p.state.x, 5.5);
  wall(r, 5, 6);
  assert.equal(movement.move(p, position(6.5, 6.5), 51000), false);
  wall(r, 6, 5, 5);
  assert.ok(movement.move(p, { ...position(6.5, 5.5), y: 24 }, 51000));
  assert.ok(p.state.y < 4.1);
  r.world[index(7, 1, 5)] = 4;
  assert.ok(movement.move(p, position(7.5, 5.5), 51000));
  assert.equal(p.state.y, 3.62);
  console.log(
    'PASS movement rate, delayed packets, idle and portal limits, steps, walls, height and leaves',
  );
}
{
  const r = room(),
    g = spawn(r, 5.5, 6.5),
    p = join(r, 'hero', 9.5, 6.5);
  for (let z = 5; z <= 7; z++) wall(r, 7, z);
  const step = () => {
    const old = { x: g.x, z: g.z };
    adventure.tick(r, 500, send);
    assert.ok(Math.hypot(g.x - old.x, g.z - old.z) <= 0.401);
    assert.equal(combat.surface(r.world, g.x, g.z), 1);
    assert.ok(!adventure.inArena(g));
  };
  let detour = false;
  for (let n = 0; n < 40 && p.profile.hp === 5; n++) {
    step();
    if (Math.abs(g.z - 6.5) > 1.5) detour = true;
  }
  assert.ok(detour, 'route around wall');
  assert.equal(p.profile.hp, 4);
  p.profile.shieldUntil = Date.now() + 10000;
  for (let n = 0; n < 45; n++) step();
  assert.equal(g.x, g.homeX);
  assert.equal(g.z, g.homeZ);
  console.log(
    'PASS monster walks around both sides of obstacles, strikes in reach and returns by a legal path',
  );
}
{
  const r = room(),
    g = spawn(r, 5.5, 6.5),
    p = join(r, 'hero', 9.5, 6.5);
  for (let z = 0; z < N; z++) wall(r, 7, z);
  for (let i = 0; i < 8; i++) adventure.tick(r, 500, send);
  assert.equal(g.x, 5.5);
  assert.equal(p.profile.hp, 5);
  wall(r, 7, 6, 0);
  for (let i = 0; i < 12 && p.profile.hp === 5; i++) adventure.tick(r, 500, send);
  assert.equal(p.profile.hp, 4);
  console.log('PASS no crossing a sealed wall, removing blocks immediately opens a route');
}
{
  const r = room(),
    g = spawn(r, 12.5, 20.5),
    p = join(r, 'safe', 15.5, 20.5);
  adventure.tick(r, 500, send);
  assert.equal(g.x, g.homeX);
  Object.assign(g, { x: 28.5, z: 34.5, homeX: 28.5, homeZ: 34.5 });
  p.state = position(29.5, 34.5);
  adventure.tick(r, 500, send);
  assert.equal(g.x, g.homeX);
  assert.equal(p.profile.hp, 5);
  console.log('PASS monsters respect camp and arena');
}
{
  const r = room(),
    g = spawn(r, 6.5, 6.5, 4);
  const a = join(r, 'early', 5.5, 6.5),
    b = join(r, 'away', 5.5, 6.5),
    c = join(r, 'helper', 5.5, 6.5),
    d = join(r, 'winner', 5.5, 6.5);
  attack(a, g);
  attack(b, g);
  attack(c, g);
  g.hits.set(a.pid, Date.now() - 20001);
  b.state = position(16.5, 6.5);
  attack(d, g);
  assert.equal(g.hp, 0);
  for (const p of [a, b]) assert.equal(p.profile.progress.coins, 25);
  for (const p of [c, d]) {
    assert.equal(p.profile.progress.coins, 37);
    assert.equal(p.profile.progress.stats.defeated, 1);
  }
  assert.equal(g.hits.size, 0);
  g.respawnAt = Date.now() - 1;
  adventure.tick(r, 0, send);
  assert.equal(g.hp, 4);
  assert.deepEqual(adventure.snapshot(r).monsters[0].fighters, []);
  attack(c, g);
  r.members.delete(c);
  adventure.onLeave(c, r, send);
  assert.equal(g.hits.size, 0);
  console.log('PASS assists expire, require proximity and are reset on death, respawn and leave');
}
{
  // A low ledge by the forest portal briefly hides the goblin as it turns.
  // Repeated 0.4 steps must still let it reach the next cell centre.
  const r = room();
  r.world = terrain.createWorld();
  const g = spawn(r, 10.5, 17.5);
  const hero = join(r, 'traveller', 9.929, 14.6);
  hero.state.y = 4.62;
  for (let i = 0; i < 15 && hero.profile.hp === 5; i++) adventure.tick(r, 500, send);
  assert.equal(hero.profile.hp, 4);
  assert.ok(combat.canHit(r.world, hero.state, g, 'mob'));
  console.log('PASS goblin navigates the ledge near the forest portal and remains attackable');
}
{
  const r = room(),
    boss = spawn(r, 7.5, 6.5, 2);
  boss.kind = 'boss';
  const a = join(r, 'scout', 5.5, 6.5),
    b = join(r, 'partner', 5.5, 6.5),
    c = join(r, 'watching', 5.5, 6.5);
  for (const p of [a, b, c]) p.profile.team = 'red';
  wall(r, 6, 6);
  attack(c, boss);
  wall(r, 6, 6, 0);
  attack(a, boss);
  attack(b, boss);
  assert.equal(c.profile.progress.coins, 25);
  assert.equal(c.profile.score, 0);
  for (const p of [a, b]) {
    assert.equal(p.profile.progress.coins, 65);
    assert.equal(p.profile.progress.xp, 28);
    assert.equal(p.profile.score, 50);
    assert.equal(p.inbox.filter((m) => m.type === 'adv_reward').length, 1);
  }
  console.log(
    'PASS both active boss fighters receive full rewards, blocked blows and team membership alone earn nothing',
  );
}
{
  const r = room(),
    g = spawn(r, 6.5, 6.5);
  for (let z = 0; z < N; z++) wall(r, 7, z);
  const blocked = join(r, 'behind-wall', 8.5, 6.5),
    free = join(r, 'reachable', 3.5, 6.5);
  for (let i = 0; i < 15 && free.profile.hp === 5; i++) adventure.tick(r, 500, send);
  assert.equal(blocked.profile.hp, 5);
  assert.equal(free.profile.hp, 4);
  assert.ok(g.x < 6.5);
  console.log('PASS unreachable nearby target does not prevent pursuit of a reachable player');
}
