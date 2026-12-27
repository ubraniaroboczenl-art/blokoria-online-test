// BLOKORIA 2.0 LAB: encrypted offline PostgreSQL backup and cautious restore.
// Requires BLOKORIA_BACKUP_DATABASE_URL and BLOKORIA_BACKUP_PASSPHRASE in environment.
// This does not schedule exports or move production credentials to GitHub.
import {encrypt,readArchive,MAX_FILE,MAX_ROOMS} from './backup-archive.mjs';
import moderation from './moderation-backup.js';
import safety from './safety.js';
import safetyBackup from './safety-backup.js';
import registry from './identity-registry.js';
import guard from './restore-guard.js';
import integrity from './restore-integrity.js';
import {writeFileSync} from 'node:fs';
import pg from 'pg';
import recovery from './recovery.js';
import playerProgress from './player-progress.js';
const {Client}=pg;
const PASSWORD=process.env.BLOKORIA_BACKUP_PASSPHRASE;
const URL=process.env.BLOKORIA_BACKUP_DATABASE_URL;
const MODE=process.argv[2],DEST=process.argv[3];
const CURRENT=process.env.BLOKORIA_CURRENT_DATABASE_URL;
const inspection=MODE==='verify'||MODE==='activate';
if(!['export','restore','verify','activate'].includes(MODE)||(!inspection&&!DEST))
 throw Error('Usage: node encrypted-backup.mjs export|restore /secure/file.enc or verify|activate');
if(!URL||(!inspection&&(!PASSWORD||PASSWORD.length<24)))
 throw Error('Set BLOKORIA_BACKUP_DATABASE_URL and long BLOKORIA_BACKUP_PASSPHRASE (24+ chars) securely');
const dedicated=Boolean(process.env.BLOKORIA_REGISTRY_URL);
if(dedicated&&MODE==='activate'&&process.env.BLOKORIA_REGISTRY_CONFIRM!=='REPLACE_OFFLINE_PRIMARY')
 throw Error('Registry cutover requires explicit REPLACE_OFFLINE_PRIMARY confirmation');
if(dedicated&&CURRENT)throw Error('Select exactly one identity authority');
if(MODE!=='export'&&!dedicated&&(!CURRENT||CURRENT===URL))
 throw Error('A separate current primary database is required to verify identities');
