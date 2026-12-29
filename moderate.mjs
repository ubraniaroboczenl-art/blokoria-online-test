// Private operator CLI. Never expose this connection, queue or ID to the game.
import pg from 'pg';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import restoreGuard from './restore-guard.js';
import moderation from './moderation-backup.js';
import review from './build-review.js';
const [action,id,confirmation,selection]=process.argv.slice(2);
const url=process.env.BLOKORIA_DATABASE_URL;
const actions=['audit','inspect','keep','list','show','dismiss','restrict','lift','uphold','preview','remove','restore'];
if(!url||!actions.includes(action)||(!['list','audit'].includes(action)&&!/^[a-f0-9-]{36}$/.test(id||''))){
 console.error('Ustaw BLOKORIA_DATABASE_URL. Użycie: node moderate.mjs audit | inspect ID [html] | keep ID WERSJA ZACHOWAJ | list | show ID | dismiss ID | restrict ID | lift ID | uphold ID | preview ID | remove ID KOD NUMERY | restore ID POTWIERDZ');
 process.exit(2);
}
const db=new pg.Client({connectionString:url,connectionTimeoutMillis:4000,statement_timeout:5000});
try{
 await db.connect();
 if(action==='audit'||action==='inspect'){
  await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const result=await moderation.audit(db,Date.now(),action==='inspect'?id:null);
  await db.query('COMMIT');
  if(action==='inspect'&&confirmation==='html'){
   const page=await readFile(new URL('./private-inspection.html',import.meta.url),'utf8');
   // The portable report needs neither case ID nor room code.
   const {scope,check,status,cells,clearance,version}=result[0];
   const data=JSON.stringify({scope,check,status,cells,clearance,reference:version?.slice(0,12)}).replaceAll('<','\\u003c');
   console.log(page.replace('/*DATA*/null',()=>data));
  }else for(const item of result)console.log(JSON.stringify(item));
 }else if(action==='keep'){
  if(selection!=='ZACHOWAJ'||!/^[a-f0-9]{64}$/.test(confirmation||''))throw Error();
  await db.query('BEGIN');
  await moderation.keepMap(db,id,confirmation);
  await db.query('COMMIT');
  console.log('Zatwierdzono zachowanie tej wersji mapy. Baza nadal jest w kwarantannie.');
 }else await operate();
}catch{
 await db.query('ROLLBACK').catch(()=>{});
 console.error('Nie potwierdzono operacji. Sprawdź dostęp, stan sprawy, podgląd i wybór bloków.');
 process.exitCode=1;
}finally{await db.end()}
async function operate(){
 const now=Date.now(),cutoff=now-moderation.retention;
 await db.query('BEGIN');
 const mutation=!['list','show','preview'].includes(action);
 if(mutation)await db.query('SELECT pg_advisory_xact_lock(28640,2)');
 const guard=await db.query('SELECT released FROM blokoria_restore_guard WHERE singleton');
 if(!guard.rows[0]?.released)throw Error();
 const list=action==='list';
 const {rows}=await db.query(`SELECT * FROM blokoria_reports
   WHERE (created>$1 OR until_ms>$2) AND ${list?
    "(status IN ('open','queued','restoring','conflict') OR until_ms>$2 OR (appeal IS NOT NULL AND outcome IS NULL))":
    'id=$3'} ORDER BY created ${list?'':'FOR UPDATE'}`,list?[cutoff,now]:[cutoff,now,id]);
 if(!list&&!rows.length)throw Error();
 if(list||action==='show'){
  for(const r of rows){
   const {id,room,category,evidence,status,appeal,outcome,picks}=r;
   console.log(JSON.stringify({id,room,category,evidence,status,appeal,outcome,picks,
    known:!!r.target,created:new Date(+r.created).toISOString(),until:+r.until_ms?new Date(+r.until_ms).toISOString():null}));
  }
  console.log('Liczba spraw:',rows.length);
 }else{
  const r=rows[0],open=r.status==='open',active=r.status==='restricted';
  const building=r.category==='build',pending=r.appeal&&!r.outcome;
  if(action==='preview'&&open&&building&&r.target&&r.area?.length){
   const token=randomUUID();
   await db.query('UPDATE blokoria_reports SET preview=$1,preview_until=$2 WHERE id=$3',[token,now+600000,id]);
   console.log(JSON.stringify({token,room:r.room,cells:r.area.map(({x,y,z,block},i)=>({i,x,y,z,block}))}));
  }else if(action==='remove'&&open&&building&&confirmation===r.preview&&now<Number(r.preview_until)&&
           /^\d{1,3}(,\d{1,3}){0,24}$/.test(selection||'')){
   const picks=selection.split(',').map(Number);
   if(!review.selected({...r,picks}))throw Error();
   await db.query("UPDATE blokoria_reports SET status='queued',picks=$1,preview=NULL,preview_until=NULL WHERE id=$2",[JSON.stringify(picks),id]);
  }else if(action==='restore'&&r.status==='removed'&&confirmation==='POTWIERDZ'){
   await db.query("UPDATE blokoria_reports SET status='restoring' WHERE id=$1",[id]);
  }else if(action==='restrict'&&open&&!building&&r.target){
   await db.query("UPDATE blokoria_reports SET status='restricted',until_ms=$1,ticket=$2 WHERE id=$3",[now+86400000,randomUUID(),id]);
  }else if(action==='lift'&&active){
   await db.query("UPDATE blokoria_reports SET status='lifted',until_ms=0,outcome='accepted' WHERE id=$1",[id]);
  }else if(action==='uphold'&&pending&&(active||r.status==='removed')){
   await db.query("UPDATE blokoria_reports SET outcome='denied' WHERE id=$1",[id]);
  }else if(action==='dismiss'&&open){
   await db.query("UPDATE blokoria_reports SET status='dismissed' WHERE id=$1",[id]);
  }else throw Error();
 }
 const finish=mutation&&await restoreGuard.advance(db);
 await db.query('COMMIT');
 if(finish)await finish().catch(()=>console.error('[registry] check pending change before recovery'));
 if(mutation)console.log(['remove','restore'].includes(action)?
  'Przekazano do weryfikacji serwera. Sprawdź wynik poleceniem show.':'Zapisano decyzję.');
}
