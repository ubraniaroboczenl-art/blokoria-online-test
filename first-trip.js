'use strict';
const {N,Y,index}=require('./world-generator');
const plots=require('./plot-claims');
const protection=require('./block-protection');
const limits=require('./reward-limits');
const {inCamp}=require('./adventure');

// Suggestions never reserve a cell or claim its reward. Normal mining still
// has to pass the server's checks when the player presses the action button.
function campSurfaces(ws,now) {
  const {room,state,profile}=ws;
  const p=profile?.progress;
  if(!p||p.questStep!==0||!inCamp(state))return [];
  const cells=[];
  const peers=[...room.members].filter(other=>other!==ws&&!ws.hides?.(other.guestKey));
  for(let x=Math.max(0,Math.floor(state.x)-6);x<=Math.min(N-1,Math.floor(state.x)+6);x++){
    for(let z=Math.max(0,Math.floor(state.z)-6);z<=Math.min(N-1,Math.floor(state.z)+6);z++){
      const target={x:x+.5,z:z+.5};
      const d=Math.hypot(target.x-state.x,target.z-state.z);
      if(d<1.6||d>=6||!inCamp(target)||Math.hypot(x-20,z-20)<2||Math.hypot(x-24,z-18)<1.5)continue;
      if(plots.isClaimed(room,x,z))continue;
      let y=Y-1;
      while(y>0&&!room.world[index(x,y,z)])y--;
      const k=index(x,y,z),id=room.world[k];
      if(y<2||![1,4,5,6,7].includes(id)||Math.hypot(d,state.y-y-.5)>6)continue;
      if(protection.everPlaced(room,k)||limits.alreadyMined(p,k,now))continue;
      if(peers.some(other=>Math.hypot(other.state.x-target.x,other.state.z-target.z)<1.1))continue;
      cells.push([x,y,z,id]);
    }
  }
  return cells;
}
module.exports={campSurfaces};
