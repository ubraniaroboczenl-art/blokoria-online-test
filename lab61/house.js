const plot61=(x,z)=>area61()===1&&x>=17&&x<=23&&z>=11&&z<=17;
 const protected61=(x,y,z)=>area61()&&reserved73(x,y,z)||area61()===1&&journal61.extra.terrace&&x>=17&&x<=23&&z>=18&&z<=19&&y>=3&&y<=6||plot61(x,z)&&y>=3&&y<=11||area61()&&x===20&&(z===20||area61()===1&&z===25)&&y>=3;
 const door61=(x,z)=>plot61(x,z)&&journal61.stage===4&&x===20&&z===17;
 const costs61=[{3:3},{4:4},{8:4},{7:2}];
 const furniture61=[{8:2},{4:2},{3:2,8:2},{6:1}];
 const levels61=[2,2,3,4];
 const steps61=()=>[
  choose('Ułóż fundament','Lay the foundation','Leg de fundering'),
  choose('Postaw ściany','Build the walls','Bouw de muren'),
  choose('Połóż dach','Add the roof','Plaats het dak'),
  choose('Wstaw drzwi i okna','Fit doors and windows','Plaats deur en ramen')
 ];
 const decorNames61=()=>[choose('Łóżko','Bed','Bed'),choose('Stół','Table','Tafel'),choose('Regał','Bookcase','Boekenkast'),choose('Lampa kryształowa','Crystal lamp','Kristallamp')];
 function build61(n){
  for(let x=17;x<=23;x++)for(let z=11;z<=17;z++){
   const edge=x===17||x===23||z===11||z===17;
   if(n===0)put(x,3,z,edge?3:8);
   if(n===1&&edge)for(let y=4;y<=6;y++){
    if(x===20&&z===17&&y<6)continue;
    if(y===5&&((z===17&&[18,22].includes(x))||(z===11&&[19,20,21].includes(x))||([17,23].includes(x)&&z===14)))continue;
    put(x,y,z,(x===17||x===23)&&(z===11||z===17)||y===6?4:8)
   }
   if(n===2){
    let top=10-Math.abs(x-20);
    put(x,top,z,8);
    if(z===11||z===17)for(let y=7;y<top;y++)put(x,y,z,4)
   }
  }
  if(n===3)journal61.door=false
 }
 function cost61(cost){
  return Object.entries(cost).map(([k,v])=>`${ICON[k]} ${local55(NAME[k])} <b class="${(inv[k]||0)<v?'lack61':''}">${inv[k]||0}/${v}</b>`).join(' · ')
 }
 const canPay61=cost=>Object.keys(cost).every(k=>(inv[k]||0)>=cost[k]);
 function buy61(type,i,returnTab='house'){
  if(!localOnly()||area61()!==1||soloBlocked)return;
  const j=journal61,build=type==='build',make=type==='make';
  if(build&&(i!==j.stage||i>=4)||!build&&!make&&(j.stage!==4||j.decor.includes(i)||level61()<levels61[i]))return;
  const price=make?{4:2}:build?costs61[i]:furniture61[i];
  if(!price||!canPay61(price))return;
  const restore={inv:{...inv},stats:{...stats},awards:{...awards55},xp,stage:j.stage,coins,player:{...player},blocks:blocks.slice(),decor:j.decor.slice(),shieldUntil};
  for(const [k,v] of Object.entries(price))inv[k]-=v;
  if(make){
   inv[8]=(inv[8]||0)+4;stats.crafted+=4;xp+=4;coins++;work55()
  }else if(build){
   build61(i);j.stage++;xp+=i===3?36:24;
   if(i===3)coins+=30;
   arrive61(i>=2)
  }else{j.decor.push(i);xp+=10}
  if(!persist()){
   inv=restore.inv;stats=restore.stats;awards55=restore.awards;xp=restore.xp;coins=restore.coins;
   j.stage=restore.stage;j.decor=restore.decor;player=restore.player;blocks.set(restore.blocks);dirty=true;shieldUntil=restore.shieldUntil;
   toast(choose('Nie zapisano zmian.','Changes not saved.','Wijzigingen niet opgeslagen.'));return
  }
  effects.play('build');checkQuest();
  if(make){homePanel61(returnTab);return}
  if(build){close();toast(i===3?choose('Dom gotowy! +30 monet · +36 XP','Home complete! +30 coins · +36 XP','Huis klaar! +30 munten · +36 XP'):steps61()[i]+' ✓ · +24 XP')}
  else{homePanel61('house');toast(decorNames61()[i]+' · +10 XP')}
 }
 function interact61(what){
  if(!localOnly()||area61()!==1||journal61.stage<4)return;
  if(what==='chest')return homePanel61('yard');
  if(what==='door'){
   if(door61(Math.floor(player.x),Math.floor(player.z))&&journal61.door){toast(choose('Odsuń się od drzwi.','Step away from the door.','Stap bij de deur vandaan.'));return}
   journal61.door=!journal61.door;effects.play('build');persist();return
  }
  if(what===0){
   if(hp>=maxHp)return toast(choose('Masz komplet serc.','All hearts are full.','Je hebt alle hartjes.'));
   if(gameTime<journal61.rest)return toast('⏳ '+Math.ceil(journal61.rest-gameTime)+' s');
   hp=maxHp;journal61.rest=gameTime+60;updateUI();effects.play('gain');persist();toast('♥ '+hp+'/'+maxHp);return
  }
  if(what===1)return craftMenu();
  homePanel61(what===2?'levels':'house')
 }
 function drawHouse61(v,ray,visible){
  if(area61()!==1||!visible(20.5,6,14.5,7))return;
  const cube=(...a)=>drawCube(v,...a);
  const gold=[1,.77,.27],timber=[.39,.19,.10],wood=[.78,.44,.20],blue=[.12,.42,.55],cream=[1,.94,.76];
  if(!journal61.stage){
   for(const x of [17.5,23.5])for(const z of [11.5,17.5]){
    cube(x,4,z,.18,1.2,.18,timber);cube(x,5.2,z,.33,.32,.33,gold)
   }
   for(const x of [17.5,23.5])cube(x,4.025,14.5,.075,.025,6,cream);
   for(const z of [11.5,17.5])cube(20.5,4.025,z,6,.025,.075,cream);
   return
  }
  if(journal61.stage<4)return;
  drawDeck67(v,ray);
  // Window mullions and sills leave the panes see-through.
  for(const [x,z,side] of [[18.5,17.5],[22.5,17.5],[19.5,11.5],[20.5,11.5],[21.5,11.5],[17.5,14.5,1],[23.5,14.5,1]]){
   cube(x,5,z,.085,1,.085,blue);cube(x,5.5,z,side?.09:1,.08,side?1:.09,blue);
   cube(x,5,z,side?1.12:1,.09,side?1:1.12,cream);
   cube(x,5.9,z,side?.13:1,.1,side?1:.13,blue)
  }
  for(const x of [19.42,21.58]){
   cube(x,5.18,18.1,.24,.34,.24,gold);cube(x,5.51,18.1,.31,.09,.31,timber)
  }
  let start=v.length;
  const door=(x,y,w,h,d,c)=>journal61.door?cube(20.08,y,17.25+x,d,h,w,c):cube(20+x,y,17.76,w,h,d,c);
  door(.5,4,1,2,.12,blue);
  for(const y of [4.1,4.96,5.83])door(.5,y,1,.09,.165,timber);
  for(const x of [.08,.32,.56,.8])door(x,4,.028,2,.14,[.27,.64,.65]);
  door(.85,4.91,.115,.115,.26,gold);
  inspectMesh(ray,v,start,'fitting61','door');
  for(const id of journal61.decor){
   start=v.length;
   if(id===0){
    cube(18.65,4,13.4,1.15,.42,2.4,timber);cube(18.65,4.42,13.4,1.13,.16,2.34,cream);
    cube(18.65,4.58,13.76,1.15,.13,1.65,[.76,.18,.18]);cube(18.65,4.58,12.58,.91,.22,.52,[1,1,1]);
    cube(18.65,4,12.18,1.26,1,.14,wood)
   }else if(id===1){
    cube(22.1,4.86,15.35,1.28,.14,1.5,wood);
    for(const x of [21.64,22.56])for(const z of [14.8,15.9])cube(x,4,z,.16,.89,.16,timber);
    cube(22.1,5,15.3,.75,.05,.6,cream);cube(22.1,5.05,15.31,.45,.03,.35,blue)
   }else if(id===2){
    cube(22.65,4,13,.64,2.2,1.55,timber);
    for(let i=0;i<3;i++){
     cube(22.59,4+i*.7,13,.76,.10,1.55,wood);
     for(let k=0;k<6;k++)cube(22.29,4.1+i*.7,12.42+k*.22,.24,.3+(k+i)%3*.11,.17,[gold,blue,cream,[.75,.22,.18]][(k+i)%4])
    }
   }else{
    cube(20.5,6.45,14.5,.12,.55,.12,timber);cube(20.5,6.02,14.5,.46,.54,.46,[.32,1,1]);
    cube(20.5,6,14.5,.57,.09,.57,gold);cube(20.5,6.54,14.5,.57,.09,.57,gold)
   }
   inspectMesh(ray,v,start,'fitting61',id)
  }
 }
