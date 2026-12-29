// Flood-fill walkable floor cells on every unmodified map. Check both old joins
// and the actual new landmarks with the same step height and headroom as physics.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const line=prefix=>html.split('\n').find(l=>l.trimStart().startsWith(prefix));
const part=(first,last)=>html.slice(html.indexOf(first),html.indexOf(last,html.indexOf(first)));
const env={online:{active:false,wasOnline:false},player:{},dirty:true,openedChests:[],
 seedCreatures(){},field73:()=>false,door61:()=>false,fresh67:()=>({}),fresh73:()=>({})};
const s=[
 line('const N=40,'),line('const TREASURE_SPOTS='),line('function addTreasures('),line('function clamp('),
 part('function rnd(x,z)','// A reload also triggers'),part('const fresh61=', 'function palette61('),
 part('function floor61(', 'function inspect61('),part('// LAB 83. The original','// Uploaded meshes'),
 'let blocks=new Uint8Array(N*Y*N);'
].join('\n');
const worlds=runInNewContext(s+`
 ({enter(i){journal61.area=i;cells83.clear();blocks.fill(0);if(i===0)generate();if(i===1||i===2)generate61()},
   floor61,canWalk61,inside,at,sites83,finds83,area61})`,env);
for(let i=0;i<6;i++){
 worlds.enter(i);
 const reached=new Set(),cols=new Set(),q=[[20,20,4]];
 for(let j=0;j<q.length;j++){
  const [x,z,y]=q[j],id=(x*120+z)*20+y;
  if(reached.has(id))continue;
  reached.add(id);cols.add(x*120+z);
  for(const [a,b] of [[x+1,z],[x-1,z],[x,z+1],[x,z-1]]){
   if(!worlds.inside(a,0,b)||!worlds.canWalk61(a,b,y))continue;
   const h=worlds.floor61(a,b,y);
   if(h>=y-1&&!reached.has((a*120+b)*20+h))q.push([a,b,h])
  }
 }
 const count=cols.size;
 console.log(i,'walkable columns without jumping or digging',count);
 assert(count>9700);
 for(const [x,z] of worlds.finds83[i]){
  assert.equal(worlds.at(x,4,z),10);
  assert([[1,0],[0,1],[-1,0],[0,-1]].some(([u,v])=>[3,4,5].some(y=>reached.has(((x+u)*120+z+v)*20+y))),
    'unreachable treasure '+i+' '+x+','+z)
 }
 for(const edge of [-40,79]){
  assert([...cols].some(k=>k>=edge*120-40&&k<=edge*120+79));
  assert(Array.from({length:120},(_,n)=>cols.has((n-40)*120+edge)).some(Boolean))
 }
}
console.log('PASS all four borders and all 24 new treasures reachable on foot')
