'use strict';
// BLOKORIA 2.0 LAB — 8x8 protected land parcels, scoped to a saved room.
// Only the server stores owner/collaborator guest hashes. Never send them to browsers.
const {randomBytes}=require('node:crypto');
const WORLD=40,HEIGHT=19,SIZE=8,MAX_OWNED=2,MAX_GRANTS=3;
const KEY=/^[a-f0-9]{64}$/,ID=/^[0-4]:[0-4]$/,GRANT=/^[a-f0-9]{12}$/;
const goodKey=k=>typeof k==='string'&&KEY.test(k);
const estate=require('./estate');
const {debit}=require('./expedition-energy');
function extras(p){
 return {...(typeof p.lot==='string'&&estate.allowed(p.lot)?{lot:p.lot}:{}),
  ...(estate.validHouse(p.house)?{house:{model:p.house.model,x:p.house.x,y:p.house.y,z:p.house.z}}:{})}
}
function linked(map,id){
 const p=map[id];
 return estate.cells(map,p.lot||id).filter(k=>map[k].ownerKey===p.ownerKey)
}
function owned(map,key){return estate.roots(map).filter(k=>map[k].ownerKey===key)}
const cleanNick=require('./nickname');
function idAt(x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z)||x<0||x>=WORLD||z<0||z>=WORLD)return null;
 return Math.floor(x/SIZE)+':'+Math.floor(z/SIZE);
}
function bounds(id){
 if(!ID.test(id))return null;
 const [x,z]=id.split(':').map(Number);
 return {x0:x*SIZE,x1:(x+1)*SIZE,z0:z*SIZE,z1:(z+1)*SIZE};
}
function touches(x,z,b,r){
 const closestX=Math.max(b.x0,Math.min(x,b.x1));
 const closestZ=Math.max(b.z0,Math.min(z,b.z1));
 return (x-closestX)**2+(z-closestZ)**2<r*r;
}
function reserved(id){
 const b=bounds(id);
 return !b||touches(20.5,20.5,b,6.25)||touches(34,34,b,5.3);
}
function ensure(room){
 if(!room.plots||typeof room.plots!=='object'||Array.isArray(room.plots))room.plots={};
 return room.plots;
}
function decode(raw){
 const result={};
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return result;
 for(const [id,p] of Object.entries(raw).slice(0,25)){
  if(!ID.test(id)||reserved(id)||!p||!goodKey(p.ownerKey))continue;
  const grants=[],seen=new Set();
  for(const g of Array.isArray(p.grants)?p.grants.slice(0,MAX_GRANTS):[]){
   if(!g||!GRANT.test(g.id||'')||!goodKey(g.key)||g.key===p.ownerKey||seen.has(g.key))continue;
   seen.add(g.key);grants.push({id:g.id,key:g.key,nick:cleanNick(g.nick)});
  }
  result[id]={...extras(p),ownerKey:p.ownerKey,ownerNick:cleanNick(p.ownerNick),grants};
 }
 return result;
}
function encode(room){
 const result={};
 for(const [id,p] of Object.entries(ensure(room))){
  if(!ID.test(id)||reserved(id)||!goodKey(p.ownerKey))continue;
  result[id]={...extras(p),ownerKey:p.ownerKey,ownerNick:cleanNick(p.ownerNick),
   grants:(p.grants||[]).filter(g=>goodKey(g.key)&&GRANT.test(g.id)).slice(0,MAX_GRANTS)
    .map(g=>({id:g.id,key:g.key,nick:cleanNick(g.nick)}))};
 }
 return result;
}
function isAdmin(room,ws){return goodKey(ws.guestKey)&&room.ownerKey===ws.guestKey}
function canEdit(room,id,ws){
 const p=ensure(room)[id];
 if(!p)return true; // Unclaimed land keeps existing cooperative building.
 if(!goodKey(ws.guestKey))return false;
 if(ws.hides?.(p.ownerKey))return false;
 return isAdmin(room,ws)||p.ownerKey===ws.guestKey||
  p.grants.some(g=>g.key===ws.guestKey);
}
function canEditAt(room,x,z,ws){return canEdit(room,idAt(x,z),ws)}
function isClaimed(room,x,z){return !!ensure(room)[idAt(x,z)]}
function foreignBuild(room,id,key){
 const b=bounds(id),marks=room.blockMarks;
 if(!marks)return false;
 for(const [n,owner] of marks){
  if(!owner||owner===key)continue;
  const ix=Math.floor(n/(HEIGHT*WORLD)),z=n%WORLD;
  if(ix>=b.x0&&ix<b.x1&&z>=b.z0&&z<b.z1&&room.world?.[n]!==0)return true;
 }
 return false;
}
function result(ok,message,id){return {ok,message,id}}
function claim(room,ws){
 if(!goodKey(ws.guestKey))return result(false,'🏡 Aby zająć działkę, potrzebujesz identyfikatora gracza');
 const id=idAt(ws.state?.x,ws.state?.z);
 if(reserved(id))return result(false,'🏕️ Obóz i arena są wspólne — przejdź w inne miejsce');
 const plots=ensure(room);
 if(plots[id])return result(false,'🏡 Ta działka ma już właściciela');
 if(owned(plots,ws.guestKey).length>=MAX_OWNED)
  return result(false,'🏡 Możesz mieć najwyżej 2 działki w pokoju');
 if(foreignBuild(room,id,ws.guestKey))
  return result(false,'🛡️ Nie możesz zająć działki z cudzymi budowlami');
 plots[id]={ownerKey:ws.guestKey,ownerNick:cleanNick(ws.nick),grants:[]};
 return result(true,'🏡 Działka '+id+' jest Twoja!',id);
}
function grant(room,ws,id,target){
 const p=ensure(room)[id];
 if(!ID.test(id)||!p||p.ownerKey!==ws.guestKey)return result(false,'Nie jesteś właścicielem tej działki');
 if(!target||target===ws||target.room!==room||!goodKey(target.guestKey))
  return result(false,'Wybrany gracz musi być obecny i mieć identyfikator');
 if(target.guestKey===p.ownerKey)return result(false,'To już właściciel działki');
 if(p.grants.some(g=>g.key===target.guestKey))return result(false,'Gracz ma już uprawnienia');
 if(p.grants.length>=MAX_GRANTS)return result(false,'Maksymalnie 3 współbudowniczych');
 p.grants.push({id:randomBytes(6).toString('hex'),key:target.guestKey,nick:cleanNick(target.nick)});
 for(const k of linked(room.plots,id))room.plots[k].grants=p.grants.slice();
 return result(true,'🤝 '+cleanNick(target.nick)+' może teraz budować na działce '+id,id);
}
function revoke(room,ws,id,grantId){
 const p=ensure(room)[id];
 if(!ID.test(id)||!p||p.ownerKey!==ws.guestKey)return result(false,'Nie jesteś właścicielem tej działki');
 if(!GRANT.test(grantId||''))return result(false,'Nieprawidłowe uprawnienie');
 const index=p.grants.findIndex(g=>g.id===grantId);
 if(index<0)return result(false,'Nie znaleziono współbudowniczego');
 const [removed]=p.grants.splice(index,1);
 for(const k of linked(room.plots,id))room.plots[k].grants=p.grants.slice();
 return result(true,'🔒 Odebrano dostęp: '+(ws.mask?.(removed.key)?'Gracz':removed.nick),id);
}
function release(room,ws,id){
 const plots=ensure(room),p=plots[id];
 if(!ID.test(id)||!p||p.ownerKey!==ws.guestKey)return result(false,'Nie jesteś właścicielem tej działki');
 for(const k of linked(plots,id))delete plots[k];
 return result(true,'🏡 Działka '+id+' została zwolniona',id);
}
function state(room,ws){
 const id=idAt(ws.state?.x,ws.state?.z),key=ws.guestKey;
 return {type:'plot_state',size:SIZE,current:id,reserved:reserved(id),maxOwned:MAX_OWNED,
  plots:Object.entries(ensure(room)).map(([plotId,p])=>{
   const mine=!!key&&p.ownerKey===key;
   return {...extras(p),id:plotId,owner:ws.mask?.(p.ownerKey)?'Gracz':p.ownerNick,mine,allowed:canEdit(room,plotId,ws),
    ...(mine?{grants:p.grants.map(g=>({id:g.id,nick:ws.mask?.(g.key)?'Gracz':g.nick}))}:{})};
  })};
}
// Both operations are synchronous. Resolve ownership, cost and terrain again on
// the authoritative snapshot before changing the wallet or a single block.
function purchase(room,ws,progress,m,now){
 const map=ensure(room),key=ws.guestKey,{root,model}=m;
 if(!goodKey(key)||!estate.allowed(root)||m.confirm!==true)return {error:'invalid'};
 let ids,plan,price;
 if(m.item==='land'){
  ids=estate.parcel(root,m.count,m.vertical);
  if(!ids.length)return {error:'invalid'};
  if(owned(map,key).length>=MAX_OWNED)return {error:'limit'};
  if(ids.some(id=>map[id]||foreignBuild(room,id,key)))return {error:'busy'};
  price=estate.lots[ids.length-1]
 }else if(m.item==='house'){
  if(!map[root]||map[root].ownerKey!==key||map[root].house||(map[root].lot||root)!==root)return {error:'busy'};
  ids=linked(map,root);
  plan=estate.plan(room.world,ids,model);
  if(!plan||!['x','y','z'].every(k=>m.site?.[k]===plan.house[k]))return {error:'site'};
  if([...room.members].some(p=>plan.blocks.some(([x,y,z])=>Math.floor(p.state.x)===x&&Math.floor(p.state.z)===z)))return {error:'stand'};
  price=estate.houses[model-1][2]
 }else return {error:'invalid'};
 if(m.price!==price||m.balance!==progress.coins)return {error:'stale'};
 if(progress.coins<price)return {error:'funds'};
 debit(progress,price,now);
 if(plan){
  map[root].house=plan.house;
  for(const [x,y,z,b] of plan.blocks){
   const k=estate.index(x,y,z);
   room.world[k]=b;
   // Prefab materials aren't mined resources and don't grant a refund.
   room.blockMarks.set(k,null)
  }
 }else for(const id of ids)map[id]={lot:root,ownerKey:key,ownerNick:cleanNick(ws.nick),grants:[]};
 return {blocks:plan?.blocks||[]}
}
module.exports={purchase,SIZE,idAt,bounds,reserved,ensure,encode,decode,canEdit,canEditAt,isClaimed,claim,grant,revoke,release,state};
