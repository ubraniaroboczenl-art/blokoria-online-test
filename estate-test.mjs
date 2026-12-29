// Optional local-storage adapter recovery test; no public Render or paid DB required.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
const PORT=19192;
const dir=mkdtempSync(join(tmpdir(),'blokoria-rooms-'));
const endpoint='ws://127.0.0.1:'+PORT+'/ws';
const base='http://127.0.0.1:'+PORT+'/health';
const guestToken='ab'.repeat(32);
let proc=null;
async function start(){
 proc=spawn(process.execPath,['server.js'],{
  cwd:new URL('./',import.meta.url),
  env:{...process.env,BLOKORIA_DATABASE_URL:"",DATABASE_URL:"",PORT:String(PORT),BLOKORIA_DATA_DIR:dir},stdio:'ignore'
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
import e from './estate.js';
import p from './plot-claims.js';
import generator from './world-generator.js';const {createWorld}=generator;
import {freshProgress} from './online-economy.js';
const html=readFileSync('index.html','utf8');
for(const file of ['estate.js','lab92/store.js','lab92/store.css'])assert.ok(html.includes(readFileSync(file,'utf8').split("if(typeof module")[0]));
for(const id of e.grid)assert.equal(e.allowed(id),!p.reserved(id));
const quote={type:'estate_buy',confirm:true,item:'land',count:1,vertical:false,root:'0:0',price:10,balance:25};
const room={plots:{},world:createWorld(),blockMarks:new Map(),members:new Set()};
const user={guestKey:'a'.repeat(64),state:{x:20,z:20},room,nick:'Builder'},peer={...user,guestKey:'b'.repeat(64)};
const wallet=freshProgress(),buy=fields=>p.purchase(room,user,wallet,{...quote,...fields},Date.now());
for(const [field,value] of Object.entries({root:'3:3',count:4,vertical:1,price:1,confirm:false,balance:30}))assert.ok(buy({[field]:value}).error);
assert.equal(buy({price:50,count:3}).error,'funds');
assert.equal(wallet.coins,25);
wallet.coins=250;
assert.ok(!buy({vertical:true,count:3,price:50,balance:250}).error);
assert.equal(wallet.coins,200);
assert.ok(p.grant(room,user,'0:1',peer).ok);
room.plots=p.decode(p.encode(room));
assert.equal(p.canEdit(room,'0:2',peer),true);
assert.ok(p.revoke(room,user,'0:0',room.plots['0:0'].grants[0].id).ok);
assert.equal(p.canEdit(room,'0:2',peer),false);
assert.ok(!buy({root:'3:0',count:2,price:28,balance:200}).error);
assert.equal(buy({root:'2:0',balance:172}).error,'limit');
assert.ok(p.release(room,user,'0:1').ok);
assert.deepEqual(Object.keys(room.plots),['3:0','4:0']);
room.blockMarks.set(e.index(1,1,1),peer.guestKey);
assert.equal(buy({balance:172}).error,'busy');
const original=createWorld();
for(const id of e.grid.filter(e.allowed))for(const model of [1,2,3]){
 const plan=e.plan(original,[id],model);
 if(!plan)continue;
 for(const [x,y,z] of plan.blocks){
  assert.equal(p.idAt(x,z),id);
  assert.equal(original[e.index(x,y,z)],0);
 }
}
console.log('PASS price, ownership, permissions, limits, terrain preservation, shared rules');
let a,b,c;
try{
 await start();a=await Client.connect();b=await Client.connect();
 const tokens=[guestToken,'cd'.repeat(32)];
 a.send({type:'create',guestToken,nick:'Aster'});
 const {code}=await a.until('welcome');
 b.send({type:'join',code,guestToken:tokens[1],nick:'Comet'});
 await b.until('welcome');
 for(const client of [a,b])await client.until('adv_progress');
 a.send(quote);b.send(quote);
 const replies=await Promise.all([a.until('estate_result'),b.until('estate_result')]);
 assert.deepEqual(replies.map(r=>r.error).sort(),['busy',null]);
 const win=replies.findIndex(r=>!r.error),[owner,visitor]=win?[b,a]:[a,b];
 assert.equal((await owner.until('adv_progress')).coins,15);
 assert.equal((await visitor.until('adv_progress')).coins,25);
 const plan=e.plan(original,['0:0'],1);
 const house={...quote,item:'house',price:15,balance:15,model:1,site:plan.house};
 visitor.send({...house,balance:25});
 assert.equal((await visitor.until('estate_result')).error,'busy');
 owner.send(house);
 assert.equal((await owner.until('estate_result')).error,null);
 assert.equal((await owner.until('adv_progress')).coins,0);
 const proof=await visitor.until('plot_state',m=>m.plots[0]?.house);
 assert.equal(proof.plots[0].mine,false);
 assert.equal(proof.plots[0].allowed,visitor===a); // Room host retains existing edit rights.
 assert.deepEqual(proof.plots[0].house,plan.house);
 owner.send(house);assert.equal((await owner.until('estate_result')).error,'busy');
 await stop();await start();c=await Client.connect();
 c.send({type:'join',code,guestToken:tokens[win],nick:'Owner'});
 const world=Buffer.from((await c.until('welcome')).world,'base64');
 for(const [x,y,z,id] of plan.blocks)assert.equal(world[e.index(x,y,z)],id);
 assert.equal((await c.until('adv_progress')).coins,0);
 assert.equal((await c.until('plot_state')).plots[0].mine,true);
 c.send({type:'estate_visit',root:'0:0'});
 const dest=await c.until('teleported');
 assert.equal(dest.y,plan.house.y+1+1.62);
 console.log('PASS contested purchase, peer visibility, duplicate purchase, ownership, coins and house after restart');
}finally{
 a?.close();b?.close();c?.close();await stop();rmSync(dir,{recursive:true,force:true})
}
