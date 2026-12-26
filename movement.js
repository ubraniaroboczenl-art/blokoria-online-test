'use strict';

const { surface } = require('./combat-geometry');
const EYE = 1.62;
const SPEED = 6.35; // Browser sprint is 6 blocks/s. Leave a small margin for timing.
const MAX_CREDIT = 3.75; // Accommodate delayed packets without banking a long teleport.
const INITIAL_CREDIT = 1.6;

function relocate(ws, x, z, now = Date.now()) {
  const y = surface(ws.room.world, x, z) + EYE;
  ws.state = { ...ws.state, x, y, z };
  ws.walk = { at: now, credit: INITIAL_CREDIT };
  return y;
}

// Visit every grid column crossed by the segment, including thin walls between
// two valid endpoints. A corner needs at least one valid orthogonal route.
function canWalk(world, from, to) {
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
    const next = surface(world, x, z);
    if (next > height + 1) return false;
    height = next;
  }
  return true;
}

function move(ws, p, now) {
  const old = ws.state,
    walk = ws.walk,
    world = ws.room.world;
  const distance = Math.hypot(p.x - old.x, p.z - old.z);
  walk.credit = Math.min(MAX_CREDIT, walk.credit + (Math.max(0, now - walk.at) * SPEED) / 1000);
  walk.at = Math.max(now, walk.at);
  if (distance > walk.credit || !canWalk(world, old, p)) return false;
  walk.credit -= distance;
  const base = surface(world, p.x, p.z) + EYE;
  // Reported height can animate a jump but never move the player under the
  // surface or grant extra reach from a fictional height.
  const y = Math.min(base + 1.45, Math.max(base, p.y));
  ws.state = { ...old, x: p.x, z: p.z, y, yaw: p.yaw };
  return true;
}
module.exports = { relocate, move, canWalk };
