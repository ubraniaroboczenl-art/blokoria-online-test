// The CLI reads and writes ONLY freshly created databases in a local test cluster.
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {setTimeout as wait} from 'node:timers/promises';
import pg from 'pg';
import storage from './postgres-room-storage.js';
import recovery from './recovery.js';
import removal from './erase-profile.js';
import economy from './online-economy.js';
import terrain from './world-generator.js';
import {testCycle} from './backup-cycle-test.mjs';
import guard from './restore-guard.js';

const adminURL=new URL(process.env.BLOKORIA_TEST_POSTGRES_URL);
assert(['postgres:','postgresql:'].includes(adminURL.protocol));
assert(['localhost','127.0.0.1'].includes(adminURL.hostname)&&!adminURL.search);
const independent=process.argv.includes('--registry');
for(const name of ['BLOKORIA_REGISTRY_KEY','BLOKORIA_REGISTRY_URL','BLOKORIA_CURRENT_DATABASE_URL'])delete process.env[name];
const admin=new pg.Client({connectionString:adminURL.href});
const registryURL=new URL(process.env.BLOKORIA_TEST_REGISTRY_URL||adminURL);
assert(['postgres:','postgresql:'].includes(registryURL.protocol));
assert(['localhost','127.0.0.1'].includes(registryURL.hostname)&&!registryURL.search);
const other=new pg.Client({connectionString:registryURL.href});
const dir=await mkdtemp(join(tmpdir(),'lab-restore-'));
const created=[],key=()=>randomBytes(32).toString('hex');
const passphrase=key();
let file;
const gone=key(),reborn=key(),survivor=key(),oldPhone=key(),newPhone=key(),racing=key(),paired=key();
const world=Buffer.from(terrain.createWorld());world[47]=4;world[48]=2;
let source,target,wrong,live,restored;
async function fresh(server=admin){
 const name='lab_guard_'+randomBytes(9).toString('hex');
 await server.query('CREATE DATABASE '+name);
 const url=new URL(server===admin?adminURL:registryURL);url.pathname='/'+name;
 const pool=new pg.Pool({connectionString:url.href});
 const createdDB={name,pool,url:url.href,server};
 created.push(createdDB);return createdDB;
}
async function cli(mode,current=independent?'':source.url,confirm=true){
 const url=mode==='export'?source.url:target.url;
 const env={...process.env,BLOKORIA_BACKUP_DATABASE_URL:url,BLOKORIA_CURRENT_DATABASE_URL:current,
  BLOKORIA_BACKUP_PASSPHRASE:passphrase,BLOKORIA_RESTORE_CONFIRM:'RESTORE_TO_EMPTY_DATABASE'};
 if(independent)env.BLOKORIA_REGISTRY_CONFIRM=confirm?'REPLACE_OFFLINE_PRIMARY':'';
 const {stdout}=await promisify(execFile)(process.execPath,['encrypted-backup.mjs',mode,file],{
  cwd:new URL('./',import.meta.url),timeout:20000,env});
 return stdout;
}
async function seed(){
 const db=source.pool;
 for(const [id,coins] of [[gone,991],[reborn,553],[survivor,420],[racing,609]]){
  const progress={...economy.freshProgress(),coins};
  await db.query('INSERT INTO blokoria_player_progress(principal_key,progress,session_epoch,legacy) VALUES ($1,$2,$3,$4)',
   [id,progress,randomUUID(),{AAA001:progress}]);
 }
 const peer={guestKey:reborn,pid:'peer',nick:'Lis'};
 assert((await live.safety.act({guestKey:survivor,room:{members:new Set([peer])}},{type:'safety_block',id:peer.pid})).ok);
 for(const [device,id] of [[oldPhone,survivor],[paired,gone]])
  await db.query('INSERT INTO blokoria_device_bindings VALUES ($1,$2,1)',[device,id]);
 for(const code of ['AAA001','AAA002','AAA003']){
  const profiles={[gone]:{stars:91},[reborn]:{stars:80},[survivor]:{stars:42},[racing]:{stars:78}};
  const security={ownerKey:code==='AAA002'?survivor:gone,marks:{47:gone,48:survivor,49:reborn,50:racing},
   plots:{'0:0':{ownerKey:gone,ownerNick:'Deleted',grants:[]},
    '0:1':{ownerKey:survivor,ownerNick:'Neighbor',grants:[{key:reborn,id:'abcd12345678',nick:'OldNick'}]}},
   guardians:{mined:8,placed:6,defeated:1,helpers:[survivor,gone]}};
  await db.query('INSERT INTO blokoria_room_saves(code,world,guest_profiles,room_security,created_at,updated_at) VALUES($1,$2,$3,$4,1,1)',[code,world,profiles,security]);
 }
}
async function checkBlocks(){
 const actor={guestKey:survivor,room:{members:new Set()}};
 const peer={guestKey:gone,pid:'peer',nick:'Sowa'};
 actor.room.members.add(peer);
 const action=m=>live.safety.act(actor,m).then(r=>assert(r.ok));
 await cli('restore');
 const blocks=async()=> (await target.pool.query('SELECT actor,target,label FROM blokoria_blocks')).rows;
 assert.deepEqual(await blocks(),[{actor:survivor,target:reborn,label:'Lis'}]);
 await action({type:'safety_unblock',id:live.safety.list(survivor)[0].id});
 await assert.rejects(cli('verify'),/Identity changes/);
 await action({type:'safety_block',id:peer.pid});
 target=await fresh();
 await cli('restore');
 assert.deepEqual(await blocks(),[{actor:survivor,target:gone,label:'Gracz'}]);
 target=await fresh();
 console.log('PASS archived block, later unblock, replacement block and change during quarantine');
}
async function erase(id){
 assert(await removal.erase(source.pool,{key:id,device:id},()=>{}));
}
async function race(){
 // Hold the first destination INSERT until the real source deletion commits.
 const db=target.pool,lock=await db.connect();
 try{
  await lock.query(`CREATE TABLE blokoria_room_saves (code CHAR(6) PRIMARY KEY,world BYTEA NOT NULL,guest_profiles JSONB NOT NULL,
    created_at BIGINT NOT NULL,updated_at BIGINT NOT NULL,room_security JSONB NOT NULL)`);
  await lock.query(`CREATE FUNCTION hold_first() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN PERFORM pg_advisory_xact_lock(28640,51); RETURN NEW; END $$`);
  await lock.query('CREATE TRIGGER pause_restore BEFORE INSERT ON blokoria_room_saves FOR EACH ROW EXECUTE FUNCTION hold_first()');
  await lock.query('SELECT pg_advisory_lock(28640,51)');
  const pending=cli('restore').then(()=>null,err=>err);
  try{
   let blocked=false;
   for(let i=0;i<200;i++){
    const check=await lock.query("SELECT 1 FROM pg_locks WHERE locktype='advisory' AND database=(SELECT oid FROM pg_database WHERE datname=current_database()) AND classid=28640 AND objid=51 AND NOT granted");
    if(check.rowCount){blocked=true;break}
    await wait(35);
   }
   assert(blocked,'restore paused on first insert');
   await erase(racing);
  }finally{await lock.query('SELECT pg_advisory_unlock(28640,51)')}
  const error=await pending;
  assert.match(error?.stderr||'',/Identity changes during or after restore/);
  assert.equal((await db.query('SELECT 1 FROM blokoria_room_saves')).rowCount,0);
  assert.equal((await db.query("SELECT to_regclass('blokoria_player_progress') AS t")).rows[0].t,null);
  await lock.query('DROP TRIGGER pause_restore ON blokoria_room_saves');
  console.log('PASS deletion during restore rolls back all writes to the isolated destination');
 }finally{lock.release(true)}
}
async function checkRestored(){
 const db=target.pool;
 assert.equal((await db.query('SELECT 1 FROM blokoria_blocks')).rowCount,0);
 const rooms=(await db.query('SELECT * FROM blokoria_room_saves')).rows;
 assert.equal(rooms.length,3);
 const players=(await db.query('SELECT * FROM blokoria_player_progress')).rows;
 assert.equal(players.length,1);assert.equal(players[0].principal_key,survivor);
 assert.equal(players[0].progress.coins,420);
 const bindings=(await db.query('SELECT * FROM blokoria_device_bindings')).rows;
 const data=JSON.stringify({rooms,players,bindings});
 for(const value of [gone,reborn,paired,racing,'Deleted','OldNick'])assert(!data.includes(value));
 for(const r of rooms){
  assert.deepEqual(r.world,world);
  assert.deepEqual(r.guest_profiles,{[survivor]:{stars:42}});
  const s=r.room_security;
  assert.equal(s.ownerKey,r.code==='AAA002'?survivor:null);
  assert.deepEqual(s.marks,{47:null,48:survivor,49:null,50:null});
  assert.deepEqual(s.plots,{'0:1':{ownerKey:survivor,ownerNick:'Neighbor',grants:[]}});
  assert.equal(s.guardians.helpers.length,2);
  assert(s.guardians.helpers.includes(survivor));
 }
 for(const table of ['link_codes','recovery_keys'])
  assert.equal((await db.query('SELECT 1 FROM blokoria_'+table)).rowCount,0);
 assert.equal(await recovery.resolve(db,newPhone),survivor);
 for(const id of [survivor,oldPhone])assert.notEqual(await recovery.resolve(db,id),survivor);
 console.log('PASS old archive kept map bytes, neighbor balance and land, removed obsolete profiles and excluded retired phones');
}
async function configure(mode){
 const env={...process.env,BLOKORIA_DATABASE_URL:source.url,BLOKORIA_REGISTRY_CONFIRM:'OFFLINE_ORIGINAL_PRIMARY'};
 return promisify(execFile)(process.execPath,['identity-registry.mjs',mode],{timeout:15000,env});
}
async function destroy(db){
 await db.pool.end();
 await db.server.query('DROP DATABASE '+db.name);
 created.splice(created.indexOf(db),1);
}
async function testDisaster(){
 await other.connect();
 const registry=await fresh(other);
 process.env.BLOKORIA_REGISTRY_KEY=key();
 process.env.BLOKORIA_REGISTRY_URL=source.url;
 await assert.rejects(configure('init'),/dedicated writable registry/);
 process.env.BLOKORIA_REGISTRY_URL=registry.url;
 await configure('init');
 await assert.rejects(configure('init'),/Already registered/);
 await guard.initialize(source.pool);
 await seed();
 file=await testCycle(dir,source,passphrase,independent);
 await checkBlocks();
 const {rows}=await registry.pool.query('SELECT payload FROM blokoria_identity_registry');
 for(const id of [gone,reborn,survivor,oldPhone,paired])assert(!rows[0].payload.includes(id));
 assert.equal((await registry.pool.query("SELECT to_regclass('blokoria_room_saves') AS t")).rows[0].t,null);
 const empty=target;
 target=registry;
 await assert.rejects(cli('restore'),/Never use the registry/);
 target=empty;
 const secret=process.env.BLOKORIA_REGISTRY_KEY;
 process.env.BLOKORIA_REGISTRY_KEY=key();
 await assert.rejects(cli('restore'),/authenticate data/);
 process.env.BLOKORIA_REGISTRY_KEY=secret;
 delete process.env.BLOKORIA_REGISTRY_URL;
 await assert.rejects(guard.initialize(source.pool),/Dedicated registry required/);
 await assert.rejects(cli('restore',source.url),/Wrong identity authority/);
 await assert.rejects(live.activateRecovery(gone,gone,key(),'AAA001'),/Dedicated registry required/);
 assert.equal((await source.pool.query('SELECT 1 FROM blokoria_recovery_keys')).rowCount,0);
 process.env.BLOKORIA_REGISTRY_URL=registry.url;
 console.log('PASS isolated encrypted registry, missing registry, incorrect key and primary fallback refused');
 // A process stops on either side of COMMIT. Never guess its outcome.
 for(const end of ['ROLLBACK','COMMIT']){
  const tx=await source.pool.connect();
  try{
   await tx.query('BEGIN');
   await tx.query('SELECT pg_advisory_xact_lock(28640,2)');
   await guard.advance(tx);
   await tx.query(end);
  }finally{tx.release(true)}
  await assert.rejects(cli('restore'),/Pending registry change/);
  await assert.rejects(guard.initialize(source.pool),/Pending registry change/);
  await configure('repair');
  await guard.initialize(source.pool);
 }
 console.log('PASS interrupted updates on both sides of COMMIT block recovery until reconciliation');
 await cli('restore');
 assert.equal((await target.pool.query('SELECT 1 FROM blokoria_player_progress')).rowCount,4);
 await assert.rejects(cli('activate','',false),/explicit REPLACE_OFFLINE_PRIMARY/);
 const stale=target;
 await erase(gone);
 await assert.rejects(cli('activate'),/Identity changes during or after restore/);
 target=await fresh();
 await erase(reborn);
 assert.equal((await live.progressFor(reborn)).coins,25);
 const rescue=recovery.prepare();
 assert((await live.activateRecovery(survivor,survivor,rescue.hash,'AAA001')).ok);
 assert((await live.recoverAvatar(rescue.code,newPhone)).ok);
 await race();
 await live.flush([]);live=null;
 await destroy(source);
 assert.equal((await admin.query('SELECT 1 FROM pg_database WHERE datname=$1',[source.name])).rowCount,0);
 assert.match(await cli('restore'),/excluded 3 obsolete characters and 9 room profiles/);
 await cli('verify');
 await checkRestored();
 await assert.rejects(guard.initialize(target.pool),/quarantined/);
 const first=target;
 target=await fresh();
 await cli('restore');
 const second=target;
 target=first;
 // Registry commits the new origin before activation. Retry is safe
 // after losing the last acknowledgement from the target.
 await first.pool.query("CREATE FUNCTION stop_release() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'injected'; END $$");
 await first.pool.query('CREATE TRIGGER stop_release BEFORE UPDATE ON blokoria_restore_guard FOR EACH ROW EXECUTE FUNCTION stop_release()');
 await assert.rejects(cli('activate'),/injected/);
 await first.pool.query('DROP TRIGGER stop_release ON blokoria_restore_guard');
 for(const db of [second,stale]){
  target=db;
  await assert.rejects(cli('activate'),/superseded/);
  await assert.rejects(guard.initialize(db.pool),/quarantined/);
 }
 target=first;
 await cli('activate');
 await assert.rejects(cli('activate'),/already activated/);
 restored=storage.createPostgresRoomStore(target.url);await restored.load();
 assert.equal((await restored.progressFor(await restored.resolveDeviceKey(newPhone))).coins,420);
 for(const id of [reborn,gone,oldPhone,survivor])assert.equal((await restored.progressFor(await restored.resolveDeviceKey(id))).coins,25);
 assert.equal((await restored.findRoom('AAA001')).guestProfiles.size,1);
 source=target;
 await removal.erase(target.pool,{device:newPhone,key:survivor},()=>{}).then(ok=>assert(ok));
 await guard.initialize(target.pool);
 const nextEnv={...process.env,BLOKORIA_BACKUP_DATABASE_URL:target.url,BLOKORIA_BACKUP_PASSPHRASE:passphrase};
 await promisify(execFile)(process.execPath,['encrypted-backup.mjs','export',join(dir,'after.enc')],{env:nextEnv});
 target=await fresh();
 await assert.rejects(cli('restore'),/Wrong source database/);
 console.log('PASS full primary loss, restored maps and balances, revoked phones denied, only one replacement primary');
}
try{
 await admin.connect();
 source=await fresh();target=await fresh();wrong=await fresh();
 await guard.initialize(wrong.pool);
 live=storage.createPostgresRoomStore(source.url);await live.load();
 if(independent)await testDisaster();
 else{
 await seed();file=await testCycle(dir,source,passphrase,independent);
 await checkBlocks();
 await assert.rejects(cli('restore',''),/separate current primary/);
 await assert.rejects(cli('restore',target.url),/separate current primary/);
 await assert.rejects(cli('restore',wrong.url),/Wrong source database/);
 assert.equal((await target.pool.query("SELECT to_regclass('blokoria_room_saves') AS t")).rows[0].t,null);
 console.log('PASS missing and unrelated current databases refused before any import');
 await erase(gone);await erase(reborn);
 // Same phone and principal key, genuinely new character. No inheritance.
 assert.equal((await live.progressFor(reborn)).coins,25);
 const rescue=recovery.prepare();
 assert((await live.activateRecovery(survivor,survivor,rescue.hash,'AAA001')).ok);
 assert((await live.recoverAvatar(rescue.code,newPhone)).ok);
 await race();
 assert.match(await cli('restore'),/excluded 3 obsolete characters and 9 room profiles/);
 await assert.rejects(guard.initialize(target.pool),/quarantined/);
 await cli('verify');
 await assert.rejects(guard.initialize(target.pool),/quarantined/);
 await assert.rejects(guard.stamp(target.pool),/initialized restore guard/);
 await checkRestored();
 const first=target,delayed=await fresh();
 target=delayed;
 await cli('restore');
 await cli('verify');
 target=first;
 await cli('activate');
 await assert.rejects(cli('activate'),/already activated/);
 console.log('PASS restore cannot be used by the game before separate, single-use activation');
 restored=storage.createPostgresRoomStore(target.url);await restored.load();
 const room=await restored.findRoom('AAA001');
 assert.equal(room.guestProfiles.size,1);
 assert.equal((await restored.progressFor(await restored.resolveDeviceKey(newPhone))).coins,420);
 assert.equal((await restored.progressFor(reborn)).coins,25);
 assert.equal((await restored.progressFor(gone)).coins,25);
 console.log('PASS restart and first login cannot re-import erased progress from legacy room snapshots');
 await removal.erase(source.pool,{device:newPhone,key:survivor},()=>{}).then(ok=>assert(ok));
 await assert.rejects(cli('verify'),/Identity changes during or after restore/);
 target=delayed;
 await assert.rejects(cli('activate'),/Identity changes during or after restore/);
 await assert.rejects(guard.initialize(target.pool),/quarantined/);
 console.log('PASS a later deletion invalidates the previously restored target at cutover verification');
 }
}finally{
 if(restored)await restored.flush([]);
 if(live)await live.flush([]);
 for(const db of [...created])await destroy(db);
 if(independent)await other.end();
 await admin.end();
 await rm(dir,{recursive:true,force:true});
}
