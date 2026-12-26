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
  const api = { canHit, canOpen, surface };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.BlokoriaCombat = api;
})();
