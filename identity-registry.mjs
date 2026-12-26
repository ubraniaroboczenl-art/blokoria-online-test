// Offline only. Do not initialize a replacement registry after loss of the primary.
import {Client} from 'pg';
import {randomUUID} from 'node:crypto';
import registry from './identity-registry.js';
import guard from './restore-guard.js';
const mode=process.argv[2],connectionString=process.env.BLOKORIA_DATABASE_URL;
if(!['init','repair'].includes(mode)||!connectionString||process.env.BLOKORIA_REGISTRY_CONFIRM!=='OFFLINE_ORIGINAL_PRIMARY')
 throw Error('Require init or repair, original primary URL and BLOKORIA_REGISTRY_CONFIRM=OFFLINE_ORIGINAL_PRIMARY');
const db=new Client({connectionString,connectionTimeoutMillis:3000});
try{
 await db.connect();
 await db.query('BEGIN');
 await db.query('SELECT pg_advisory_xact_lock(28640,2)');
 const stamp=await guard.stamp(db);
 let finish;
 if(mode==='init'){
  if(stamp.registry)throw Error('Already registered');
  stamp.registry=randomUUID();
  await db.query('UPDATE blokoria_restore_guard SET registry_id=$1 WHERE singleton',[stamp.registry]);
  finish=await registry.stage(db,stamp,true);
 }else{
  if(!stamp.registry)throw Error('No registry binding');
  await registry.repair(db,stamp);
 }
 await db.query('COMMIT');
 if(finish)await finish();
 console.log('PASS dedicated identity registry synchronized');
}finally{await db.end()}
