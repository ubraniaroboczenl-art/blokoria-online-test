// Real PostgreSQL restart recovery regression test, using ephemeral CI database.
// Set BLOKORIA_TEST_POSTGRES_URL to a disposable database; NEVER a real player DB.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import pg from 'pg';
import storage from './room-storage.js';
import terrain from './world-generator.js';
import economy from './online-economy.js';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
const DATABASE_URL=process.env.BLOKORIA_TEST_POSTGRES_URL;
if(!DATABASE_URL)throw Error('Missing disposable test database URL');
const PORT=19124,endpoint='ws://127.0.0.1:'+PORT+'/ws';
const token='9d'.repeat(32),otherToken='ef'.repeat(32),linkedToken='b7'.repeat(32),rejectToken='c8'.repeat(32);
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
// Two pre-upgrade rooms, one player, one light block left across both worlds.
// This test runs on a disposable DB, with no writes to real player rooms.
async function testSharedProgress(){
 const oldToken=randomBytes(32).toString('hex'),identity=storage.guestKey(oldToken);
 const db=new pg.Client({connectionString:DATABASE_URL});
 const codes=[0,1].map(()=>randomBytes(3).toString('hex').toUpperCase());
 const peers=[],legacy={};
 await db.connect();
 async function join(code){
  const peer=await Client.connect();
  peers.push(peer);
  peer.send({type:'join',code,nick:'Traveler',guestToken:oldToken});
  const welcome=await peer.until('welcome');
  assert.equal(welcome.sharedProgress,true);
  return {peer,world:Buffer.from(welcome.world,'base64'),progress:await peer.until('adv_progress')};
 }
 try{
  for(const [i,code] of codes.entries()){
   const p=economy.freshProgress();
   for(let n=0;n<8;n++)economy.mined({progress:p},1);
   p.stats.placed=i?1:4;
   p.inv[9]=i;
   p.inv[4]=i?1:0;
   legacy[code]=p;
   await db.query(`INSERT INTO blokoria_room_saves(code,world,guest_profiles,created_at,updated_at)
    VALUES($1,$2,$3,$4,$4)`,[code,terrain.createWorld(),{[identity]:{progress:p}},Date.now()]);
  }
  const both=await Promise.all(codes.map(join));
  const merged=both[0].progress;
  assert.deepEqual(both[1].progress,merged);
  assert.equal(merged.coins,71); // 25 once + 16 mined + 30 first quest once
  assert.equal(merged.xp,84);
  assert.equal(merged.stats.mined,16);
  assert.equal(merged.stats.placed,5);
  assert.equal(merged.questStep,1);
  assert.equal(merged.inv[2],24);
  assert.equal(merged.inv[4],1);
  assert.equal(merged.inv[9],1);
  // Progressive XP: 84 XP is still level 1; saved XP remains untouched.
  assert.equal(merged.level,1);
  console.log('PASS two legacy rooms imported once, starter pack and mission reward counted once');
  for(const {peer} of both)peer.send({type:'block',x:21,y:4,z:20,id:9});
  const outcomes=await Promise.all(both.map(async({peer})=>{
   const progress=await peer.until('adv_progress',p=>p.inv[9]===0);
   assert.equal(progress.xp,107);
   assert.equal(progress.level,2,'100 total XP unlocks level 2 without rewriting shared XP');
   assert.equal(progress.coins,102);
   assert.equal(progress.questStep,2);
   assert.equal(progress.stats.placed,6);
   // Ordered response barrier for each socket.
   peer.send({type:'adv_progress_request'});
   assert.deepEqual(await peer.until('adv_progress'),progress);
   const actions=peer.queue.filter(m=>m.type==='block'||m.type==='block_reject');
   assert.equal(actions.length,1);
   return actions[0].type;
  }));
  assert.deepEqual([...outcomes].sort(),['block','block_reject']);
  await stop(); // force a flush, including pending and in-flight writes
  const {rows}=await db.query('SELECT progress,legacy FROM blokoria_player_progress WHERE principal_key=$1',[identity]);
  assert.equal(rows.length,1);
  assert.deepEqual(rows[0].legacy,legacy);
  assert.equal(rows[0].progress.inv[9],0);
  await start();
  const after=await Promise.all(codes.map(join));
  for(const [i,{world,progress}] of after.entries()){
   assert.equal(world[terrain.index(21,4,20)],outcomes[i]==='block'?9:0);
   assert.equal(progress.inv[9],0);
   assert.equal(progress.coins,102);
   assert.equal(progress.questStep,2);
   assert.equal(progress.xp,107);
  }
  console.log('PASS concurrent last-item spend, live mission updates, separate worlds and no reimport on restart');

  // Building in the second room still uses a material, but earns no second bonus.
  const builder=after[outcomes.indexOf('block_reject')].peer;
  for(const id of [4,0]){
   builder.send({type:'block',x:21,y:4,z:20,id});
   await builder.until('block',m=>m.x===21&&m.id===id);
   for(const {peer,progress} of after){
    const expected=structuredClone(progress);
    if(id){
     expected.inv[4]--;
     // Both open recipes must quote the same remaining wood as the inventory.
     expected.gear.next.blade.stock[4]--;
     expected.gear.next.armor.stock[4]--;
    }
    assert.deepEqual(await peer.until('adv_progress'),expected);
   }
  }
  console.log('PASS same cell in another room after restart costs one material and refunds once without bonus');

  const chest={type:'block',x:23,y:4,z:23,id:0};
  const move={type:'player',x:22.5,y:5.62,z:22.5,yaw:0};
  builder.send(chest);
  await builder.until('block_reject',m=>m.x===23&&m.id===10);
  await delay(300); // allow a normal walk from spawn to the chest
  for(const {peer} of after){peer.send(move);peer.send(chest)}
  const opened=await Promise.all(after.map(async({peer,progress})=>{
   const won=await peer.until('adv_progress');
   assert.equal(won.coins,progress.coins+35);
   assert.equal(won.xp,progress.xp+18);
   assert.equal(won.inv[6],progress.inv[6]+2);
   assert.equal(won.stats.treasures,1);
   assert.ok(!('rewards' in won));
   peer.send({type:'adv_progress_request'});
   assert.deepEqual(await peer.until('adv_progress'),won);
   const actions=peer.queue.filter(m=>m.x===23&&['block','block_reject'].includes(m.type));
   assert.equal(actions.length,1);
   return actions[0].type;
  }));
  assert.deepEqual([...opened].sort(),['block','block_reject']);
  const visitor=await Client.connect();
  peers.push(visitor);
  visitor.send({type:'join',nick:'Guest',code:codes[opened.indexOf('block_reject')],guestToken:randomBytes(32).toString('hex')});
  const leftover=Buffer.from((await visitor.until('welcome')).world,'base64');
  assert.equal(leftover[terrain.index(23,4,23)],10);
  await visitor.until('adv_progress');
  await delay(300);
  visitor.send(move);
  visitor.send(chest);
  assert.equal((await visitor.until('adv_progress')).coins,60);
  console.log('PASS simultaneous chest requests pay once, a distant request cannot consume the prize and another player can open the leftover chest');
 }finally{
  for(const peer of peers)peer.close();
  await db.end();
 }
}
// Two characters work in one room, one disconnects, a third finishes the hunt.
// A fourth character watches. A second room uses the same shared character.
async function testMission(){
 const keys=Array.from({length:4},()=>randomBytes(32).toString('hex'));
 const peers=[];
 async function connect(i,code,receipts=false){
  const peer=await Client.connect();
  peers.push(peer);
  peer.send({type:code?'join':'create',nick:'Guard'+i,guestToken:keys[i],code,journey:receipts,guardianReceipt:receipts});
  const welcome=await peer.until('welcome');
  const progress=await peer.until('adv_progress'),state=await peer.until('mission_state');
  assert.ok(!JSON.stringify(state).includes(storage.guestKey(keys[i])));
  return {peer,code:welcome.code,progress,state};
 }
 try{
  const a=await connect(0),b=await connect(1,a.code);
  await a.peer.until('mission_state',s=>s.players===2);
  a.peer.send({type:'mission_state',complete:true,paidNow:true,guardiansClaimed:true});
  a.peer.send({type:'mission_claim',coins:5000});
  a.peer.send({type:'adv_progress_request'});
  assert.deepEqual(await a.peer.until('adv_progress'),a.progress);
  for(let x=18;x<22;x++)for(let z=18;z<20;z++)a.peer.send({type:'block',x,y:3,z,id:0});
  const mined=await a.peer.until('adv_progress',p=>p.stats.mined===8);
  const observed=await b.peer.until('mission_state',s=>s.mined===8);
  assert.equal(observed.helped,false);
  for(let x=18;x<21;x++)for(let z=21;z<23;z++)b.peer.send({type:'block',x,y:4,z,id:4});
  const built=await b.peer.until('adv_progress',p=>p.stats.placed===6);
  const partial=await a.peer.until('mission_state',s=>s.placed===6);
  assert.ok(partial.helped&&partial.helpers===2&&!partial.complete);
  await stop();
  await start();
  const builder=await connect(1,a.code),hunter=await connect(2,a.code),watcher=await connect(3,a.code);
  assert.deepEqual(builder.progress,built);
  assert.ok(builder.state.helped&&builder.state.mined===8&&builder.state.placed===6);
  assert.equal(hunter.state.helped,false);
  hunter.peer.send({type:'adv_portal',where:'las'});
  await hunter.peer.until('teleported');
  await delay(450);
  hunter.peer.send({type:'player',x:10.5,y:4.62,z:15.5,yaw:3.14});
  for(let i=0;i<3;i++){
   if(i)await delay(750);
   hunter.peer.send({type:'adv_mob_attack',id:'mob0'});
   await hunter.peer.until('adv_event',m=>m.kind==='hit');
  }
  for(const [member,amount] of [[hunter,37],[builder,built.coins]]){
   const win=await member.peer.until('mission_state',s=>s.complete);
   assert.ok(win.paidNow&&win.helped&&win.helpers===3);
   const wallet=await member.peer.until('adv_progress',p=>p.guardiansClaimed);
   assert.equal(wallet.coins,amount+40);
   assert.equal(wallet.xp,(member===hunter?9:built.xp)+25);
  }
  const watched=await watcher.peer.until('mission_state',s=>s.complete);
  assert.ok(!watched.paidNow&&!watched.helped);
  watcher.peer.send({type:'adv_progress_request'});
  assert.deepEqual(await watcher.peer.until('adv_progress'),watcher.progress);
  await stop();
  await start();
  // A genuinely linked device watches the wallet in a different room.
  const source=await connect(0);
  source.peer.send({type:'link_issue'});
  const pairing=await source.peer.until('link_code');
  const linked=await Client.connect(),token=randomBytes(32).toString('hex');
  peers.push(linked);
  linked.send({type:'link_redeem',code:pairing.code,guestToken:token});
  await linked.until('link_redeemed');
  linked.send({type:'create',guestToken:token,nick:'Other',journey:true,guardianReceipt:true});
  await linked.until('welcome');
  const elsewhere={peer:linked,progress:await linked.until('adv_progress')};
  assert.deepEqual(elsewhere.progress,mined);
  const late=await connect(0,a.code,true);
  assert.ok(late.state.complete&&late.state.paidNow&&late.state.helped);
  assert.equal(late.progress.coins,mined.coins+40);
  assert.equal(late.progress.xp,mined.xp+25);
  const {guardianBonus,guardianId,activity,...shared}=late.progress;
  assert.ok(guardianId&&activity==='sync');
  assert.deepEqual(guardianBonus,{coins:40,xp:25});
  assert.deepEqual(await elsewhere.peer.until('adv_progress'),shared);
  assert.deepEqual(await source.peer.until('adv_progress'),shared);
  await stop();
  await start();
  const replay=await connect(0,a.code);
  assert.ok(replay.state.complete&&!replay.state.paidNow);
  assert.deepEqual(replay.progress,shared);
  console.log('PASS Guardians mission survives three restarts, grants once to each active player, syncs late reward across rooms and excludes spectators');
 }finally{
  for(const p of peers)p.close();
 }
}
async function testHealing(){
 const db=new pg.Client({connectionString:DATABASE_URL});
 const guestToken=randomBytes(32).toString('hex'),identity=storage.guestKey(guestToken);
 const codes=['FD721A','FD721B'],peers=[];
 async function enter(code){
  const peer=await Client.connect();
  peers.push(peer);
  peer.send({type:'join',nick:'Camp',code,guestToken});
  const welcome=await peer.until('welcome');
  const progress=await peer.until('adv_progress');
  peer.send({type:'potion_preview'});
  const {quote}=await peer.until('potion_offer');
  return {peer,progress,quote,id:welcome.id};
 }
 await db.connect();
 try{
  const p=economy.freshProgress();
  p.coins=40;
  p.expedition={day:Math.floor(Date.now()/86400000),packs:0,left:0,loot:24};
  await db.query('INSERT INTO blokoria_player_progress(principal_key,progress) VALUES ($1,$2)',[identity,p]);
  for(const code of codes){
   await db.query('INSERT INTO blokoria_room_saves(code,world,guest_profiles,created_at,updated_at) VALUES($1,$2,$3,$4,$4)',
     [code,terrain.createWorld(),{[identity]:{hp:1,mobWounds:3,progress:p}},Date.now()]);
  }
  const both=await Promise.all(codes.map(enter));
  for(const {quote,peer} of both){
   assert.equal(quote.price,16);
   peer.send({...quote,type:'potion_confirm'});
  }
  const results=await Promise.all(both.map(({peer})=>peer.until('potion_result')));
  assert.equal(results.filter(r=>r.ok).length,1);
  const winner=results.findIndex(r=>r.ok);
  for(const [i,{peer}] of both.entries()){
   const updated=await peer.until('adv_progress');
   assert.equal(updated.coins,24);
   assert.equal(updated.energy.loot,8);
   assert.equal(updated.energy.left,0);
   assert.equal(results[i].quote.hp,i===winner?3:1);
  }
  const {peer,id,quote}=both[winner];
  await peer.until('adv_state',s=>s.profiles.some(p=>p.id===id&&p.hp===3));
  peer.send({...quote,type:'potion_confirm'});
  const failed=await peer.until('potion_result');
  assert.equal(failed.ok,false);
  assert.equal(failed.quote.price,8);
  await stop();await start();
  const back=await enter(codes[winner]);
  assert.equal(back.progress.coins,24);
  assert.equal(back.quote.hp,3);
  assert.equal(back.quote.hearts,1);
  back.peer.send({...failed.quote,type:'potion_confirm'});
  assert.equal((await back.peer.until('potion_result')).ok,false);
  const other=await enter(codes[1-winner]);
  assert.equal(other.quote.hp,1);
  assert.equal(other.progress.coins,24);
  console.log('PASS camp healing deducted once across rooms, persisted wounds and shared balance, refused replay after restart');
 }finally{
  for(const peer of peers)peer.close();
  await db.end();
 }
}
async function testEquipment(){
 const guestToken=randomBytes(32).toString('hex'),identity=storage.guestKey(guestToken);
 const db=new pg.Client({connectionString:DATABASE_URL});
 const clients=[];
 async function join(code,resumeTag){
  const peer=await Client.connect();clients.push(peer);
  peer.send({type:code?'join':'create',code,guestToken,nick:'Smith',resumeTag});
  const welcome=await peer.until('welcome');
  assert.match(welcome.resumeTag,/^[0-9a-f]{64}$/);
  if(resumeTag)assert.equal(welcome.resumeTag,resumeTag);
  const progress=await peer.until('adv_progress');
  return {peer,code:welcome.code,progress,resumeTag:welcome.resumeTag};
 }
 await db.connect();
 try{
  const p=economy.freshProgress();
  p.coins=250;Object.assign(p.inv,{3:10,4:7,6:3,8:4});
  await db.query('INSERT INTO blokoria_player_progress(principal_key,progress) VALUES ($1,$2)',[identity,p]);
  const a=await join(),b=await join();
  assert.deepEqual(a.progress,b.progress);
  const blade={...a.progress.gear.next.blade,type:'gear_upgrade'};
  const stale={...a.progress.gear.next.armor,type:'gear_upgrade'};
  a.peer.send({...blade,price:0});
  assert.equal((await a.peer.until('gear_result')).ok,false);
  assert.deepEqual(await a.peer.until('adv_progress'),a.progress);
  for(const {peer} of [a,b])peer.send(blade);
  const results=await Promise.all([a,b].map(({peer})=>peer.until('gear_result')));
  assert.equal(results.filter(r=>r.ok).length,1);
  for(const {peer} of [a,b]){
   const next=await peer.until('adv_progress',m=>m.gear.blade===1);
   assert.equal(next.coins,210);
   assert.equal(next.inv[3],7);
   assert.equal(next.inv[4],5);
  }
  b.peer.send(stale);
  assert.equal((await b.peer.until('gear_result')).ok,false);
  const updated=await b.peer.until('adv_progress');
  b.peer.send({...updated.gear.next.armor,type:'gear_upgrade'});
  assert.equal((await b.peer.until('gear_result')).ok,true);
  const both=await a.peer.until('adv_progress',m=>m.gear.armor===1);
  assert.equal(both.coins,165);
  assert.equal(both.inv[3],2);
  assert.equal(both.inv[4],3);
  a.peer.send({...both.gear.next.blade,type:'gear_upgrade'});
  assert.equal((await a.peer.until('gear_result')).ok,true);
  const last=await b.peer.until('adv_progress',m=>m.gear.blade===2);
  assert.equal(last.coins,45);
  assert.equal(last.inv[8],0);
  assert.equal(last.inv[6],0);
  await stop();await start();
  for(const room of [a,b]){
   const back=await join(room.code,room.resumeTag);
   assert.deepEqual(back.progress,last);
   back.peer.send(blade);
   assert.equal((await back.peer.until('gear_result')).ok,false);
   assert.deepEqual(await back.peer.until('adv_progress'),last);
  }
  console.log('PASS equipment concurrent purchase, stale resources, shared materials, levels and replay refusal after restart');
 }finally{
  for(const peer of clients)peer.close();
  await db.end();
 }
}
async function testEnergy(){
 const guestToken=randomBytes(32).toString('hex'),identity=storage.guestKey(guestToken);
 const db=new pg.Client({connectionString:DATABASE_URL});
 const clients=[];
 async function join(code){
  const peer=await Client.connect();clients.push(peer);
  peer.send({type:code?'join':'create',code,guestToken,nick:'Energy'});
  const welcome=await peer.until('welcome');
  const progress=await peer.until('adv_progress');
  return {peer,code:welcome.code,progress};
 }
 await db.connect();
 try{
  const p=economy.freshProgress();
  p.coins=200;
  p.expedition={day:Math.floor(Date.now()/86400000),packs:0,left:0,loot:110};
  await db.query('INSERT INTO blokoria_player_progress(principal_key,progress) VALUES ($1,$2)',[identity,p]);
  const a=await join(),b=await join();
  assert.deepEqual(a.progress,b.progress);
  const offer={type:'energy_pack',price:80,amount:40,day:p.expedition.day,packs:0,balance:200,left:0};
  a.peer.send({...offer,price:0,amount:10000});
  assert.equal((await a.peer.until('energy_result')).ok,false);
  assert.deepEqual(await a.peer.until('adv_progress'),a.progress);
  const chest={type:'block',x:23,y:4,z:23,id:0};
  await delay(320);
  a.peer.send({type:'player',x:22.5,y:5.62,z:22.5,yaw:0});
  a.peer.send(chest);
  await a.peer.until('block_reject',m=>m.x===23&&m.id===10);
  for(const {peer} of [a,b])peer.send(offer);
  const results=await Promise.all([a,b].map(({peer})=>peer.until('energy_result')));
  assert.equal(results.filter(m=>m.ok).length,1);
  for(const {peer} of [a,b]){
   const updated=await peer.until('adv_progress',m=>m.energy.left===40);
   assert.equal(updated.coins,120);
   assert.equal(updated.energy.loot,30);
   assert.equal(updated.energy.risk,6);
  }
  a.peer.send(chest);
  const after=await a.peer.until('adv_progress',m=>m.stats.treasures===1);
  assert.equal(after.energy.left,35);
  assert.equal(after.coins,155);
  await stop();await start();
  const back=await join(a.code);
  assert.deepEqual(back.progress,after);
  back.peer.send(offer);
  assert.equal((await back.peer.until('energy_result')).ok,false);
  assert.deepEqual(await back.peer.until('adv_progress'),after);
  console.log('PASS energy charged once on concurrent devices, empty chest attempt preserved, replay and forged offer refused after restart');
 }finally{
  for(const c of clients)c.close();
  await db.end();
 }
}
let a,b,c,d,e,f,g,h,i,j;
try{
 await start();
 await testHealing();
 await testEnergy();
 await testEquipment();
 await testSharedProgress();
 await testMission();
 a=await Client.connect();
 const position=(20*19+3)*40+20;
 a.send({type:'create',nick:'DBBuilder',guestToken:token});
 const welcome=await a.until('welcome');
 const expected=Buffer.from(welcome.world,'base64');
 assert.equal(expected[position],1,'Spawn has grass before mining');
 expected[position]=0;
 assert.match(welcome.code,/^[A-F0-9]{6}$/);
 await a.until('adv_state',s=>s.profiles.length===1);
 const firstProgress=await a.until('adv_progress');
 assert.equal(firstProgress.coins,25);
 assert.equal(firstProgress.xp,0);
 assert.equal(firstProgress.inv[4],7);
 a.send({type:'adv_team',team:'blue'});
 a.send({type:'adv_pet',pet:'wolf'});
 await a.until('adv_state',s=>s.profiles.some(p=>p.team==='blue'&&p.pet==='wolf'));
 a.send({type:'block',x:20,y:3,z:20,id:0});
 await a.until('block',m=>m.x===20&&m.y===3&&m.z===20&&m.id===0);
 const mined=await a.until('adv_progress',m=>m.coins===26);
 assert.equal(mined.xp,4);
 assert.equal(mined.inv[2],9);
 await delay(400);
 await stop();
 console.log('PASS PostgreSQL room committed across graceful shutdown');

 await start();
 b=await Client.connect();
 b.send({type:'join',nick:'DBBuilder',code:welcome.code,guestToken:token});
 const back=await b.until('welcome');
 assert.equal(back.code,welcome.code);
 assert.equal(back.world,expected.toString('base64'),'All cells survive PostgreSQL restart');
 const state=await b.until('adv_state',s=>s.profiles.length===1&&s.profiles[0].team==='blue'&&s.profiles[0].pet==='wolf');
 assert.equal(state.profiles[0].stars,5);
 const restored=await b.until('adv_progress');
 assert.equal(restored.coins,26);
 assert.equal(restored.xp,4);
 assert.equal(restored.inv[2],9);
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
 b.send({type:'block',x:20,y:5,z:24,id:9});
 await b.until('block_reject',m=>m.x===20&&m.z===24&&m.id===0);
 b.send({type:'block',x:20,y:3,z:20,id:0});
 b.send({type:'adv_progress_request'});
 const unchanged=await b.until('adv_progress');
 assert.equal(unchanged.coins,26);
 assert.equal(unchanged.inv[2],9);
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
 const eWelcome=await e.until('welcome');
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

 // Plot 1:1 is accessible from the forest portal. Real guest hashes stay private.
 d.send({type:'adv_portal',where:'las'});
 await d.until('teleported',m=>m.x===9.5&&m.z===12.5);
 e.send({type:'adv_portal',where:'las'});
 await e.until('teleported',m=>m.x===9.5&&m.z===12.5);
 e.send({type:'block',x:10,y:4,z:12,id:3});
 await e.until('block',m=>m.x===10&&m.id===3);
 await e.until('adv_progress',m=>m.stats.placed===1);
 d.send({type:'plot_claim'});
 const claimRejected=await d.until('notice',m=>m.message.includes('cudzymi'));
 assert.match(claimRejected.message,/cudzymi/);
 console.log('PASS no taking plots with standing foreign constructions');

 // The original builder removes their block, then the owner can claim the area.
 e.send({type:'block',x:10,y:4,z:12,id:0});
 await e.until('block',m=>m.x===10&&m.id===0);
 await e.until('adv_progress',m=>m.inv[3]===5);
 d.send({type:'plot_claim'});
 const firstPlot=await d.until('plot_state',m=>m.plots.some(p=>p.id==='1:1'&&p.mine));
 assert.equal(firstPlot.plots.find(p=>p.id==='1:1').grants.length,0);
 assert.equal(JSON.stringify(firstPlot).includes(token),false,'No owner token in public state');
 e.send({type:'block',x:10,y:4,z:12,id:3});
 await e.until('block_reject',m=>m.x===10&&m.id===0);
 console.log('PASS claimed plot rejects unauthorized building');

 // Grant to exactly one currently connected guest, not an arbitrary supplied hash.
 e.send({type:'plot_grant',plot:'1:1',playerId:third.id});
 await e.until('notice',m=>m.message.includes('właścicielem'));
 d.send({type:'plot_grant',plot:'1:1',playerId:eWelcome.id});
 const granted=await d.until('plot_state',m=>m.plots.some(p=>p.id==='1:1'&&p.mine&&p.grants.length===1));
 const grantId=granted.plots.find(p=>p.id==='1:1').grants[0].id;
 const collaboratorState=await e.until('plot_state',m=>m.plots.some(p=>p.id==='1:1'&&p.allowed));
 assert.equal(JSON.stringify(collaboratorState).includes(otherToken),false);
 e.send({type:'block',x:10,y:4,z:12,id:3});
 await e.until('block',m=>m.x===10&&m.id===3);
 // Co-builders may edit each other's blocks within the granted plot.
 d.send({type:'block',x:10,y:4,z:12,id:0});
 await d.until('block',m=>m.x===10&&m.id===0);
 d.send({type:'block',x:11,y:4,z:12,id:4});
 await d.until('block',m=>m.x===11&&m.id===4);
 e.send({type:'block',x:11,y:4,z:12,id:0});
 await e.until('block',m=>m.x===11&&m.id===0);
 d.send({type:'block',x:11,y:4,z:12,id:4});
 await d.until('block',m=>m.x===11&&m.id===4);
 console.log('PASS authorized collaborators can build and edit shared land');

 d.send({type:'plot_revoke',plot:'1:1',grantId});
 await d.until('plot_state',m=>m.plots.some(p=>p.id==='1:1'&&p.mine&&p.grants.length===0));
 await e.until('plot_state',m=>m.plots.some(p=>p.id==='1:1'&&!p.allowed));
 e.send({type:'block',x:11,y:4,z:12,id:0});
 await e.until('block_reject',m=>m.x===11&&m.id===4);
 console.log('PASS owner can revoke collaborator immediately');

 await delay(450);
 await stop();
 await start();
 f=await Client.connect();
 f.send({type:'join',nick:'OwnerAgain',code:welcome.code,guestToken:token});
 const fWelcome=await f.until('welcome');
 assert.equal(Buffer.from(fWelcome.world,'base64')[(11*19+4)*40+12],4);
 const restoredPlot=await f.until('plot_state',m=>m.plots.some(p=>p.id==='1:1'&&p.mine));
 assert.equal(restoredPlot.plots.find(p=>p.id==='1:1').grants.length,0);
 g=await Client.connect();
 g.send({type:'join',nick:'GuestAgain',code:welcome.code,guestToken:otherToken});
 await g.until('welcome');
 await g.until('plot_state',m=>m.plots.some(p=>p.id==='1:1'&&!p.allowed));
 g.send({type:'block',x:11,y:4,z:12,id:0});
 await g.until('block_reject',m=>m.x===11&&m.id===4);
 g.send({type:'plot_release',plot:'1:1'});
 await g.until('notice',m=>m.message.includes('właścicielem'));
 f.send({type:'plot_release',plot:'1:1'});
 await f.until('plot_state',m=>!m.plots.some(p=>p.id==='1:1'));
 console.log('PASS land rights and collaborator revocation survive PostgreSQL restart');

 // Link an existing avatar to an unused browser, with one-time 80-bit code.
 f.send({type:'adv_portal',where:'las'});
 await f.until('teleported',m=>m.x===9.5&&m.z===12.5);
 f.send({type:'plot_claim'});
 await f.until('plot_state',m=>m.plots.some(p=>p.id==='1:1'&&p.mine));
 f.send({type:'adv_progress_request'});
 const originalEconomy=await f.until('adv_progress');
 f.send({type:'link_issue'});
 const pairing=await f.until('link_code');
 assert.match(pairing.code,/^[A-F0-9]{4}(?:-[A-F0-9]{4}){4}$/);
 assert.ok(pairing.expiresAt>Date.now());
 h=await Client.connect();
 h.send({type:'link_redeem',code:'0000-0000-0000-0000-0000',guestToken:linkedToken});
 assert.equal((await h.until('link_failed')).reason,'expired');
 h.send({type:'link_redeem',code:pairing.code,guestToken:linkedToken});
 await h.until('link_redeemed');
 i=await Client.connect();
 i.send({type:'link_redeem',code:pairing.code,guestToken:rejectToken});
 assert.equal((await i.until('link_failed')).reason,'expired','A used code cannot pair another device');
 // Same principal may not play twice in one room concurrently.
 h.send({type:'join',nick:'LinkedBrowser',code:welcome.code,guestToken:linkedToken});
 await h.until('error',m=>m.message.includes('już zalogowana'));
 f.close();
 await delay(250);
 h.send({type:'join',nick:'LinkedBrowser',code:welcome.code,guestToken:linkedToken});
 await h.until('welcome');
 await h.until('plot_state',m=>m.plots.some(p=>p.id==='1:1'&&p.mine));
 const movedEconomy=await h.until('adv_progress');
 assert.equal(movedEconomy.coins,originalEconomy.coins);
 assert.equal(movedEconomy.xp,originalEconomy.xp);
 assert.deepEqual(movedEconomy.inv,originalEconomy.inv);
 console.log('PASS one-use device pairing recovers avatar, resources and plot rights');

 await delay(400);
 await stop();
 await start();
 j=await Client.connect();
 j.send({type:'join',nick:'LinkedAfterRestart',code:welcome.code,guestToken:linkedToken});
 await j.until('welcome');
 await j.until('plot_state',m=>m.plots.some(p=>p.id==='1:1'&&p.mine));
 const afterRestart=await j.until('adv_progress');
 assert.equal(afterRestart.coins,originalEconomy.coins);
 assert.equal(afterRestart.xp,originalEconomy.xp);
 assert.deepEqual(afterRestart.inv,originalEconomy.inv);
 console.log('PASS linked device identity persists across PostgreSQL restart');

 // Prepare twice. Activation requires confirmation, replacement invalidates the first key.
 async function prepare(peer){
  peer.send({type:'recovery_prepare'});
  const {code}=await peer.until('recovery_key');
  assert.match(code,/^[A-F0-9]{4}(-[A-F0-9]{4}){7}$/);
  return code;
 }
 async function activate(peer,code){
  peer.send({type:'recovery_activate',code});
  await peer.until('recovery_active');
 }
 await prepare(j);
 j.send({type:'recovery_activate',code:'not confirmed'});
 await j.until('recovery_failed');
 await delay(3100);
 const oldKey=await prepare(j);
 await activate(j,oldKey);
 await delay(3100);
 const key=await prepare(j);
 await activate(j,key);
 await stop();
 await start();
 // An old linked device is still playing and has a pending pairing invitation.
 j=await Client.connect();
 j.send({type:'join',nick:'OldDevice',code:welcome.code,guestToken:linkedToken});
 const oldSession=await j.until('welcome');
 j.send({type:'link_issue'});
 const pending=await j.until('link_code');
 const extra=[];
 async function connectExtra(){
  const peer=await Client.connect();
  extra.push(peer);
  return peer;
 }
 try{
  // The same person has a separate world open on the original phone.
  const secondRoom=await connectExtra();
  secondRoom.send({type:'create',nick:'OriginalPhone',guestToken:token});
  const otherRoom=await secondRoom.until('welcome');
  assert.deepEqual(await secondRoom.until('adv_progress'),originalEconomy);
  assert.deepEqual(await j.until('adv_progress'),originalEconomy);
  secondRoom.send({type:'block',x:20,y:3,z:20,id:0});
  assert.deepEqual(await secondRoom.until('adv_progress'),originalEconomy);
  assert.deepEqual(await j.until('adv_progress'),originalEconomy);
  await secondRoom.until('block',m=>m.x===20&&m.id===0);
  console.log('PASS same natural block on a linked device in a different room gives no duplicate material, mission, XP or coins');
  secondRoom.send({type:'block',x:19,y:3,z:20,id:0});
  const sharedAfterMine=await secondRoom.until('adv_progress');
  assert.equal(sharedAfterMine.stats.mined,originalEconomy.stats.mined+1);
  assert.deepEqual(await j.until('adv_progress'),sharedAfterMine);
  console.log('PASS original phone and linked device in different rooms see the same resources');
  secondRoom.send({type:'adv_team',team:'red'});
  await secondRoom.until('adv_state',s=>s.profiles.some(p=>p.team==='red'));
  const freshToken='31'.repeat(32), secondToken='32'.repeat(32);
  const x=await connectExtra(),y=await connectExtra();
  function redeem(peer,code,guestToken){peer.send({type:'recovery_redeem',code,guestToken})}
  redeem(x,oldKey,freshToken);
  assert.equal((await x.until('recovery_failed')).reason,'invalid');
  redeem(x,key,otherToken);
  assert.equal((await x.until('recovery_failed')).reason,'already-played');
  console.log('PASS replacement and refusal to overwrite another avatar without consuming key');
  const disconnected=Promise.all([j,secondRoom].map(client=>
   new Promise(resolve=>client.ws.addEventListener('close',ev=>resolve(ev.code),{once:true}))));
  // Competing recoveries from two unused browsers must bind exactly one.
  async function race(peer,t){
   redeem(peer,key.toLowerCase().replaceAll('-',' '),t);
   for(let n=0;n<100;n++){
    const answer=peer.queue.find(m=>m.type==='recovery_redeemed'||m.type==='recovery_failed');
    if(answer)return {answer,t,peer};
    await delay(25);
   }
   throw Error('Recovery did not answer');
  }
  const results=await Promise.all([race(x,freshToken),race(y,secondToken)]);
  const winners=results.filter(r=>r.answer.type==='recovery_redeemed');
  assert.equal(winners.length,1);
  assert.deepEqual(winners[0].answer,{type:'recovery_redeemed',room:welcome.code});
  assert.equal(results.find(r=>r!==winners[0]).answer.reason,'invalid');
  assert.deepEqual(await Promise.race([disconnected,delay(3000).then(()=>[])]),[4001,4001]);
  const recovered=winners[0].t;
  const probe=await connectExtra();
  probe.send({type:'link_redeem',code:pending.code,guestToken:rejectToken});
  assert.equal((await probe.until('link_failed')).reason,'expired');
  redeem(probe,key,rejectToken);
  assert.equal((await probe.until('recovery_failed')).reason,'invalid');
  console.log('PASS concurrent use, one-time key, forced disconnect and invalidated pairing');
  await stop();
  await start();
  const staleSession=await connectExtra();
  const refused=new Promise(resolve=>staleSession.ws.addEventListener('close',e=>resolve(e.code)));
  staleSession.send({type:'join',code:welcome.code,guestToken:linkedToken,resumeTag:oldSession.resumeTag});
  assert.equal(await Promise.race([refused,delay(3000).then(()=>0)]),4001);
  assert.ok(!staleSession.queue.some(m=>m.type==='welcome'));
  console.log('PASS reconnect after offline recovery cannot silently switch characters');
  async function joinAs(guestToken){
   const peer=await connectExtra();
   peer.send({type:'join',nick:'RecoveryTest',code:welcome.code,guestToken});
   await peer.until('welcome');
   return peer;
  }
  const returned=await connectExtra();
  returned.send({type:'join',nick:'Recovered',code:otherRoom.code,guestToken:recovered});
  await returned.until('welcome');
  await returned.until('adv_state',s=>s.profiles.some(p=>p.team==='red'));
  assert.deepEqual(await returned.until('adv_progress'),sharedAfterMine);
  console.log('PASS original and linked sessions revoked across rooms, shared progress and room-specific team recovered');
  const current=await joinAs(recovered);
  await current.until('plot_state',m=>m.plots.some(p=>p.id==='1:1'&&p.mine));
  const progress=await current.until('adv_progress');
  for(const field of ['coins','xp','inv','stats','questStep'])assert.deepEqual(progress[field],sharedAfterMine[field]);
  for(const disabled of [token,linkedToken]){
   const former=await joinAs(disabled);
   assert.equal((await former.until('adv_progress')).coins,25);
   assert.ok(!(await former.until('plot_state')).plots.some(p=>p.mine));
  }
  console.log('PASS recovery survives restart, previous devices lose access to progress and plots');
  const next=await prepare(current);
  await activate(current,next);
  // A second loss must also revoke the first recovery device.
  const finalPeer=await connectExtra();
  redeem(finalPeer,next,rejectToken);
  await finalPeer.until('recovery_redeemed');
  const finalPlayer=await joinAs(rejectToken);
  await finalPlayer.until('plot_state',m=>m.plots.some(p=>p.id==='1:1'&&p.mine));
  assert.equal((await finalPlayer.until('adv_progress')).coins,sharedAfterMine.coins);
  // Keep one live digest in the test database to exercise backup exclusions.
  await activate(finalPlayer,await prepare(finalPlayer));
  console.log('PASS repeat recovery and new key enrollment');
 }finally{for(const peer of extra)peer.close()}
 console.log('BLOKORIA PostgreSQL persistence, land, economy and device linking test: all passed');
}finally{
 a?.close();b?.close();c?.close();d?.close();e?.close();f?.close();g?.close();h?.close();i?.close();j?.close();
 if(child)await stop();
}
