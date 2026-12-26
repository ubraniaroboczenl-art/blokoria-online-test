'use strict';

const combat = require('./combat-geometry');
const { N } = require('./world-generator');
const OFFSETS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const radius = 9,
  depth = 12;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const cell = (x, z) => Math.floor(x) * N + Math.floor(z);

// Find the nearest reachable attack position, not just the nearest player.
// Only search around the spawn. Read the current world on every decision,
// so a freshly built wall or a newly opened gate takes effect immediately.
function nextStep(world, e, targets, home, allowed) {
  const start = { x: Math.floor(e.x) + 0.5, z: Math.floor(e.z) + 0.5, depth: 0 };
  const queue = [start],
    seen = new Set([cell(start.x, start.z)]);
  for (let head = 0; head < queue.length; head++) {
    const here = queue[head];
    if (targets.length === 0) {
      if (cell(here.x, here.z) === cell(home.x, home.z)) return here.first || home;
    } else if (
      targets.some(
        (p) => distance(here, p.state) <= 1.55 && combat.canHit(world, p.state, here, 'incoming'),
      )
    ) {
      return here.first || here;
    }
    if (here.depth >= depth) continue;
    const h = combat.surface(world, here.x, here.z);
    for (const [dx, dz] of OFFSETS) {
      const x = here.x + dx,
        z = here.z + dz,
        id = cell(x, z);
      if (x < 0.5 || x > N - 0.5 || z < 0.5 || z > N - 0.5 || seen.has(id)) continue;
      const next = { x, z };
      if (
        distance(next, home) > radius ||
        !allowed(next) ||
        Math.abs(combat.surface(world, x, z) - h) > 1
      )
        continue;
      seen.add(id);
      queue.push({ x, z, depth: here.depth + 1, first: here.first || next });
    }
  }
  return null;
}

function hunt(world, e, targets, seconds, allowed) {
  const home = { x: e.homeX, z: e.homeZ };
  const withinReach = () =>
    targets.find((p) => distance(e, p.state) <= 1.55 && combat.canHit(world, p.state, e, 'incoming'));
  const ready = withinReach();
  if (ready || seconds <= 0) return ready;
  if (!targets.length && distance(e, home) < 1e-6) return;
  let step = targets.length ? nextStep(world, e, targets, home, allowed) : null;
  if (!step) step = nextStep(world, e, [], home, allowed);
  if (!step) return;
  // Complete the turn at the cell centre. Never cut diagonally across a wall.
  const cx = Math.floor(e.x) + 0.5,
    cz = Math.floor(e.z) + 0.5;
  if ((step.x !== cx && e.z !== cz) || (step.z !== cz && e.x !== cx)) step = { x: cx, z: cz };
  const d = distance(step, e);
  if (!d) return;
  // Landing a few ulps short of a centre must not stall the next turn.
  const length = 0.8 * seconds;
  const t = length / d;
  const next = length + 1e-8 >= d ? step : { x: e.x + (step.x - e.x) * t, z: e.z + (step.z - e.z) * t };
  if (allowed(next)) {
    e.x = next.x;
    e.z = next.z;
  }
  return withinReach();
}
module.exports = { hunt };
