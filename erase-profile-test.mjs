// Create a disposable database. Do not reuse a single table from the caller.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {createServer} from 'node:net';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {WebSocket} from 'ws';
import pg from 'pg';
import storage from './room-storage.js';
import removal from './erase-profile.js';
import economy from './online-economy.js';
import terrain from './world-generator.js';

const url=new URL(process.env.BLOKORIA_TEST_POSTGRES_URL);
assert(['localhost','127.0.0.1'].includes(url.hostname)&&!url.search);
const admin=new pg.Client({connectionString:url.href});
const name='lab_erase_'+randomBytes(8).toString('hex');
url.pathname='/'+name;
const db=new pg.Client({connectionString:url.href});
const token=()=>randomBytes(32).toString('hex');
const a=token(),b=token(),paired=token(),key=storage.guestKey(a),other=storage.guestKey(b);
let server,port;
async function start(){
 const socket=createServer().listen(0,'127.0.0.1');
 await once(socket,'listening');port=socket.address().port;
 await new Promise(resolve=>socket.close(resolve));
 server=spawn(process.execPath,['server.js'],{env:{...process.env,BLOKORIA_DATABASE_URL:url.href,PORT:String(port)},stdio:'inherit'});
 for(let i=0;i<80;i++){
  try{if((await fetch('http://127.0.0.1:'+port+'/health')).ok)return}catch{}
  await wait(80);
 }
 throw Error('Game did not start');
}
async function stop(){
 if(!server)return;
 const exit=once(server,'exit');server.kill('SIGTERM');
 assert.equal((await exit)[0],0);server=null;
}
async function peer(){
 const socket=new WebSocket('ws://127.0.0.1:'+port+'/ws'),messages=[];
 socket.on('message',data=>messages.push(JSON.parse(data)));
 await once(socket,'open');
 return {socket,send:m=>socket.send(JSON.stringify(m)),async read(type,test=()=>true){
  for(let i=0;i<500;i++){
   const j=messages.findIndex(m=>m.type===type&&test(m));
   if(j>=0)return messages.splice(j,1)[0];
   await wait(15);
  }
  throw Error('Missing '+type);
 }};
}
async function join(guestToken,code){
 const p=await peer();p.send({type:'join',code,guestToken});
 p.welcome=await p.read('welcome');p.coins=(await p.read('adv_progress')).coins;
 return p;
}
async function prepare(p,recoveryKey){
 p.send({type:'erase_prepare',recoveryKey});
 const challenge=await p.read('erase_ready');
 assert.match(challenge.nonce,/^[a-f0-9]{32}$/);
 assert.deepEqual(Object.keys(challenge).sort(),['nonce','room','type']);
 return {type:'erase_confirm',nonce:challenge.nonce,confirm:'USUN'};
}
async function seed(){
 const initial=economy.freshProgress();
 for(const [id,coins] of [[key,340],[other,440]]){
  await db.query('INSERT INTO blokoria_player_progress(principal_key,progress) VALUES($1,$2)',[id,{...initial,coins}]);
 }
 const world=Buffer.from(terrain.createWorld());world[47]=4;world[48]=2;
 for(const code of ['ABC001','ABC002','ABC003']){
  const profiles={[key]:{stars:91},[other]:{stars:42}};
  const security={ownerKey:code==='ABC002'?other:key,marks:{47:key,48:other},
   plots:{'0:0':{ownerKey:key,ownerNick:'DeleteMe',grants:[]},
    '0:1':{ownerKey:other,ownerNick:'Neighbor',grants:[{key,id:'abcd12345678',nick:'DeleteMe'}]}},
   guardians:{mined:8,placed:6,defeated:1,helpers:[other,key]}};
  await db.query('INSERT INTO blokoria_room_saves(code,world,guest_profiles,room_security,created_at,updated_at) VALUES($1,$2,$3,$4,1,1)',[code,world,profiles,security]);
 }
 await db.query('INSERT INTO blokoria_device_bindings VALUES ($1,$2,1)',[storage.guestKey(paired),key]);
 return world;
}
async function verify(world){
 const rooms=await db.query('SELECT * FROM blokoria_room_saves');
 assert.equal(rooms.rowCount,3);
 for(const room of rooms.rows){
  assert.deepEqual(room.world,world);
  assert(!JSON.stringify(room).includes(key)&&!JSON.stringify(room).includes('DeleteMe'));
  assert.equal(room.guest_profiles[other].stars,42);
  const s=room.room_security;
  assert.equal(s.ownerKey,room.code==='ABC002'?other:null);
  assert.equal(s.marks[47],null);assert.equal(s.marks[48],other);
  assert.deepEqual(s.plots,{'0:1':{ownerKey:other,ownerNick:'Neighbor',grants:[]}});
  assert.equal(s.guardians.helpers.length,2);
  assert(s.guardians.helpers.includes(other));
 }
 for(const table of ['player_progress','link_codes','recovery_keys','device_bindings']){
  assert.equal((await db.query('SELECT 1 FROM blokoria_'+table+' WHERE principal_key=$1',[key])).rowCount,0);
 }
}
await admin.connect();
await admin.query('CREATE DATABASE '+name);
try{
 await db.connect();await start();await stop();
 const world=await seed();
 await start();
 const first=await join(a,'ABC001'),second=await join(paired,'ABC002'),neighbor=await join(b,'ABC001');
 assert(first.welcome.eraseAvailable);assert.equal(neighbor.coins,480);
 first.send({type:'recovery_prepare'});
 const secret=(await first.read('recovery_key')).code;
 first.send({type:'recovery_activate',code:secret});await first.read('recovery_active');
 first.send({type:'link_issue'});const link=(await first.read('link_code')).code;
 const canceled=await prepare(first);
 neighbor.send(canceled);await neighbor.read('erase_failed');
 first.send({type:'erase_cancel'});first.send(canceled);await first.read('erase_failed');
 const bad=await prepare(second);
 second.send({...bad,confirm:'NIE'});await second.read('erase_failed');
 second.send(bad);await second.read('erase_failed');
 const site=await peer();
 site.send({type:'erase_prepare',recoveryKey:token().slice(0,32)});await site.read('erase_failed');
 console.log('PASS cancellation, wrong phrase, replay, different session and invalid recovery key');
 await db.query("CREATE FUNCTION fail_final_delete() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'rollback'; END $$");
 await db.query('CREATE TRIGGER test_rollback BEFORE DELETE ON blokoria_player_progress FOR EACH ROW EXECUTE FUNCTION fail_final_delete()');
 await wait(1050);
 const failed=await prepare(first);
 first.send(failed);await first.read('erase_failed');
 assert.equal((await db.query('SELECT 1 FROM blokoria_room_saves WHERE guest_profiles ? $1',[key])).rowCount,3);
 assert.equal((await db.query('SELECT 1 FROM blokoria_recovery_keys WHERE principal_key=$1',[key])).rowCount,1);
 await db.query('DROP TRIGGER test_rollback ON blokoria_player_progress');
 console.log('PASS failure on last step rolls back changes to all rooms and recovery');
 const old=await prepare(site,secret);
 await wait(1100);
 const confirm=await prepare(second);
 second.send({...confirm,key:other,principal:other});
 await first.read('profile_erased');await second.read('profile_erased');
 site.send(old);await site.read('erase_failed');
 await neighbor.read('plot_state',m=>m.plots.length===1&&m.plots[0].mine&&!m.plots[0].grants.length);
 neighbor.send({type:'session_check',id:23});await neighbor.read('session_ok');
 const former=await peer();
 former.send({type:'link_redeem',code:link,guestToken:token()});await former.read('link_failed');
 former.send({type:'recovery_redeem',code:secret,guestToken:token()});await former.read('recovery_failed');
 await wait(500);await verify(world);
 await stop();await verify(world);
 console.log('PASS all sessions revoked, all three rooms scrubbed, world bytes and neighbor preserved after flush');
 await start();
 const stale=await peer();
 stale.send({type:'join',guestToken:a,code:'ABC001',resumeTag:first.welcome.resumeTag});
 assert.equal((await once(stale.socket,'close'))[0],4001);
 await verify(world);
 const after=await join(b,'ABC001');assert.equal(after.coins,neighbor.coins);
 const fresh=await join(a,'ABC001');assert.equal(fresh.coins,25);
 assert.notEqual(fresh.welcome.resumeTag,first.welcome.resumeTag);
 console.log('PASS restart, stale resume rejected, no old inventory or duplicate mission bonus');
 fresh.send({type:'recovery_prepare'});const rescue=(await fresh.read('recovery_key')).code;
 fresh.send({type:'recovery_activate',code:rescue});await fresh.read('recovery_active');
 const device=await peer(),next=token();
 device.send({type:'recovery_redeem',code:rescue,guestToken:next});await device.read('recovery_redeemed');
 const retired=await join(a,'ABC002');
 retired.send(await prepare(retired));await retired.read('profile_erased');
 const original=await join(next,'ABC001');
 const retiredAgain=await join(a,'ABC001');
 assert.notEqual(retiredAgain.welcome.resumeTag,first.welcome.resumeTag);
 console.log('PASS deleting a replacement character cannot restore access to the recovered original');
 original.send({type:'recovery_prepare'});const last=(await original.read('recovery_key')).code;
 original.send({type:'recovery_activate',code:last});await original.read('recovery_active');
 const external=await peer();external.send(await prepare(external,last));
 await external.read('profile_erased');await original.read('profile_erased');
 await stop();
 assert.equal((await db.query('SELECT 1 FROM blokoria_player_progress WHERE principal_key=$1',[key])).rowCount,0);
 console.log('PASS external erasure via active recovery key');
 // Simulate COMMIT succeeding in PostgreSQL but losing its reply to Node.
 const pool=new pg.Pool({connectionString:url.href});
 const originalQuery=pg.Client.prototype.query;
 let lost=false;
 try{
  pg.Client.prototype.query=function(sql,...args){
   const reply=originalQuery.call(this,sql,...args);
   if(sql==='COMMIT'&&!lost){
    lost=true;
    return reply.then(()=>{throw Error('Simulated lost COMMIT response')});
   }
   return reply;
  };
  assert(await removal.erase(pool,{device:other,key:other},()=>{}));
  assert(lost);
  assert.equal((await db.query('SELECT 1 FROM blokoria_player_progress WHERE principal_key=$1',[other])).rowCount,0);
  console.log('PASS deletion reconciled after a lost COMMIT response');
 }finally{
  pg.Client.prototype.query=originalQuery;
  await pool.end();
 }
}finally{
 await stop();await db.end();
 await admin.query('DROP DATABASE '+name);await admin.end();
}
