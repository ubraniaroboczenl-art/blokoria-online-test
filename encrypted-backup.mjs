// BLOKORIA 2.0 LAB: encrypted offline PostgreSQL backup and cautious restore.
// Requires BLOKORIA_BACKUP_DATABASE_URL and BLOKORIA_BACKUP_PASSPHRASE in environment.
// This does not schedule exports or move production credentials to GitHub.
import assert from 'node:assert/strict';
import {createCipheriv,createDecipheriv,randomBytes,scryptSync} from 'node:crypto';
import {readFileSync,openSync,writeSync,closeSync} from 'node:fs';
import pg from 'pg';
import recovery from './recovery.js';
import playerProgress from './player-progress.js';
import economy from './online-economy.js';
const {Client}=pg;
const PASSWORD=process.env.BLOKORIA_BACKUP_PASSPHRASE;
const URL=process.env.BLOKORIA_BACKUP_DATABASE_URL;
const MODE=process.argv[2],DEST=process.argv[3];
const MAX_FILE=120*1024*1024,MAX_ROOMS=25000;
if(!['export','restore'].includes(MODE)||!DEST)throw Error('Usage: node encrypted-backup.mjs export|restore /secure/file.enc');
if(!URL||!PASSWORD||PASSWORD.length<24)throw Error('Set BLOKORIA_BACKUP_DATABASE_URL and long BLOKORIA_BACKUP_PASSPHRASE (24+ chars) securely');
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
 if(obj.format==='blokoria-pg-backup-v1')obj.players=[]; // Pre-shared saves migrate on first entry.
 else if(obj.format!=='blokoria-pg-backup-v2'||!Array.isArray(obj.players))throw Error('Invalid player data');
 if(!Array.isArray(obj.rooms)||!Array.isArray(obj.deviceBindings))throw Error('Invalid backup content');
 if(obj.rooms.length>MAX_ROOMS)throw Error('Too many rooms to restore');
 return obj;
}
async function run(){
 const db=new Client({connectionString:URL,connectionTimeoutMillis:10000});
 await db.connect();
 try{
  if(MODE==='export'){
   await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
   try{
    const rooms=await db.query('SELECT code,encode(world,\'base64\') AS world,guest_profiles,room_security,created_at,updated_at FROM blokoria_room_saves ORDER BY code');
    const bindings=await db.query('SELECT device_key,principal_key,created_at FROM blokoria_device_bindings ORDER BY device_key');
    const players=await db.query('SELECT principal_key,progress,revision,legacy FROM blokoria_player_progress ORDER BY principal_key');
    await db.query('COMMIT');
    if(rooms.rows.length>MAX_ROOMS)throw Error('Too many rooms');
    const buffer=encrypt({format:'blokoria-pg-backup-v2',exportedAt:new Date().toISOString(),
     rooms:rooms.rows,deviceBindings:bindings.rows,players:players.rows});
    if(buffer.length>MAX_FILE)throw Error('Backup exceeds safe size limit');
    // Exclusive create: never overwrite prior backups by accident.
    const fd=openSync(DEST,'wx',0o600);
    try{writeSync(fd,buffer)}finally{closeSync(fd)}
    console.log('PASS encrypted PostgreSQL export: '+rooms.rows.length+' rooms, '+bindings.rows.length+' device bindings');
   }catch(err){
    try{await db.query('ROLLBACK')}catch{}
    throw err;
   }
   return;
  }
  if(process.env.BLOKORIA_RESTORE_CONFIRM!=='RESTORE_TO_EMPTY_DATABASE')
   throw Error('Refusing to restore without explicit BLOKORIA_RESTORE_CONFIRM=RESTORE_TO_EMPTY_DATABASE');
  const obj=decrypt(readFileSync(DEST));
  // Validate content before opening transaction. Encryption tag prevents tampering.
  const seen=new Set(),devSeen=new Set();
  for(const item of obj.rooms){
   const code=String(item.code||'').trim();
   if(!CODE.test(code)||seen.has(code))throw Error('Invalid or duplicate room code');
   seen.add(code);
   const world=Buffer.from(item.world||'','base64');
   if(world.length!==30400)throw Error('Invalid room world length');
   if(!item.guest_profiles||typeof item.guest_profiles!=='object'||Array.isArray(item.guest_profiles))throw Error('Invalid profiles');
   if(!item.room_security||typeof item.room_security!=='object'||Array.isArray(item.room_security))throw Error('Invalid room security');
  }
  for(const item of obj.deviceBindings){
   const device=String(item.device_key||'').trim(),principal=String(item.principal_key||'').trim();
   if(!KEY.test(device)||!KEY.test(principal)||devSeen.has(device))throw Error('Invalid identity binding');
   devSeen.add(device);
  }
  const players=new Set();
  for(const item of obj.players){
   const key=item.principal_key;
   if(typeof key!=='string'||!KEY.test(key)||players.has(key))throw Error('Invalid or duplicate character');
   players.add(key);
   if(!Number.isSafeInteger(item.revision)||item.revision<0||item.revision>2147483647)throw Error('Invalid revision');
   if(!item.legacy||typeof item.legacy!=='object'||Array.isArray(item.legacy))throw Error('Invalid legacy snapshot');
   for(const room of Object.keys(item.legacy))if(!CODE.test(room))throw Error('Invalid legacy room');
   assert.deepEqual(item.progress,economy.sanitizeProgress(item.progress),'Invalid shared progress');
  }
  await db.query('BEGIN');
  try{
   await db.query("CREATE TABLE IF NOT EXISTS blokoria_room_saves (code CHAR(6) PRIMARY KEY,world BYTEA NOT NULL CHECK(octet_length(world)=30400),guest_profiles JSONB NOT NULL DEFAULT '{}'::jsonb,created_at BIGINT NOT NULL,updated_at BIGINT NOT NULL,room_security JSONB NOT NULL DEFAULT '{}'::jsonb)");
   await db.query('CREATE TABLE IF NOT EXISTS blokoria_device_bindings (device_key CHAR(64) PRIMARY KEY,principal_key CHAR(64) NOT NULL,created_at BIGINT NOT NULL)');
   await db.query('CREATE TABLE IF NOT EXISTS blokoria_link_codes (code_hash CHAR(64) PRIMARY KEY,principal_key CHAR(64) NOT NULL,expires_at BIGINT NOT NULL)');
   await db.query(recovery.schema);
   await db.query(playerProgress.schema);
   const count=await db.query('SELECT (SELECT COUNT(*) FROM blokoria_player_progress) AS players,(SELECT COUNT(*) FROM blokoria_recovery_keys) AS keys,(SELECT COUNT(*) FROM blokoria_room_saves) AS rooms,(SELECT COUNT(*) FROM blokoria_device_bindings) AS devices,(SELECT COUNT(*) FROM blokoria_link_codes) AS codes');
   if(Number(count.rows[0].players)||Number(count.rows[0].keys)||Number(count.rows[0].rooms)||Number(count.rows[0].devices)||Number(count.rows[0].codes))
    throw Error('Destination database already has player data — refusing to overwrite');
   for(const item of obj.rooms){
    await db.query('INSERT INTO blokoria_room_saves (code,world,guest_profiles,room_security,created_at,updated_at) VALUES ($1,$2,$3::jsonb,$4::jsonb,$5,$6)',
     [item.code.trim(),Buffer.from(item.world,'base64'),JSON.stringify(item.guest_profiles),JSON.stringify(item.room_security),item.created_at,item.updated_at]);
   }
   for(const item of obj.deviceBindings){
    await db.query('INSERT INTO blokoria_device_bindings (device_key,principal_key,created_at) VALUES ($1,$2,$3)',
     [item.device_key.trim(),item.principal_key.trim(),item.created_at]);
   }
   for(const item of obj.players){
    await db.query('INSERT INTO blokoria_player_progress(principal_key,progress,revision,legacy) VALUES ($1,$2,$3,$4)',
     [item.principal_key,item.progress,item.revision,item.legacy]);
   }
   // One-time pairing and recovery keys are never restored (avoid replay after rollback).
   await db.query('COMMIT');
   console.log('PASS restored encrypted backup into an EMPTY database: '+obj.rooms.length+' rooms, '+obj.deviceBindings.length+' bindings');
  }catch(err){
   try{await db.query('ROLLBACK')}catch{}
   throw err;
  }
 }finally{await db.end()}
}
await run();
