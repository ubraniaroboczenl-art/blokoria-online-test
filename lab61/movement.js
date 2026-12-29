function floor61(x,z,feet){
  if(!area61()&&!outer83(Math.floor(x),Math.floor(z)))return surface(x,z);
  x=Math.floor(x);z=Math.floor(z);
  for(let y=Math.min(Y-1,Math.floor(feet+.12));y>=0;y--){
   const id=at(x,y,z);
   if(id&&id!==5)return y+1
  }
  return 0
 }
 function ceiling61(x,z,feet){
  x=Math.floor(x);z=Math.floor(z);
  for(let y=Math.ceil(feet+.01);y<Y;y++){
   const id=at(x,y,z);
   if(id&&id!==5)return y
  }
  return Infinity
 }
 function canWalk61(x,z,feet){
  const cellX=Math.floor(x),cellZ=Math.floor(z);
  if(area61()===1&&field73(cellX,cellZ))return false;
  if(door61(cellX,cellZ)&&!journal61.door)return false;
  const ground=floor61(x,z,feet);
  return ground>0&&ground<=feet+1.12&&ceiling61(x,z,Math.max(ground,feet))>=Math.max(ground,feet)+1.78
 }
 function inspect61(model){
  const id=model.obj;
  const name=id==='chest'?names67().chest:id==='door'?journal61.door?choose('Zamknij drzwi','Close door','Sluit deur'):choose('Otwórz drzwi','Open door','Open deur'):
   [choose('Odpocznij','Rest','Rust uit'),choose('Warsztat','Workshop','Werkplaats'),choose('Poziomy','Levels','Niveaus'),guideName61()][id];
  return model.t<=4.2?{mode:'use61',fitting:id,label:'✦ '+name}:{mode:'info',label:name,detail:choose('Podejdź bliżej.','Move closer.','Kom dichterbij.')}
 }
 function map61(ctx){
  if(!area61())return;
  ctx.font='bold 17px sans-serif';map74(ctx);ctx.fillStyle='#ffda65';
  if(area61()===1){ctx.fillRect(17*8,11*8,56,56);ctx.fillStyle='#43342c';ctx.fillText('H',158,123)}
  ctx.fillStyle='#ffcb6a';ctx.fillText('♥',180,177);
  if(!enemies[0]?.dead){ctx.fillStyle='#ff665a';ctx.fillText('!',210,201)}
  if(area61()===1){ctx.fillStyle='#76faca';ctx.fillText('V',179,202)}
  else if(!life73().fallen){ctx.fillStyle='#ff777a';ctx.fillText('⚔',110,202)}
  else if(!life73().crown){ctx.fillStyle='#ffd755';ctx.fillText('★',157,45)}
  ctx.fillStyle='#aeebff';ctx.fillText('◆',(area61()===1?8:20)*8-3,135)
 }
