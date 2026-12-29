'use strict';

const { surface, canWalk } = require('./combat-geometry');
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
