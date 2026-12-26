'use strict';
// A protected block is one a player has placed since protection was enabled.
// Hashes of guest tokens are never sent to other clients.
// Tombstones (null map values) persist after a block is removed, preventing
// repeated placement/demolition from generating rewards.
const {randomUUID}=require('node:crypto');
const KEY=/^[a-f0-9]{64}$/,MAX_CELLS=40*19*40;
const plots=require('./plot-claims.js');
const mission=require('./team-mission.js');
function ensure(room){
 room.blockMarks??=new Map();
 room.ownerKey??=null;
 return room.blockMarks;
}
function decode(raw){
 const ownerKey=KEY.test(raw?.ownerKey||'')?raw.ownerKey:null;
 const marks=new Map();
 const data=raw?.marks;
 if(data&&typeof data==='object'&&!Array.isArray(data)){
  for(const [k,v] of Object.entries(data).slice(0,MAX_CELLS)){
   const idx=Number(k);
   if(!Number.isInteger(idx)||idx<0||idx>=MAX_CELLS)continue;
   if(v===null||typeof v==='string'&&KEY.test(v))marks.set(idx,v);
  }
 }
 const buildStamps=new Map();
 for(const n of marks.keys()){
  const stamp=raw?.buildStamps?.[n];
  if(typeof stamp==='string'&&/^[0-9a-f-]{36}$/.test(stamp))buildStamps.set(n,stamp);
 }
 return {ownerKey,heartAwake:raw?.heartAwake===true,maneWon:raw?.heartAwake===true&&raw?.maneWon===true,blockMarks:marks,buildStamps,plots:plots.decode(raw?.plots),guardians:mission.decode(raw?.guardians)};
}
function encode(room){
 const marks=ensure(room);
 return {...(room.heartAwake===true&&room.maneWon===true?{maneWon:true}:{}),...(room.heartAwake===true?{heartAwake:true}:{}),ownerKey:room.ownerKey,marks:Object.fromEntries(marks),buildStamps:Object.fromEntries(room.buildStamps||[]),plots:plots.encode(room),guardians:mission.decode(room.guardians)};
}
function actorKey(ws){return ws.guestKey||null}
function protectedBy(room,index){return ensure(room).get(index)||null}
function canBreak(room,index,ws){
 const owner=protectedBy(room,index);
 return owner===null||owner===actorKey(ws)||room.ownerKey&&room.ownerKey===actorKey(ws);
}
function everPlaced(room,index){return ensure(room).has(index)}
function placed(room,index,ws){
 const marks=ensure(room),fresh=!marks.has(index);
 (room.buildStamps??=new Map()).set(index,randomUUID());
 marks.set(index,actorKey(ws));
 return fresh;
}
function removed(room,index){
 // Keep the tombstone even after removing a player-built block.
 room.buildStamps?.delete(index);
 ensure(room).set(index,null);
}
module.exports={ensure,encode,decode,canBreak,protectedBy,everPlaced,placed,removed};
