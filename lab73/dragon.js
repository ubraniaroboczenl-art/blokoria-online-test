function dragon73(){
 return {kind:'dragon73',homeX:14.5,homeZ:24.5,x:14.5,z:24.5,hp:life73().fallen?0:12,dead:life73().fallen,phase:0,cooldown:0}
}
function strike73(e){
 if(!localOnly()||e.dead||gameTime-attackTime<.5||inSafeCamp()||!visibleEnemy(e))return;
 attackTime=gameTime;
 // First strike ends spawn protection. The dragon still has to telegraph its pulse.
 shieldUntil=Math.min(gameTime,shieldUntil);
 const previous=e.hp;e.hp=Math.max(0,e.hp-sword);
 if(e.hp===0){
  e.dead=true;life73().fallen=true;stats.defeated++;inv[6]+=2;
  if(!persist()){
   e.hp=previous;e.dead=false;life73().fallen=false;stats.defeated--;inv[6]-=2;
   return toast(choose('Błąd zapisu. Spróbuj ponownie.','Save failed. Try again.','Opslaan mislukt. Probeer opnieuw.'))
  }
  effects.play('gain');updateUI();
  soloLoot91(2,0,0,choose('Smok pokonany! Skarbiec w głębi jaskini.','Dragon defeated! Vault at the back of the cave.','Draak verslagen! Schatkamer achter in de grot.'))
 }else toast('🐉 '+bossName73()+' · '+e.hp+'/12 ♥')
}
function pulse73(e){
 if(e.charge){
  if(e.charge.until<=gameTime){
   const {x,z}=e.charge;e.charge=null;
   if(Math.hypot(player.x-x,player.z-z)<1.9&&visibleEnemy(e))damage(1)
  }
  return
 }
 if(!inSafeCamp()&&gameTime>=shieldUntil&&gameTime>=e.cooldown&&Math.hypot(player.x-e.x,player.z-e.z)<4.4&&visibleEnemy(e)){
  e.charge={x:player.x,z:player.z,until:gameTime+(life73().story.gentle?2.6:1.6)};
  e.cooldown=gameTime+(life73().story.gentle?1.5:0)+(e.hp<=6?3.5:5);
  toast(choose('🐉 Uskocz poza czerwony krąg!','🐉 Dodge the red circle!','🐉 Ontwijk de rode cirkel!'))
 }
}
function drawDragon73(v,ray,e,visible,draw){
 const y=surface(e.x,e.z),t=gameTime;
 if(draw&&e.charge){
  const {x,z}=e.charge;
  const glow=.5+.5*Math.sin(13*(e.charge.until-t));
  for(let i=0;i<24;i++){
   const u=x+1.9*Math.sin(i*Math.PI/12),w=z+1.9*Math.cos(i*Math.PI/12);
   drawCube(v,u,surface(u,w)+.04,w,.38,.07+.14*glow,.38,[1,.12+.5*glow,.08])
  }
 }
 if(!visible(e.x,y+1.1,e.z,3.2))return;
 const start=v.length,dx=player.x-e.x,dz=player.z-e.z,side=Math.abs(dx)>Math.abs(dz),dir=Math.sign(side?dx:dz)||1;
 const flutter=Math.sin(t*3.2),h=y+.26+.1*flutter;
 const b=(u,k,f,w,l,d,c)=>drawCube(v,e.x+(side?f:u)*dir,h+k,e.z+(side?u:f)*dir,side?d:w,l,side?w:d,c);
 const dark=[.12,.13,.33],purple=[.4,.22,.71],glow=e.charge?rose73:[.23,1,.85];
 b(0,0,0,1.05,1,1.22,purple);b(0,.1,.59,.65,.76,.14,glow);
 b(0,.73,.6,.92,.72,.84,dark);b(0,.71,1.08,.7,.33,.41,purple);
 for(let i=0;i<4;i++)b(Math.sin(t+i*.4)*i*.12,.21+i*.09,-.71-i*.34,.47-.08*i,.44-.06*i,.48,i===3?glow:purple);
 for(const s of [-1,1]){
  b(s*.27,1.13,1.04,.21,.17,.07,glow);b(s*.21,.92,1.29,.1,.06,.05,dark);
  b(s*.32,1.41,.4,.19,.39,.2,gold73);b(s*.4,.04,.48,.29,.26,.56,dark);
  b(s*.22,.59,1.19,.1,.17,.09,white73);
  for(let i=0;i<5;i++){
   const u=s*(.64+.31*i),k=.86+i*(.17+.13*flutter);
   b(u,k,-.16,.33,.17,.38,glow);b(u,k-.44-i*.06,-.25,.33,.45+i*.06,.24,i%2?purple:dark)
  }
 }
 inspectMesh(ray,v,start,'mob',e)
}
function vault73(v,ray,visible){
 if(!life73().fallen||!visible(20.5,5,4.5,1.6))return;
 const start=v.length,b=(...args)=>drawCube(v,...args),open=life73().crown;
 b(20.5,4,4.5,1.36,.74,.92,navy73);b(20.5,4.75,open?4.05:4.5,1.45,open ? .78:.19,open ? .17:1,gold73);
 for(const s of [-1,1])b(20.5+s*.43,4,4.5,.11,.76,.98,gold73);
 if(!open){
  b(20.5,4.48,5,.3,.28,.16,mint73);
  b(20.5,5.19+Math.sin(gameTime*3)*.10,4.5,.34,.34,.34,gold73);
  inspectMesh(ray,v,start,'life73',{id:'vault',label:choose('Skarbiec zorzy','Aurora vault','Poollichtschatkamer')})
 }
}
