'use strict';
// Transient delivery of an already settled fight. No profile, currency or
// inventory writes. Keys are server-validated room/device/identity bindings.
const {randomUUID}=require('node:crypto');
const pending=new Map();
const lifetime=5*60*1000;
const capacity=2048;

function discard(tag){
 const old=pending.get(tag);
 if(!old)return;
 clearTimeout(old.timer);
 pending.delete(tag);
}
function record(tag,message,defeat){
 if(!tag)return {};
 discard(tag);
 if(pending.size>=capacity)discard(pending.keys().next().value);
 const id=randomUUID();
 const timer=setTimeout(()=>discard(tag),lifetime);
 timer.unref();
 pending.set(tag,{id,message,defeat,timer,expires:Date.now()+lifetime});
 return defeat?{battleId:id,defeat}:{battleId:id};
}
function acknowledge(tag,id){
 if(tag&&id&&pending.get(tag)?.id===id)discard(tag);
}
function onEntry(tag,resuming,now=Date.now()){
 const item=pending.get(tag);
 if(!item)return;
 if(!resuming||now>=item.expires)return discard(tag);
 return {type:'battle_return',battleId:item.id,message:item.message,...(item.defeat?{defeat:item.defeat}:{})};
}
module.exports={record,acknowledge,onEntry};
