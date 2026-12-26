'use strict';
// The client identifies a single block. Only the server records adjacent
// candidates. A review names specific entries, never a region to be cleared.
const {N,Y,index}=require('./world-generator');
const protection=require('./block-protection');
const plots=require('./plot-claims');
const {randomUUID}=require('node:crypto');
const valid=({x,y,z,block})=>[x,y,z,block].every(Number.isInteger)&&x>=0&&x<N&&y>0&&y<Y&&z>=0&&z<N&&block>=2&&block<=9;
function collect(room,focus,owner){
 if(!owner||!valid(focus))return [];
 const area=[];
 for(let x=focus.x-2;x<=focus.x+2;x++)
  for(let y=focus.y-2;y<=focus.y+2;y++)
   for(let z=focus.z-2;z<=focus.z+2;z++){
    const n=index(x,y,z),cell={x,y,z,block:room.world[n]};
    if(!valid(cell)||protection.protectedBy(room,n)!==owner)continue;
    area.push({...cell,stamp:room.buildStamps?.get(n)||'legacy'});
   }
 const distance=c=>Math.abs(c.x-focus.x)+Math.abs(c.y-focus.y)+Math.abs(c.z-focus.z);
 return area.sort((a,b)=>distance(a)-distance(b));
}
function selected(job){
 const {area,picks}=job;
 if(!job.target||!Array.isArray(area)||!Array.isArray(picks)||!picks.length||picks.length>25||
    new Set(picks).size!==picks.length||!picks.includes(0))return null;
 const cells=picks.map(i=>Number.isInteger(i)&&i>=0&&area[i]);
 if(cells.some(c=>!c||!valid(c)||!c.stamp||
    Math.max(...['x','y','z'].map(k=>Math.abs(c[k]-job.evidence[k])))>2))return null;
 if(!['x','y','z','block'].every(k=>area[0][k]===job.evidence[k]))return null;
 return cells;
}
function apply(room,job){
 const undo=job.status==='restoring',cells=selected(job);
 const refused={status:undo?'conflict':'stale',changes:[]};
 if(!cells||room.code!==job.room||!['queued','restoring'].includes(job.status))return refused;
 // Validate the entire selection synchronously before writing even one cell.
 for(const {x,y,z,block,stamp} of cells){
  const n=index(x,y,z);
  if(undo){
   const plot=room.plots?.[plots.idAt(x,z)];
   if(!job.marker||room.world[n]!==0||room.blockMarks.get(n)!==null||
      room.buildStamps?.get(n)!==job.marker||(plot&&plot.ownerKey!==job.target))return refused;
   for(const p of room.members){
    const s=p.state;
    if(Math.abs(x+.5-s.x)<.95&&Math.abs(z+.5-s.z)<.95&&s.y+.4>y&&s.y-1.65<y+1)return refused;
   }
  }else if(room.world[n]!==block||protection.protectedBy(room,n)!==job.target||
            (room.buildStamps?.get(n)||'legacy')!==stamp)return refused;
 }
 const marker=randomUUID(),changes=[];
 for(const {x,y,z,block} of cells){
  const n=index(x,y,z),id=undo?block:0;
  room.world[n]=id;
  if(undo)protection.placed(room,n,{guestKey:job.target});
  else{
   protection.removed(room,n);
   (room.buildStamps??=new Map()).set(n,marker);
  }
  changes.push({type:'block',x,y,z,id});
 }
 return {status:undo?'restored':'removed',marker,changes};
}
module.exports={collect,apply,selected};
