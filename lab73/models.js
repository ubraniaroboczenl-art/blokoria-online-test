const oak73=[.44,.22,.11],honey73=[.91,.54,.24],gold73=[1,.79,.18],leaf73=[.23,.7,.21],white73=[1,.95,.8],mint73=[.05,.63,.55],rose73=[.93,.19,.16],navy73=[.1,.14,.24];
function village73(v,ray,visible){
 const a=life73(),b=(...p)=>drawCube(v,...p),oak=oak73,gold=gold73,honey=honey73,pale=white73;
 const hit=(start,id,label)=>inspectMesh(ray,v,start,'life73',{id,label});
 if(a.crown&&journal61.stage===4&&visible(20.5,7,18,1)){
  b(20.5,7.19,18.05,1.42,.22,.16,gold);
  for(const s of [-1,0,1]){b(20.5+s*.58,7.38,18.05,.25,s ? .31:.58,.16,gold);b(20.5+s*.58,s?7.68:7.94,18.06,.22,.17,.19,mint73)}
 }
 for(let i=0;i<3;i++){
  const crop=a.beds[i],x=17.5+i;
  if(!crop||!visible(x,4.4,21.5,1.1))continue;
  const start=v.length,root=crop.kind,ready=matured73(crop.ready),size=clamp(1-(crop.ready-gameTime)/(root?60:40),.08,1);
  b(x,4.02,21.5,.98,.12,.98,oak);
  for(const s of [-1,1])for(const d of [-1,1]){
   const u=x+s*.22,z=21.5+d*.22,h=size*(root ? .43:.76);
   b(u,4.14,z,.07,h,.08,ready&&!root?honey:leaf73);
   b(u+.05*s,4.13+h*.55,z,.19,.07,.07,leaf73);
   b(u,root?4.12:4.14+h,z,.18*size,.19*size,.18*size,ready?root?[1,.38,.04]:gold:leaf73)
  }
  hit(start,'farm',produce73()[root]+(ready?' ✓':''))
 }
 if(a.birds&&visible(18.5,4.7,24,2.4)){
  const start=v.length;
  for(const x of [17.12,19.88])for(const z of [23.12,24.88])b(x,4,z,.15,.79,.15,oak);
  for(const z of [23.12,24.88])b(18.5,4.42,z,2.8,.12,.09,honey);
  for(const x of [17.12,19.88])b(x,4.42,24,.09,.12,1.75,honey);
  b(17.69,4.04,24.32,1,.95,.9,honey);b(17.69,4.04,23.84,.5,.68,.1,oak);
  for(let j=0;j<3;j++)b(17.69,4.98+.15*j,24.32,1.27-j*.33,.16,1.12,rose73);
  for(let j=0;j<a.birds;j++){
   const x=18.65+j%2*.68+.13*Math.sin(gameTime+j),z=23.65+Math.floor(j/2)*.73;
   const h=.035*Math.cos(gameTime*4+j);
   for(const s of [-1,1])b(x+s*.09,4,z,.06,.26,.06,gold);
   b(x,4.16+h,z,.39,.29,.4,j?pale:[1,1,1]);b(x,4.36+h,z-.19,.28,.29,.24,pale);
   b(x,4.61+h,z-.19,.07,.14,.2,rose73);b(x,4.43+h,z-.34,.13,.09,.12,gold);
   for(const s of [-1,1])b(x+s*.08,4.53+h,z-.315,.045,.045,.035,navy73)
  }
  hit(start,'farm',choose('Kurnik','Henhouse','Kippenhok'))
 }
 function trader(x,z,color){
  const step=Math.sin(gameTime*2+x)*.1;
  for(const s of [-1,1]){
   b(x+s*.145,4,z,.22,.53,.27,navy73);
   b(x+s*.36,4.68+s*step,z-.05,.17,.46,.24,color);
   b(x+s*.36,4.51+s*step,z-.05,.17,.18,.22,honey)
  }
  b(x,4.5,z,.56,.67,.41,color);b(x,4.68,z,.58,.09,.43,oak);
  b(x,5.17,z,.49,.5,.47,[.93,.65,.42]);b(x,5.61,z,.64,.1,.59,oak);b(x,5.69,z,.48,.16,.47,color);
  for(const s of [-1,1])b(x+s*.119,5.39,z-.24,.069,.085,.04,navy73)
 }
 if(a.market&&visible(25,5.1,23,2.2)){
  const start=v.length;
  for(const s of [-1,1])b(25+s*.85,4,23.33,.16,2.17,.16,oak);
  for(let i=0;i<7;i++){
   const x=24.1+i*.30,col=i%2?pale:rose73;
   b(x,6.11,23,.301,.13,1.86,col);b(x,5.85,22.09,.301,.31,.16,col)
  }
  b(25,4,22.4,1.98,.71,.55,honey);b(25,4.71,22.4,2,.09,.65,oak);
  for(let i=0;i<6;i++)b(24.23+.307*i,4.8,22.4,.22,.19,.23,[rose73,gold,leaf73][i%3]);
  trader(25+.25*Math.sin(gameTime*.8),23.31,mint73);hit(start,'village','Mira')
 }
 if(a.lodge&&visible(22.5,5.4,25,2.7)){
  const start=v.length;
  b(22.5,4,25.25,2.88,2.15,1.46,pale);
  for(const s of [-1,1]){
   b(22.5+s*1.35,4,24.49,.18,2.23,.21,oak);b(22.5+s*.85,5,24.49,.55,.64,.08,gold);
   b(22.5+s*.85,5,24.43,.07,.64,.07,oak)
  }
  b(22.5,4,24.47,.84,1.78,.13,oak);
  for(let i=0;i<4;i++)b(22.5,6.15+i*.23,25.14,3.21-.64*i,.25,1.93,mint73);
  b(23.41,6.21,25.55,.38,1.03,.43,oak);
  trader(22.5+.62*Math.sin(gameTime*.52),24.11,[.31,.38,.91]);hit(start,'village','Teo')
 }
}
function inspect73(model){
 const {id,label}=model.obj;
 return model.t<=4.2?{mode:'use61',life:id,label:'✦ '+label}:{mode:'info',label,detail:choose('Podejdź bliżej.','Move closer.','Kom dichterbij.')}
}
function companion73(a,dt){
 if(life73().follow!==area61())return;
 // Follow on open ground only. Return to camp on entering a tunnel.
 if(player.y<surface(player.x,player.z)+.9){a.x=23.1;a.z=21.95;return}
 const x=player.x-a.x,z=player.z-a.z,d=Math.hypot(x,z);
 if(d<1.6)return;
 const step=Math.min(d-1.6,4.4*dt);
 const nx=a.x+x/d*step,nz=a.z+z/d*step;
 if(Math.abs(surface(nx,nz)-surface(a.x,a.z))<=1){a.x=nx;a.z=nz}
 else if(d>5){
  const px=player.x-1.6*Math.sin(player.yaw),pz=player.z+1.6*Math.cos(player.yaw);
  if(Math.abs(surface(px,pz)-surface(player.x,player.z))<=1){a.x=px;a.z=pz}
 }
}
