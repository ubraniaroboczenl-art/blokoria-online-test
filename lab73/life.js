function fresh73(){
 return {story:fresh80(),route:fresh74(),beds:[null,null,null],grain:2,roots:1,eggs:0,birds:0,lay:null,hatch:null,market:false,lodge:false,
  pets:[0,0],names:['',''],follow:0,fallen:false,crown:false}
}
function valid73(a,t){
 const count=(v,n=1e6)=>Number.isInteger(v)&&v>=0&&v<=n;
 const clock=(v,d)=>v===null||Number.isFinite(v)&&v>=0&&v<=t+d+.01;
 const pair=(arr,f)=>Array.isArray(arr)&&arr.length===2&&arr.every(f);
 return !!a&&[a.market,a.lodge,a.fallen,a.crown].every(x=>typeof x==='boolean')&&(!a.lodge||a.market)&&(!a.crown||a.fallen)&&
  [a.grain,a.roots,a.eggs].every(n=>count(n))&&count(a.birds,4)&&clock(a.lay,45)&&clock(a.hatch,60)&&
  (!a.lay||a.birds>0)&&(!a.hatch||a.birds>0&&a.birds<4)&&
  Array.isArray(a.beds)&&a.beds.length===3&&a.beds.every(b=>b===null||b&&[0,1].includes(b.kind)&&Number.isFinite(b.ready)&&clock(b.ready,60))&&
  pair(a.pets,n=>count(n,2))&&pair(a.names,s=>typeof s==='string'&&s.length<=16&&/^[\p{L}\p{M} \-]*$/u.test(s))&&
  count(a.follow,2)&&(!a.follow||a.pets[a.follow-1]===2)
}
const life73=()=>journal61.life;
const valley73=()=>area61()===1;
const zones73={beds:[17,19,21,21],birds:[17,19,23,24],market:[24,25,22,23],lodge:[21,23,24,25]};
function insideZone73(k,x,z){
 const [x0,x1,z0,z1]=zones73[k];
 return x>=x0&&x<=x1&&z>=z0&&z<=z1
}
function reserved73(x,y,z){
 if(area61()===2)return life73().fallen&&!life73().crown&&x===20&&z===4&&y>=3&&y<=6;
 if(!valley73()||y<3||y>8)return false;
 const a=life73();
 return (z===21&&x>=17&&x<=19&&!!a.beds[x-17])||a.birds&&insideZone73('birds',x,z)||a.market&&insideZone73('market',x,z)||a.lodge&&insideZone73('lodge',x,z)
}
function space73(k,i){
 const [lo,hi,z0,z1]=zones73[k];
 for(let x=lo;x<=hi;x++)for(let z=z0;z<=z1;z++){
  if(k==='beds'&&x!==17+i)continue;
  if(![1,2].includes(at(x,3,z)))return false;
  for(let y=4;y<=8;y++)if(at(x,y,z))return false;
  if(k!=='beds'&&Math.floor(player.x)===x&&Math.floor(player.z)===z)return false
 }
 return true
}
function field73(x,z){
 const a=life73();
 return a.market&&insideZone73('market',x,z)||a.lodge&&insideZone73('lodge',x,z)
}
// The payload is small. Copy only the village and the fields an action can change.
function change73(edit,page){
 if(!localOnly()||soloBlocked)return false;
 const old=life73(),next=JSON.parse(JSON.stringify(old)),bag={...inv},balance=coins,points=xp;
 if(!edit(next))return false;
 journal61.life=next;
 if(!persist()){
  journal61.life=old;inv=bag;coins=balance;xp=points;
  toast(choose('Nie zapisano. Cofnięto zmianę.','Save failed. Change undone.','Opslaan mislukt. Wijziging teruggedraaid.'));return false
 }
 effects.play('gain');updateUI();
 if(page)homePanel61(page);
 return true
}
function matured73(at){return at!==null&&gameTime>=at}
function act73(action,i){
 if(!valley73()&&action!=='rename'&&action!=='follow'&&action!=='feed'&&action!=='vault')return;
 const view=['rename','follow','feed'].includes(action)?'pets':action==='vault'?null:['market','lodge','sell','buy','supply','carrot'].includes(action)?'village':'farm';
 const success=change73(a=>{
  const pay=cost=>{
   if(!canPay61(cost))return false;
   for(const [k,n] of Object.entries(cost))inv[k]-=n;
   return true
  };
  if(action==='plant'||action==='root'){
   if(![0,1,2].includes(i)||a.beds[i]||!space73('beds',i)||!pay({2:1}))return false;
   a.beds[i]={kind:+(action==='root'),ready:gameTime+(action==='root'?60:40)}
  }else if(action==='harvest'){
   const b=a.beds[i];if(!b||!matured73(b.ready))return false;
   a[b.kind?'roots':'grain']+=3;a.beds[i]=null;inv[2]=(inv[2]||0)+1;xp+=4
  }else if(action==='coop'){
   if(a.birds||!space73('birds')||!pay({4:2}))return false;
   a.birds=1
  }else if(action==='lay'){
   if(!a.birds||a.lay!==null||!a.grain)return false;
   a.grain--;a.lay=gameTime+45
  }else if(action==='collect'){
   if(!matured73(a.lay))return false;
   a.lay=null;a.eggs+=a.birds;xp+=3
  }else if(action==='hatch'){
   if(a.hatch!==null||!a.eggs||!a.birds||a.birds>=4)return false;
   a.eggs--;a.hatch=gameTime+60
  }else if(action==='chick'){
   if(!matured73(a.hatch)||a.birds>=4)return false;
   a.birds++;a.hatch=null;xp+=8
  }else if(action==='market'){
   if(a.market||!space73(action)||!pay({4:2,3:1}))return false;
   a.market=true;xp+=8
  }else if(action==='lodge'){
   if(a.lodge||!a.market||!space73(action)||!pay({8:4,3:2}))return false;
   a.lodge=true;xp+=12
  }else if(action==='sell'){
   const item=['grain','roots','eggs'][i];
   if(!a.market||!item||!a[item])return false;
   a[item]--;coins+=[2,3,6][i]
  }else if(action==='carrot'){
   if(!a.market||coins<4||a.roots>=1e6)return false;
   coins-=4;a.roots++
  }else if(action==='buy'||action==='supply'){
   const supply=action==='supply',cost=supply?6:9;
   if(!a.market||coins<cost||!supply&&!a.lodge)return false;
   coins-=cost;
   if(supply)inv[4]=(inv[4]||0)+2;else inv[6]=(inv[6]||0)+1
  }else if(action==='vault'){
   if(area61()!==2||!a.fallen||a.crown||Math.hypot(player.x-20.5,player.z-4.5)>4.4||player.y>8)return false;
   a.crown=true;coins+=45;xp+=60;inv[6]=(inv[6]||0)+3
  }else{
   if(![0,1].includes(i)||!(journal61.extra.seen&(1<<i)))return false;
   if(action==='feed'){
    if(a.pets[i]===2||area61()!==i+1)return false;
    const food=i?'grain':'roots';if(!a[food])return false;
    a[food]--;a.pets[i]++;if(a.pets[i]===2){a.follow=i+1;xp+=10}
   }else if(action==='rename'&&a.pets[i]===2){
    const value=$('#name73-'+i)?.value.trim().normalize('NFC');
    if(!value||value.length>16||!/^\p{L}[\p{L}\p{M} \-]*$/u.test(value)){
     toast(choose('Wpisz imię literami.','Use letters for names.','Gebruik letters voor namen.'));return false
    }
    a.names[i]=value
   }else if(action==='follow'&&a.pets[i]===2&&area61()===i+1){
    a.follow=a.follow===i+1?0:i+1
   }else return false
  }
  return true
 },view);
 if(success&&action==='follow'&&!life73().follow&&critters[0])Object.assign(critters[0],{x:23.1,z:21.95});
 if(success&&action==='vault')toast('👑 '+choose('Korona zorzy','Aurora Crown','Poollichtkroon')+' · +45 🪙 · +60 XP · +3 💎')
}
