'use strict';
const catalog = require('./lab89/catalog.json');
const {debit} = require('./expedition-energy');
const choices = {body:catalog.bodies, cut:catalog.cuts, hair:catalog.hair, tone:catalog.tones, suit:catalog.suits};
const valid = (field,n) => Number.isInteger(n) && n>=0 && n<choices[field].length;
const paid = catalog.suits.flatMap((s,i)=>s.price?[i]:[]);
function fresh(suit=0) {
  return {look:{body:0,cut:0,hair:1,tone:1,suit},owned:[],revision:0};
}
function sanitize(value) {
  if(!value || typeof value!=='object' || Array.isArray(value))return;
  const w=fresh();
  if(Array.isArray(value.owned))w.owned=paid.filter(id=>value.owned.includes(id));
  for(const field of Object.keys(choices)){
    const n=value.look?.[field];
    if(valid(field,n))w.look[field]=n;
  }
  if(catalog.suits[w.look.suit].price && !w.owned.includes(w.look.suit))w.look.suit=0;
  if(Number.isSafeInteger(value.revision)&&value.revision>=0)w.revision=value.revision;
  return w;
}
// Pick a different free shirt when a new character first meets the group.
function initialize(progress,room) {
  if(progress.wardrobe)return;
  const used=new Set([...room.members].map(m=>m.profile?.progress?.wardrobe?.look.suit));
  const free=catalog.suits.findIndex((s,i)=>!s.price&&!used.has(i));
  progress.wardrobe=fresh(Math.max(0,free));
}
function change(p,m,now=Date.now()) {
  const w=p.wardrobe||fresh();
  if(m.revision!==w.revision)return 'stale';
  const look={};
  for(const field of Object.keys(choices)){
    const n=m.look?.[field];
    if(!valid(field,n))return 'invalid';
    look[field]=n;
  }
  const price=w.owned.includes(look.suit)?0:catalog.suits[look.suit].price;
  if(m.price!==price || (price && (m.buy!==true||m.balance!==p.coins)))return 'stale';
  if(price>p.coins)return 'funds';
  if(price)debit(p,price,now);
  p.wardrobe={look,owned:price?[...w.owned,look.suit]:w.owned,revision:w.revision+1};
  return null;
}
module.exports={fresh,sanitize,initialize,change};
