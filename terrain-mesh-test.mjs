import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import terrain from './world-generator.js';

// Intercept the game's actual WebGL calls and check all faces against the
// uncompressed triangles, including a world exceeding a single index batch.
const {N,Y,createWorld,index}=terrain,blocks=createWorld();
const html=readFileSync('index.html','utf8');
const parts=['const area61=', 'const COLORS=', 'function rnd(', 'function idx(', 'const core83=', 'const solo83=', 'function outer83(', 'function inside(']
  .map(prefix=>html.split('\n').find(line=>line.trimStart().startsWith(prefix)));
parts.push(html.slice(html.indexOf('function at(x,y,z)'),html.indexOf('function put(x,y,z,id)')));
parts.push(html.slice(html.indexOf('const FACES='),html.indexOf('function drawFoliage(')));
const uploads={},drawn={},bound={},attrs={};
let indexUploads=0;
const gl={
  ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,BYTE:7,UNSIGNED_BYTE:3,UNSIGNED_SHORT:4,TRIANGLES:5,STATIC_DRAW:6,
  createBuffer:()=> 'indices',
  bindBuffer(target,object){bound[target]=object},
  bufferData(target,data,usage){
    assert.equal(usage,this.STATIC_DRAW);
    if(target===this.ELEMENT_ARRAY_BUFFER)indexUploads++;
    uploads[bound[target]]=data.slice();
  },
  enableVertexAttribArray(){},
  vertexAttribPointer(slot,...args){attrs[slot]=args},
  drawElements(mode,count,type,offset){
    const key=bound[this.ARRAY_BUFFER],base=drawn[key]*24;
    assert.equal(bound[this.ELEMENT_ARRAY_BUFFER],'indices');
    assert.deepEqual([mode,type,offset],[this.TRIANGLES,this.UNSIGNED_SHORT,0]);
    assert.deepEqual(attrs.position,[3,this.BYTE,false,6,base]);
    assert.deepEqual(attrs.color,[3,this.UNSIGNED_BYTE,true,6,base+3]);
    assert.ok(count>0 && count<=uploads.indices.length && count%6===0);
    drawn[key]+=count/6;
  }
};
const mesh=runInNewContext(parts.join('\n')+`
  function draw(){
    rebuild();
    drawTerrain(buffer,solidFaces);
    drawTerrain(leafBuffer,leafFaces);
  }
  ({draw,at,FACES,COLORS,rnd})
`,{gl,N,Y,blocks,online:{active:true},STARTSEED:46211,dirty:true,solidFaces:0,leafFaces:0,
   buffer:'solid',leafBuffer:'leaf',aPos:'position',aColor:'color'});
for(let i=0;i<uploads.indices.length;i++){
  assert.equal(uploads.indices[i],Math.floor(i/6)*4+[0,1,2,0,2,3][i%6]);
}
function check(name){
  drawn.solid=drawn.leaf=0;
  const snapshot=blocks.slice();
  mesh.draw();
  assert.deepEqual(blocks,snapshot);
  assert.equal(indexUploads,1);
  const next={solid:0,leaf:0};
  for(let x=0;x<N;x++)for(let y=0;y<Y;y++)for(let z=0;z<N;z++){
    const id=blocks[index(x,y,z)],key=id===5?'leaf':'solid';
    if(!id)continue;
    for(const {d:[dx,dy,dz],c,shade} of mesh.FACES){
      const other=mesh.at(x+dx,y+dy,z+dz);
      if((!y&&dy===-1)||(other && !(other===5 && id!==5)))continue;
      let rgb=mesh.COLORS[id];
      if(id===1&&dy===1)rgb=z<9?[.72,.69,.36]:x<13?[.22,.68,.33]:[.39,.76,.40];
      if(id===1&&dy===0)rgb=[.39,.48,.26];
      const light=shade*(.94+mesh.rnd(x*17+y,z*13)*.11);
      const data=uploads[key];
      for(const [a,b,d] of c){
        let i=next[key];
        assert.equal(data[i++],x+a);
        assert.equal(data[i++],y+b);
        assert.equal(data[i++],z+d);
        for(const channel of rgb)assert.ok(Math.abs(data[i++]-Math.min(channel*light,1)*255)<=.500001);
        next[key]=i;
      }
    }
  }
  for(const key of ['solid','leaf']){
    assert.equal(uploads[key].byteLength,next[key]);
    assert.equal(drawn[key]*24,next[key]);
  }
  const bytes=next.solid+next.leaf,former=(drawn.solid+drawn.leaf)*144;
  assert.equal(bytes*6,former);
  console.log('PASS',name,{...drawn,former,bytes,indexBytes:uploads.indices.byteLength});
}
check('starter');
for(let x=0;x<N;x++)for(let y=0;y<Y;y++)for(let z=0;z<N;z++){
  blocks[index(x,y,z)]=(x+y+z)%2 ? 0 : y%2 ? 5 : 8;
}
check('large build');
assert.ok(drawn.leaf>16384 && drawn.solid>16384);
blocks.fill(0);
check('empty after large build');
