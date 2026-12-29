import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import progression from './level-progression.js';
import economy from './online-economy.js';

const html = readFileSync('index.html', 'utf8');
// Extract the actual one-line functions shipped to browser clients.
const definitions=['xpForLevel','levelForXp'].map(name=>{
  const start=html.indexOf('function '+name+'(');
  assert.ok(start>=0,'browser function missing: '+name);
  return html.slice(start,html.indexOf('\n',start));
});
const browser=runInNewContext(definitions.join('\n')+'\n({xpForLevel,levelForXp})');
const {xpForLevel,levelForXp}=progression;

for(const level of [1,2,3,4,5,10,20,50,100]){
  const expected=100*(level-1)**2;
  assert.equal(xpForLevel(level),expected);
  assert.equal(browser.xpForLevel(level),expected);
  assert.equal(levelForXp(expected),level);
  assert.equal(browser.levelForXp(expected),level);
  if(level>1){
    assert.equal(levelForXp(expected-1),level-1);
    assert.equal(browser.levelForXp(expected-1),level-1);
  }
  assert.equal(levelForXp(expected+1),level);
}
for(const xp of [0,1,44,45,99,100,399,400,899,900,8099,8100,9180,9224,10000,40000,1000000]){
  assert.equal(browser.levelForXp(xp),levelForXp(xp),'browser/server XP mismatch at '+xp);
}
assert.equal(levelForXp(9180),10,'old level 205 should become level 10 at unchanged XP');
assert.equal(levelForXp(1000000),101);
const profile={progress:economy.freshProgress()};
profile.progress.xp=9180;
assert.equal(economy.state(profile).xp,9180);
assert.equal(economy.state(profile).level,10);
assert.ok(html.includes('Poziom '+'$'+'{levelForXp(xp)}'));
assert.ok(html.includes("'⭐ POZIOM '+levelForXp(xp)"));
assert.ok(!html.includes('xp/45')&&!html.includes('xp%45'));
console.log('PASS nonlinear levels, existing XP preservation, browser/server parity, profile and HUD');
