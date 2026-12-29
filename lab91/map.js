// North is up on both maps. The local view samples loaded terrain only.
// For the unexplored outer ring, use the same height field as the atlas.
const radar91={next:0,stamp:'',tiles:document.createElement('canvas'),expires:0};
function terrain91(ctx,x0,z0,size,scale){
 const realm=area61();
 for(let row=0;row<size;row++)for(let col=0;col<size;col++){
  const x=col+x0,z=row+z0;
  let colour='#0c2434';
  if(online.active?core83(x,z):within83(x,z)){
   let id,h;
   if(outer83(x,z)&&!cells83.has(tile83(x,z))){
    const cell=column83(x,z,realm);id=cell.pool<=1?0:cell.top;h=cell.h;
   }else{
    h=surface(x,z);id=at(x,Math.max(0,h-1),z);
   }
   colour=id===0?'#26618b':id===3?'#617585':id===4||id===5?'#165247':
    id===7?(realm===2?'#8aaec8':'#b89058'):id===8?'#966848':h>5?'#508265':h>3?'#31765e':'#23624e';
  }
  ctx.fillStyle=colour;ctx.fillRect(col*scale,row*scale,scale,scale);
 }
}
function marks91(ctx,size,scale,x0,z0,mini){
 const pos=p=>[(p.x-x0)*scale,(p.z-z0)*scale];
 outline92(ctx,pos,scale);
 const center=size/2;
 const [px,py]=pos(player);
 const occupied=[[px,py]];
 function mark(p,color,r,kind){
  if(!Number.isFinite(p.x)||!Number.isFinite(p.z))return;
  let [x,y]=pos(p);
  const a=x-center,b=y-center;
  const factor=Math.max(Math.abs(a),Math.abs(b))/(center-r-4);
  const atX=center+a/Math.max(1,factor),atY=center+b/Math.max(1,factor);
  ctx.save();
  x=atX;y=atY;
  if(kind==='friend'||(kind==='foe'&&Math.hypot(x-px,y-py)<18)){
   // Keep the exact position at the start of a short leader when icons overlap.
   const clear=()=>occupied.every(([u,v])=>Math.hypot(x-u,y-v)>=20);
   if(!clear()){
    const angle=Math.atan2(y-py,x-px);
    for(let i=0;i<16;i++){
     const turn=angle+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/8;
     x=atX+24*Math.cos(turn);y=atY+24*Math.sin(turn);
     if(x>=11&&y>=11&&x<=size-11&&y<=size-11&&clear())break;
     x=atX;y=atY;
    }
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();
    ctx.moveTo(atX,atY);ctx.lineTo(x,y);ctx.stroke()
   }
  }
  if(kind==='friend'||kind==='foe')occupied.push([x,y]);
  ctx.translate(x,y);
  ctx.beginPath();
  if(factor>1&&mini){
   ctx.rotate(Math.atan2(b,a));ctx.moveTo(r,0);ctx.lineTo(-r,-r);ctx.lineTo(-r,r);ctx.closePath();
  }else if(kind==='gem'){
   ctx.moveTo(0,-r);ctx.lineTo(r,0);ctx.lineTo(0,r);ctx.lineTo(-r,0);ctx.closePath();
  }else if(kind==='foe')ctx.rect(-r*.84,-r*.84,r*1.68,r*1.68);
  else ctx.arc(0,0,r,0,Math.PI*2);
  ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#071f32';ctx.lineWidth=mini?3:2;ctx.stroke();
  if(kind==='friend'&&!mini){
   ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillStyle='#002839';ctx.fillText(String(p.number),0,0);
  }
  ctx.restore()
 }
 const camp={x:CAMP_X,z:CAMP_Z};
 const [cx,cz]=pos(camp);
 ctx.save();ctx.strokeStyle='#bcffdf88';ctx.lineWidth=2;ctx.beginPath();
 ctx.arc(cx,cz,CAMP_RADIUS*scale,0,2*Math.PI);ctx.stroke();ctx.restore();
 mark(camp,'#dcfff0',6,'gem');
 if(!mini)for(const [x,z] of TREASURE_SPOTS){
  for(let y=1;y<Y;y++)if(at(x,y,z)===10){mark({x:x+.5,z:z+.5},'#ffbc52',6,'gem');break}
 }
 for(const p of (online.active?adventure.monsters:enemies)){
  if(p.hp>0&&!p.dead)mark(p,'#ff616c',p.kind==='boss'||p.kind==='dragon73'?10:7,'foe');
 }
 let number=0;
 if(online.active)for(const p of online.peers.values())mark({...p,number:++number},'#43eaff',mini?8:9,'friend');
 ctx.save();ctx.translate(px,py);ctx.rotate(player.yaw);
 const r=mini?13:10;
 ctx.beginPath();ctx.moveTo(0,-r*1.2);ctx.lineTo(r*.8,r);ctx.lineTo(0,r*.58);ctx.lineTo(-r*.8,r);ctx.closePath();
 ctx.fillStyle='#ffdf59';ctx.strokeStyle='#0c2338';ctx.lineWidth=3;ctx.fill();ctx.stroke();ctx.restore();
}
function drawMini91(now){
 if(now<radar91.next)return;
 radar91.next=now+(saver55?240:120);
 const size=36,scale=6,x=Math.floor(player.x)-18,z=Math.floor(player.z)-18;
 const stamp=[x,z,online.active,area61()].join('/');
 const tiles=radar91.tiles;
 if(stamp!==radar91.stamp||radar91.expires<now){
  if(tiles.width!==size*scale)tiles.width=tiles.height=size*scale;
  terrain91(tiles.getContext('2d'),x,z,size,scale);
  radar91.stamp=stamp;radar91.expires=now+1200
 }
 const ctx=$('#mini91 canvas').getContext('2d');
 const x0=player.x-16,z0=player.z-16;
 ctx.drawImage(tiles,Math.round((x-x0)*scale),Math.round((z-z0)*scale));
 ctx.fillStyle='#041e3240';ctx.fillRect(0,0,192,192);
 ctx.strokeStyle='#e3f6ed25';ctx.lineWidth=1;
 for(let i=24;i<192;i+=24){
  ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,192);ctx.moveTo(0,i);ctx.lineTo(192,i);ctx.stroke()
 }
 ctx.font='bold 20px system-ui';ctx.fillStyle='#ffffff';ctx.fillText('N',89,21);
 marks91(ctx,192,scale,x0,z0,true);
}
function paintRoom91(){
 const ctx=$('#mapCanvas').getContext('2d');
 terrain91(ctx,0,0,N,8);
 marks91(ctx,320,8,0,0,false);
 let n=0;
 for(const b of document.querySelectorAll('#mapFriends [data-peer91]')){
  const p=online.peers.get(b.dataset.peer91);
  if(!p)continue;
  const label=(++n)+' · ⚡ '+(p.nick||choose('Gracz','Player','Speler'))+' ('+Math.round(peerDistance(p))+' m)';
  if(b.textContent!==label)b.textContent=label;
 }
}
function setupMap91(c){
 const t=choose;
 if(online.active){
  const legend=c.previousElementSibling;
  legend.translate=false;
  legend.textContent=t('▲ Ty · 🔵 Gracze · 🟥 Potwory · ◆ Skarby · ◇ Obóz','▲ You · 🔵 Players · 🟥 Monsters · ◆ Treasure · ◇ Camp','▲ Jij · 🔵 Spelers · 🟥 Monsters · ◆ Schat · ◇ Kamp');
  paintRoom91();
  c.after($('#mapFriends'));
 }
 const line=document.createElement('div');line.id='mapNote91';line.translate=false;
 line.textContent=t('Na minimapie strzałka pokazuje, gdzie patrzysz. Trójkąty na brzegu wskazują dalsze cele.','The minimap arrow shows where you look. Edge markers point to distant targets.','De pijl op de minikaart toont je kijkrichting. Driehoeken aan de rand wijzen naar verre doelen.');
 if(online.active)$('#mapFriends').after(line);else c.after(line);
 const back=document.createElement('button');back.id='mapClose91';back.textContent='✕';
 back.setAttribute('aria-label',t('Zamknij mapę','Close map','Kaart sluiten'));back.onclick=close;
 panel.prepend(back);
}
