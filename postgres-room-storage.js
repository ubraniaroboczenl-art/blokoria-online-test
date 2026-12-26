'use strict';
// Postgres adapter for BLOKORIA 2.0 LAB. Enabled ONLY when BLOKORIA_DATABASE_URL
// is set. Do not log the connection URL or store raw guest tokens.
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
function createPostgresRoomStore(connectionString=process.env.BLOKORIA_DATABASE_URL){
 if(!connectionString||typeof connectionString!=='string')throw Error('Missing PostgreSQL URL');
 const pool=new Pool({connectionString,max:3,connectionTimeoutMillis:7000,idleTimeoutMillis:20000});
 const pending=new Map(),inFlight=new Map(),knownCodes=new Set();
 const failures=new Map();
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
  await pool.query(CREATE_TABLE);
  await pool.query("ALTER TABLE blokoria_room_saves ADD COLUMN IF NOT EXISTS room_security JSONB NOT NULL DEFAULT '{}'::jsonb");
  await pool.query('CREATE TABLE IF NOT EXISTS blokoria_device_bindings ('+
   'device_key CHAR(64) PRIMARY KEY, principal_key CHAR(64) NOT NULL, created_at BIGINT NOT NULL)');
  await pool.query('CREATE TABLE IF NOT EXISTS blokoria_link_codes ('+
   'code_hash CHAR(64) PRIMARY KEY, principal_key CHAR(64) NOT NULL, expires_at BIGINT NOT NULL)');
  await pool.query(recovery.schema);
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
 function queueSave(room){
  const values=serialize(room),code=room.code;
  // Serialize writes per room, so an older delayed write cannot overwrite a newer one.
  const prior=inFlight.get(code)||Promise.resolve();
  const task=prior.catch(()=>{}).then(()=>pool.query(INSERT,values));
  inFlight.set(code,task);
  task.then(()=>{
   failures.delete(code);
   if(inFlight.get(code)===task)inFlight.delete(code);
  },err=>{
   failures.set(code,err);
   if(inFlight.get(code)===task)inFlight.delete(code);
   console.error('[postgres-room-storage] save failed for '+code+': '+err.message);
  });
  return task;
 }
 function schedule(room){
  const code=room.code;
  const old=pending.get(code);
  if(old)clearTimeout(old.timer);
  const timer=setTimeout(()=>{
   pending.delete(code);
   queueSave(room).catch(()=>{});
  },300);
  timer.unref?.();
  pending.set(code,{timer,room});
 }
 async function flush(rooms){
  for(const {timer} of pending.values())clearTimeout(timer);
  pending.clear();
  const jobs=[];
  for(const room of rooms)jobs.push(queueSave(room));
  const result=await Promise.allSettled([...jobs,...inFlight.values()]);
  const failed=result.find(r=>r.status==='rejected');
  if(failed)throw failed.reason;
  if(failures.size)throw [...failures.values()][0];
  await pool.end();
 }
 return {enabled:true,mode:'postgres',load,findRoom,reserveRoom,
  hasCode:code=>knownCodes.has(code),schedule,flush,
  resolveDeviceKey,issueDeviceLink,redeemDeviceLink,...recovery.createRecovery(pool)};
}
module.exports={createPostgresRoomStore};
