// A real room with temporary local storage, without a public endpoint.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:net';
import {setTimeout as wait} from 'node:timers/promises';
import {WebSocket} from 'ws';
const dir=await mkdtemp(join(tmpdir(),'bridge-test-'));
const env={...process.env,BLOKORIA_DATA_DIR:dir,BLOKORIA_DATABASE_URL:'',BLOKORIA_REGISTRY_URL:''};
let server;
async function until(test){
 const until=Date.now()+12000;
 while(!test()){
  if(Date.now()>until||server.exitCode!==null)throw Error('Missing local game response');
  await wait(20);
 }
}
async function start(){
 const socket=createServer().listen(0,'127.0.0.1');
 await once(socket,'listening');
 env.PORT=String(socket.address().port);
 await new Promise(resolve=>socket.close(resolve));
 server=spawn(process.execPath,['server.js'],{env,stdio:['ignore','pipe','inherit']});
 let output='';
 server.stdout.on('data',d=>output+=d);
 await until(()=>output.includes('http://localhost:'));
}
async function stop(){
 if(server&&server.exitCode===null){
  const done=once(server,'exit');
  server.kill('SIGTERM');
  assert.equal((await done)[0],0);
 }
 server=null;
}
async function player(code,heart=true,mane=heart,resume=null){
 const ws=new WebSocket('ws://127.0.0.1:'+env.PORT+'/ws'),all=[];
 const send=data=>ws.send(JSON.stringify(data));
 ws.on('message',raw=>all.push(JSON.parse(raw)));
 await once(ws,'open');
 const guestToken=resume?.guestToken??randomBytes(32).toString('hex');
 send({type:code?'join':'create',code,nick:'Tester',guestToken,bridge80:heart,heart,mane,trial:!!resume,resumeTag:resume?.tag});
 async function get(type,test=()=>true){
  const matches=m=>m.type===type&&test(m);
  await until(()=>all.some(matches));
  return all.find(matches);
 }
 const welcome=await get('welcome');
 return {send,get,all,code:welcome.code,guestToken,tag:welcome.resumeTag,ws,welcome};
}
const state=p=>p.all.findLast(m=>m.type==='bridge80');
const move=(p,s=state(p))=>p.send({type:'bridge_move80',step:s.step,index:s.index});
const drop=async p=>{p.ws.close();await once(p.ws,'close')};
try{
 await start();
 let a=await player(),b;
 await a.get('bridge80');
 assert.equal(state(a).turn,false);
 const legacy=await player(a.code,false);
 move(a);await wait(250);
 assert.equal(state(a).step,0);
 assert.equal(state(a).count,1);
 b=await player(a.code);
 await until(()=>state(a)?.turn&&state(b)?.turn);
 const first=state(a);
 move(a,{...first,index:(first.index+1)%3});
 await wait(230);assert.equal(state(a).step,0);
 move(a);move(b);
 await until(()=>state(a).step===1&&state(b).step===1);
 assert.notEqual(state(a).turn,state(b).turn);
 if(state(a).turn)[a,b]=[b,a];
 await wait(250);move(a);move(b,first);
 await wait(250);assert.equal(state(b).step,1);
 await drop(a);await until(()=>state(b)?.count===1);
 assert.equal(state(b).turn,false);
 a=await player(b.code,true,true,a);
 await until(()=>state(a)?.count===2&&state(b)?.turn);
 assert.equal(state(a).turn,false);
 const c=await player(b.code);
 const d=await player();
 await until(()=>state(c)?.count===3&&state(d)?.count===1);
 for(const [i,p] of [b,c,a,b,c].entries()){
  await wait(225);
  assert(state(p).turn);
  move(p);
  await until(()=>[a,b,c].every(q=>state(q).step===i+2));
 }
 await wait(230);move(a);await wait(240);
 for(const p of [a,b,c]){
  assert.equal(state(p).step,6);
  assert.equal(state(p).turn,false);
  assert.deepEqual(Object.keys(state(p)).sort(),['count','index','step','turn','type']);
 }
 assert(!state(legacy));assert.equal(state(d).step,0);
 await Promise.all([a,b,c,d,legacy].map(drop));
 console.log('PASS bridge: solo, invalid symbol, race, stale, reconnect, 3 players, legacy, isolation, completion');
}finally{
 await stop();
 await rm(dir,{recursive:true,force:true});
}
