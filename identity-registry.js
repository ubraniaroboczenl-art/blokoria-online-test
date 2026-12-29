'use strict';
// Dedicated, authoritative PostgreSQL database. Single-writer LAB only.
// A pending row prevents disaster recovery even if the primary disappears
// between a revocation and its acknowledgement. Never fall back to a cache.
const {Client}=require('pg');
const {randomBytes,randomUUID,createCipheriv,createDecipheriv}=require('node:crypto');

function key(){
 const secret=process.env.BLOKORIA_REGISTRY_KEY;
 if(!/^[a-f0-9]{64}$/.test(secret||''))throw Error('Missing 32-byte registry key');
 return Buffer.from(secret,'hex');
}
function moderationKey(){
 const secret=process.env.BLOKORIA_MODERATION_KEY;
 if(!/^[a-f0-9]{64}$/.test(secret||'')||secret===process.env.BLOKORIA_REGISTRY_KEY)
  throw Error('A separate 32-byte moderation key is required');
 return Buffer.from(secret,'hex');
}
function seal(value,secret=key()){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',secret,iv);
 const body=Buffer.concat([cipher.update(JSON.stringify(value)),cipher.final()]);
 return Buffer.concat([iv,cipher.getAuthTag(),body]);
}
function open(blob,secret=key()){
 const cipher=createDecipheriv('aes-256-gcm',secret,blob.subarray(0,12));
 cipher.setAuthTag(blob.subarray(12,28));
 return JSON.parse(Buffer.concat([cipher.update(blob.subarray(28)),cipher.final()]).toString());
}
async function requireGameDatabase(db){
 const {rows}=await db.query("SELECT to_regclass('blokoria_identity_registry') AS registry");
 if(rows[0].registry)throw Error('Never use the registry as a game database');
}
async function withRegistry(work){
 const connectionString=process.env.BLOKORIA_REGISTRY_URL;
 if(!connectionString)throw Error('Dedicated registry required');
 key();
 const db=new Client({connectionString,connectionTimeoutMillis:3000,statement_timeout:5000,query_timeout:6000});
 db.on('error',()=>{}); // never print credentials or SQL parameters
 try{
  await db.connect();
  await db.query('BEGIN');
  const {rows}=await db.query("SELECT pg_is_in_recovery() AS replica,to_regclass('blokoria_restore_guard') AS game");
  if(rows[0].replica||rows[0].game)throw Error('Use a dedicated writable registry database');
  const result=await work(db);
  await db.query('COMMIT');
  return result;
 }finally{await db.end().catch(()=>{})}
}
async function read(db,allowPending=false,upgrade=false){
 const {rows}=await db.query('SELECT payload FROM blokoria_identity_registry WHERE singleton FOR UPDATE NOWAIT');
 if(rows.length!==1)throw Error('Missing identity registry');
 const state=open(rows[0].payload);
 if(state.pending&&!allowPending)throw Error('Pending registry change. Reconcile with the original primary before recovery.');
 // Only an offline refresh from the original primary may upgrade a legacy registry.
 if(upgrade&&state.moderationRef===undefined)return state;
 if(!state.moderationRef)throw Error('Refresh moderation from the original primary before recovery');
 const result=await db.query('SELECT payload FROM blokoria_moderation_snapshot WHERE singleton');
 if(result.rowCount!==1)throw Error('Missing moderation snapshot');
 const snapshot=open(result.rows[0].payload,moderationKey());
 if(snapshot.ref!==state.moderationRef||!Array.isArray(snapshot.reports))throw Error('Mismatched moderation snapshot');
 return {...state,reports:snapshot.reports};
}
// The identity record contains only an opaque reference. Replace both
// encrypted rows in one transaction, including when the last case is erased.
async function encode(db,{reports,...identity}){
 const ref=randomUUID();
 const payload=seal({ref,reports},moderationKey());
 await db.query('INSERT INTO blokoria_moderation_snapshot(payload) VALUES($1) ON CONFLICT(singleton) DO UPDATE SET payload=EXCLUDED.payload',[payload]);
 return seal({...identity,moderationRef:ref});
}
async function prepare(db){
 await db.query('CREATE TABLE IF NOT EXISTS blokoria_moderation_snapshot(singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK(singleton),payload BYTEA NOT NULL)');
}
async function write(db,state){
 const result=await db.query('UPDATE blokoria_identity_registry SET payload=$1 WHERE singleton',[await encode(db,state)]);
 if(result.rowCount!==1)throw Error('Missing identity registry');
}
function same(state,expected){
 if(!expected.registry||state.registry!==expected.registry||state.origin!==expected.origin)
  throw Error('Wrong or superseded identity registry');
 if(state.generation!==expected.generation)throw Error('Identity changes during or after restore. Discard the isolated target and repeat.');
}
async function snapshot(db,stamp){
 const people=await db.query('SELECT principal_key,session_epoch FROM blokoria_player_progress');
 const phones=await db.query('SELECT device_key,principal_key,created_at FROM blokoria_device_bindings ORDER BY device_key');
 const blocks=await require('./safety-backup').snapshot(db);
 const reports=await require('./moderation-backup').snapshot(db);
 return {...stamp,players:people.rows,bindings:phones.rows,blocks,reports};
}
// Export also captures new players who have never linked a device.
// The primary session holds the identity lock before taking its snapshot.
async function refresh(db,stamp){
 if(!stamp.registry)return;
 const next=await snapshot(db,stamp);
 await withRegistry(async reg=>{
  const previous=await read(reg,false,true);
  same(previous,stamp);
  if(!previous.moderationRef)await prepare(reg);
  await write(reg,next);
 });
}
async function check(stamp){
 if(stamp.registry)await withRegistry(async reg=>same(await read(reg),stamp));
}
// Run inside the primary transaction, after all checks, BEFORE COMMIT.
// Never publish access to a new phone until the primary commit is confirmed.
async function stage(db,stamp,initial=false){
 const next=await snapshot(db,stamp);
 const pending=randomUUID();
 await withRegistry(async reg=>{
  if(initial){
   await reg.query('CREATE TABLE blokoria_identity_registry(singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK(singleton),payload BYTEA NOT NULL)');
   await prepare(reg);
   await reg.query('INSERT INTO blokoria_identity_registry(payload) VALUES($1)',[await encode(reg,{...next,pending})]);
  }else{
   same(await read(reg),{...stamp,generation:String(BigInt(stamp.generation)-1n)});
   await write(reg,{...next,pending});
  }
 });
 return ()=>withRegistry(async reg=>{
  const state=await read(reg,true);
  same(state,stamp);
  if(state.pending!==pending)throw Error('Pending registry change no longer matches');
  await write(reg,next);
 });
}
async function repair(db,stamp){
 const next=await snapshot(db,stamp);
 await withRegistry(async reg=>{
  const state=await read(reg,true);
  if(!state.pending)throw Error('No pending registry change');
  // A crash leaves the primary at the prepared generation or exactly one behind.
  const rolledBack=BigInt(state.generation)===BigInt(stamp.generation)+1n;
  same(state,rolledBack?{...stamp,generation:state.generation}:stamp);
  await write(reg,next);
 });
}
// Consume the old origin atomically before releasing a single restored DB.
// If the final DB update was interrupted, only the same target may retry.
async function rotate(db,source,target,authorize){
 const next=await snapshot(db,target);
 await withRegistry(async reg=>{
  const state=await read(reg);
  const retry=state.origin===target.origin;
  same(state,retry?target:source);
  await authorize(retry);
  if(!retry)await write(reg,next);
 });
}
module.exports={requireGameDatabase,withRegistry,read,stage,check,refresh,repair,rotate};
