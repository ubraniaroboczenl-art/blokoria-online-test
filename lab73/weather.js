// One cycle takes eight minutes of active play. Every region shares the same clock.
function sky73(){
 const hour=(gameTime/20+9)%24,angle=(hour-6)*Math.PI/12,alt=Math.sin(angle);
 const wet=(gameTime+60)%160>=120,snow=wet&&area61()===2,rain=wet&&!snow;
 const day=clamp(.45+alt*1.6,0,1),dusk=Math.max(0,1-Math.abs(alt)/.38);
 const sunset=hour>=16&&hour<19;
 const mix=(x,y,n)=>x.map((v,i)=>v+(y[i]-v)*n);
 const fog=mix(mix([.065,.104,.23],area61()===2?[.39,.51,.77]:[.42,.74,.92],day),[.99,.45,.24],dusk*.94);
 const sky=wet?mix(fog,snow?[.69,.75,.88]:[.34,.46,.61],.36+.32*day):fog;
 const light=mix([.48,.57,.83],[1,1,1],day).map((v,i)=>v*(wet ? .84:1)*(1-dusk*[0,.17,.29][i]));
 return {hour,angle,alt,snow,rain,sunset,sky,light}
}
let skyBuffer73;
function drawSky73(w){
 const y=player.yaw,p=player.pitch,sy=Math.sin(y),cy=Math.cos(y),sp=Math.sin(p),cp=Math.cos(p);
 const h=Math.tan(sceneFov/2),r=h*innerWidth/Math.max(1,innerHeight);
 const vs=[];
 for(const [x,z] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
  vs.push(x,z,0,sy*cp+x*r*cy-z*h*sy*sp,sp+z*h*cp,-cy*cp+x*r*sy+z*h*cy*sp)
 }
 skyBuffer73??=gl.createBuffer();
 attach(skyBuffer73);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vs),gl.DYNAMIC_DRAW);
 const show=online.active?online.bridge80?.step===6:life73().story.won;
 gl.uniform1f(uVeil80,show?1+(gameTime%240)*Math.PI/120:0);
 gl.uniform3f(uSky73,Math.cos(w.angle),w.alt,w.rain||w.snow ? .63:1);
 gl.disable(gl.DEPTH_TEST);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.enable(gl.DEPTH_TEST);
 gl.uniform3f(uSky73,0,0,0)
}
const drops73=Array.from({length:110},(_,i)=>[i*1.324717%1,i*.638713%1,i*.211324%1]);
function showers73(v,visible,w){
 if(!w.rain&&!w.snow)return;
 const t=gameTime,s=w.snow,n=saver55?38:110;
 const c=s?[.97,1,1]:[.52,.72,.92],size=s ? .063:.019,height=s ? .063:.35;
 const dx=Math.cos(player.yaw)*size,dz=Math.sin(player.yaw)*size;
 const bx=Math.floor(player.x/12)*12,bz=Math.floor(player.z/12)*12;
 for(let i=0;i<n;i++){
  const [u,q,h]=drops73[i];
  const x=bx+12*u+Math.round((player.x-bx)/12-u)*12+(s ? .23*Math.sin(t+i):0);
  const z=bz+12*q+Math.round((player.z-bz)/12-q)*12;
  const y=Math.floor(player.y)+5-((h+t*(s ? .19:1.55))%1)*7;
  if(!visible(x,y,z,.48)||y<surface(x,z))continue;
  const d=s?0:.057;
  v.push(x,y,z,...c,x+dx,y,z+dz,...c,x+dx+d,y+height,z+dz,...c,
   x,y,z,...c,x+dx+d,y+height,z+dz,...c,x+d,y+height,z,...c)
 }
}
