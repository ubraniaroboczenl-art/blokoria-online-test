'use strict';
const limits=require('./reward-limits.js');
const energy=require('./expedition-energy.js');
const wardrobe=require('./wardrobe');
const equipment=require('./equipment.js');
const {levelForXp}=require('./level-progression.js');
// BLOKORIA 2.0 LAB: online currency/XP/inventory is server-authoritative.
// Never accept coins, XP or inventory balances from WebSocket clients.
const START_INV=Object.freeze({2:8,3:5,4:7,5:0,6:0,7:0,8:0,9:0});
const STACK_CAP=10000;
const QUEST_COINS=30,QUEST_XP=20;
const GUARDIANS_BONUS=Object.freeze({coins:40,xp:25});
const TASKS=Object.freeze([
 ['mined',8],['placed',6],['crystals',3],['crafted',8],
 ['treasures',2],['defeated',2],['placed',30]
]);
const STAT_KEYS=Object.freeze(['mined','placed','crystals','crafted','treasures','defeated']);
function count(value,max=1000000){return Number.isSafeInteger(value)&&value>=0?Math.min(value,max):0}
function freshProgress(){return {
 coins:25,xp:0,inv:{...START_INV},
 stats:Object.fromEntries(STAT_KEYS.map(k=>[k,0])),questStep:0
}}
function sanitizeProgress(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return freshProgress();
 const base=freshProgress();
 base.coins=count(raw.coins,energy.rules.balanceCap);base.xp=count(raw.xp);
 for(const id of Object.keys(START_INV))base.inv[id]=count(raw.inv?.[id],STACK_CAP);
 for(const k of STAT_KEYS)base.stats[k]=count(raw.stats?.[k]);
 base.questStep=count(raw.questStep,TASKS.length);
 const rewards=limits.sanitize(raw.rewards);
 if(rewards)base.rewards=rewards;
 const expedition=energy.sanitize(raw.expedition,base.coins);
 if(expedition)base.expedition=expedition;
 const gear=equipment.sanitize(raw.gear);
 if(gear)base.gear=gear;
 const clothes=wardrobe.sanitize(raw.wardrobe);
 if(clothes)base.wardrobe=clothes;
 if(raw.guardiansClaimed===true)base.guardiansClaimed=true;
 return base;
}
function ensure(profile){return profile.progress||(profile.progress=freshProgress())}
function increase(p,coins,xp){
 p.coins=Math.min(energy.rules.balanceCap,p.coins+coins);p.xp=Math.min(1000000,p.xp+xp);
}
function awardGuardians(progress){
 if(progress.guardiansClaimed)return false;
 progress.guardiansClaimed=true;
 increase(progress,GUARDIANS_BONUS.coins,GUARDIANS_BONUS.xp);
 return true;
}
function advance(p){
 while(p.questStep<TASKS.length){
  const [key,goal]=TASKS[p.questStep];
  if((p.stats[key]||0)<goal)break;
  p.questStep++;increase(p,QUEST_COINS,QUEST_XP);
 }
}
function mined(profile,blockId){
 const p=ensure(profile);
 if(blockId===10){
  if(!energy.spend(p,energy.rules.prize))return false;
  increase(p,35,18);
  p.inv[6]=Math.min(STACK_CAP,p.inv[6]+2);
  p.stats.treasures++;
 }else{
  const item=blockId===1?2:blockId;
  if(Object.hasOwn(START_INV,item))p.inv[item]=Math.min(STACK_CAP,p.inv[item]+1);
  p.stats.mined++;
  if(blockId===6)p.stats.crystals++;
  const gain=blockId===6?12:4;
  if(energy.spend(p,energy.rules.action))increase(p,blockId===6?4:energy.rules.blockCoins,gain);
 }
 advance(p);return p;
}
function canPlace(profile,blockId){
 const p=ensure(profile);
 return Object.hasOwn(START_INV,blockId)&&p.inv[blockId]>0;
}
function placed(profile,blockId,firstUseOfCell=true){
 if(!canPlace(profile,blockId))return false;
 const p=ensure(profile);p.inv[blockId]--;
 // Rewards for initial placement at a coordinate are one-time only.
 // Moving the same block back and forth gives no new coins, XP or quest progress.
 if(firstUseOfCell){
  p.stats.placed++;
  if(energy.spend(p,energy.rules.action))increase(p,energy.rules.blockCoins,3);
  advance(p);
 }
 return true;
}
function refundMaterial(profile,blockId){
 const p=ensure(profile),key=String(blockId);
 if(!Object.hasOwn(START_INV,key))return false;
 p.inv[key]=Math.min(STACK_CAP,p.inv[key]+1);
 return true;
}
// Deliver the whole recipe before charging energy or granting any progress.
function craftOrder(profile,recipe){
 const p=ensure(profile);
 if(recipe==='planks'){
  if(p.inv[8]+4>STACK_CAP)return 'Zrób miejsce na 4 deski. Limit to 10 000 desek.';
  if(p.inv[4]<2)return 'Potrzebujesz 2 sztuk drewna.';
  p.inv[4]-=2;p.inv[8]+=4;
  p.stats.crafted+=4;if(energy.spend(p,energy.rules.action))increase(p,1,4);
 }else if(recipe==='light'){
  if(p.inv[9]+1>STACK_CAP)return 'Zrób miejsce na świetlny blok. Limit to 10 000 sztuk.';
  if(p.inv[6]<2||p.inv[8]<2)return 'Potrzebujesz 2 kryształów i 2 desek.';
  p.inv[6]-=2;p.inv[8]-=2;p.inv[9]++;
  p.stats.crafted++;if(energy.spend(p,energy.rules.action))increase(p,2,6);
 }else return 'Nieznana receptura.';
 advance(p);return null;
}
function craft(profile,recipe){return craftOrder(profile,recipe)===null}
// Materials are independent of daily coin/XP energy. Call only for a verified victory.
function trophy(p,amount){
 const crystals=Math.min(amount,STACK_CAP-p.inv[6]);
 p.inv[6]+=crystals;
 return crystals;
}
function settleBattle(profile,coins,xp,isMonster=true){
 const p=ensure(profile);
 const earned=energy.spend(p,energy.rules.prize);
 const before=p.coins,previousXp=p.xp;
 if(earned){
  increase(p,coins,xp);
  if(isMonster)p.expedition.loot+=p.coins-before;
 }
 if(isMonster)p.stats.defeated++;
 // Capture the capped combat grant before any separate quest payout.
 const result={earned,crystals:isMonster?trophy(p,1):0,coins:p.coins-before,xp:p.xp-previousXp};
 advance(p);
 return result;
}
function battleReward(profile,coins,xp,isMonster=true){
 return settleBattle(profile,coins,xp,isMonster).earned;
}
function state(profile){
 const p=ensure(profile);
 return {type:'adv_progress',...(p.wardrobe?{wardrobe:p.wardrobe}:{}),gear:equipment.view(p),energy:energy.view(p),coins:p.coins,xp:p.xp,level:levelForXp(p.xp),
  inv:{...p.inv},stats:{...p.stats},questStep:p.questStep,guardiansClaimed:!!p.guardiansClaimed};
}
module.exports={trophy,GUARDIANS_BONUS,awardGuardians,QUEST_COINS,QUEST_XP,advance,freshProgress,sanitizeProgress,ensure,mined,canPlace,placed,refundMaterial,craft,craftOrder,battleReward,settleBattle,state};
