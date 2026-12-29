function seed67(){
 if(area61()>=3){
  critters=[];
  enemies=sites83[area61()].slice(0,2).map(([x,z],k)=>({
   x:x+2.5,z:z+2.5,homeX:x+2.5,homeZ:z+2.5,hp:4,dead:false,phase:k*2.7,cooldown:0
  }));
  return
 }
 const winter=area61()===2;
 enemies=[{kind:winter?'ice67':'boar67',x:26.5,z:24.5,homeX:26.5,homeZ:24.5,hp:winter?4:3,dead:false,phase:0,cooldown:0}];
 if(winter)enemies.push(dragon73());
 critters=[{kind:winter?'penguin67':'fawn67',x:23.1,z:21.95,phase:0}]
}
function wildName67(kind){
 return {
  penguin67:choose('Pingwin','Penguin','Pinguïn'),fawn67:choose('Jelonek','Fawn','Hertje'),
  ice67:choose('Lodowy strażnik','Ice guardian','IJswachter'),boar67:choose('Bursztynowy dzik','Amber boar','Barnsteenzwijn')
 }[kind]
}
function greet67(){
 if(!area61())return;
 const flag=area61(),name=petName73(flag-1);
 if(journal61.extra.seen&flag)return homePanel61('pets');
 if(!(journal61.extra.seen&flag)&&!change67(a=>{a.seen|=flag}))return;
 toast('♥ '+name+' · H → '+tabs73().pets+' ✓')
}
// Each creature has a local forward axis. Turn the head and body toward the player.
function drawAnimal67(v,ray,a,visible,foe){
 const t=gameTime,step=Math.sin(t*3),x=a.x+(foe?0:.32*Math.sin(t*.56)),z=a.z+(foe?0:.27*Math.cos(t*.56)),y=surface(x,z);
 if(!visible(x,y+.8,z,1.8))return;
 const start=v.length,dx=player.x-x,dz=player.z-z;
 const side=Math.abs(dx)>Math.abs(dz),dir=Math.sign(side?dx:dz)||1;
 const cube=(u,h,f,w,b,d,c)=>drawCube(v,x+(side?f:u)*dir,y+h,z+(side?u:f)*dir,side?d:w,b,side?w:d,c);
 const light=[1,.94,.79],dark=[.07,.11,.21],amber=[1,.57,.12],ice=[.37,.91,1],blue=[.12,.32,.54],red=[1,.19,.09];
 const bob=.03*step;
 if(a.kind==='ice67'){
  const base=.20+.11*step;
  cube(0,base,0,.62,.94,.58,blue);cube(0,base+.89,.03,.69,.46,.61,ice);
  cube(0,base+.99,.36,.57,.19,.08,dark);cube(0,base+.4,.34,.31,.31,.1,ice);
  for(const s of [-1,1]){
   cube(s*.16,base+1.04,.42,.14,.08,.08,red);
   cube(s*.26,base+1.31,0,.15,.25,.2,light);
   cube(s*.5,base+.55,0,.34,.36,.52,ice);
   cube(s*.51,base+.12,s*.13*step,.3,.44,.4,blue);
   cube(s*.51,base+.08,s*.13*step,.34,.18,.44,light)
  }
 }else if(a.kind==='penguin67'){
  cube(0,.1+bob,0,.59,.78,.48,dark);cube(0,.18+bob,.23,.46,.6,.11,light);
  cube(0,.8+bob,0,.54,.42,.5,dark);cube(0,.87+bob,.32,.22,.11,.24,amber);
  for(const s of [-1,1]){
   cube(s*.14,0,.06,.22,.12,.43,amber);cube(s*.36,.29+s*bob*2,0,.14,.49,.25,blue);
   cube(s*.15,1+bob,.25,.10,.12,.04,light);cube(s*.15,1.02+bob,.28,.05,.07,.03,dark)
  }
 }else{
  const boar=foe,coat=boar?[.45,.20,.14]:[.86,.45,.17],neck=(boar?.4:.84)+bob;
  cube(0,.29+bob,0,.63,.52,.92,coat);cube(0,.58+bob,-.51,.19,.18,.20,light);
  cube(0,neck,.44,.56,.47,.47,coat);cube(0,neck+.025,.75,.35,.17,.22,boar?amber:light);
  cube(0,neck+.11,.86,.17,.1,.07,dark);
  if(boar)for(let k=0;k<4;k++)cube(0,.76+bob,-.34+k*.18,.26,.16+k*.04,.13,amber);
  for(const s of [-1,1]){
   for(const f of [-1,1])cube(s*.19,.01,f*.29+s*f*bob,.14,.37,.14,boar?dark:coat);
   cube(s*.22,neck+.40,.39,.14,.24,.14,coat);
   cube(s*.15,neck+.24,.683,.115,.12,.03,boar?red:dark);
   if(boar)cube(s*.24,neck+.01,.74,.1,.26,.12,light);
   else{
    cube(s*.18,neck+.57,.35,.064,.21,.067,light);cube(s*.24,neck+.69,.35,.16,.07,.07,light);
    for(let k=0;k<3;k++)cube(s*.318,.58+bob,-.31+k*.19,.026,.10,.10,light)
   }
  }
 }
 inspectMesh(ray,v,start,foe?'mob':'wild67',a)
}
