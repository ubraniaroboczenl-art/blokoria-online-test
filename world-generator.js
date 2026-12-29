'use strict';
// Stable LAB terrain, matching the standalone offline game. Only new rooms
// get this layout. A saved world is always loaded from storage as-is.
const N = 40,
  Y = 19,
  STARTSEED = 46211;
const TREASURES = [
  [23, 23],
  [9, 12],
  [32, 30],
  [10, 32],
  [30, 11],
];
function index(x, y, z) {
  return (x * Y + y) * N + z;
}
function rnd(x, z) {
  let a = (Math.imul(x + 971, 374761393) + Math.imul(z + 131, 668265263) + STARTSEED) | 0;
  a = Math.imul(a ^ (a >>> 13), 1274126177);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967295;
}
function height(x, z) {
  if (Math.abs(x - 20) < 4 && Math.abs(z - 20) < 4) return 4;
  const h = Math.floor(
    4.5 + Math.sin(x * 0.31) * 1.35 + Math.cos(z * 0.27) * 1.1 + (rnd(x, z) - 0.5) * 2.1,
  );
  return Math.max(2, Math.min(8, h));
}
function generate() {
  const blocks = new Uint8Array(N * Y * N);
  function at(x, y, z) {
    return blocks[index(x, y, z)];
  }
  function put(x, y, z, id) {
    blocks[index(x, y, z)] = id;
  }
  for (let x = 0; x < N; x++)
    for (let z = 0; z < N; z++) {
      const h = height(x, z);
      const beach = (x < 3 || z < 3 || x > N - 4 || z > N - 4) && rnd(z, x) > 0.43;
      for (let y = 0; y < h - 1; y++) put(x, y, z, y >= h - 3 ? 2 : 3);
      put(x, h - 1, z, beach ? 7 : 1);
    }
  for (let x = 3; x < N - 3; x++)
    for (let z = 3; z < N - 3; z++) {
      const h = height(x, z),
        v = rnd(x * 3, z * 7),
        distance = Math.hypot(x - 20, z - 20);
      if (distance > 6 && v > 0.958 && h > 2 && h < 8) {
        const trunk = 2 + Math.floor(rnd(x + 3, z + 1) * 2);
        for (let j = 0; j < trunk; j++) put(x, h + j, z, 4);
        for (let dx = -2; dx <= 2; dx++)
          for (let dz = -2; dz <= 2; dz++) {
            for (let dy = trunk - 1; dy <= trunk + 1; dy++) {
              if (Math.abs(dx) + Math.abs(dz) + Math.abs(dy - trunk) >= 4.2) continue;
              if (rnd(x + dx + dy, z + dz) > 0.18 && !at(x + dx, h + dy, z + dz))
                put(x + dx, h + dy, z + dz, 5);
            }
          }
      } else if (v > 0.925 && v < 0.945 && distance > 4 && !at(x, h, z)) put(x, h, z, 6);
    }
  // Ruin, corner pillars and crystal.
  const rx = 29,
    rz = 16,
    rh = height(rx, rz);
  for (let x = rx - 2; x <= rx + 2; x++)
    for (let z = rz - 2; z <= rz + 2; z++) put(x, height(x, z), z, 8);
  for (let dy = 1; dy < 4; dy++)
    for (const dx of [-2, 2]) for (const dz of [-2, 2]) put(rx + dx, rh + dy, rz + dz, 3);
  put(rx, rh + 1, rz, 6);
  for (const [x, z] of TREASURES) {
    let y = Y;
    while (y > 0 && (!at(x, y - 1, z) || at(x, y - 1, z) === 5)) y--;
    if (y < Y - 2) put(x, y, z, 10);
  }
  return blocks;
}
// Keep the template private. Mining and building mutate only one room.
const template = generate();
module.exports = { N, Y, index, createWorld: () => template.slice() };
