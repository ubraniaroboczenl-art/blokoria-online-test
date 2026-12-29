'use strict';
// A single long-term progression curve for BLOKORIA's account and solo XP.
// Total XP for level L is 100 × (L−1)². Keep the inline browser copy in
// index.html equivalent; progression-level-test.mjs verifies both.
function xpForLevel(level){const n=Math.max(0,Math.floor(level)-1);return 100*n*n}
function levelForXp(points){const value=Number.isFinite(points)?Math.max(0,points):0;return 1+Math.floor(Math.sqrt(value/100))}
module.exports={xpForLevel,levelForXp};
