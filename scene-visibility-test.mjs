import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const section=(from,to)=>html.slice(html.indexOf(from),html.indexOf(to,html.indexOf(from)));
const code=[section('const estate92=', 'function outline92('),section('const area61=', '\n'),section('const FACES=','\n'),section('function clamp(','\n'),
  section('function drawCube(','function drawEntities('),
  section('function perspective(','function makeHighlight('),
  section('function sightRay(distance)','function inspectWorld(')].join('\n');
const player={x:20,y:5.62,z:20,yaw:0,pitch:0};
const peers=new Map([['one',{id:'one',pet:'dragon',x:15,z:21,y:5.62}]]);
const monsters=[
  {kind:'mane',x:20,z:29,crowned:true},
  {kind:'goblin',x:20,z:16,hp:3},
  {kind:'goblin',x:32,z:24,hp:3},
  {kind:'boss',x:26,z:19,hp:5},
];
const scene={
  player,plotState:null,gameTime:.7,online:{active:true,peers,heart:{unlocked:true}},
  adventure:{monsters,profiles:new Map([['one',{armor:2,blade:2}]])},
  surface:()=>4,visiblePeer:p=>p,ownProfile:()=>null,blockFx:{draw(){}},
  critters:[{x:12,z:11,phase:0}],innerWidth:390,innerHeight:844
};
runInNewContext(code+`
function matrix(){
 return matmul(perspective(sceneFov,innerWidth/innerHeight,.075,100),view());
}
`,scene);
const filter=scene.modelVisibility;
function hit(ray){return [ray.hit?.type,ray.hit?.obj,ray.t]}
function check(limit=18){
  // Use the original models themselves as the reference, without rejecting
  // any of them. Check each vertex against the actual projection matrix.
  const samples=[];
  scene.modelVisibility=()=>()=>true;
  const ray=scene.sightRay(limit),all=scene.dynamicGeometry(ray,[]);
  const m=scene.matrix();
  for(let i=0;i<all.length;i+=6){
    const x=all[i],y=all[i+1],z=all[i+2];
    const w=m[3]*x+m[7]*y+m[11]*z+m[15];
    if(w<.075||Math.abs(m[0]*x+m[4]*y+m[8]*z+m[12])>w||
       Math.abs(m[1]*x+m[5]*y+m[9]*z+m[13])>w)continue;
    samples.push(i);
  }
  scene.modelVisibility=filter;
  const viewRay=scene.sightRay(limit),visible=scene.dynamicGeometry(viewRay,[]);
  let j=0;
  for(const i of samples){
    while(j<visible.length&&(visible[j]!==all[i]||visible[j+1]!==all[i+1]||visible[j+2]!==all[i+2]))j+=6;
    assert.ok(j<visible.length,'visible vertex missing');
    j+=6;
  }
  const tapRay=scene.sightRay(limit);
  assert.equal(scene.dynamicGeometry(tapRay,null),null);
  assert.deepEqual(hit(viewRay),hit(ray));
  assert.deepEqual(hit(tapRay),hit(ray));
  return {all:all.length/6,visible:visible.length/6,kind:ray.hit?.obj?.kind};
}
for(const [width,height] of [[390,844],[748,285]]){
  Object.assign(scene,{innerWidth:width,innerHeight:height});
  let all=0,visible=0;
  for(let n=0;n<12;n++){
    player.yaw=Math.PI*n/6;
    player.pitch=-.2;
    const result=check();
    if(!n)assert.equal(result.kind,'goblin');
    all+=result.all;
    visible+=result.visible;
  }
  assert.ok(visible<all*.8);
  console.log('PASS 12 views',width,height,{all,visible});
}
// Edge of the screen, looking up and down, a blocked target, camera inside
// the sphere, the portal, a pet near the edge and the lion's moving crown.
for(const [x,z,yaw,pitch] of [
  [20,20,0,-.2],[20,16.5,-.1,-1.1],[20,26,Math.PI,.14],[17,34,.1,.56],
  [24.5,22,0,0],[18.4,21,-1.57,-.41],[22,20,.39,1.2],[19.8,18.1,.64,-.33]
]){
  Object.assign(player,{x,z,yaw,pitch});
  scene.gameTime+=1.13;
  check();
  assert.equal(check(.1).kind,undefined);
}
console.log('PASS visible vertices and identical tap targets with occlusion and camera rotation');
