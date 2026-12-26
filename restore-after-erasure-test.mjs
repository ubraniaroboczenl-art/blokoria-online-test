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
import guard from './restore-guard.js';

const adminURL=new URL(process.env.BLOKORIA_TEST_POSTGRES_URL);
assert(['postgres:','postgresql:'].includes(adminURL.protocol));
assert(['localhost','127.0.0.1'].includes(adminURL.hostname)&&!adminURL.search);
const admin=new pg.Client({connectionString:adminURL.href});
const dir=await mkdtemp(join(tmpdir(),'lab-restore-'));
const created=[],key=()=>randomBytes(32).toString('hex');
const passphrase=key(),file=join(dir,'before.enc');
const gone=key(),reborn=key(),survivor=key(),oldPhone=key(),newPhone=key(),racing=key(),paired=key();
const world=Buffer.from(terrain.createWorld());world[47]=4;world[48]=2;
let source,target,wrong,live,restored;
async function fresh(){
 const name='lab_guard_'+randomBytes(9).toString('hex');
 await admin.query('CREATE DATABASE '+name);
 const url=new URL(adminURL);url.pathname='/'+name;
 const pool=new pg.Pool({connectionString:url.href});
 const createdDB={name,pool,url:url.href};
 created.push(createdDB);return createdDB;
}
async function cli(mode,current=source.url){
 const url=mode==='export'?source.url:target.url;
 const env={...process.env,BLOKORIA_BACKUP_DATABASE_URL:url,BLOKORIA_CURRENT_DATABASE_URL:current,
  BLOKORIA_BACKUP_PASSPHRASE:passphrase,BLOKORIA_RESTORE_CONFIRM:'RESTORE_TO_EMPTY_DATABASE'};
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
try{
 await admin.connect();
 source=await fresh();target=await fresh();wrong=await fresh();
 await guard.initialize(wrong.pool);
 live=storage.createPostgresRoomStore(source.url);await live.load();
 await seed();await cli('export');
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
}finally{
 if(restored)await restored.flush([]);
 if(live)await live.flush([]);
 for(const db of created){
  await db.pool.end();
  await admin.query('DROP DATABASE '+db.name);
 }
 await admin.end();
 await rm(dir,{recursive:true,force:true});
}
