'use strict';
// Single-writer LAB. Never accept a player ID, nickname or room code as proof.
const {randomBytes}=require('node:crypto');
const recovery=require('./recovery');
const {validKey}=require('./device-links');
const {guestKey}=require('./room-storage');
const probe=guestKey('cd'.repeat(32)); // Disposable CI fixture, public test credential.
const randomKey=()=>randomBytes(32).toString('hex');

function scrubWhere(security,exclude){
 if(!security)return;
 if(security.ownerKey&&exclude(security.ownerKey))security.ownerKey=null;
 for(const [index,owner] of Object.entries(security.marks||{}))
  if(owner&&exclude(owner))security.marks[index]=null; // keep the no-repeat-reward marker
 for(const [id,p] of Object.entries(security.plots||{})){
  if(exclude(p.ownerKey))delete security.plots[id];
  else if(p.grants)p.grants=p.grants.filter(g=>!exclude(g.key));
 }
 // Anonymous contribution per room, never shared across rooms. Do not reopen
 // a completed mission or take an offline teammate's unclaimed reward away.
 const m=security.guardians;
 if(m?.helpers)m.helpers=m.helpers.map(k=>exclude(k)?randomKey():k);
}
function scrub(security,key){scrubWhere(security,value=>value===key)}
function forget(room,key){
 room.guestProfiles.delete(key);
 scrub(room,key);
 for(const [index,owner] of room.blockMarks||[])if(owner===key)room.blockMarks.set(index,null);
}

async function fromRecovery(db,hash){
 if(!validKey(hash))return null;
 const {rows}=await db.query('SELECT principal_key, room_code FROM blokoria_recovery_keys WHERE key_hash=$1',[hash]);
 return rows[0];
}

async function erase(pool,proof,onDelay){
 const {key,hash,device}=proof;
 if(!validKey(key)||key===probe)return false;
 let staged=false;
 try{
  const result=await recovery.transaction(pool,async db=>{
   const authorized=hash?(await fromRecovery(db,hash))?.principal_key:await recovery.resolve(db,device);
   if(authorized!==key)return {ok:false};
   // Lock the canonical profile before editing ANY rooms. No partial deletion.
   const account=await db.query('SELECT 1 FROM blokoria_player_progress WHERE principal_key=$1 FOR UPDATE',[key]);
   if(!account.rowCount)return {ok:false};
   const {rows}=await db.query(
    'SELECT code,room_security FROM blokoria_room_saves WHERE guest_profiles ? $1 OR strpos(room_security::text,$1)>0 FOR UPDATE',[key]);
   for(const {code,room_security:security} of rows){
    scrub(security,key);
    await db.query('UPDATE blokoria_room_saves SET guest_profiles=guest_profiles-$1::text,room_security=$2,updated_at=$3 WHERE code=$4',
     [key,security,Date.now(),code]);
   }
   await db.query('DELETE FROM blokoria_blocks WHERE actor=$1 OR target=$1',[key]);
   await db.query('DELETE FROM blokoria_reports WHERE actor=$1 OR target=$1',[key]);
   await db.query('DELETE FROM blokoria_link_codes WHERE principal_key=$1',[key]);
   await db.query('DELETE FROM blokoria_recovery_keys WHERE principal_key=$1',[key]);
   const bindings=await db.query('DELETE FROM blokoria_device_bindings WHERE principal_key=$1 RETURNING device_key',[key]);
   // A retired phone can have a new character after recovery. Removing that
   // character must NEVER give the phone its old, recovered character back.
   for(const {device_key:id} of bindings.rows){
    if(id===key)continue;
    const existing=await db.query('SELECT 1 FROM blokoria_player_progress WHERE principal_key=$1',[id]);
    if(existing.rowCount)await db.query('INSERT INTO blokoria_device_bindings(device_key,principal_key,created_at) VALUES ($1,$2,$3)',[id,randomKey(),Date.now()]);
   }
   await db.query('DELETE FROM blokoria_player_progress WHERE principal_key=$1',[key]);
   staged=true;
   return {ok:true};
  });
  return result.ok;
 }catch{
  if(!staged)return false;
  // COMMIT reply lost. Keep the write barrier until the same advisory lock
  // has been reacquired, so a stale cache can never recreate a deleted player.
  onDelay(true);
  for(;;){
   try{
    const check=await recovery.transaction(pool,async db=>({
     ok:true,deleted:!(await db.query('SELECT 1 FROM blokoria_player_progress WHERE principal_key=$1',[key])).rowCount
    }),{changesIdentity:false});
    return check.deleted;
   }catch{await new Promise(resolve=>setTimeout(resolve,750))}
  }
 }
}
module.exports={erase,forget,fromRecovery,probe,scrubWhere};
