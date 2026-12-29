'use strict';
// In-memory, single-use checkpoint. Never retain the socket, nickname, guest
// token or combat participants. The game still owns all persistent rewards.
const {randomUUID}=require('node:crypto');
const adventure=require('./adventure');
const WINDOW_MS=90000;
const attempts=new WeakMap();
function pause(room,ws,now){
 if(room.members.size||!ws.expeditionTag)return;
 const h=room.defense;
 const e=room.adventure?.monsters.find(m=>m.kind==='mane');
 const heart=h?.phase==='playing'&&h.deadline>now&&adventure.inCamp(ws.state)
   ?{light:h.light,shield:h.shield,links:h.links,rune:h.rune,duration:h.deadline-h.opens}:null;
 const lion=e&&e.hp>0&&e.hp<e.maxHp&&room.heartAwake&&!room.maneWon
   ?{hp:e.hp,strikes:e.strikes,roaring:e.roar>now}:null;
 if(lion&&e.roar&&e.roar<=now)lion.hp=Math.min(e.maxHp,lion.hp+2);
 if(heart||lion)attempts.set(room,{tag:ws.expeditionTag,until:now+WINDOW_MS,heart,lion});
}
function resume(room,tag,now){
 const saved=attempts.get(room);
 attempts.delete(room);
 if(!saved||!tag||tag!==saved.tag||room.members.size||now>=saved.until)return false;
 if(saved.heart){
  const opens=now+800;
  const {duration,...h}=saved.heart;
  room.defense={...h,phase:'playing',previous:null,beat:randomUUID(),opens,deadline:opens+duration};
 }
 if(saved.lion&&room.heartAwake&&!room.maneWon){
  const e=adventure.ensure(room).monsters.find(m=>m.kind==='mane');
  e.hp=saved.lion.hp;
  e.strikes=saved.lion.strikes;
  e.roar=saved.lion.roaring?now+adventure.ROAR_MS:0;
 }
 return true;
}
function expire(room,now){
 if(now>=attempts.get(room)?.until)attempts.delete(room);
}
module.exports={pause,resume,expire,WINDOW_MS};
