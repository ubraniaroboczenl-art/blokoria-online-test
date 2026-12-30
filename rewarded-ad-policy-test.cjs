'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {Script}=require('node:vm');
const {RULES,canOffer,canCredit}=require('./rewarded-ad-policy.js');
const html=fs.readFileSync('index.html','utf8');

assert.equal(RULES.status,'not-integrated');
assert.equal(RULES.dailyLimit,null,'No BLOKORIA daily hard cap');
for(const forbidden of ['automaticAds','interstitials','banners','mandatoryAds','duringGameplay'])
 assert.equal(RULES[forbidden],false,forbidden);
for(const reward of ['xp','coins','energy','health','damage','speed','weapon','armor','pvp_advantage'])
 assert.ok(RULES.forbiddenRewardKinds.includes(reward),'Never sell competitive advantage '+reward);
assert.deepEqual(RULES.rewardKinds,['cosmetic_skin','camp_decoration','visual_effect']);

const eligible={userClicked:true,adNetworkReady:true,consentReady:true,
 adultVerified:true,familyMode:false,inGameplay:false,rewardKind:'cosmetic_skin'};
assert.equal(canOffer(eligible),false,'No SDK -> cannot start an ad even for verified adults');
assert.equal(canCredit({...eligible,serverSideVerification:true,transactionId:'unique',adCompleted:true,alreadyCredited:false}),false,
 'No SDK -> no mock ad reward');
for(const flag of ['userClicked','adNetworkReady','consentReady','adultVerified']){
 assert.equal(canOffer({...eligible,[flag]:false}),false,'Policy must refuse '+flag);
}
assert.equal(canOffer({...eligible,familyMode:true}),false);
assert.equal(canOffer({...eligible,inGameplay:true}),false);
for(const forbidden of RULES.forbiddenRewardKinds){
 assert.equal(canOffer({...eligible,rewardKind:forbidden}),false);
}
for(const id of ['adRulesPanel','adRulesOpen','adRulesBack','adRulesShop','adRulesSolo'])
 assert.ok(html.includes(id),'Rules accessible via '+id);
assert.ok(html.includes('Obecnie wyłączone'),'State of ads shown accurately');
assert.ok(html.includes('Nie ustalamy limitu pięciu reklam dziennie.'),'No false hard cap shown');
// Browser bundle must parse, and no monetization SDK is loaded in LAB.
const inline=[...html.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)];
assert.ok(inline.length,'Has inline game script');
for(const m of inline)new Script(m[1],{filename:'BLOKORIA-inline-script.js'});
assert.ok(!html.includes('ca-app-pub-')&&!html.includes('adsbygoogle'));
console.log('PASS rewarded ads policy: fully disabled, no cap, opt-in, adult/privacy gate, cosmetic-only, menu and syntax');
