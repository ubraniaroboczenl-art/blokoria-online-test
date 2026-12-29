// A real WebSocket room, without a public endpoint. Run with an isolated
// temporary directory or a new random database in the local test cluster.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:net';
import {setTimeout as wait} from 'node:timers/promises';
import pg from 'pg';
import {WebSocket} from 'ws';
const dir=await mkdtemp(join(tmpdir(),'heart-test-'));
const env={...process.env,BLOKORIA_DATA_DIR:dir,BLOKORIA_DATABASE_URL:'',BLOKORIA_REGISTRY_URL:''};
const testURL=process.env.BLOKORIA_TEST_POSTGRES_URL;
const name='heart_'+randomBytes(8).toString('hex');
let server,db,created;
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
 send({type:code?'join':'create',code,nick:'Tester',guestToken,heart,mane,battleReceipt:mane,trial:!!resume,resumeTag:resume?.tag});
 async function get(type,test=()=>true){
  const matches=m=>m.type===type&&test(m);
  await until(()=>all.some(matches));
  return all.find(matches);
 }
 const welcome=await get('welcome');
 return {send,get,all,code:welcome.code,guestToken,tag:welcome.resumeTag,ws,welcome};
}
try{
 if(testURL){
  const url=new URL(testURL);
  assert(['postgres:','postgresql:'].includes(url.protocol)&&['127.0.0.1','localhost'].includes(url.hostname)&&!url.search);
  db=new pg.Client({connectionString:url.href});
  await db.connect();
  await db.query('CREATE DATABASE '+name);created=true;
  url.pathname='/'+name;env.BLOKORIA_DATABASE_URL=url.href;
 }
 await start();
 async function soloTest(){
  async function reconnect(p){
   const closed=once(p.ws,'close');
   p.ws.terminate();await closed;await wait(250);
   const q=await player(p.code,true,true,p);
   assert.equal(q.welcome.continued,true);
   return q;
  }
  let p=await player(undefined,true,true,{});
  p.send({type:'trial_ping',id:10});
  assert.equal((await p.get('trial_pong')).id,10);
  p.send({type:'heart_start'});
  for(let i=0;i<9;i++){
   const live=h=>h.phase==='playing'&&h.light===i;
   let h=await p.get('heart_state',live);
   if(i===3){
    const stale=h;
    p=await reconnect(p);
    h=await p.get('heart_state',live);
    assert.notEqual(stale.beat,h.beat);
    await wait(h.wait+60);
    p.send({type:'heart_hit',beat:stale.beat,rune:h.rune});
    await wait(100);
    assert(!p.all.some(m=>m.type==='heart_state'&&m.light>i));
   }else await wait(h.wait+60);
   if(i===6)assert.equal(h.duration,4000);
   p.send({type:'heart_hit',beat:h.beat,rune:h.rune});
  }
  await p.get('heart_state',m=>m.phase==='won');
  const enter=async()=>{p.send({type:'adv_portal',where:'dolina'});await p.get('teleported')};
  const lion=m=>m.monsters.find(e=>e.kind==='mane');
  const status=async test=>lion(await p.get('adv_state',m=>lion(m)&&test(lion(m))));
  await enter();
  for(let i=0;i<3;i++){
   if(i)await wait(720);
   p.send({type:'adv_mob_attack',id:'mane'});await status(e=>e.hp===8-i);
  }
  const old=await status(e=>e.roar);
  p=await reconnect(p);
  const resumed=await status(e=>e.roar);
  assert.notEqual(resumed.roar,old.roar);
  assert.equal(resumed.hp,6);
  await enter();
  p.send({type:'adv_mane_guard',roar:old.roar});
  await wait(120);
  assert(!p.all.some(m=>m.type==='adv_state'&&!lion(m)?.roar));
  p.send({type:'adv_mane_guard',roar:resumed.roar});
  await status(e=>!e.roar&&e.hp===6);
  console.log('PASS reconnect during Heart and roar, shield and stale actions');
 }
 async function teamTest(){
  const a=await player(),b=await player(a.code),legacy=await player(a.code,false),other=await player();
  const portal={type:'adv_portal',where:'dolina'};
  a.send(portal);
  await a.get('notice',m=>m.message.includes('Serce'));
  a.send({type:'heart_start'});
  for(let light=0;light<9;light++){
   const live=h=>h.phase==='playing'&&h.light===light;
   const h=await a.get('heart_state',live);
   assert.equal((await b.get('heart_state',live)).beat,h.beat);
   const input={type:'heart_hit',beat:h.beat,rune:h.rune};
   await wait(h.wait+65);
   const p=light%2?b:a;
   p.send(input);p.send(input);
  }
  for(const p of [a,b]){
   const h=await p.get('heart_state',m=>m.phase==='won');
   assert(h.unlocked);assert.equal(h.links,8);
  }
  assert(!legacy.all.some(m=>m.type==='heart_state'));
  assert.equal(other.all.filter(m=>m.type==='heart_state').length,1);
  assert.equal((await other.get('heart_state')).unlocked,false);
  const lion=m=>m.monsters.find(e=>e.kind==='mane');
  const fight=(p,test)=>p.get('adv_state',m=>lion(m)&&test(lion(m)));
  const strike={type:'adv_mob_attack',id:'mane'};
  const guard=roar=>({type:'adv_mane_guard',roar});
  for(const p of [a,b,legacy]){
   p.send(portal);await p.get('teleported',m=>m.portal==='dolina');
  }
  await fight(a,e=>e.hp===9);
  legacy.send(strike);
  const hit=async(p,hp)=>{
   p.send(strike);
   await fight(p,e=>e.hp===hp);
  };
  for(let i=0;i<9;i++){
   if(i>=2)await wait(700);
   await hit(i%2?a:b,8-i);
   if(i===2||i===5){
    const hp=8-i;
    const roar=lion(await fight(b,e=>e.hp===hp&&e.roar)).roar;
    assert.equal(lion(await fight(a,e=>e.hp===hp&&e.roar)).roar,roar);
    a.send(guard(roar));b.send(guard(roar));
    await fight(b,e=>e.hp===hp&&!e.roar);
   }
  }
  await fight(a,e=>e.crowned&&!e.hp);
  assert(!legacy.all.some(m=>m.type==='adv_state'&&lion(m)));
  assert(!other.all.some(m=>m.type==='adv_state'&&lion(m)));
  assert(!a.all.concat(b.all).some(m=>m.type==='adv_reward'));
  for(const p of [a,b]){
   assert.equal(p.all.filter(m=>m.crownCrystals===2).length,1);
   assert.equal(p.all.filter(m=>m.type==='adv_progress').at(-1).inv[6],2);
  }
  assert(!legacy.all.some(m=>m.crownCrystals));
  return {a,portal,lion,fight};
 }
 const [{a,portal,lion,fight}]=await Promise.all([teamTest(),soloTest()]);
 await stop();
 await start();
 const c=await player(a.code);
 const state=await c.get('heart_state');
 assert(state.unlocked);assert.equal(state.phase,'idle');
 c.send(portal);
 assert.equal((await c.get('teleported')).z,36.5);
 await fight(c,e=>e.crowned&&!e.hp&&!e.roar);
 const previous=await player(a.code,true,false);
 assert((await previous.get('heart_state')).unlocked);
 assert(!lion(await previous.get('adv_state')));
 console.log('PASS Mane, two shared shields, persistent crown, LAB 12 compatibility');
 console.log('PASS Heart room, alternating defense, legacy client, separate room, restored valley after restart',db?'PostgreSQL':'local files');
}finally{
 await stop();
 if(created)await db.query('DROP DATABASE '+name);
 if(db)await db.end();
 await rm(dir,{recursive:true,force:true});
}
