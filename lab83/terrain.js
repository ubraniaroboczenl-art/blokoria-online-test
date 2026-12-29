// LAB 83. The original 40 × 40 cells keep their coordinates, including saved builds.
// The surrounding ring is deterministic. Only edits go into the solo journal.
const EDGE83=40, SIDE83=120, TILE83=10;
const solo83=()=>!online.active&&!online.wasOnline;
const core83=(x,z)=>x>=0&&z>=0&&x<N&&z<N;
const within83=(x,z)=>x>=-EDGE83&&z>=-EDGE83&&x<N+EDGE83&&z<N+EDGE83;
const key83=(x,z)=>(x+EDGE83)*SIDE83+z+EDGE83;
const tile83=(x,z)=>Math.floor(x/TILE83)*12+Math.floor(z/TILE83);
const cells83=new Map(), meshes83=new Map();
function mods83(){return Array.from({length:6},()=>({}))}
const regionId83=i=>Number.isInteger(i)&&i>=0&&i<6;
const landIcons83=['🌄','🌲','❄️','🏜️','💧','🏰'];
const names83=()=>[
 choose('Wydmy Słońca','Sun Dunes','Zonneduinen'),
 choose('Dolina Kaskad','Cascade Valley','Watervalvallei'),
 choose('Marchia Baszt','Tower Marches','Torenmark')];
