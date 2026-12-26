'use strict';
// Shared by server combat and the browser's target picker. The server always
// runs its own check against the current room, regardless of the client UI.
(function () {
  const N = 40,
    Y = 19;
  const at = (world, x, y, z) => world[(x * Y + y) * N + z];
  function surface(world, x, z) {
    x = Math.floor(x);
    z = Math.floor(z);
    for (let y = Y - 1; y >= 0; y--) {
      const b = at(world, x, y, z);
      if (b && b !== 5) return y + 1;
    }
    return 0;
  }

  // Slab intersection over the small bounding box of a melee swing. A ray
  // grazing two occupied cells diagonally cannot slip through their corner.
  function intersects(a, b, cell) {
    let start = 0,
      end = 1;
    for (let i = 0; i < 3; i++) {
      const delta = b[i] - a[i];
      if (!delta) continue; // the loop visits only the shared coordinate on this axis
      const t1 = (cell[i] - a[i]) / delta,
        t2 = (cell[i] + 1 - a[i]) / delta;
      start = Math.max(start, Math.min(t1, t2));
      end = Math.min(end, Math.max(t1, t2));
      if (start > end + 1e-9) return false;
    }
    return end > 1e-8 && start < 1 - 1e-8;
  }
  function clear(world, a, b, ignoreEnd = false) {
    const lo = a.map((v, i) => Math.floor(Math.min(v, b[i])));
    const hi = a.map((v, i) => Math.floor(Math.max(v, b[i])));
    for (let x = lo[0]; x <= hi[0]; x++)
      for (let y = lo[1]; y <= hi[1]; y++)
        for (let z = lo[2]; z <= hi[2]; z++) {
          if (ignoreEnd && x === Math.floor(b[0]) && y === Math.floor(b[1]) && z === Math.floor(b[2]))
            continue;
          // Leaves are passable, just as in the movement and terrain models.
          const block = y >= 0 && y < Y ? at(world, x, y, z) : 0;
          if (block && block !== 5 && intersects(a, b, [x, y, z])) return false;
        }
    return true;
  }
  function inside(p) {
    return (
      p && Number.isFinite(p.x) && Number.isFinite(p.z) && p.x >= 0 && p.x < N && p.z >= 0 && p.z < N
    );
  }
  function torso(world, p, attacking = true) {
    const floor = surface(world, p.x, p.z);
    // Match the movement model (1.62 eye height, ~1.32 max jump).
    // Do not let a reported jump move a melee swing over a solid wall.
    // A bogus client height must never make the defender invulnerable.
    if (attacking && (!Number.isFinite(p.y) || p.y < floor + 1.35 || p.y > floor + 3.15)) return null;
    return [p.x, floor + 0.97, p.z];
  }
  function canHit(world, player, target, kind) {
    if (!inside(player) || !inside(target)) return false;
    const mob = kind !== 'pvp';
    const reach = kind === 'incoming' ? 1.55 : mob ? 3.45 : 3.25;
    const from = torso(world, player, kind !== 'incoming');
    const to = mob
      ? [target.x, surface(world, target.x, target.z) + 0.48, target.z]
      : torso(world, target, false);
    if (!from || !to || Math.abs(from[1] - to[1]) > 1.5) return false;
    if (Math.hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2]) > reach) return false;
    return clear(world, from, to);
  }
  // The phone sends yaw rounded to hundredths of a radian. Use the same
  // horizontal aiming cone for picking a target and authorizing a strike.
  // Keep this separate from canHit: the compass plans routes in all directions.
  function aimScore(from, to, kind) {
    if (!inside(from) || !inside(to) || !Number.isFinite(from.yaw)) return -1;
    const dx = to.x - from.x, dz = to.z - from.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.01) return -1;
    const yaw = +from.yaw.toFixed(2);
    const dot = (dx * Math.sin(yaw) - dz * Math.cos(yaw)) / distance;
    return dot >= (kind === 'pvp' ? 0.35 : 0.42) ? dot : -1;
  }

  // Render only confirmed positions. A late packet never projects a player
  // beyond its endpoint. Name labels and avatars sample the same segment.
  function displayed(p, now) {
    const a = p.motion;
    if (!a) return p;
    const t = Math.max(0, (now - a.at) / a.duration);
    if (t >= 1) {
      p.motion = null;
      return p;
    }
    return { ...p, x: a.x + (p.x - a.x) * t, y: a.y + (p.y - a.y) * t, z: a.z + (p.z - a.z) * t };
  }

  function moveAvatar(world, peer, next, now, snap) {
    if (!inside(next) || !Number.isFinite(next.y) || !Number.isFinite(next.yaw)) return;
    if (!snap && next.x === peer.x && next.z === peer.z && next.y === peer.y) {
      peer.yaw = next.yaw;
      return;
    }
    const from = displayed(peer, now);
    const gap = now - peer.movedAt;
    const distance = Math.hypot(next.x - from.x, next.z - from.z);
    const blend = !snap && distance < 2.4 && Math.abs(next.y - from.y) < 1.5 &&
      canWalk(world, from, next);
    // Ignore back-to-back packets when estimating the normal arrival interval.
    // After an idle period, start fresh instead of replaying the pause.
    let cadence = peer.cadence || 110;
    if (!blend || gap > 500) cadence = 110;
    else if (gap >= 45) cadence = cadence * 0.55 + Math.min(gap, 240) * 0.45;
    const duration = Math.min(240, Math.max(80, cadence, distance * 140));
    peer.motion = blend ? { at: now, x: from.x, y: from.y, z: from.z, duration } : null;
    peer.cadence = cadence;
    peer.movedAt = now;
    Object.assign(peer, { x: next.x, y: next.y, z: next.z, yaw: next.yaw });
  }

  function canOpen(world, player, x, y, z) {
    const to = [x + 0.5, y + 0.5, z + 0.5];
    if (!inside(player) || !inside({ x: to[0], z: to[2] }) || !Number.isInteger(y) || y < 0 || y >= Y)
      return false;
    const from = torso(world, player);
    return (
      !!from &&
      Math.hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2]) <= 3 &&
      clear(world, from, to, true)
    );
  }
  // Visit every grid column crossed by the segment, including thin walls between
  // two valid endpoints. A corner needs at least one valid orthogonal route.
  function canWalk(world, from, to, canEnter) {
    let x = Math.floor(from.x),
      z = Math.floor(from.z);
    const endX = Math.floor(to.x),
      endZ = Math.floor(to.z);
    const dx = to.x - from.x,
      dz = to.z - from.z;
    const sx = Math.sign(dx),
      sz = Math.sign(dz);
    let height = surface(world, x, z);
    while (x !== endX || z !== endZ) {
      const tx = x === endX ? Infinity : (x + (sx > 0 ? 1 : 0) - from.x) / dx;
      const tz = z === endZ ? Infinity : (z + (sz > 0 ? 1 : 0) - from.z) / dz;
      if (Math.abs(tx - tz) < 1e-9) {
        const dest = surface(world, x + sx, z + sz);
        const sideOK = (h) => h <= height + 1 && dest <= h + 1;
        if (!sideOK(surface(world, x + sx, z)) && !sideOK(surface(world, x, z + sz))) return false;
        x += sx;
        z += sz;
      } else if (tx < tz) x += sx;
      else z += sz;
      if (canEnter && !canEnter({ x: x + 0.5, z: z + 0.5 })) return false;
      const next = surface(world, x, z);
      if (next > height + 1) return false;
      height = next;
    }
    return true;
  }

  // Positive angles turn right, matching camera yaw. A full turn must not
  // change which way the needle points, even across the +/- pi seam.
  function bearing(from, to) {
    const dx = to.x - from.x,
      dz = to.z - from.z;
    const angle = Math.atan2(dx, -dz) - from.yaw;
    return Math.hypot(dx, dz) < 0.01 ? 0 : Math.atan2(Math.sin(angle), Math.cos(angle));
  }

  // Search for a melee position, not the occupied tile. Both walls and
  // different ground heights matter, even when a monster looks close.
  function approach(world, player, monsters, { canFight, canEnter }) {
    const alive = monsters.filter((m) => inside(m) && m.hp > 0);
    if (!alive.length || !inside(player)) return null;
    const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    alive.sort((a, b) => distance(a, player) - distance(b, player));
    const key = (p) => Math.floor(p.z) * N + Math.floor(p.x);
    const visited = new Uint8Array(N * N);
    const queue = [{ x: player.x, z: player.z, y: surface(world, player.x, player.z) + 1.62 }];
    visited[key(player)] = 1;
    for (let i = 0; i < queue.length; i++) {
      const here = queue[i];
      if (canFight(here)) {
        const mob = alive.find(
          (m) => distance(m, here) < 3.45 && distance(m, here) > 0.01 && canHit(world, here, m, 'mob'),
        );
        if (mob) {
          if (!i) return { mob, waypoint: mob, ready: true };
          // Look ahead along a clear stretch, stopping before a corner.
          let step = here;
          while (step.prev && !canWalk(world, player, step, canEnter)) step = step.prev;
          return { mob, waypoint: { x: step.x, z: step.z }, ready: false };
        }
      }
      const x = Math.floor(here.x) + 0.5,
        z = Math.floor(here.z) + 0.5;
      for (const [dx, dz] of [
        [0, 1],
        [1, 0],
        [0, -1],
        [-1, 0],
      ]) {
        const next = { x: x + dx, z: z + dz };
        if (!inside(next) || visited[key(next)] || !canEnter(next)) continue;
        next.y = surface(world, next.x, next.z) + 1.62;
        if (next.y > here.y + 1.0001) continue;
        visited[key(next)] = 1;
        next.prev = here;
        queue.push(next);
      }
    }
    return null;
  }
  const api = { aimScore, displayed, moveAvatar, canHit, canOpen, surface, canWalk, bearing, approach };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.BlokoriaCombat = api;
})();
