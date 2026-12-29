// Keep original cores byte-for-byte. The three new regions use terrain edits only.
 const fresh61=()=>({area:0,maps:Array(6).fill(null),wild83:mods83(),stage:0,door:false,decor:[],rest:0,extra:fresh67(),life:fresh73()});
 let journal61=fresh61();
 const area61=()=>online.active||online.wasOnline?0:journal61.area;
 const level61=()=>1+Math.floor(xp/45);
 const region61=i=>[
  choose('Zielona Kraina','Green Realm','Groene Wereld'),
  choose('Dolina Miodowych Sosen','Honey Pine Valley','Honingdennenvallei'),
  choose('Szafirowy Grzbiet','Sapphire Ridge','Saffierrug'),...names83()][i];
 const caches61=[[],[[8,7],[33,27]],[[16,7],[26,5],[31,30]],[],[],[]];
 const treasures61=()=>solo83()?allChests83(area61()):TREASURE_SPOTS;
 function valid61(j,expanded=false){
  if(!j||!regionId83(j.area)||(!expanded&&j.area>=3)||!Number.isInteger(j.stage)||j.stage<0||j.stage>4||
    typeof j.door!=='boolean'||(j.stage<4&&j.door)||!Number.isFinite(j.rest)||j.rest<0||
    !Array.isArray(j.decor)||j.decor.length>4||(j.stage<4&&j.decor.length)||
    j.decor.some((v,i)=>![0,1,2,3].includes(v)||i!==j.decor.indexOf(v)))return false;
  return Array.isArray(j.maps)&&j.maps.length===(expanded?6:3)&&j.maps[j.area]===null&&
   (j.area===0||!!j.maps[0])&&(!j.stage||j.area===1||!!j.maps[1])&&j.maps.every((m,i)=>m===null||(
    (i>=3?m.w==='':typeof m.w==='string'&&m.w.length===40536&&atob(m.w).length===blocks.length&&!/[^\x00-\x0a]/.test(atob(m.w)))&&
    Array.isArray(m.opened)&&m.opened.every(Number.isSafeInteger)&&
    Array.isArray(m.life)&&m.life.length<=4&&m.life.every(v=>Number.isFinite(v)&&v>=0)));
 }
 function regionData61(){
  let raw='';
  for(let i=0;i<blocks.length;i+=8192)raw+=String.fromCharCode.apply(null,blocks.subarray(i,i+8192));
  return {w:area61()>=3?'':btoa(raw),opened:openedChests.slice(),life:enemies.map(e=>e.dead?0:Math.max(e.hp,0))};
 }
 function loadRegion61(data){
  reset83();
  seedCreatures();openedChests=data?.opened.slice()||[];
  if(!data){if(area61()<3)generate61();return}
  const raw=atob(data.w);
  for(let i=0;i<raw.length;i++)blocks[i]=raw.charCodeAt(i);
  data.life.forEach((v,i)=>{if(enemies[i]){enemies[i].hp=v;enemies[i].dead=v===0}});
  dirty=true;
 }
 function arrive61(wide=false){
  const z=wide?25:20;
  Object.assign(player,{x:20.5,z:z+.5,y:surface(20,z)+1.62,vy:0,ground:true,yaw:area61()?0:1.05,pitch:wide?.17:area61()?-.10:-.34});
  if(!wide&&!area61())Object.assign(player,campSpot84());
  resetControls();blockFx?.clear();clearBlockGuide();shieldUntil=gameTime+25;
 }
 function travel61(next){
  if(!localOnly()||!regionId83(next)||next===2&&level61()<2)return;
  if(soloBlocked||!persist()){toast(choose('Sprawdź zapis przed podróżą.','Check your save before travelling.','Controleer je opslag voordat je vertrekt.'));return}
  const j=journal61,from=j.area,prev=regionData61(),oldPlayer={...player},before=shieldUntil;
  const target=j.maps[next];
  if(next!==from){
   j.maps[from]=prev;j.maps[next]=null;j.area=next;
   loadRegion61(target)
  }
  arrive61();
  if(!persist()){
   if(next!==from){
    j.area=from;j.maps[from]=null;j.maps[next]=target;
    loadRegion61(prev)
   }
   player=oldPlayer;shieldUntil=before;toast(choose('Podróż anulowana. Brak zapisu.','Travel cancelled. Save failed.','Reis geannuleerd. Opslaan mislukt.'));return
  }
  close();toast('✦ '+region61(next))
 }
 // A cave is a navigable tunnel beneath a solid hillside. Both entrances
 // face the central camp. Chests are placed on the floor, below the ceiling.
 function generate61(){
  blocks.fill(0);
  const frost=area61()===2;
  for(let x=0;x<N;x++)for(let z=0;z<N;z++){
   const h=Math.abs(x-20)<8&&z>=10&&z<=25?4:
    clamp(Math.round(4+Math.sin(.36*x)*Math.cos(.41*z)*1.6),3,6);
   for(let y=0;y<h;y++)put(x,y,z,y===h-1?(frost?7:1):y===h-2?2:3);
   if(x<2||z<2||x>37||z>37)continue;
   if(z<=18&&x>3&&x<34||Math.hypot(x-20,z-20)<7)continue;
   if(rnd(x+100,z+area61()*41)>.93){
    if(frost){
     for(let k=0;k<2+(x+z)%4;k++)put(x,h+k,z,6);
     put(x+1,h,z,6)
    }else{
     for(let n=0;n<5;n++)put(x,h+n,z,4);
     for(let y=3;y<=6;y++)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)
      if(Math.abs(a)+Math.abs(b)<=6-y&&(y>=5||a||b))put(x+a,h+y,z+b,5)
    }
   }
  }
  const bank=(x,z,h)=>{for(let y=0;y<Y;y++)put(x,y,z,y<h?y===h-1?(frost?7:1):3:0)};
  if(!frost){
   for(let x=16;x<=24;x++)for(let z=10;z<=20;z++)bank(x,z,4);
   for(const x of [14,26,29,32])for(let z=10;z<=18;z+=4){
    bank(x,z,4);
    for(let n=4;n<9;n++)put(x,n,z,4);
    for(let n=7;n<=10;n++)for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
     if(Math.abs(a)+Math.abs(b)<=10-n&&(!at(x+a,n,z+b)))put(x+a,n,z+b,5)
    }
   }
   for(let x=14;x<=16;x++)for(let z=19;z<=21;z++){bank(x,z,4);put(x,4,z,3)}
   for(let x=24;x<=26;x++)for(let z=19;z<=21;z++){bank(x,z,4);put(x,3,z,7)}
  }
  const center=frost?20:8,width=frost?13:6;
  for(let x=center-width;x<=center+width;x++)for(let z=1;z<=18;z++){
   const a=x-center,d=Math.abs(a);
   const h=7+Math.round((1-d/width)*4+2*Math.cos(a*1.35)+rnd(x,z)*2)+(frost?2:0);
   bank(x,z,z>15?4:h);
   if(z>15||z<3)continue;
   const hall=(z>=4&&z<=10&&d<=(frost?7:3))||d<=1;
   if(!hall)continue;
   const ceiling=z<=10?Math.min(h-1,9):7;
   for(let y=4;y<ceiling;y++)put(x,y,z,0);
   if(z%3===0&&d===1)put(x,ceiling,z,9);
   if(z<=10&&d>1&&(x+z)%3===1)put(x,ceiling-1,z,6);
   if(z<10&&d===(frost?7:3)&&z%2===0){put(x,4,z,6);put(x,5,z,6)}
  }
  // Lit trail and a timber arch at the mouth.
  for(let z=11;z<20;z++)put(center,3,z,z%3===1?9:8);
  for(const x of [center-2,center+2]){
   for(let y=4;y<8;y++)put(x,y,16,4);
   put(x,8,16,9)
  }
  for(let a=-1;a<=1;a++)put(center+a,7,16,8);
  for(const [x,z] of caches61[area61()]){
   if(z>20){bank(x,z,4);put(x,5,z,0)}
   put(x,4,z,10)
  }
  dirty=true
 }
 function palette61(id,x,y,z){
  const frost=area61()===2;
  if(!frost&&plot61(x,z)&&journal61.stage){
   if(y>=7)return y===7?[.73,.19,.12]:[.91,.37,.15];
   if(y===3)return [.78,.51,.28];
   if(id===8)return [.94,.71,.40]
  }
  if(id===7&&frost)return [.86,.95,1];
  if(id===3)return frost?[.30,.38,.63]:[.37,.37,.45];
  if(id===6)return frost?[.25,.84,1]:[.58,.44,1];
  if(id===5)return [.90,.50,.10];
  if(id===1)return [.48,.67,.29];
  return COLORS[id]
 }