const sites83=[
 // castle, ruins, tunnel, falls and lake. The central 40 × 40 remains untouched.
 [[57,19],[-21,52],[18,-21],[-21,12]],
 [[-20,20],[60,53],[51,-16],[12,57]],
 [[15,57],[-19,39],[60,22],[10,-20]],
 [[53,-17],[20,5],[-19,20],[56,54]],
 [[-16,59],[54,25],[22,58],[20,4]],
 [[20,4],[58,55],[-20,18],[57,-18]]
];
const finds83=sites83.map(([a,b,c,d])=>[
 [a[0],a[1]-3],[b[0]+3,b[1]-1],[c[0],c[1]-3],[d[0]+8,d[1]+3]
]);
const allChests83=i=>(i===0?TREASURE_SPOTS:caches61[i]).concat(finds83[i]);
function valid83(j){
 return Array.isArray(j.wild83)&&j.wild83.length===6&&j.wild83.every((changes,i)=>{
  if(!changes||typeof changes!=='object'||Array.isArray(changes))return false;
  for(const k in changes){
   const n=Number(k),v=changes[k],p=Math.floor(n/Y);
   if(!Number.isSafeInteger(n)||String(n)!==k||n<0||n>=SIDE83*SIDE83*Y||n%Y===0||
     !Number.isInteger(v)||v<0||v>9||i<3&&core83(Math.floor(p/SIDE83)-EDGE83,p%SIDE83-EDGE83))return false;
  }
  return true
 })
}
function clear83(){
 cells83.clear();
 for(const mesh of meshes83.values())dispose83(mesh);
 meshes83.clear();
 dirty=true
}
function reset83(){
 clear83();
 if(area61()>=3)blocks.fill(0)
}
function column83(x,z,i){
 const [castle,ruin,cave,lake]=sites83[i];
 const u=x-lake[0],w=z-lake[1],pool=(u/7)**2+((w-3)/5)**2;
 const a=x-cave[0],b=z-cave[1],ridge=Math.hypot(a*.91,b*.86);
 const m=x-castle[0],n=z-castle[1],r=x-ruin[0],s=z-ruin[1];
 const flat=Math.max(Math.abs(m),Math.abs(n))<=10||Math.max(Math.abs(r),Math.abs(s))<=7||
  Math.hypot(x-20,z-20)<6||Math.abs(x-20)<=1||Math.abs(z-20)<=1;
 const desert=i===3,ice=i===2;
 const noise=(p,q)=>rnd(p+101*i,q-53*i);
 const hill=Math.sin(x*.15+i)*Math.cos(z*.13-i)*1.75+Math.cos((x+z)*.12);
 const slope=Math.max(0,1-Math.hypot(x+20,z+21)/21);
 let h=flat?4:clamp(Math.round(4+hill*(desert ? .85 : .58)+slope*(8+3*Math.sin(x*.43+z*.27))),3,15);
 const path=Math.abs(m)<=1&&n>=7&&n<16||Math.abs(a)<=1&&b>=7&&b<=14;
 if(path)h=4;
 const bank=Math.abs(u)<=10&&w>=-9&&w<=10;
 if(bank)h=pool<=1?2:pool<1.53?3:4;
 if(bank&&w<=-3)h=Math.max(h,Math.round(11-Math.abs(u)*.86-Math.abs(w+4)*.68));
 const tunnel=ridge<=9;
 if(tunnel)h=Math.max(4,Math.round(14-ridge*.92+noise(x,z)*1.4));
 const rock=tunnel||h>7||bank&&w<=-3;
 const top=pool<=1.53?7:rock?3:desert||ice?7:path?8:1;
 return {h,top,tunnel,bank,flat,path,ice,a,b,u,w,m,n,r,s,pool}
}
function tree83(x,z,i){
 if(!within83(x,z)||core83(x,z)&&i<3||rnd(x+71*i,z+12)<(i===1||i===5 ? .905 : .96))return 0;
 const t=column83(x,z,i);
 return t.flat||t.tunnel||t.bank||t.path||t.h>7?0:t.h
}
function generateTile83(tx,tz){
 const i=area61(),data=new Uint8Array(TILE83*TILE83*Y),offsetX=tx*TILE83,offsetZ=tz*TILE83;
 for(let dx=0;dx<TILE83;dx++)for(let dz=0;dz<TILE83;dz++){
  const x=offsetX+dx,z=offsetZ+dz,o=(dx*TILE83+dz)*Y;
  const {h,top,a,b,m,n,u,w,r,s,tunnel,bank,path}=column83(x,z,i);
  const put=(y,v)=>{if(y>=0&&y<Y)data[o+y]=v};
  for(let y=0;y<h;y++)put(y,y===h-1?top:y<h-2?3:2);
  if(tunnel){
   // A through passage and a wider, illuminated vault.
   if(Math.abs(a)<=1||Math.abs(a)<=4&&Math.abs(b)<=4){
    for(let y=4;y<8;y++)put(y,0);
    put(3,Math.abs(a)<=1?8:3);
    if(Math.abs(a)===1&&b%3===0&&h>8)put(8,9);
    if(Math.abs(a)===4&&b%2===0){put(4,6);put(5,6)}
   }
  }else if(Math.max(Math.abs(m),Math.abs(n))<=9){
   const tower=Math.abs(m)>=5&&Math.abs(n)>=5;
   const wall=Math.abs(m)===7||Math.abs(n)===7;
   const gate=Math.abs(m)<=1&&n===7;
   if(tower){
    const rim=[5,9].includes(Math.abs(m))||[5,9].includes(Math.abs(n));
    for(let y=4;y<=12;y++)if(rim||y===11)put(y,y===9&&(m+n)%3===0?9:3);
    if(rim&&(m+n)%2===0)put(13,3);
    if(Math.abs(m)===7&&Math.abs(n)===7){put(12,4);put(13,4);put(14,9)}
   }else if(wall){
    const gap=m===-7&&n>=1&&n<=3;
    for(let y=4;y<=9;y++)if((!gate||y>=8)&&!gap)put(y,y===8?8:3);
    if(!gap&&(m+n)%2===0)put(10,3);
    if(n===7&&Math.abs(m)===2)put(8,9);
    if(n===-7&&Math.abs(m)<3){
     for(let y=5;y<10;y++)put(y,Math.abs(m)+Math.abs(y-7)===2?9:6)
    }
   }else if(Math.abs(m)<=1||Math.abs(n)<=1)put(3,8);
   if(m===-4&&n>=-4&&n<=1)for(let y=4;y<=5-n;y++)put(y,3)
  }else if(Math.abs(r)<=6&&Math.abs(s)<=6){
   if(Math.max(Math.abs(r),Math.abs(s))<=5)put(3,(r+s)%2?7:8);
   if(Math.abs(r)===4&&s%4===0){
    const end=s===4?10:6+Math.floor(5*rnd(x,z));
    for(let y=4;y<end;y++)put(y,y===end-1?9:3)
   }
   if(s===4&&Math.abs(r)<4)put(9,8);
   if(s===-4&&Math.abs(r)<4)for(let y=4;y<6+2*Math.cos(r);y++)put(y,3);
   if(s===-4&&Math.abs(r)<=1)put(5,Math.abs(r)?9:6);
   if(s===-4&&r===0){put(6,9);put(7,6)}
  }else if(!bank&&!path&&rnd(x-68,z+97)>.988&&Math.hypot(x-20,z-20)>8)put(h,6);
  if(bank&&Math.abs(u)===3&&w===-2)put(h,6);
  if(bank&&Math.abs(u)>=4&&Math.abs(u)<=7&&w>=-3&&w<=-1){
   const cap=2+Math.floor(4*rnd(z,x));
   for(let y=h;y<h+cap;y++)put(y,3);
   put(h+cap,Math.abs(u)===4?6:1)
  }
 }
 // Look beyond the tile for tree crowns, so boundaries do not cut them in half.
 for(let x=offsetX-2;x<offsetX+TILE83+2;x++)for(let z=offsetZ-2;z<offsetZ+TILE83+2;z++){
  const h=tree83(x,z,i);if(!h)continue;
  const height=3+Math.floor(3*rnd(z,x));
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
   const dx=x+a-offsetX,dz=z+b-offsetZ;
   if(dx<0||dz<0||dx>=TILE83||dz>=TILE83)continue;
   const o=(dx*TILE83+dz)*Y,d=Math.abs(a)+Math.abs(b);
   if(!d)for(let y=h;y<h+height;y++)data[o+y]=i===2?6:4;
   if(i===2)continue;
   for(let j=-1;j<=2;j++){
    const p=o+h+height+j;
    if(!data[p]&&d<=(i===3?(j===0?2:0):2-j))data[p]=5
   }
  }
 }
 for(const [x,z] of finds83[i]){
  const dx=x-offsetX,dz=z-offsetZ;
  if(dx>=0&&dx<TILE83&&dz>=0&&dz<TILE83)data[(dx*TILE83+dz)*Y+4]=10
 }
 const edits=journal61.wild83[i];
 for(let dx=0;dx<TILE83;dx++)for(let dz=0;dz<TILE83;dz++){
  const k=key83(offsetX+dx,offsetZ+dz)*Y,o=(dx*TILE83+dz)*Y;
  for(let y=1;y<Y;y++)if(edits[k+y]!==undefined)data[o+y]=edits[k+y]
 }
 return data
}
function tileData83(x,z){
 const k=tile83(x,z);
 if(!cells83.has(k))cells83.set(k,generateTile83(Math.floor(x/TILE83),Math.floor(z/TILE83)));
 return cells83.get(k)
}
function offset83(x,y,z){return (((x+EDGE83)%TILE83)*TILE83+(z+EDGE83)%TILE83)*Y+y}
function outer83(x,z){return solo83()&&(journal61.area>=3||!core83(x,z))}
function edit83(x,y,z,id){
 tileData83(x,z)[offset83(x,y,z)]=id;
 journal61.wild83[journal61.area][key83(x,z)*Y+y]=id
}
