// Optional local-storage adapter recovery test; no public Render or paid DB required.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
const PORT=19123;
const dir=mkdtempSync(join(tmpdir(),'blokoria-rooms-'));
const endpoint='ws://127.0.0.1:'+PORT+'/ws';
const base='http://127.0.0.1:'+PORT+'/health';
const guestToken='ab'.repeat(32);
let proc=null;
async function start(){
 proc=spawn(process.execPath,['server.js'],{
  cwd:new URL('./',import.meta.url),
  env:{...process.env,PORT:String(PORT),BLOKORIA_DATA_DIR:dir},stdio:'ignore'
 });
 let ready=false;
 for(let i=0;i<80;i++){
  try{const response=await fetch(base);if(response.ok){ready=true;break}}catch{}
  await delay(100);
 }
 assert.ok(ready,'server ready');
}
async function stop(){
 if(!proc)return;
 const child=proc;proc=null;
 const exit=new Promise(resolve=>child.once('exit',resolve));
 child.kill('SIGTERM');
 await exit;
}
class Client {
 constructor(ws){
  this.ws=ws;this.queue=[];this.waiters=[];
  ws.addEventListener('message',e=>{
   const msg=JSON.parse(e.data.toString()),i=this.waiters.findIndex(x=>x.filter(msg));
   if(i>=0)this.waiters.splice(i,1)[0].resolve(msg);
   else this.queue.push(msg);
  });
 }
 static async connect(){
  const ws=new WebSocket(endpoint);
  await new Promise((ok,fail)=>{
   const timer=setTimeout(()=>fail(new Error('WebSocket connection timeout')),5000);
   ws.addEventListener('open',()=>{clearTimeout(timer);ok()},{once:true});
   ws.addEventListener('error',()=>{clearTimeout(timer);fail(new Error('WebSocket error'))},{once:true});
  });
  return new Client(ws);
 }
 send(data){this.ws.send(JSON.stringify(data))}
 async until(type,pred=()=>true,timeout=5000){
  const filter=m=>m.type===type&&pred(m),index=this.queue.findIndex(filter);
  if(index>=0)return this.queue.splice(index,1)[0];
  return new Promise((resolve,reject)=>{
   const waiter={filter,resolve:m=>{clearTimeout(timer);resolve(m)}};
   const timer=setTimeout(()=>{this.waiters=this.waiters.filter(x=>x!==waiter);reject(new Error('Missing '+type))},timeout);
   this.waiters.push(waiter);
  });
 }
 close(){this.ws.close()}
}
let a,b,c;
try{
 await start();
 a=await Client.connect();
 a.send({type:'create',nick:'Builder',guestToken});
 const first=await a.until('welcome');
 assert.ok(first.code);
 const expected=Buffer.from(first.world,'base64');
 const pos=(20*19+3)*40+20;
 assert.equal(expected[pos],1);
 expected[pos]=0;
 await a.until('adv_state',s=>s.profiles.length===1);
 a.send({type:'adv_team',team:'blue'});
 a.send({type:'adv_pet',pet:'wolf'});
 await a.until('adv_state',s=>s.profiles.some(p=>p.team==='blue'&&p.pet==='wolf'));
 a.send({type:'block',x:20,y:3,z:20,id:0});
 await a.until('block',m=>m.x===20&&m.y===3&&m.z===20&&m.id===0);
 await delay(400);
 await stop();
 const saved=JSON.parse(readFileSync(join(dir,first.code+'.json'),'utf8'));
 assert.equal(saved.world,expected.toString('base64'));
 assert.equal(Object.keys(saved.guestProfiles).length,1);
 assert.equal(saved.guestProfiles[Object.keys(saved.guestProfiles)[0]].team,'blue');
 console.log('PASS room and private guest profile saved to disk');
 await start();
 b=await Client.connect();
 b.send({type:'join',nick:'Builder',code:first.code,guestToken});
 const second=await b.until('welcome');
 assert.equal(second.code,first.code);
 assert.equal(second.world,saved.world);
 const state=await b.until('adv_state',s=>s.profiles.some(p=>p.team==='blue'&&p.pet==='wolf'));
 assert.equal(state.profiles[0].team,'blue');
 assert.equal(state.profiles[0].pet,'wolf');
 console.log('PASS world and returning guest profile restored after process restart');
 const firstProgress=await b.until('adv_progress');
 assert.equal(firstProgress.coins,26);
 c=await Client.connect();
 c.send({type:'create',nick:'Builder',guestToken});
 await c.until('welcome');
 assert.deepEqual(await c.until('adv_progress'),firstProgress);
 c.send({type:'adv_craft',recipe:'planks'});
 const shared=await c.until('adv_progress',p=>p.inv[8]===4);
 assert.deepEqual(await b.until('adv_progress'),shared);
 await stop();
 await start();
 b=await Client.connect();
 b.send({type:'join',nick:'Builder',code:first.code,guestToken});
 await b.until('welcome');
 assert.deepEqual(await b.until('adv_progress'),shared);
 console.log('PASS local shared progress survives switching rooms and restart');
 console.log('BLOKORIA local snapshot test: all passed');
}finally{
 a?.close();b?.close();c?.close();
 await stop();
 rmSync(dir,{recursive:true,force:true});
}
