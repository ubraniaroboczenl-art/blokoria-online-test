'use strict';
// The authority is either the live primary or its dedicated identity registry.
const registry=require('./identity-registry');
const integrity=require('./restore-integrity');
// No list of deleted accounts, nicknames or device identifiers is retained.
const {randomUUID,randomBytes}=require('node:crypto');
const {validKey}=require('./device-links');

const schema=`CREATE TABLE IF NOT EXISTS blokoria_restore_guard (
 singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK (singleton),
 origin UUID NOT NULL, generation BIGINT NOT NULL DEFAULT 0 CHECK (generation>=0),
 registry_id UUID, restored_from UUID, restored_generation BIGINT,
 released BOOLEAN NOT NULL DEFAULT true,
 CHECK ((restored_from IS NULL) = (restored_generation IS NULL))
)`;
async function initialize(db){
 await db.query(schema);
 await db.query('ALTER TABLE blokoria_restore_guard ADD COLUMN IF NOT EXISTS registry_id UUID');
 await db.query('INSERT INTO blokoria_restore_guard(origin) VALUES ($1) ON CONFLICT(singleton) DO NOTHING',[randomUUID()]);
 const {rows}=await db.query('SELECT released,registry_id FROM blokoria_restore_guard WHERE singleton');
 if(rows[0]?.released!==true)throw Error('Restored database is quarantined. Verify identities and activate it before starting LAB.');
 if(rows[0].registry_id)await registry.check(await stamp(db));
 else if(process.env.BLOKORIA_REGISTRY_URL)throw Error('Primary not enrolled in registry');
}
async function advance(db){
 const result=await db.query('UPDATE blokoria_restore_guard SET generation=generation+1 WHERE singleton RETURNING registry_id');
 if(result.rowCount!==1)throw Error('Missing restore guard');
 if(result.rows[0].registry_id)return registry.stage(db,await stamp(db));
}
async function stamp(db){
 const {rows}=await db.query('SELECT origin,generation,registry_id,released,pg_is_in_recovery() AS replica FROM blokoria_restore_guard WHERE singleton');
 if(rows.length!==1||rows[0].released!==true||rows[0].replica)throw Error('A primary with initialized restore guard is required');
 return {origin:rows[0].origin,generation:rows[0].generation,registry:rows[0].registry_id};
}
function match(actual,expected,exact){
 if(!expected||(actual.registry||null)!==(expected.registry||null)||actual.origin!==expected.origin||!/^\d+$/.test(expected.generation))
  throw Error('Wrong source database or missing backup identity');
 if(BigInt(actual.generation)<BigInt(expected.generation))
  throw Error('Identity source predates the backup');
 if(exact&&actual.generation!==expected.generation)
  throw Error('Identity changes during or after restore. Discard the isolated target and repeat.');
}
async function recheck(current,expected){
 if(!current){
  if(!expected.registry)throw Error('Missing registry binding');
  return registry.check(expected);
 }
 if(expected.registry)throw Error('Dedicated registry required');
 // READ COMMITTED: a fresh read AFTER taking the same lock as deletion and
 // recovery. Keep it until the separate target has finished committing.
 const {rows}=await current.query('SELECT pg_try_advisory_xact_lock(28640,2) AS locked');
 if(!rows[0].locked)throw Error('Identity operation in progress. Retry later.');
 match(await stamp(current),expected,true);
}
async function filter(current,archive){
 const {scrubWhere}=require('./erase-profile');
 const guard=current?await stamp(current):await registry.withRegistry(reg=>registry.read(reg));
 if(Boolean(guard.registry)===Boolean(current))throw Error('Wrong identity authority');
 match(guard,archive.guard,false);
 const rows=current?(await current.query('SELECT principal_key,session_epoch FROM blokoria_player_progress')).rows:guard.players;
 const active=new Map(rows.map(p=>[p.principal_key,p.session_epoch]));
 const before=archive.players.length;
 const archived=new Set(archive.players.map(p=>p.principal_key));
 // A device can create another character under its old default principal
 // after deletion. Only an exact incarnation may inherit the old possessions.
 archive.players=archive.players.filter(p=>active.has(p.principal_key)&&active.get(p.principal_key)===p.session_epoch);
 const keep=new Set(archive.players.map(p=>p.principal_key));
 const exclude=key=>!keep.has(key);
 let profiles=0;
 for(const room of archive.rooms){
  for(const key of Object.keys(room.guest_profiles)){
   if(exclude(key)){delete room.guest_profiles[key];profiles++}
  }
  scrubWhere(room.room_security,exclude);
 }
 // Recovery can have revoked the original phone since the snapshot. Its
 // explicit mapping must mask the server's fallback device == principal.
 const currentBindings=current?(await current.query('SELECT device_key,principal_key,created_at FROM blokoria_device_bindings ORDER BY device_key')).rows:guard.bindings;
 const bindings=[];
 for(const b of currentBindings){
  if(!validKey(b.device_key)||!validKey(b.principal_key))throw Error('Invalid current device mapping');
  // A retired phone may have a random blocking mapping with no associated
  // character yet. Keep that denial even though there is no wallet to import.
  const denial=!active.has(b.principal_key)&&!archived.has(b.principal_key);
  if(keep.has(b.principal_key)||denial)bindings.push(b);
  else if(keep.has(b.device_key)){
   bindings.push({...b,principal_key:randomBytes(32).toString('hex')});
  }
 }
 const safetyBackup=require('./safety-backup');
 const latest=current?await safetyBackup.snapshot(current):guard.blocks;
 archive.blocks=safetyBackup.reconcile(archive,latest,keep);
 const moderation=require('./moderation-backup');
 const reports=current?await moderation.snapshot(current):guard.reports;
 archive.reports=moderation.reconcile(reports,keep);
 archive.deviceBindings=bindings;
 return {guard,skipped:before-keep.size,profiles,omittedReports:reports.length-archive.reports.length};
}
async function registerTarget(db,source){
 await db.query(schema);
 const result=await db.query(`INSERT INTO blokoria_restore_guard(origin,restored_from,restored_generation,released,registry_id)
  VALUES($1,$2,$3,false,$4) ON CONFLICT(singleton) DO NOTHING`,[randomUUID(),source.origin,source.generation,source.registry]);
 if(result.rowCount!==1)throw Error('Destination already initialized. Use a new empty database.');
}
async function verifyTarget(db,current,activate=false){
 await db.query('BEGIN');
 try{
  await checkTarget(db,current,activate);
  await db.query('COMMIT');
 }catch(err){
  await db.query('ROLLBACK').catch(()=>{});
  throw err;
 }
}
async function checkTarget(db,current,activate){
 const {rows}=await db.query('SELECT registry_id AS registry,origin AS target,released,restored_from AS origin,restored_generation AS generation,generation AS local FROM blokoria_restore_guard WHERE singleton FOR UPDATE NOWAIT');
 if(rows.length!==1||!rows[0].origin||rows[0].local!=='0')throw Error('Expected an isolated restored target');
 const source=rows[0];
 if(activate&&source.released)throw Error('Target already activated or changed');
 const moderation=require('./moderation-backup');
 if(!activate&&source.released){
  await recheck(current,source);
  throw Error('Expected quarantined database');
 }
 await moderation.lockReview(db);
 await integrity.lock(db);
 async function authorize(retry=false){
  if(activate)await moderation.requireClearance(db,retry);
  await integrity.check(db,activate);
 }
 if(activate&&source.registry&&!current){
  await registry.rotate(db,source,{origin:source.target,generation:'0',registry:source.registry},authorize);
 }else{
  await recheck(current,source);
  await authorize();
 }
 if(activate){
  const result=await db.query(`UPDATE blokoria_restore_guard SET released=true
   WHERE singleton AND NOT released AND generation=0 AND restored_from=$1 AND restored_generation=$2`,
   [rows[0].origin,rows[0].generation]);
  if(result.rowCount!==1)throw Error('Target already activated or changed');
 }
}
module.exports={initialize,advance,stamp,filter,recheck,registerTarget,verifyTarget};
