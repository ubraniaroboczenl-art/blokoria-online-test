// Real PostgreSQL restart recovery regression test, using ephemeral CI database.
// Set BLOKORIA_TEST_POSTGRES_URL to a disposable database; NEVER a real player DB.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
const DATABASE_URL=process.env.BLOKORIA_TEST_POSTGRES_URL;
if(!DATABASE_URL)throw Error('Missing disposable test database URL');
const PORT=19124,endpoint='ws://127.0.0.1:'+PORT+'/ws';
const token='9d'.repeat(32),otherToken='ef'.repeat(32);
let child=null;
async function start(){
 child=spawn(process.execPath,['server.js'],{
  cwd:new URL('./',import.meta.url),
  env:{...process.env,BLOKORIA_DATABASE_URL:DATABASE_URL,BLOKORIA_DATA_DIR:'',PORT:String(PORT)},
  stdio:'inherit'
 });
 let ready=false;
 for(let i=0;i<100;i++){
  if(child.exitCode!==null)break;
  try{
   const response=await fetch('http://127.0.0.1:'+PORT+'/health');
   if(response.ok){ready=true;break}
  }catch{}
  await delay(100);
 }
 assert.ok(ready,'PostgreSQL-backed test server started');
}
async function stop(){
 if(!child)return;
 const target=child;child=null;
 const done=new Promise(resolve=>target.once('exit',resolve));
 target.kill('SIGTERM');
 await done;
 assert.equal(target.exitCode,0,'graceful shutdown persisted room');
}
class Client {
 constructor(ws){
  this.ws=ws;this.queue=[];this.waiters=[];
  ws.addEventListener('message',event=>{
   const msg=JSON.parse(event.data.toString());
   const idx=this.waiters.findIndex(w=>w.filter(msg));
   if(idx>=0)this.waiters.splice(idx,1)[0].resolve(msg);
   else this.queue.push(msg);
  });
 }
 static async connect(){
  const ws=new WebSocket(endpoint);
  await new Promise((ok,fail)=>{
   const timer=setTimeout(()=>fail(new Error('WebSocket timeout')),5000);
   ws.addEventListener('open',()=>{clearTimeout(timer);ok()},{once:true});
   ws.addEventListener('error',()=>{clearTimeout(timer);fail(new Error('WebSocket error'))},{once:true});
  });
  return new Client(ws);
 }
 send(data){this.ws.send(JSON.stringify(data))}
 async until(type,pred=()=>true,timeout=5000){
  const filter=m=>m.type===type&&pred(m),i=this.queue.findIndex(filter);
  if(i>=0)return this.queue.splice(i,1)[0];
  return new Promise((resolve,reject)=>{
   const waiter={filter,resolve:m=>{clearTimeout(timer);resolve(m)}};
   const timer=setTimeout(()=>{
    this.waiters=this.waiters.filter(w=>w!==waiter);
    reject(new Error('Missing '+type));
   },timeout);
   this.waiters.push(waiter);
  });
 }
 close(){this.ws.close()}
}
let a,b,c;
try{
 await start();
 a=await Client.connect();
 const blocks=Buffer.alloc(40*19*40);
 const position=(20*19+4)*40+20;
 blocks[position]=3;
 a.send({type:'create',nick:'DBBuilder',world:blocks.toString('base64'),guestToken:token});
 const welcome=await a.until('welcome');
 assert.match(welcome.code,/^[A-F0-9]{6}$/);
 await a.until('adv_state',s=>s.profiles.length===1);
 a.send({type:'adv_team',team:'blue'});
 a.send({type:'adv_pet',pet:'wolf'});
 await a.until('adv_state',s=>s.profiles.some(p=>p.team==='blue'&&p.pet==='wolf'));
 a.send({type:'block',x:20,y:4,z:20,id:0});
 await delay(400);
 await stop();
 console.log('PASS PostgreSQL room committed across graceful shutdown');

 await start();
 b=await Client.connect();
 b.send({type:'join',nick:'DBBuilder',code:welcome.code,guestToken:token});
 const back=await b.until('welcome');
 assert.equal(back.code,welcome.code);
 assert.equal(Buffer.from(back.world,'base64')[position],0);
 const state=await b.until('adv_state',s=>s.profiles.length===1&&s.profiles[0].team==='blue'&&s.profiles[0].pet==='wolf');
 assert.equal(state.profiles[0].stars,5);
 console.log('PASS world and returning guest profile restored from PostgreSQL');

 c=await Client.connect();
 c.send({type:'join',nick:'OtherPlayer',code:welcome.code,guestToken:otherToken});
 await c.until('welcome');
 const isolated=await c.until('adv_state',s=>s.profiles.length===2);
 assert.equal(isolated.profiles.find(p=>p.nick==='OtherPlayer').team,'none');
 console.log('PASS unrelated browser does not inherit another guest profile');

 console.log('BLOKORIA PostgreSQL persistence test: all passed');
}finally{
 a?.close();b?.close();c?.close();
 if(child)await stop();
}
