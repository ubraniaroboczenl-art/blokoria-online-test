// A tap is bound to the chest shown at touch-down. A moving crosshair may
// drift, but cannot spend a swing on a different block, player or monster.
let shownChest90=null,pendingChest90=null,chestNote90=null;
function resetChest90(){
 clearTimeout(pendingChest90?.timer);
 shownChest90=pendingChest90=chestNote90=null;
}
function chestReason90(reason){
 const t=choose;
 switch(reason){
  case 'gone':return t('Skrzyni już tu nie ma.','Chest already gone.','De kist is al weg.');
  case 'reach':return t('Podejdź bliżej i odsłoń skrzynię.','Move closer and clear the path.','Kom dichterbij en maak de weg vrij.');
  case 'energy':return t('Potrzeba 5 energii. Sprawdź sklep.','Requires 5 energy. Check the shop.','5 energie nodig. Bekijk de winkel.');
  case 'claimed':return t('Dzisiejszy skarb z tego miejsca już odebrany.','Already collected here today.','Vandaag hier al opgehaald.');
  case 'wait':return t('Otwieranie…','Opening…','Openen…');
  case 'network':return t('Brak potwierdzenia. Sprawdź połączenie.','No confirmation. Check connection.','Geen bevestiging. Controleer je verbinding.');
  default:return t('Nie można otworzyć tej skrzyni.','Cannot open this chest.','Deze kist kan niet open.');
 }
}
function chestHint90(chest){
 if(!online.active)return '';
 if(sameBlock85(pendingChest90,chest))return chestReason90('wait');
 if(sameBlock85(chestNote90,chest)&&performance.now()<chestNote90.until)return chestReason90(chestNote90.reason);
 const energy=online.energy;
 if(energy&&energy.day===Math.floor(Date.now()/86400000)&&energy.left<energy.rules.prize)return chestReason90('energy');
 return choose('Dotknij 🎁 · koszt 5 ⚡','Tap 🎁 · costs 5 ⚡','Tik 🎁 · kost 5 ⚡');
}
function chestReply90(m){
 if(!sameBlock85(pendingChest90,m))return false;
 clearTimeout(pendingChest90.timer);pendingChest90=null;
 if(m.type==='block'&&m.own&&m.id===0){effects.play('gain');return true}
 const reason=m.type==='block'?'gone':m.chestError;
 chestNote90={x:m.x,y:m.y,z:m.z,reason,until:performance.now()+8000};
 toast(chestReason90(reason));return true;
}
function requestChest90(x,y,z){
 if(pendingChest90)return toast(chestReason90('wait'));
 const pending=pendingChest90={x,y,z};
 sendPlayerOnline(true);
 const fail=()=>chestReply90({x,y,z,chestError:'network'});
 if(!emitOnline({type:'block',x,y,z,id:0,chest:true}))return fail();
 pending.timer=setTimeout(fail,4500);
}
function tapChest90(c){
 const {x,y,z}=c;
 if(at(x,y,z)!==10)return toast(chestReason90('gone'));
 const current=inspectWorld(false);
 if(!sameBlock85(current.chest,c)){
  const dx=x+.5-player.x,dy=y+.5-player.y,dz=z+.5-player.z;
  const distance=Math.hypot(dx,dy,dz),view=sightRay(6);
  // Only allow small aim drift with an unobstructed path to the SAME chest.
  if(current.person||current.enemy||current.chest||distance>6||
     dx*view.x+dy*view.y+dz*view.z<distance*.90)return toast(chestReason90('reach'));
  const steps=Math.ceil(distance*16);
  for(let i=1;i<=steps;i++){
   const k=i/steps;
   const a=Math.floor(player.x+k*dx),b=Math.floor(player.y+k*dy),d=Math.floor(player.z+k*dz);
   if(a===x&&b===y&&d===z)break;
   if(at(a,b,d))return toast(chestReason90('reach'));
  }
 }
 if(online.active&&!window.BlokoriaCombat?.canOpen(blocks,player,x,y,z))return toast(chestReason90('reach'));
 openTreasureBlock(x,y,z);
}
