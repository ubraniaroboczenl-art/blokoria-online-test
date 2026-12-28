// Uploaded meshes and sampled tile data are bounded by the player's viewing radius.
// Coordinates go to a signed byte attribute (-40..80, including corners).
function dispose83(mesh){
 gl.deleteBuffer(mesh.solid);gl.deleteBuffer(mesh.leaf)
}
function invalidate83(x,z){
 for(const [a,b] of [[x,z],[x-1,z],[x+1,z],[x,z-1],[x,z+1]]){
  if(!within83(a,b))continue;
  const k=tile83(a,b),mesh=meshes83.get(k);
  if(mesh){dispose83(mesh);meshes83.delete(k)}
 }
}
function tint83(id,x,y,z,dy){
 const i=area61();
 if(i<3&&core83(x,z)){
  if(i)return palette61(id,x,y,z);
  if(id===1)return dy===1?(z<9?[.72,.69,.36]:x<13?[.22,.68,.33]:[.39,.76,.40]):dy===0?[.39,.48,.26]:COLORS[1]
 }
 if(id===1)return dy===0?[.41,.45,.27]:i===4?[.18,.71,.51]:i===5?[.46,.65,.32]:[.37,.68,.36];
 if(id===3)return [[.39,.49,.58],[.45,.41,.42],[.34,.49,.7],[.78,.41,.21],[.26,.47,.54],[.43,.39,.54]][i];
 if(id===7&&i===2)return [.83,.93,1];
 if(id===5)return [[.13,.53,.26],[.81,.49,.10],[.5,.84,.97],[.35,.61,.25],[.10,.60,.44],[.61,.23,.13]][i];
 if(id===6&&i===5)return [.82,.43,.98];
 return COLORS[id]
}
function buildMesh83(tx,tz){
 const x0=tx*TILE83,z0=tz*TILE83;
 solidsMesh.used=leavesMesh.used=0;
 for(let x=x0;x<x0+TILE83;x++)for(let z=z0;z<z0+TILE83;z++){
  const tile=outer83(x,z)?tileData83(x,z):null,offset=offset83(x,0,z);
  for(let y=0;y<Y;y++){
   const id=tile?tile[offset+y]:blocks[idx(x,y,z)];
   if(!id)continue;
   const arr=id===5?leavesMesh:solidsMesh,variation=.94+rnd(x*17+y,z*13)*.11;
   for(const face of FACES){
    const [dx,dy,dz]=face.d;
    if(dy===-1&&y===0)continue;
    const adjacent=at(x+dx,y+dy,z+dz);
    if(adjacent&&!(adjacent===5&&id!==5))continue;
    appendFace(arr,x,y,z,face.c,tint83(id,x,y,z,dy),face.shade*variation)
   }
  }
 }
 const solid=gl.createBuffer(),leaf=gl.createBuffer();
 return {solid,leaf,base:uploadTerrain(solid,solidsMesh),crown:uploadTerrain(leaf,leavesMesh)}
}
let visible83=[];
function stream83(){
 if(dirty){for(const m of meshes83.values())dispose83(m);meshes83.clear();dirty=false}
 const radius=saver55||smoothGraphics?24:34;
 const centerX=Math.floor(player.x/TILE83),centerZ=Math.floor(player.z/TILE83);
 const gaze=sightRay(100),visible=modelVisibility(gaze,true);
 const range=Math.ceil(radius/TILE83);
 const needed=new Set(),near=new Set();
 visible83=[];leafFaces=solidFaces=0;
 for(let a=Math.max(-4,centerX-range-1);a<=Math.min(7,centerX+range+1);a++){
  for(let b=Math.max(-4,centerZ-range-1);b<=Math.min(7,centerZ+range+1);b++){
   const k=a*12+b,x=a*TILE83+5,z=b*TILE83+5;
   near.add(k);
   if(Math.hypot(player.x-x,player.z-z)>radius+7.1)continue;
   needed.add(k);
   if(!visible(x,9,z,12))continue;
   if(!meshes83.has(k))meshes83.set(k,buildMesh83(a,b));
   const mesh=meshes83.get(k);
   visible83.push(mesh);solidFaces+=mesh.base;leafFaces+=mesh.crown
  }
 }
 for(const [k,m] of meshes83)if(!needed.has(k)){dispose83(m);meshes83.delete(k)}
 for(const k of cells83.keys())if(!near.has(k))cells83.delete(k);
 gl.uniform1f(uHorizon83,radius)
}
function water83(v,visible){
 const [x,z]=sites83[area61()][3];
 if(!visible(x,6,z,14)||Math.hypot(x-player.x,z-player.z)>46)return;
 const t=gameTime;
 for(let a=-7;a<=7;a++){
  const length=Math.floor(5*Math.sqrt(1-(a/7)**2));
  for(let b=3-length;b<=3+length;b++){
   if(at(x+a,2,z+b)||!at(x+a,1,z+b))continue;
   const l=.5+.5*Math.sin(.94*a+b*.69+t*2);
   drawCube(v,x+a+.5,2.01,z+b+.5,1,.62+.08*l,1,[.08+.07*l,.59+.13*l,.83+.14*l])
  }
 }
 for(let a=-2;a<=2;a++){
  const u=x+a+.5,y=column83(x+a,z-3,area61()).h;
  drawCube(v,u,y,z-3.5,1,.12,1.97,[.21,.78,.97]);
  drawCube(v,u,2.6,z-1.94,1,y-2.45,.32,[.16+.04*a,.69+.05*Math.sin(5*a),.98]);
  drawCube(v,u,2.56,z-1.36,1,.48+.14*Math.cos(a+t*3),1.2,[.47,.9,1]);
  for(let j=0;j<4;j++){
   const d=(t*3.4+j*2.15+2*rnd(a,j))%(y-2.7);
   drawCube(v,u+.25*Math.sin(a+j),y-d,z-1.76,.16,.76,.06,[.75,.97,1])
  }
  drawCube(v,u,2.63,z-.64,1,.29+.12*Math.sin(t*5+a),.78,[.82,.99,1])
 }
}
