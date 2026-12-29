const landmarks83=()=>[
 choose('Zamek','Castle','Kasteel'),choose('Ruiny','Ruins','Ruïnes'),
 choose('Jaskinia','Cave','Grot'),choose('Wodospad','Waterfall','Waterval')];
const trails83=()=>[
 choose('Przejdź pod bramą ruin. Za zachodnim pasmem wydm znajdziesz jaskinię.','Walk through the ruined gate. A cave lies beyond the western dunes.','Ga door de ruïnepoort. Achter de westelijke duinen ligt een grot.'),
 choose('Podążaj na północ do jeziora. Szukaj skarbu na wschodnim brzegu.','Head north to the lake. Look for treasure on the east bank.','Ga noordwaarts naar het meer. Zoek een schat aan de oostelijke oever.'),
 choose('Wejdź przez południową bramę zamku i przeszukaj dziedziniec.','Enter the castle through the south gate and search the courtyard.','Ga door de zuidpoort van het kasteel en doorzoek de binnenplaats.')];
function atlas83(c,ctx){
 const i=area61(),t=choose,sites=sites83[i],names=landmarks83();
 const tag=panel.querySelector('.tag');
 tag.translate=false;tag.textContent=region61(i)+'  ·  120 × 120';
 const legend=c.previousElementSibling;
 legend.translate=false;legend.className='legend83';
 legend.textContent=t('▲ Ty   ⌂ Obóz   ◆ Skarb   ● Strażnik','▲ You   ⌂ Camp   ◆ Treasure   ● Guardian','▲ Jij   ⌂ Kamp   ◆ Schat   ● Wachter');
 c.width=c.height=600;
 c.style.imageRendering='auto';
 const px=x=>(x+EDGE83+.5)*5;
 const [lx,lz]=sites[3];
 // Do not load off-screen voxel tiles just to open the atlas.
 for(let x=-EDGE83;x<80;x++)for(let z=-EDGE83;z<80;z++){
  let h,id,lake=false;
  if(i<3&&core83(x,z)){
   h=surface(x,z);id=at(x,h-1,z)
  }else{
   const col=column83(x,z,i);h=col.h;id=col.top;
   lake=col.pool<=1||Math.abs(x-lx)<=2&&z>=lz-4&&z<lz;
   if(tree83(x,z,i))id=5;
   if(cells83.has(tile83(x,z))){
    h=surface(x,z);id=at(x,h-1,z)
   }
   if(lake)id=0;
  }
  const shade=Math.round((h-4)*7+9*rnd(x,z));
  const color=lake?[25,150,194]:id===7?(i===2?[167,209,234]:[209,161,87]):
   id===3?[83,99,124]:id===4||id===5?[24,86,71]:id===8?[172,115,74]:[56,133,91];
  ctx.fillStyle='rgb('+color.map(n=>n+shade).join(',')+')';
  ctx.fillRect(px(x)-2.5,px(z)-2.5,5,5)
 }
 ctx.save();ctx.translate(200,200);ctx.scale(.625,.625);
 if(i===1||i===2)map61(ctx);ctx.restore();
 ctx.strokeStyle='#e7ffd33d';ctx.lineWidth=2;ctx.strokeRect(200,200,200,200);
 ctx.font='bold 22px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
 const marker=(x,z,r,color,s='')=>{
  ctx.fillStyle=color;ctx.strokeStyle='#091e36';ctx.lineWidth=4;
  ctx.beginPath();ctx.arc(px(x),px(z),r,0,Math.PI*2);ctx.fill();ctx.stroke();
  if(s){ctx.fillStyle='#0c243b';ctx.fillText(s,px(x),px(z))}
 };
 for(const e of enemies)if(!e.dead&&e.hp>0)marker(e.x-.5,e.z-.5,8,'#ff6165');
 treasures61().forEach(([x,z],k)=>{
  if(openedChests.includes(k)||Math.hypot(player.x-x-.5,player.z-z-.5)>10)return;
  ctx.fillStyle='#ffd256';ctx.beginPath();
  const u=px(x),v=px(z);ctx.moveTo(u,v-10);ctx.lineTo(u+9,v);ctx.lineTo(u,v+10);ctx.lineTo(u-9,v);
  ctx.closePath();ctx.fill();ctx.strokeStyle='#292232';ctx.lineWidth=3;ctx.stroke()
 });
 sites.forEach(([x,z],k)=>marker(x,z,17,'#ffe5ac',String(k+1)));
 marker(20,20,16,'#e1fff6','⌂');
 ctx.fillStyle='white';ctx.fillText('N ↑',300,24);
 ctx.save();ctx.translate(px(player.x-.5),px(player.z-.5));ctx.rotate(player.yaw);
 ctx.beginPath();ctx.moveTo(0,-20);ctx.lineTo(13,13);ctx.lineTo(0,8);ctx.lineTo(-13,13);ctx.closePath();
 ctx.lineWidth=5;ctx.fillStyle='#ffdc47';ctx.strokeStyle='#04203d';ctx.stroke();ctx.fill();ctx.restore();
 const list=document.createElement('div');list.translate=false;list.className='sites83';
 list.innerHTML=sites.map(([x,z],k)=>{
  const dx=x+.5-player.x,dz=z+.5-player.z;
  const dir='<i aria-hidden="true" style="transform:rotate('+Math.atan2(dx,-dz)+'rad)">↑</i>';
  return '<div><b>'+(k+1)+'</b> '+names[k]+'<small>'+dir+' '+Math.round(Math.hypot(dx,dz))+' m</small></div>'
 }).join('');
 c.after(list)
}
