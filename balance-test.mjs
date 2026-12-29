import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import economy from './online-economy.js';
import energy from './expedition-energy.js';
import limits from './reward-limits.js';
import healing from './camp-healing.js';

const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const forecast=runInNewContext('('+html.slice(html.indexOf('function packForecast('),
  html.indexOf('function renderBudget('))+')');
const r=energy.rules;
const noon=Date.UTC(2026,0,1,12);
let now=noon;
const clock=Date.now;
function buy(p){
  const {day,loot,left,packs}=energy.view(p);
  const quote={day,loot,left,packs,balance:p.coins,price:r.price,amount:r.pack};
  assert.equal(energy.purchase(p,quote),null);
  const after=structuredClone(p);
  assert.ok(energy.purchase(p,quote));
  assert.deepEqual(p,after);
}
function play(profile,blocks,wins){
  for(let i=0;i<blocks;i++)assert.ok(economy.mined(profile,2));
  for(let i=0;i<wins;i++)assert.ok(economy.settleBattle(profile,r.monsterCoins,9).earned);
}
try {
  Date.now=()=>now;
  let cases=0;
  for(const [balance,loot] of [[80,0],[80,80],[200,96],[200,100],[500,240],[999990,0],[1000000,96]]){
    for(let fights=0;fights<=8;fights++)for(let defeats=0;defeats<=2;defeats++){
      const profile={},p=economy.ensure(profile);
      p.coins=balance;
      p.questStep=7; // Exclude one-time quest bonuses from the comparison.
      p.expedition={day:energy.day(now),packs:0,left:0,loot};
      const estimate=forecast(r,balance,loot,fights,defeats);
      buy(p);
      const blocks=40-5*fights;
      play(profile,blocks,0);
      assert.equal(estimate.blocks,blocks);
      assert.equal(estimate.fromBlocks,p.coins-(balance-80));
      const afterBlocks=p.coins;
      play(profile,0,fights);
      assert.equal(estimate.fromHunts,p.coins-afterBlocks);
      const before=p.coins,xp=p.xp,inv={...p.inv};
      for(let d=0;d<defeats;d++)assert.equal(estimate.losses[d],energy.lose(p));
      assert.equal(estimate.loss,before-p.coins);
      assert.equal(p.xp,xp);
      assert.deepEqual(p.inv,inv);
      assert.equal(estimate.net,p.coins-balance);
      assert.equal(estimate.end,p.coins);
      assert.equal(energy.view(p).left,0);
      cases++;
    }
  }
  console.log('PASS client vs server, including loot, cap, duplicate purchase and up to two losses:',cases);
  // Fourteen resets per strategy. Simulate eligible actions only, spaced beyond respawn.
  for(const [style,wins,packs,defeats,heal,daily] of [
    ['mining',0,0,0,0,100],['mining',0,1,0,0,60],['mining',0,2,0,0,20],
    ['mixed',10,0,0,0,170],['mixed',10,1,0,0,158],['mixed',10,2,0,0,146],
    ['hunting',20,0,0,0,240],['hunting',20,1,0,0,256],['hunting',20,2,0,0,272],
    ['hunting',20,1,1,0,236],['hunting',20,1,2,0,216],['hunting',20,1,0,2,240]
  ]){
    const profile={};
    let p=economy.ensure(profile);
    p.questStep=7;
    for(let d=0;d<14;d++){
      now=noon+d*86400000;
      const start=p.coins;
      assert.equal(energy.view(p).left,100);
      assert.equal(energy.view(p).risk,0);
      assert.equal(energy.view(p).packs,0);
      let cell=0;
      for(let n=0;n<=packs;n++){
        if(n)buy(p);
        const fights=n?wins*2/5:wins;
        const blocks=(n?40:100)-5*fights;
        for(let i=0;i<blocks;i++){
          assert.equal(limits.claimCell(p,'mined',cell),true);
          assert.equal(limits.claimCell(p,'mined',cell++),false);
          play(profile,1,0);
        }
        for(let i=0;i<fights;i++){
          now+=30000;
          assert.equal(limits.claimFight(p,'mob0',now,20000),true);
          assert.equal(limits.claimFight(p,'mob0',now,20000),false);
          play(profile,0,1);
        }
        assert.equal(energy.view(p).left,0);
      }
      if(heal){
        const ws={profile:{progress:p,hp:5-heal,maxHp:5,mobWounds:heal},state:{x:20.5,z:20.5},guestKey:'test'};
        const q=healing.offer(ws);
        assert.equal(q.price,16);
        assert.equal(healing.confirm(ws,q,now),null);
      }
      for(let i=0;i<defeats;i++)assert.equal(energy.lose(p),20);
      assert.equal(p.coins-start,daily);
      assert.equal(economy.settleBattle(profile,12,9).earned,false);
      assert.equal(p.coins-start,daily);
      profile.progress=economy.sanitizeProgress(JSON.parse(JSON.stringify(p)));
      assert.deepEqual(profile.progress,p);
      p=profile.progress;
    }
    assert.equal(p.coins,25+14*daily);
    console.log('PASS 14 days', {style,packs,defeats,heal,daily,net:p.coins-25});
  }
} finally {
  Date.now=clock;
}