async function run(){
 const db=new Client({connectionString:URL,connectionTimeoutMillis:10000});
 await db.connect();
 const current=MODE==='export'||dedicated?null:new Client({connectionString:CURRENT,connectionTimeoutMillis:10000});
 async function beginCheck(){
  if(!current)return;
  await current.connect();
  current.on('error',()=>{});
  await current.query('BEGIN ISOLATION LEVEL READ COMMITTED READ ONLY');
 }
 try{
  await registry.requireGameDatabase(db);
  if(MODE==='export'){
   if(dedicated)await db.query('SELECT pg_advisory_lock(28640,2)');
   await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
   try{
    const exportedAt=new Date().toISOString();
    const rooms=await db.query('SELECT code,encode(world,\'base64\') AS world,guest_profiles,room_security,created_at,updated_at FROM blokoria_room_saves ORDER BY code');
    const identity=await guard.stamp(db);
    const players=await db.query('SELECT principal_key,session_epoch,progress,revision,legacy FROM blokoria_player_progress ORDER BY principal_key');
    if(Boolean(identity.registry)!==dedicated)throw Error('Wrong registry configuration for export');
    const expected=process.env.BLOKORIA_BACKUP_ORIGIN;
    if(expected&&expected!==identity.origin)throw Error('Unexpected game database');
    const blocks=await safetyBackup.snapshot(db,true);
    safetyBackup.validate(blocks,new Set(players.rows.map(p=>p.principal_key)),true);
    await registry.refresh(db,identity);
    await db.query('COMMIT');
    if(dedicated)await db.query('SELECT pg_advisory_unlock(28640,2)');
    if(rooms.rows.length>MAX_ROOMS)throw Error('Too many rooms');
    const buffer=encrypt({format:dedicated?'blokoria-pg-backup-v4':'blokoria-pg-backup-v3',exportedAt,
     guard:identity,rooms:rooms.rows,players:players.rows,blocks},PASSWORD);
    if(buffer.length>MAX_FILE)throw Error('Backup exceeds safe size limit');
    // Exclusive create: never overwrite prior backups by accident.
    writeFileSync(DEST,buffer,{flag:'wx',mode:0o600});
    console.log('PASS encrypted PostgreSQL export: '+rooms.rows.length+' rooms, '+players.rows.length+' characters');
   }catch(err){
    try{await db.query('ROLLBACK')}catch{}
    throw err;
   }
   return;
  }
  if(inspection){
   await beginCheck();
   await guard.verifyTarget(db,current,MODE==='activate');
   console.log(MODE==='activate'?'PASS identity and building checks complete, target activated':'PASS identity generation and quarantined data unchanged since restore. Building clearance is checked separately at activation.');
   return;
  }
  if(process.env.BLOKORIA_RESTORE_CONFIRM!=='RESTORE_TO_EMPTY_DATABASE')
   throw Error('Refusing to restore without explicit BLOKORIA_RESTORE_CONFIRM=RESTORE_TO_EMPTY_DATABASE');
  const obj=readArchive(DEST,PASSWORD);
  await beginCheck();
  const filtered=await guard.filter(current,obj);
  await db.query('BEGIN');
  try{
   await db.query("CREATE TABLE IF NOT EXISTS blokoria_room_saves (code CHAR(6) PRIMARY KEY,world BYTEA NOT NULL CHECK(octet_length(world)=30400),guest_profiles JSONB NOT NULL DEFAULT '{}'::jsonb,created_at BIGINT NOT NULL,updated_at BIGINT NOT NULL,room_security JSONB NOT NULL DEFAULT '{}'::jsonb)");
   await db.query('CREATE TABLE IF NOT EXISTS blokoria_device_bindings (device_key CHAR(64) PRIMARY KEY,principal_key CHAR(64) NOT NULL,created_at BIGINT NOT NULL)');
   await db.query('CREATE TABLE IF NOT EXISTS blokoria_link_codes (code_hash CHAR(64) PRIMARY KEY,principal_key CHAR(64) NOT NULL,expires_at BIGINT NOT NULL)');
   await db.query(recovery.schema);
   await db.query(playerProgress.schema);
   await db.query(safety.schema);
   await db.query('LOCK TABLE blokoria_blocks,blokoria_reports,blokoria_player_progress,blokoria_room_saves,blokoria_device_bindings,blokoria_link_codes,blokoria_recovery_keys IN ACCESS EXCLUSIVE MODE NOWAIT');
   if((await db.query('SELECT 1 FROM blokoria_blocks UNION ALL SELECT 1 FROM blokoria_reports LIMIT 1')).rowCount)
    throw Error('Destination already has moderation data');
   const count=await db.query('SELECT (SELECT COUNT(*) FROM blokoria_player_progress) AS players,(SELECT COUNT(*) FROM blokoria_recovery_keys) AS keys,(SELECT COUNT(*) FROM blokoria_room_saves) AS rooms,(SELECT COUNT(*) FROM blokoria_device_bindings) AS devices,(SELECT COUNT(*) FROM blokoria_link_codes) AS codes');
   if(Number(count.rows[0].players)||Number(count.rows[0].keys)||Number(count.rows[0].rooms)||Number(count.rows[0].devices)||Number(count.rows[0].codes))
    throw Error('Destination database already has player data — refusing to overwrite');
   await guard.registerTarget(db,filtered.guard);
   for(const item of obj.rooms){
    await db.query('INSERT INTO blokoria_room_saves (code,world,guest_profiles,room_security,created_at,updated_at) VALUES ($1,$2,$3::jsonb,$4::jsonb,$5,$6)',
     [item.code.trim(),Buffer.from(item.world,'base64'),JSON.stringify(item.guest_profiles),JSON.stringify(item.room_security),item.created_at,item.updated_at]);
   }
   for(const item of obj.deviceBindings){
    await db.query('INSERT INTO blokoria_device_bindings (device_key,principal_key,created_at) VALUES ($1,$2,$3)',
     [item.device_key.trim(),item.principal_key.trim(),item.created_at]);
   }
   for(const item of obj.players){
    await db.query('INSERT INTO blokoria_player_progress(principal_key,progress,revision,legacy,session_epoch) VALUES ($1,$2,$3,$4,$5)',
     [item.principal_key,item.progress,item.revision,item.legacy,item.session_epoch]);
   }
   for(const row of obj.blocks){
    await db.query('INSERT INTO blokoria_blocks(id,actor,target,label) VALUES($1,$2,$3,$4)',
     [row.id,row.actor,row.target,row.label]);
   }
   await moderation.insert(db,obj.reports);
   await moderation.prepare(db);
   await integrity.prepare(db);
   // No pairing or recovery secrets. A concurrent deletion or device
   // change invalidates every write in the destination transaction.
   await guard.recheck(current,filtered.guard);
   await db.query('COMMIT');
   console.log('PASS current moderation records: '+obj.reports.length+', skipped: '+filtered.omittedReports+', buildings for manual review: '+obj.reports.filter(r=>r.category==='build').length);
   console.log('PASS excluded '+filtered.skipped+' obsolete characters and '+filtered.profiles+' room profiles');
   console.log('PASS restored encrypted backup into a QUARANTINED empty database: '+obj.rooms.length+' rooms, '+obj.deviceBindings.length+' bindings');
  }catch(err){
   try{await db.query('ROLLBACK')}catch{}
   throw err;
  }
 }finally{
  // End the read-only transaction and release the advisory lock.
  await Promise.allSettled([db.end(),current?.end()]);
 }
}
await run();
