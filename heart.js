'use strict';
// Only the unlocked valley persists. No device, nickname or combat log in saves.
const {randomUUID,randomInt}=require('node:crypto');
const GOAL=9;
function next(h,now,pause){
 const last=h.rune;
 h.rune=last===undefined?randomInt(3):(last+1+randomInt(2))%3;
 h.beat=randomUUID();
 h.opens=now+pause;
 h.deadline=h.opens+[6000,4500,4000][Math.floor(h.light/3)];
}
function state(room,now=Date.now()){
 const h=room.defense;
 const msg={type:'heart_state',unlocked:room.heartAwake===true,phase:h?.phase||'idle',
  light:h?.light||0,shield:h?.shield??3,links:h?.links||0};
 if(h?.phase==='playing')Object.assign(msg,{rune:h.rune,beat:h.beat,
   wait:Math.max(0,h.opens-now),left:Math.max(0,h.deadline-now),duration:h.deadline-h.opens});
 return msg;
}
function sync(room,send,now){
 const packet=state(room,now);
 for(const p of room.members)if(p.heartClient)send(p,packet);
}
function tick(room,send,now){
 const h=room.defense;
 if(h?.phase!=='playing'||now<h.deadline)return;
 h.previous=null;
 if(--h.shield===0)h.phase='lost';
 else next(h,now,700);
 sync(room,send,now);
}
function act(ws,m,send,now){
 if(!ws.heartClient||!ws.guestKey)return false;
 const room=ws.room;
 if(Math.hypot(ws.state.x-20.5,ws.state.z-20.5)>=6.25){
  send(ws,{type:'notice',message:'Wróć do obozu, aby bronić Serca.'});
  return false;
 }
 tick(room,send,now);
 const h=room.defense;
 if(m.type==='heart_start'){
  if(h?.phase==='playing')return false;
  room.defense={phase:'playing',shield:3,light:0,links:0};
  next(room.defense,now,800);
 }else{
  if(m.type!=='heart_hit'||h?.phase!=='playing'||m.beat!==h.beat||
     now<h.opens||now<(ws.runeReady||0)||!Number.isInteger(m.rune)||m.rune<0||m.rune>2)return false;
  ws.runeReady=now+400;
  if(m.rune!==h.rune){
   send(ws,{type:'heart_miss',beat:h.beat});
   return false;
  }
  if(h.previous&&h.previous!==ws.guestKey){
   h.shield=Math.min(4,h.shield+1);
   h.links++;
  }
  h.previous=ws.guestKey;
  if(++h.light===GOAL){
   h.phase='won';
   h.previous=null;
   room.heartAwake=true;
  }else next(h,now,h.light%3===0?1100:650);
 }
 sync(room,send,now);
 return h?.phase==='won'&&m.type==='heart_hit';
}
function leave(room,ws){
 if(!room.members.size)delete room.defense;
 else if(room.defense?.previous===ws.guestKey)room.defense.previous=null;
}
module.exports={state,act,tick,leave};
