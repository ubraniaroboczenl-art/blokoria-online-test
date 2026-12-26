'use strict';
// The current primary is the authority for identity, never the old archive.
// No list of deleted accounts, nicknames or device identifiers is retained.
const {randomUUID,randomBytes}=require('node:crypto');
const {validKey}=require('./device-links');

const schema=`CREATE TABLE IF NOT EXISTS blokoria_restore_guard (
 singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK (singleton),
 origin UUID NOT NULL, generation BIGINT NOT NULL DEFAULT 0 CHECK (generation>=0),
 restored_from UUID, restored_generation BIGINT,
 released BOOLEAN NOT NULL DEFAULT true,
 CHECK ((restored_from IS NULL) = (restored_generation IS NULL))
)`;
async function initialize(db){
 await db.query(schema);
 await db.query('INSERT INTO blokoria_restore_guard(origin) VALUES ($1) ON CONFLICT(singleton) DO NOTHING',[randomUUID()]);
 const {rows}=await db.query('SELECT released FROM blokoria_restore_guard WHERE singleton');
 if(rows[0]?.released!==true)throw Error('Restored database is quarantined. Verify identities and activate it before starting LAB.');
}
async function advance(db){
 const result=await db.query('UPDATE blokoria_restore_guard SET generation=generation+1 WHERE singleton');
 if(result.rowCount!==1)throw Error('Missing restore guard');
}
async function stamp(db){
 const {rows}=await db.query('SELECT origin,generation,released,pg_is_in_recovery() AS replica FROM blokoria_restore_guard WHERE singleton');
 if(rows.length!==1||rows[0].released!==true||rows[0].replica)throw Error('A primary with initialized restore guard is required');
 return {origin:rows[0].origin,generation:rows[0].generation};
}
function match(actual,expected,exact){
 if(!expected||actual.origin!==expected.origin||!/^\d+$/.test(expected.generation))
  throw Error('Wrong source database or missing backup identity');
 if(BigInt(actual.generation)<BigInt(expected.generation))
  throw Error('Identity source predates the backup');
 if(exact&&actual.generation!==expected.generation)
  throw Error('Identity changes during or after restore. Discard the isolated target and repeat.');
}
async function recheck(current,expected){
 // READ COMMITTED: a fresh read AFTER taking the same lock as deletion and
 // recovery. Keep it until the separate target has finished committing.
 const {rows}=await current.query('SELECT pg_try_advisory_xact_lock(28640,2) AS locked');
 if(!rows[0].locked)throw Error('Identity operation in progress. Retry later.');
 match(await stamp(current),expected,true);
}
async function filter(current,archive){
 const {scrubWhere}=require('./erase-profile');
 const guard=await stamp(current);
 match(guard,archive.guard,false);
 const {rows}=await current.query('SELECT principal_key,session_epoch FROM blokoria_player_progress');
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
 const currentBindings=await current.query('SELECT device_key,principal_key,created_at FROM blokoria_device_bindings ORDER BY device_key');
 const bindings=[];
 for(const b of currentBindings.rows){
  if(!validKey(b.device_key)||!validKey(b.principal_key))throw Error('Invalid current device mapping');
  // A retired phone may have a random blocking mapping with no associated
  // character yet. Keep that denial even though there is no wallet to import.
  const denial=!active.has(b.principal_key)&&!archived.has(b.principal_key);
  if(keep.has(b.principal_key)||denial)bindings.push(b);
  else if(keep.has(b.device_key)){
   bindings.push({...b,principal_key:randomBytes(32).toString('hex')});
  }
 }
 archive.deviceBindings=bindings;
 return {guard,skipped:before-keep.size,profiles};
}
async function registerTarget(db,source){
 await db.query(schema);
 const result=await db.query(`INSERT INTO blokoria_restore_guard(origin,restored_from,restored_generation,released)
  VALUES($1,$2,$3,false) ON CONFLICT(singleton) DO NOTHING`,[randomUUID(),source.origin,source.generation]);
 if(result.rowCount!==1)throw Error('Destination already initialized. Use a new empty database.');
}
async function verifyTarget(db,current,activate=false){
 const {rows}=await db.query('SELECT restored_from AS origin,restored_generation AS generation,generation AS local FROM blokoria_restore_guard WHERE singleton');
 if(rows.length!==1||!rows[0].origin||rows[0].local!=='0')throw Error('Expected an isolated restored target');
 await recheck(current,rows[0]);
 if(activate){
  const result=await db.query(`UPDATE blokoria_restore_guard SET released=true
   WHERE singleton AND NOT released AND generation=0 AND restored_from=$1 AND restored_generation=$2`,
   [rows[0].origin,rows[0].generation]);
  if(result.rowCount!==1)throw Error('Target already activated or changed');
 }
}
module.exports={initialize,advance,stamp,filter,recheck,registerTarget,verifyTarget};
