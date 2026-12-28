function lanterns74(v,ray,visible,light){
 const r=route74();
 if(!r.started)return;
 const t=gameTime;
 for(const [i,l] of lamps74.entries()){
  if(l.area!==area61())continue;
  const {x,y,z}=site74(i);
  if(!visible(x,y+1.25,z,1.8))continue;
  const on=r.order.includes(i),c=on?l.color:[.41,.48,.61],start=v.length;
  const bob=.075*Math.sin(t*2+i);
  const box=(h,w,d,s,color)=>drawCube(v,x,y+h,z,w,d,s,color);
  box(0,.84,.15,.84,navy73);box(.15,.64,.14,.64,oak73);
  box(.29,.32,.72,.32,navy73);box(.83,.41,.11,.41,gold73);
  box(1,.86,.12,.86,navy73);box(1.12,.62,.86,.62,c);
  for(const a of [-1,1])for(const b of [-1,1])
   drawCube(v,x+.34*a,y+1.12,z+.34*b,.08,.91,.08,oak73);
  box(1.98,.96,.1,.96,navy73);box(2.08,.72,.13,.72,l.color);
  box(2.21,.44,.12,.44,navy73);box(2.33,.16,.17,.16,gold73);
  if(!on){
   drawCube(v,x,y+2.52+bob,z,.16,.28,.16,l.color);
   inspectMesh(ray,v,start,'lamp74',i)
  }
  if(!light)continue;
  if(on){
   const dx=player.x-x,dz=player.z-z,len=Math.max(.1,Math.hypot(dx,dz));
   blockFx.star(light,x+.46*dx/len,y+1.57,z+.46*dz/len,.96+bob,l.color,1.1);
   for(let j=0;j<3;j++){
    const a=t+j*2.1,h=(.4*t+j/3)%1;
    blockFx.star(light,x+.57*Math.sin(a),y+1+1.62*h,z+.57*Math.cos(a),.13,l.color,.94)
   }
  }else{
   // A small beacon is visible above the unlit roof.
   blockFx.star(light,x,y+2.77+bob,z,.52,l.color,1.1)
  }
 }
 if(!light||!valley73()||!r.show)return;
 // Hanging lanterns follow two catenary-like curves over the lane.
 const night=Math.sin((gameTime/20+3)*Math.PI/12)<.2;
 for(let row=0;row<2;row++){
  const z=20.6+row*3.2;
  if(!visible(21,8,z,6))continue;
  for(let n=0;n<19;n++){
   const x=16.5+n*.5,y=7.95+.014*(n-9)**2;
   drawCube(v,x,y,z,.51,.07,.07,oak73);
   if(n%3)continue;
   const c=lamps74[r.order[(row+n/3)%3]].color;
   drawCube(v,x,y-.58,z,.34,.49,.34,c);
   drawCube(v,x,y-.12,z,.41,.13,.41,navy73);
   drawCube(v,x,y-.63,z,.41,.09,.41,gold73);
   const side=Math.sign(player.z-z);
   blockFx.star(light,x,y-.36,z+side*.22,.57,c,night?1.12:.45)
  }
 }
 // Paper lanterns rise above the village at dusk. They never intercept taps.
 if(!night)return;
 for(let k=0;k<(saver55?5:14);k++){
  const x=20.5+7*Math.sin(5.1*k+t*.09),z=21+6*Math.cos(4*k+t*.14);
  const y=8+((t*.54+3.1*k)%11),c=lamps74[k%3].color;
  if(!visible(x,y,z,1.15))continue;
  drawCube(v,x,y,z,.49,.67,.49,c);
  drawCube(v,x,y-.09,z,.38,.1,.38,gold73);
  const dx=player.x-x,dz=player.z-z,len=Math.max(.1,Math.hypot(dx,dz));
  blockFx.star(light,x+.37*dx/len,y+.24,z+.37*dz/len,.81,c,1.14)
 }
}
function inspectLamp74(model){
 const i=model.obj,label=lamps74[i].mark+' '+lamps74[i].name();
 const p=site74(i);
 if(Math.hypot(player.x-p.x,player.z-p.z,player.y-p.y-1.6)<=4.4)return {mode:'use61',lamp74:i,label:choose('Zapal','Light','Steek aan')+' · '+label};
 return {mode:'info',label,detail:choose('Podejdź do latarni.','Move closer to the lantern.','Ga dichter bij de lantaarn staan.')}
}
function map74(ctx){
 const r=route74();
 if(!r.started)return;
 ctx.save();
 for(const [i,l] of lamps74.entries()){
  if(l.area!==area61())continue;
  const p=site74(i);
  ctx.fillStyle=r.order.includes(i)?'#8fffe9':'#ffd968';
  ctx.strokeStyle='#122742';ctx.lineWidth=3;
  ctx.strokeText(l.mark,p.x*8-6,p.z*8+5);ctx.fillText(l.mark,p.x*8-6,p.z*8+5)
 }
 ctx.restore()
}
