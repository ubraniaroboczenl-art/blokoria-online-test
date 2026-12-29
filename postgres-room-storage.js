'use strict';
// Postgres adapter for BLOKORIA 2.0 LAB. Enabled ONLY when BLOKORIA_DATABASE_URL
// is set. Do not log the connection URL or store raw guest tokens.
const playerProgress=require('./player-progress');
const removal=require('./erase-profile');
const {Pool}=require('pg');
const {sanitizeProfile}=require('./room-storage.js');
const protection=require('./block-protection.js');
const recovery=require('./recovery');
const deviceLinks=require('./device-links.js');
const WORLD_BYTES=40*19*40;
const ROOM_CODE=/^[A-F0-9]{6}$/;
const GUEST_HASH=/^[a-f0-9]{64}$/;
const LIMIT_PROFILES=100;
const CREATE_TABLE=[
 'CREATE TABLE IF NOT EXISTS blokoria_room_saves (',
 'code CHAR(6) PRIMARY KEY,',
 'world BYTEA NOT NULL CHECK(octet_length(world)=30400),',
 "guest_profiles JSONB NOT NULL DEFAULT '{}'::jsonb,",
 'created_at BIGINT NOT NULL,',
 "updated_at BIGINT NOT NULL, room_security JSONB NOT NULL DEFAULT '{}'::jsonb)"
].join(' ');
const INSERT=[
 'INSERT INTO blokoria_room_saves (code,world,guest_profiles,created_at,updated_at,room_security)',
 'VALUES ($1,$2,$3::jsonb,$4,$5,$6::jsonb)',
 'ON CONFLICT (code) DO UPDATE SET',
 'world=EXCLUDED.world,',
 'guest_profiles=EXCLUDED.guest_profiles,',
 'updated_at=EXCLUDED.updated_at,',
 'room_security=EXCLUDED.room_security'
].join(' ');
function createPostgresRoomStore(connectionString=process.env.BLOKORIA_DATABASE_URL,onDelay=()=>{}){
 if(!connectionString||typeof connectionString!=='string')throw Error('Missing PostgreSQL URL');
 const pool=new Pool({connectionString,max:3,connectionTimeoutMillis:3000,idleTimeoutMillis:20000,
  statement_timeout:4500,query_timeout:5500});
 const safety=require('./safety').create(pool);
 // pg emits errors on idle pooled connections and on checked-out clients.
 // A broken connection is discarded by pg. Its active query also rejects.
 function interrupted(){
  console.warn('[postgres-room-storage] connection interrupted');
 }
 pool.on('error',interrupted);
 pool.on('acquire',client=>client.on('error',interrupted));
 pool.on('release',(_err,client)=>client.removeListener('error',interrupted));
 const knownCodes=new Set();
 function cleanProfiles(value){
  if(!value||typeof value!=='object'||Array.isArray(value))return new Map();
  return new Map(Object.entries(value).filter(([id])=>GUEST_HASH.test(id)).slice(0,LIMIT_PROFILES)
   .map(([id,profile])=>[id,sanitizeProfile(profile)]));
 }
 function serialize(room){
  if(!ROOM_CODE.test(room.code)||room.world?.length!==WORLD_BYTES)throw Error('Invalid room snapshot');
  room.guestProfiles??=new Map();
  for(const ws of room.members||[])if(ws.guestKey&&GUEST_HASH.test(ws.guestKey)&&ws.profile)
   room.guestProfiles.set(ws.guestKey,sanitizeProfile(ws.profile));
  const entries=[...room.guestProfiles].filter(([id])=>GUEST_HASH.test(id)).slice(0,LIMIT_PROFILES);
  return [
   room.code,Buffer.from(room.world),
   JSON.stringify(Object.fromEntries(entries.map(([id,p])=>[id,sanitizeProfile(p)]))),
   room.createdAt||Date.now(),Date.now(),JSON.stringify(protection.encode(room))
  ];
 }
 async function load(){
  // Fail startup rather than pretend persistence works if configured DB is down.
  await require('./identity-registry').requireGameDatabase(pool);
  await pool.query(CREATE_TABLE);
  await pool.query("ALTER TABLE blokoria_room_saves ADD COLUMN IF NOT EXISTS room_security JSONB NOT NULL DEFAULT '{}'::jsonb");
  await pool.query('CREATE TABLE IF NOT EXISTS blokoria_device_bindings ('+
   'device_key CHAR(64) PRIMARY KEY, principal_key CHAR(64) NOT NULL, created_at BIGINT NOT NULL)');
  await pool.query('CREATE TABLE IF NOT EXISTS blokoria_link_codes ('+
   'code_hash CHAR(64) PRIMARY KEY, principal_key CHAR(64) NOT NULL, expires_at BIGINT NOT NULL)');
  await pool.query(recovery.schema);
  await pool.query(playerProgress.schema);
  await require('./restore-guard').initialize(pool);
  await pool.query("ALTER TABLE blokoria_player_progress ADD COLUMN IF NOT EXISTS session_epoch TEXT NOT NULL DEFAULT ''");
  await safety.load();
  await pool.query('CREATE INDEX IF NOT EXISTS blokoria_link_codes_expiry_idx ON blokoria_link_codes(expires_at)');
  const {rows}=await pool.query('SELECT code FROM blokoria_room_saves');
  for(const row of rows)if(ROOM_CODE.test(row.code.trim()))knownCodes.add(row.code.trim());
  console.log('[postgres-room-storage] ready; existing saved rooms: '+knownCodes.size);
  return []; // Rooms are restored lazily, only when a player enters their code.
 }
 async function findRoom(code){
  if(!ROOM_CODE.test(code))return null;
  const {rows}=await pool.query('SELECT code,world,guest_profiles,created_at,room_security FROM blokoria_room_saves WHERE code=$1',[code]);
  if(!rows.length)return null;
  const row=rows[0],world=row.world;
  if(!Buffer.isBuffer(world)||world.length!==WORLD_BYTES)throw Error('Corrupt persisted room: '+code);
  return {
   code,world:Uint8Array.from(world),members:new Set(),
   guestProfiles:cleanProfiles(row.guest_profiles),
   ...protection.decode(row.room_security),
   createdAt:Number(row.created_at)
  };
 }
 async function reserveRoom(room){
  if(!ROOM_CODE.test(room.code))return false;
  const values=serialize(room);
  const {rowCount}=await pool.query(
   'INSERT INTO blokoria_room_saves (code,world,guest_profiles,created_at,updated_at,room_security) '+
   'VALUES ($1,$2,$3::jsonb,$4,$5,$6::jsonb) ON CONFLICT (code) DO NOTHING',values
  );
  if(rowCount===1)knownCodes.add(room.code);
  return rowCount===1;
 }

 // All identities are SHA-256 device hashes, never raw browser tokens.
 const resolveDeviceKey=device=>recovery.resolve(pool,device);
 async function issueDeviceLink(principalKey,device){
  if(!deviceLinks.validKey(principalKey))return null;
  const result=await recovery.transaction(pool,async db=>{
   if(await recovery.resolve(db,device)!==principalKey)return {ok:false};
   const code=deviceLinks.makeCode(),raw=deviceLinks.parseCode(code),expiresAt=Date.now()+deviceLinks.TTL;
   await db.query('DELETE FROM blokoria_link_codes WHERE principal_key=$1 OR expires_at<$2',
    [principalKey,Date.now()]);
   await db.query('INSERT INTO blokoria_link_codes (code_hash,principal_key,expires_at) VALUES($1,$2,$3)',
    [deviceLinks.codeHash(raw),principalKey,expiresAt]);
   return {ok:true,link:{code,expiresAt}};
  });
  return result.link;
 }
 async function redeemDeviceLink(code,deviceKey){
  const raw=deviceLinks.parseCode(code);
  if(!raw||!deviceLinks.validKey(deviceKey))return {ok:false,reason:'invalid'};
  return recovery.transaction(pool,async db=>{
   const {rows}=await db.query(
    'DELETE FROM blokoria_link_codes WHERE code_hash=$1 RETURNING principal_key,expires_at',
    [deviceLinks.codeHash(raw)]);
   if(!rows.length||Number(rows[0].expires_at)<=Date.now())return {ok:false,reason:'expired'};
   const principalKey=rows[0].principal_key;
   if(principalKey===deviceKey)return {ok:false,reason:'same'};
   const reason=await recovery.unavailable(db,deviceKey);
   if(reason)return {ok:false,reason};
   await db.query(
    'INSERT INTO blokoria_device_bindings (device_key,principal_key,created_at) VALUES ($1,$2,$3)',
    [deviceKey,principalKey,Date.now()]);
   return {ok:true};
  });
 }
 // A player can act in two rooms within one save interval. Snapshot all dirty
 // rooms and their shared balances together, then commit them as one unit.
 const players=playerProgress.postgresProgress(pool);
 const pending=new Map(),changedKeys=new Set();
 let timer=null,writing=null,closing=false,unconfirmed=null,delayed=false;
 function report(value){
  if(delayed===value)return;
  delayed=value;
  onDelay(value);
 }
 function arm(delay=300){
  if(timer||writing||closing||deleting||!pending.size)return;
  timer=setTimeout(()=>{
   timer=null;
   void save().then(()=>arm(),()=>arm(1500));
  },delay);
  timer.unref?.();
 }
 function schedule(room){
  if(closing)return;
  pending.set(room.code,room);
  for(const member of room.members)if(member.guestKey)changedKeys.add(member.guestKey);
  arm();
 }
 // Join the existing batched writer. Only the transaction that picked up
 // this request (or a later one) may confirm it, never an older in-flight save.
 const receipts=new Set();
 function checkpoint(room){
  if(closing||deleting||delayed)return false;
  schedule(room);
  return new Promise(resolve=>{
   const done=ok=>{clearTimeout(timer);receipts.delete(done);resolve(ok)};
   const timer=setTimeout(()=>done(false),8500);
   receipts.add(done);
  });
 }
 async function commit(){
  const db=await pool.connect();
  let rooms,keys,batch=[],discard=false;
  try{
   await db.query('BEGIN');
   // A previous COMMIT may have reached PostgreSQL even though its reply
   // never reached us. Resolve that before taking the next live snapshot.
   if(unconfirmed){
    await players.reconcile(db,unconfirmed);
    unconfirmed=null;
   }
   batch=[...receipts];
   rooms=[...pending.values()];
   keys=[...changedKeys];
   pending.clear();changedKeys.clear();
   const records=rooms.map(serialize);
   // Save the new map and the disposition together. Keep the work item
   // through retries, including a lost COMMIT reply. Never replay a removal.
   const reviews=rooms.flatMap(room=>[...(room.reviewWrites?.values()||[])].map(item=>({room,item})));
   const changes=players.snapshot(keys);
   if(reviews.length)await db.query('SELECT pg_advisory_xact_lock(28640,2)');
   await players.write(db,changes);
   for(const values of records)await db.query(INSERT,values);
   let reviewed=0;
   for(const {item} of reviews){
    const result=await db.query(`UPDATE blokoria_reports SET status=$1,marker=$2,
     ticket=CASE WHEN $1='removed' THEN gen_random_uuid() ELSE ticket END,
     outcome=CASE WHEN $1='restored' THEN 'accepted' WHEN $1='conflict' THEN 'conflict' ELSE outcome END
     WHERE id=$3 AND status=$4`,[item.status,item.marker,item.id,item.previous]);
    reviewed+=result.rowCount;
   }
   const finish=reviewed&&await require('./restore-guard').advance(db);
   unconfirmed=changes;
   await db.query('COMMIT');
   if(finish)await finish().catch(()=>console.error('[registry] check pending change before recovery'));
   for(const {room,item} of reviews)room.reviewWrites.delete(item.id);
   players.committed(changes);
   for(const done of batch)done(true);
   unconfirmed=null;
  }catch(err){
   // Discard the connection, rolling back any open transaction even if
   // a timed-out query is still in flight. Never replay actions or old totals.
   discard=true;
   if(rooms)for(const room of rooms)pending.set(room.code,room);
   if(keys)for(const key of keys)changedKeys.add(key);
   throw err;
  }finally{db.release(discard)}
 }
 function save(){
  if(writing)return writing;
  if(!pending.size)return Promise.resolve();
  const slow=setTimeout(()=>report(true),2000);
  writing=commit().then(()=>report(false),err=>{
   if(!delayed)console.error('[postgres-room-storage] save failed, retrying');
   report(true);
   for(const done of receipts)done(false);
   throw err;
  }).finally(()=>{clearTimeout(slow);writing=null});
  return writing;
 }
 // Serialize deletion with the ordinary snapshot writer. Live edits by other
 // players stay queued and are serialized from sanitized objects on release.
 let deleting=false;
 async function eraseProfile(proof,apply){
  if(deleting||closing||delayed)return false;
  deleting=true;
  clearTimeout(timer);timer=null;
  try{
   if(writing)await writing;
   if(pending.size)await save();
   if(!await removal.erase(pool,proof,report))return false;
   apply();
   changedKeys.delete(proof.key);
   players.forget(proof.key);
   return true;
  }finally{
   deleting=false;
   if(!unconfirmed&&!pending.size)report(false);
   arm();
  }
 }
 async function flush(rooms){
  for(const room of rooms)if(room.members.size)schedule(room);
  closing=true;
  clearTimeout(timer);
  // Stay within the game server's 10 second shutdown grace period.
  const deadline=Date.now()+7000;
  try{
   if(writing)await writing.catch(()=>{});
   while(pending.size){
    try{await save()}
    catch(err){
     if(Date.now()>=deadline)throw err;
     await new Promise(resolve=>setTimeout(resolve,400));
    }
   }
  }finally{await pool.end()}
 }
 // Readiness only. No account data, no synthetic write and no extra pool.
 async function probe(){
  const {rows}=await pool.query(`SELECT released AND NOT pg_is_in_recovery()
   AND current_setting('transaction_read_only')='off'
   AND has_table_privilege('blokoria_room_saves','INSERT')
   AND has_table_privilege('blokoria_room_saves','UPDATE')
   AND has_table_privilege('blokoria_player_progress','UPDATE') AS ready
   FROM blokoria_restore_guard WHERE singleton`);
  return rows[0]?.ready===true;
 }
 // Sample separately from readiness. Skip this low-priority read when saves are delayed.
 async function databaseBytes(){
  if(delayed||closing||pool.waitingCount)throw Error('Capacity check deferred');
  const {rows}=await pool.query('SELECT pg_database_size(current_database()) AS bytes');
  return rows[0].bytes;
 }
 return {audience:require("./audience").postgresCounters(pool),enabled:true,probe,databaseBytes,mode:'postgres',safety,get delayed(){return delayed},load,findRoom,reserveRoom,progressFor:players.progressFor,
  hasCode:code=>knownCodes.has(code),schedule,checkpoint,flush,
  sessionEpoch:players.epoch,eraseProfile,fromRecovery:hash=>removal.fromRecovery(pool,hash),
  canResume:async key=>(await pool.query('SELECT 1 FROM blokoria_player_progress WHERE principal_key=$1',[key])).rowCount>0,
  resolveDeviceKey,issueDeviceLink,redeemDeviceLink,...recovery.createRecovery(pool)};
}
module.exports={createPostgresRoomStore};
