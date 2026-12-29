// Only assist open shafts. Flood the small flat bottom, never cross a roof,
// locked structure or map boundary, and keep ordinary jumps on walkable paths.
const sides84=[[0,-1],[1,0],[0,1],[-1,0]];
function pitExit84(){
 if(!localOnly()||!player.ground)return null;
 const x=Math.floor(player.x),z=Math.floor(player.z),feet=Math.round(player.y-1.62);
 if(surface(x,z)!==feet)return null;
 const cells=[[x,z]],seen=new Set([key83(x,z)]);
 let best=null,score=Infinity;
 for(const [a,b] of cells){
  for(const [dx,dz] of sides84){
   const u=a+dx,v=b+dz,k=key83(u,v);
   if(!within83(u,v)||seen.has(k))continue;
   seen.add(k);
   const h=surface(u,v);
   if(h<=feet+1){
    if(h!==feet||cells.length>=9||!canWalk61(u,v,feet))return null;
    cells.push([u,v]);continue
   }
   // A tunnel or an overhang is not a climbable wall.
   if(protected61(u,h-1,v)||!canWalk61(u,v,h)||at(u,h-1,v)===10||at(u,h,v)||at(u,h+1,v))continue;
   let solid=true;
   for(let y=feet;y<h;y++)if(!at(u,y,v)||at(u,y,v)===5){solid=false;break}
   if(!solid)continue;
   const distance=Math.hypot(u-x,v-z);
   const rank=h*10+distance-.1*((u-x)*Math.sin(player.yaw)-(v-z)*Math.cos(player.yaw))/distance;
   if(rank<score){
    best={x:clamp(u+.5,.6-EDGE83,N+EDGE83-.6),z:clamp(v+.5,.6-EDGE83,N+EDGE83-.6),y:h+1.62};
    score=rank
   }
  }
 }
 return best
}
function climb84(){
 const ledge=pitExit84();
 if(!ledge)return false;
 resetControls();
 Object.assign(player,ledge,{vy:0,ground:true,pitch:-.2});
 updateSafetyUI();
 if(persist()&&!soloProblem)toast(choose('Jesteś na brzegu dołu.','Back on the rim.','Je staat weer op de rand.'));
 return true
}
// The original camp can itself be excavated. Prefer its nearest intact
// walkable surface, without repairing or replacing any of the player's blocks.
function campSpot84(){
 const h=surface(20,20);
 const center={x:CAMP_X,z:CAMP_Z,y:h+1.62};
 if(!localOnly()||area61()||h===4)return center;
 let best=center,score=Infinity;
 for(let x=14;x<=26;x++)for(let z=14;z<=26;z++){
  if(!inSafeCamp(x+.5,z+.5))continue;
  const top=surface(x,z);
  if(top<1||at(x,top-1,z)===10||at(x,top,z)||at(x,top+1,z))continue;
  if(!sides84.some(([dx,dz])=>Math.abs(surface(x+dx,z+dz)-top)<=1))continue;
  const rank=Math.abs(top-4)*10+Math.hypot(x-20,z-20);
  if(rank<score){score=rank;best={x:x+.5,z:z+.5,y:top+1.62}}
 }
 return best
}
