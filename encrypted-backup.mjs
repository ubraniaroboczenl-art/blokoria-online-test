// BLOKORIA 2.0 LAB: encrypted offline PostgreSQL backup and cautious restore.
// Requires BLOKORIA_BACKUP_DATABASE_URL and BLOKORIA_BACKUP_PASSPHRASE in environment.
// This does not schedule exports or move production credentials to GitHub.
import {isDeepStrictEqual} from 'node:util';
import registry from './identity-registry.js';
import guard from './restore-guard.js';
import {createCipheriv,createDecipheriv,randomBytes,scryptSync} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import pg from 'pg';
import recovery from './recovery.js';
import playerProgress from './player-progress.js';
import economy from './online-economy.js';
const {Client}=pg;
const PASSWORD=process.env.BLOKORIA_BACKUP_PASSPHRASE;
const URL=process.env.BLOKORIA_BACKUP_DATABASE_URL;
const MODE=process.argv[2],DEST=process.argv[3];
const MAX_FILE=120*1024*1024,MAX_ROOMS=25000;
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
const KEY=/^[a-f0-9]{64}$/,CODE=/^[A-F0-9]{6}$/;
function encrypt(value){
 const salt=randomBytes(16),iv=randomBytes(12),key=scryptSync(PASSWORD,salt,32);
 const cipher=createCipheriv('aes-256-gcm',key,iv);
 const encrypted=Buffer.concat([cipher.update(Buffer.from(JSON.stringify(value))),cipher.final()]);
 return Buffer.from(JSON.stringify({version:1,salt:salt.toString('base64'),iv:iv.toString('base64'),
  tag:cipher.getAuthTag().toString('base64'),ciphertext:encrypted.toString('base64')}));
}
function decrypt(file){
 if(file.length>MAX_FILE)throw Error('Encrypted file is too large');
 const env=JSON.parse(file.toString('utf8'));
 if(env.version!==1)throw Error('Unsupported encrypted backup version');
 const salt=Buffer.from(env.salt,'base64'),iv=Buffer.from(env.iv,'base64'),tag=Buffer.from(env.tag,'base64');
 if(salt.length!==16||iv.length!==12||tag.length!==16)throw Error('Invalid encryption header');
 const decipher=createDecipheriv('aes-256-gcm',scryptSync(PASSWORD,salt,32),iv);
 decipher.setAuthTag(tag);
 const obj=JSON.parse(Buffer.concat([decipher.update(Buffer.from(env.ciphertext,'base64')),decipher.final()]).toString('utf8'));
 if(obj.format!==(obj.guard?.registry?'blokoria-pg-backup-v4':'blokoria-pg-backup-v3'))throw Error('Unsafe legacy backup: no verifiable profile generations');
 if(!Array.isArray(obj.rooms)||!Array.isArray(obj.players))throw Error('Invalid backup content');
 if(obj.rooms.length>MAX_ROOMS)throw Error('Too many rooms to restore');
 return obj;
}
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
    const rooms=await db.query('SELECT code,encode(world,\'base64\') AS world,guest_profiles,room_security,created_at,updated_at FROM blokoria_room_saves ORDER BY code');
    const identity=await guard.stamp(db);
    const players=await db.query('SELECT principal_key,session_epoch,progress,revision,legacy FROM blokoria_player_progress ORDER BY principal_key');
    if(Boolean(identity.registry)!==dedicated)throw Error('Wrong registry configuration for export');
    await registry.refresh(db,identity);
    await db.query('COMMIT');
    if(dedicated)await db.query('SELECT pg_advisory_unlock(28640,2)');
    if(rooms.rows.length>MAX_ROOMS)throw Error('Too many rooms');
    const buffer=encrypt({format:dedicated?'blokoria-pg-backup-v4':'blokoria-pg-backup-v3',exportedAt:new Date().toISOString(),
     guard:identity,rooms:rooms.rows,players:players.rows});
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
   console.log(MODE==='activate'?'PASS identity generation checked, target activated':'PASS identity generation unchanged since restore');
   return;
  }
  if(process.env.BLOKORIA_RESTORE_CONFIRM!=='RESTORE_TO_EMPTY_DATABASE')
   throw Error('Refusing to restore without explicit BLOKORIA_RESTORE_CONFIRM=RESTORE_TO_EMPTY_DATABASE');
  const obj=decrypt(readFileSync(DEST));
  // Validate content before opening transaction. Encryption tag prevents tampering.
  const seen=new Set();
  for(const item of obj.rooms){
   const code=String(item.code||'').trim();
   if(!CODE.test(code)||seen.has(code))throw Error('Invalid or duplicate room code');
   seen.add(code);
   const world=Buffer.from(item.world||'','base64');
   if(world.length!==30400)throw Error('Invalid room world length');
   if(!item.guest_profiles||typeof item.guest_profiles!=='object'||Array.isArray(item.guest_profiles))throw Error('Invalid profiles');
   if(!item.room_security||typeof item.room_security!=='object'||Array.isArray(item.room_security))throw Error('Invalid room security');
  }
  const players=new Set();
  for(const item of obj.players){
   const key=item.principal_key;
   if(typeof key!=='string'||!KEY.test(key)||players.has(key))throw Error('Invalid or duplicate character');
   players.add(key);
   if(typeof item.session_epoch!=='string'||(item.session_epoch!==''&&!/^[a-f0-9-]{36}$/.test(item.session_epoch)))
    throw Error('Invalid character incarnation');
   if(!Number.isSafeInteger(item.revision)||item.revision<0||item.revision>2147483647)throw Error('Invalid revision');
   if(!item.legacy||typeof item.legacy!=='object'||Array.isArray(item.legacy))throw Error('Invalid legacy snapshot');
   for(const room of Object.keys(item.legacy))if(!CODE.test(room))throw Error('Invalid legacy room');
   if(!isDeepStrictEqual(item.progress,economy.sanitizeProgress(item.progress)))throw Error('Invalid shared progress');
  }
  await beginCheck();
  const filtered=await guard.filter(current,obj);
  await db.query('BEGIN');
  try{
   await db.query("CREATE TABLE IF NOT EXISTS blokoria_room_saves (code CHAR(6) PRIMARY KEY,world BYTEA NOT NULL CHECK(octet_length(world)=30400),guest_profiles JSONB NOT NULL DEFAULT '{}'::jsonb,created_at BIGINT NOT NULL,updated_at BIGINT NOT NULL,room_security JSONB NOT NULL DEFAULT '{}'::jsonb)");
   await db.query('CREATE TABLE IF NOT EXISTS blokoria_device_bindings (device_key CHAR(64) PRIMARY KEY,principal_key CHAR(64) NOT NULL,created_at BIGINT NOT NULL)');
   await db.query('CREATE TABLE IF NOT EXISTS blokoria_link_codes (code_hash CHAR(64) PRIMARY KEY,principal_key CHAR(64) NOT NULL,expires_at BIGINT NOT NULL)');
   await db.query(recovery.schema);
   await db.query(playerProgress.schema);
   await db.query('LOCK TABLE blokoria_player_progress,blokoria_room_saves,blokoria_device_bindings,blokoria_link_codes,blokoria_recovery_keys IN ACCESS EXCLUSIVE MODE NOWAIT');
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
   // No pairing or recovery secrets. A concurrent deletion or device
   // change invalidates every write in the destination transaction.
   await guard.recheck(current,filtered.guard);
   await db.query('COMMIT');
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
