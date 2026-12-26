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
let a,b,c,d,e;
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
 const firstProgress=await a.until('adv_progress');
 assert.equal(firstProgress.coins,25);
 assert.equal(firstProgress.xp,0);
 assert.equal(firstProgress.inv[4],7);
 a.send({type:'adv_team',team:'blue'});
 a.send({type:'adv_pet',pet:'wolf'});
 await a.until('adv_state',s=>s.profiles.some(p=>p.team==='blue'&&p.pet==='wolf'));
 a.send({type:'block',x:20,y:4,z:20,id:0});
 await a.until('block',m=>m.x===20&&m.y===4&&m.z===20&&m.id===0);
 const mined=await a.until('adv_progress',m=>m.coins===26);
 assert.equal(mined.xp,4);
 assert.equal(mined.inv[3],6);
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
 const restored=await b.until('adv_progress');
 assert.equal(restored.coins,26);
 assert.equal(restored.xp,4);
 assert.equal(restored.inv[3],6);
 console.log('PASS world, authoritative economy and returning profile restored from PostgreSQL');

 // The browser may not choose or overwrite its own economy numbers.
 b.send({type:'adv_balance_set',coins:999999,xp:999999,inv:{4:9999}});
 b.send({type:'adv_progress_request'});
 const secure=await b.until('adv_progress');
 assert.equal(secure.coins,26);
 assert.equal(secure.xp,4);
 assert.equal(secure.inv[4],7);
 console.log('PASS forged balance message cannot mint coins, XP or materials');

 // Insufficient inventory cannot place a block, nor can a repeated mine create rewards.
 b.send({type:'block',x:20,y:4,z:24,id:9});
 await b.until('block_reject',m=>m.x===20&&m.z===24&&m.id===0);
 b.send({type:'block',x:20,y:4,z:20,id:0});
 b.send({type:'adv_progress_request'});
 const unchanged=await b.until('adv_progress');
 assert.equal(unchanged.coins,26);
 assert.equal(unchanged.inv[3],6);
 console.log('PASS no item creation through rejected placement or duplicate mining');

 // Online crafting is validated by the server, not by client balances.
 b.send({type:'adv_craft',recipe:'planks'});
 const crafted=await b.until('adv_progress',m=>m.inv[8]===4);
 assert.equal(crafted.inv[4],5);
 assert.equal(crafted.coins,27);
 assert.equal(crafted.xp,8);
 console.log('PASS online crafting deducts materials and grants server-verified XP');

 c=await Client.connect();
 c.send({type:'join',nick:'OtherPlayer',code:welcome.code,guestToken:otherToken});
 await c.until('welcome');
 const isolated=await c.until('adv_state',s=>s.profiles.length===2);
 assert.equal(isolated.profiles.find(p=>p.nick==='OtherPlayer').team,'none');
 const isolatedProgress=await c.until('adv_progress');
 assert.equal(isolatedProgress.coins,25);
 assert.equal(isolatedProgress.xp,0);
 assert.equal(isolatedProgress.inv[4],7);
 console.log('PASS unrelated browser does not inherit another guest profile');

 // Owner builds a block; visitor cannot break it and cannot mint rewards.
 b.send({type:'block',x:21,y:4,z:20,id:8});
 await b.until('block',m=>m.x===21&&m.z===20&&m.id===8);
 const placedOnce=await b.until('adv_progress',m=>m.inv[8]===3);
 assert.equal(placedOnce.coins,28);
 assert.equal(placedOnce.xp,11);
 c.send({type:'block',x:21,y:4,z:20,id:0});
 await c.until('block_reject',m=>m.x===21&&m.z===20&&m.id===8);
 const protectedNotice=await c.until('notice',m=>m.message.includes('należy'));
 assert.ok(protectedNotice.message);
 console.log('PASS visitor cannot demolish another player\'s build');
 await delay(400);
 await stop();

 // A new server process must still enforce the protected block and marks.
 await start();
 d=await Client.connect();
 d.send({type:'join',nick:'DBBuilder',code:welcome.code,guestToken:token});
 const third=await d.until('welcome');
 assert.equal(Buffer.from(third.world,'base64')[(21*19+4)*40+20],8);
 await d.until('adv_state');
 const thirdProgress=await d.until('adv_progress');
 assert.equal(thirdProgress.coins,28);
 assert.equal(thirdProgress.xp,11);
 assert.equal(thirdProgress.inv[8],3);
 e=await Client.connect();
 e.send({type:'join',nick:'Intruder',code:welcome.code,guestToken:otherToken});
 await e.until('welcome');
 await e.until('adv_state');
 await e.until('adv_progress');
 e.send({type:'block',x:21,y:4,z:20,id:0});
 await e.until('block_reject',m=>m.x===21&&m.id===8);
 console.log('PASS protection of player-built blocks survives PostgreSQL restart');

 // Returning the own block returns one material but grants zero coins/XP.
 d.send({type:'block',x:21,y:4,z:20,id:0});
 await d.until('block',m=>m.x===21&&m.id===0);
 const refund=await d.until('adv_progress',m=>m.inv[8]===4);
 assert.equal(refund.coins,28);
 assert.equal(refund.xp,11);
 d.send({type:'block',x:21,y:4,z:20,id:8});
 await d.until('block',m=>m.x===21&&m.id===8);
 const repeat=await d.until('adv_progress',m=>m.inv[8]===3);
 assert.equal(repeat.coins,28,'Rebuilding identical cell must not mint coins');
 assert.equal(repeat.xp,11,'Rebuilding identical cell must not mint XP');
 d.send({type:'block',x:21,y:4,z:20,id:0});
 await d.until('block',m=>m.x===21&&m.id===0);
 const recycled=await d.until('adv_progress',m=>m.inv[8]===4);
 assert.equal(recycled.coins,28);
 assert.equal(recycled.xp,11);
 console.log('PASS place-mine-place cycle grants no extra coins or XP');

 console.log('BLOKORIA PostgreSQL persistence and anti-farm test: all passed');
}finally{
 a?.close();b?.close();c?.close();d?.close();e?.close();
 if(child)await stop();
}
