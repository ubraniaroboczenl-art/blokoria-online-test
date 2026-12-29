// LAB 92. Shared deterministic quotes for saved solo worlds and the room server.
const estate92=(()=>{
 const lots=[10,28,50],houses=[[5,5,15],[7,5,45],[7,7,90]];
 const grid=Array.from({length:25},(_,i)=>i%5+':'+Math.floor(i/5));
 const allowed=id=>grid.includes(id)&&['.....','..XX.','.XXX.','.XXXX','...XX'][id[2]][id[0]]==='.';
 const index=(x,y,z)=>(x*19+y)*40+z;
 function parcel(root,n,vertical){
  if(!allowed(root)||![1,2,3].includes(n)||typeof vertical!=='boolean')return [];
  const ids=Array.from({length:n},(_,i)=>(+root[0]+(vertical?0:i))+':'+(+root[2]+(vertical?i:0)));
  return ids.every(allowed)?ids:[]
 }
 function roots(map){return Object.keys(map).filter(id=>allowed(id)&&(!map[id]?.lot||map[id].lot===id))}
 function cells(map,root){return Object.keys(map).filter(id=>(map[id].lot||id)===root&&allowed(id)).sort()}
 function validHouse(h){
  if(!h||![1,2,3].includes(h.model)||![h.x,h.y,h.z].every(Number.isInteger))return false;
  const [w,d]=houses[h.model-1];
  return h.x>=0&&h.z>=0&&h.x+w<=40&&h.z+d<40&&h.y>=1&&h.y<=14
 }
 function valid(map){
  if(!map||Object.values(map).some(p=>!p)||Array.isArray(map)||typeof map!=='object'||roots(map).length>2||Object.keys(map).length>6)return false;
  return Object.entries(map).every(([id,p])=>allowed(id)&&allowed(p?.lot)&&map[p.lot]?.lot===p.lot&&
   (!p.house||validHouse(p.house))&&cells(map,p.lot).length<=3)
 }
 // Choose the lowest suitable site. Nothing in the world is removed, even foliage.
 // The last row is reserved for an accessible landing in front of the doorway.
 function plan(world,ids,model){
  if(![1,2,3].includes(model))return null;
  const [w,d]=houses[model-1];
  let best=null,score=Infinity;
  for(const id of ids){
   const u=8*id[0],v=8*id[2];
   for(let x=Math.max(1,u);x+w<=u+8;x++)for(let z=v;z+d<v+8;z++){
    const heights=[];let y=1;
    for(let i=0;i<w;i++)for(let j=0;j<=d;j++){
     const a=x+i,b=z+j;
     let top=19;
     while(top&&!world[index(a,top-1,b)])top--;
     if(!top||world[index(a,top-1,b)]===10||[[9,12],[33,6],[10,17],[27,13],[8,31],[17,33],[17,36],[10,32]].some(([m,n])=>a===m&&b===n))top=19;
     heights.push(top);y=Math.max(y,top)
    }
    const value=y*100+heights.reduce((s,h)=>s+y-h,0);
    if(y<=14&&value<score){score=value;best={model,x,y,z}}
   }
  }
  if(!best)return null;
  const {x,y,z}=best,blocks=[];
  for(let i=0;i<w;i++)for(let j=0;j<=d;j++){
   const a=x+i,b=z+j,side=i===0||i===w-1,end=j===0||j===d-1;
   if(j===d&&Math.abs(i-(w>>1))>1)continue;
   if((side&&end)||(j===d&&i===(w>>1)))for(let k=y-1;k>=1&&!world[index(a,k,b)];k--)blocks.push([a,k,b,3]);
   blocks.push([a,y,b,8]);
   if(j===d||(!side&&!end)||(j===d-1&&i===(w>>1)))continue;
   const post=side&&end,window=!post&&(side?j%2:i%2);
   blocks.push([a,y+1,b,post?4:model===3?3:8]);
   if(!window)blocks.push([a,y+2,b,post?4:8]);
   blocks.push([a,y+3,b,post?4:window?9:8])
  }
  return {house:best,blocks}
 }
 function arrival(id,house){
  if(validHouse(house)){
   const [w,d]=houses[house.model-1];return {x:house.x+w/2,z:Math.min(39.35,house.z+d+.5)}
  }
  return {x:id[0]*8+4.5,z:id[2]*8+4.5}
 }
 return {grid,lots,houses,allowed,index,parcel,roots,cells,valid,validHouse,plan,arrival}
})();
if(typeof module!=='undefined')module.exports=estate92;
