'use strict';
// BLOKORIA advertising contract, 30 December 2026.
// Policy only. There is NO ad network SDK, ad request, or payable reward in LAB.
// The future production adapter must call this policy, collect valid consent,
// and verify reward completion server-side before granting cosmetics.
const RULES=Object.freeze({
 status:'not-integrated',
 format:'rewarded-only',
 automaticAds:false,
 interstitials:false,
 banners:false,
 mandatoryAds:false,
 dailyLimit:null, // No BLOKORIA-defined limit. A network may still limit supply.
 oneAdPerExplicitAction:true,
 requiresVerifiedAdult:true,
 requiresPrivacyClearance:true,
 duringGameplay:false,
 rewardSource:'server-verified-provider-callback',
 rewardKinds:Object.freeze(['cosmetic_skin','camp_decoration','visual_effect']),
 forbiddenRewardKinds:Object.freeze(['coins','xp','energy','health','damage','speed','weapon','armor','loot','pvp_advantage','transferable_item'])
});
const kinds=new Set(RULES.rewardKinds);
function canOffer(ctx={}){
 // Fail closed; current LAB cannot qualify because ads are not integrated.
 return RULES.status==='integrated'&&ctx.userClicked===true&&
  ctx.adNetworkReady===true&&ctx.consentReady===true&&
  ctx.adultVerified===true&&ctx.familyMode!==true&&
  ctx.inGameplay!==true&&ctx.rewardKind!=null&&kinds.has(ctx.rewardKind);
}
function canCredit(ctx={}){
 // Never trust a message from web JavaScript that says an ad was watched.
 return canOffer(ctx)&&ctx.serverSideVerification===true&&
  typeof ctx.transactionId==='string'&&ctx.transactionId.length>0&&
  ctx.transactionId.length<=128&&ctx.alreadyCredited===false&&
  ctx.adCompleted===true;
}
module.exports={RULES,canOffer,canCredit};
