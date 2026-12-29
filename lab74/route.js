// Light order doubles as the player's individual solution to Teo's puzzle.
const lamps74=[
 {area:1,x:13.5,z:22.5,mark:'✦',color:[1,.62,.11],name:()=>choose('Gwiazda','Star','Ster')},
 {area:1,x:8.5,z:8.5,mark:'❧',color:[.13,1,.67],name:()=>choose('Liść','Leaf','Blad')},
 {area:2,x:20.5,z:9.5,mark:'❄',color:[.3,.77,1],name:()=>choose('Śnieg','Snow','Sneeuw')}
];
function fresh74(){return {started:false,order:[],festival:false,show:false,track:true}}
function valid74(a){
 const r=a?.route;
 return !!r&&[r.started,r.festival,r.show,r.track].every(v=>typeof v==='boolean')&&
  Array.isArray(r.order)&&r.order.length<=3&&r.order.every(i=>Number.isInteger(i)&&i>=0&&i<3)&&
  new Set(r.order).size===r.order.length&&(!r.started||a.market)&&(!r.order.length||r.started)&&
  (!r.festival||r.order.length===3&&a.lodge)&&(!r.show||r.festival)
}
const route74=()=>life73().route;
const title74=()=>choose('Szlak Latarni','Lantern Trail','Lantaarnroute');
const needs74=(r,i)=>r.started&&!r.order.includes(i)&&area61()===lamps74[i].area;
// Prefer the original floor. Find a neighbouring pocket if the player built here.
// Only scenery is added. No blocks in a saved world are removed or locked.
function site74(i){
 const {x,z}=lamps74[i];
 for(let d=0;d<=3;d++)for(let dx=-d;dx<=d;dx++)for(let dz=-d;dz<=d;dz++){
  if(Math.abs(dx)+Math.abs(dz)!==d)continue;
  const u=Math.floor(x)+dx,v=Math.floor(z)+dz;
  if(at(u,3,v)&&!at(u,4,v)&&!at(u,5,v)&&!at(u,6,v))return {x:u+.5,z:v+.5,y:4}
 }
 return {x,z,y:surface(x,z)}
}
function offer74(){
 return change73(a=>{
  if(!valley73()||!a.market||a.route.started||a.grain<1||a.roots<1)return false;
  a.grain--;a.roots--;a.route.started=true;coins+=6;xp+=15;
  return true
 },'lights')
}
function ignite74(i){
 if(!Number.isInteger(i)||i<0||i>=lamps74.length||!needs74(route74(),i))return;
 const p=site74(i);
 if(Math.hypot(player.x-p.x,player.z-p.z,player.y-p.y-1.6)>4.4)return;
 if(change73(a=>{
  a.route.order.push(i);xp+=15;coins+=6;return true
 })){
  const r=route74();
  toast(lamps74[i].mark+' '+lamps74[i].name()+' · '+r.order.length+'/3 · +15 XP · +6 🪙');
 }
}
function feast74(input){
 return change73(a=>{
  const r=a.route;
  if(!valley73()||!a.lodge||r.festival||r.order.length!==3||input.length!==3||!r.order.every((n,i)=>input[i]===n))return false;
  r.show=r.festival=true;coins+=32;xp+=30;inv[6]=(inv[6]||0)+3;
  return true
 },'lights')
}
function toggle74(){
 change73(a=>{
  const r=a.route;if(!r.started)return false;
  if(r.festival)r.show=!r.show;else r.track=!r.track;
  return true
 },'lights')
}
function next74(){
 const r=route74();
 if(!r.started||r.festival||!r.track)return -1;
 return lamps74.findIndex((l,i)=>needs74(r,i))
}
function pointer74(){
 const el=document.getElementById('pointer74');
 if(!el||!area61())return;
 const i=next74();if(i<0)return;
 const p=site74(i),dx=p.x-player.x,dz=p.z-player.z;
 // Lead into the tunnel rather than pointing into the rock wall.
 const gate=i!==0&&player.z>18;
 const z=gate?17.5:p.z,angle=Math.atan2(dx,player.z-z)-player.yaw;
 const label=lamps74[i].mark+' '+Math.round(Math.hypot(dx,dz))+' m';
 const arrow=el.firstElementChild;if(!arrow)return;
 const rotation='rotate('+angle.toFixed(2)+'rad)';
 if(el.dataset.rotation!==rotation){arrow.style.transform=rotation;el.dataset.rotation=rotation}
 if(el.lastElementChild.textContent!==label)el.lastElementChild.textContent=label
}
function badge74(q){
 const r=route74();
 if(!r.started||!r.track||r.festival)return;
 const i=next74(),target=r.order.length===3?1:lamps74.find((l,k)=>!r.order.includes(k)).area;
 const label=i>=0?'<b>↑</b><span></span>':target===area61()?'✧ Teo':target===1?'➜ '+tabs73().village:'➜ '+lamps74[2].name()+' ❄';
 q.insertAdjacentHTML('beforeend','<button translate="no" id="pointer74" aria-label="'+title74()+'">'+label+'</button>');
 $('#pointer74').onclick=()=>homePanel61('lights');pointer74()
}
