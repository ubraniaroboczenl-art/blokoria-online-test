'use strict';
// A cosmetic challenge scoped to one live room. No profile writes or chat.
const {randomInt}=require('node:crypto');
const rounds=new WeakMap();
function team(room){
 return [...room.members].filter(p=>p.bridgeClient&&p.guestKey&&!p.mask(p.guestKey))
}
function sync(room,send){
 const peers=team(room);
 if(!peers.length)return;
 if(!rounds.has(room))rounds.set(room,{step:0,last:null,index:randomInt(3)});
 const r=rounds.get(room);
 for(const p of peers){
  const count=peers.filter(q=>q===p||(!p.mask(q.guestKey)&&!q.mask(p.guestKey))).length;
  send(p,{type:'bridge80',step:r.step,index:r.index,count,turn:r.step<6&&r.last!==p.guestKey&&count>=2})
 }
}
function move(ws,m,send,now){
 const room=ws.room,r=rounds.get(room);
 if(!ws.bridgeClient||!r||now<(ws.nextBridge||0))return;
 ws.nextBridge=now+180;
 const peers=team(room);
 if(!peers.includes(ws)||r.step===6||r.last===ws.guestKey||r.step!==m.step||m.index!==r.index||
  !peers.some(q=>q!==ws&&!ws.mask(q.guestKey)&&!q.mask(ws.guestKey)))return;
 r.last=ws.guestKey;r.step++;r.index=(r.index+1+randomInt(2))%3;
 sync(room,send)
}
module.exports={sync,move};
