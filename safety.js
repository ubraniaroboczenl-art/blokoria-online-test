'use strict';
const {randomUUID}=require('node:crypto');
const {N,Y,index}=require('./world-generator');
const {protectedBy}=require('./block-protection');
const {transaction}=require('./recovery');
const DAY=86400000;
const schema=`
 CREATE TABLE IF NOT EXISTS blokoria_blocks(
  id uuid PRIMARY KEY, actor text NOT NULL, target text NOT NULL, label text NOT NULL,
  UNIQUE(actor,target),CHECK(actor<>target));
 CREATE TABLE IF NOT EXISTS blokoria_reports(
  id uuid PRIMARY KEY, actor text NOT NULL, target text, room text NOT NULL,
  category text NOT NULL, evidence jsonb NOT NULL, created bigint NOT NULL,
  status text NOT NULL DEFAULT 'open', until_ms bigint NOT NULL DEFAULT 0);
 ALTER TABLE blokoria_reports
  ADD COLUMN IF NOT EXISTS area jsonb,
  ADD COLUMN IF NOT EXISTS picks jsonb,
  ADD COLUMN IF NOT EXISTS marker uuid,
  ADD COLUMN IF NOT EXISTS preview uuid,
  ADD COLUMN IF NOT EXISTS preview_until bigint,
  ADD COLUMN IF NOT EXISTS ticket uuid,
  ADD COLUMN IF NOT EXISTS appeal text,
  ADD COLUMN IF NOT EXISTS outcome text;
 CREATE UNIQUE INDEX IF NOT EXISTS blokoria_ticket ON blokoria_reports(ticket) WHERE ticket IS NOT NULL;
 CREATE INDEX IF NOT EXISTS blokoria_reports_actor ON blokoria_reports(actor,created)`;
// One active LAB writer. State is shared by all sessions of a character.
function create(pool){
 const blocks=new Map(),busy=new Set();
 let limits=new Map(),decisions=new Map();
 function list(key){return [...(blocks.get(key)?.values()||[])].map(({id,label,target})=>({id,label:restricted(target)?'Gracz':label}))}
 function add(row){
  if(!blocks.has(row.actor))blocks.set(row.actor,new Map());
  blocks.get(row.actor).set(row.target,row);
 }
 function hidden(a,b){return !!(blocks.get(a)?.has(b)||blocks.get(b)?.has(a))}
 function restricted(key){return (limits.get(key)||0)>Date.now()}
 function forget(key){
  blocks.delete(key);limits.delete(key);decisions.delete(key);
  for(const [actor,map] of blocks){
   map.delete(key);
   if(!map.size)blocks.delete(actor);
  }
 }
 async function refresh(){
  const {rows}=await pool.query(`SELECT target,ticket,category,status,until_ms,appeal,outcome,created
    FROM blokoria_reports WHERE target IS NOT NULL AND (until_ms>$1 OR (ticket IS NOT NULL AND created>$2))
    ORDER BY created DESC`,[Date.now(),Date.now()-30*DAY]);
  limits=new Map();decisions=new Map();
  for(const r of rows){
   if(r.status==='restricted')limits.set(r.target,Math.max(limits.get(r.target)||0,Number(r.until_ms)));
   if(!r.ticket)continue;
   if(!decisions.has(r.target))decisions.set(r.target,[]);
   decisions.get(r.target).push({ticket:r.ticket,category:r.category,status:r.status,
    until:Number(r.until_ms),outcome:r.outcome,appealed:!!r.appeal});
  }
 }
 function cases(key){return decisions.get(key)||[]}
 const jobs=async()=> (await pool.query(`SELECT id,room,target,status,evidence,area,picks,marker FROM blokoria_reports
   WHERE status IN ('queued','restoring') AND created>$1 ORDER BY created LIMIT 10`,[Date.now()-30*DAY])).rows;
 const change=work=>transaction(pool,async db=>{
  const {rowCount}=await work(db);
  return {ok:rowCount>0,rowCount};
 });
 const prune=()=>change(db=>db.query('DELETE FROM blokoria_reports WHERE created<=$1 AND until_ms<=$2',[Date.now()-30*DAY,Date.now()]));
 async function load(){
  await pool.query(schema);
  await prune();
  await refresh();
  for(const row of (await pool.query('SELECT * FROM blokoria_blocks')).rows)add(row);
 }
 const fail=message=>({ok:false,message});
 // An explicit combined request must not leave a report without the promised
 // block. Keep the existing identity guard and only publish after commit.
 async function saveBlock(actor,peer,report){
  if(list(actor).length>=100)return fail('Limit 100 blokad. Sprawdź listę.');
  const saved=await transaction(pool,async db=>{
   const result=await db.query('INSERT INTO blokoria_blocks(id,actor,target,label) VALUES($1,$2,$3,$4) ON CONFLICT(actor,target) DO UPDATE SET label=EXCLUDED.label RETURNING *',[randomUUID(),actor,peer.guestKey,peer.nick]);
   if(report)await report(db);
   return {ok:true,row:result.rows[0]};
  });
  add(saved.row);
  return {ok:true,peer:peer.guestKey,message:report?'Zgłoszenie zapisane. Gracz zablokowany we wszystkich pokojach.':'Blokada działa we wszystkich pokojach.'};
 }
 async function act(ws,m){
  const actor=ws.guestKey,room=ws.room;
  if(!actor||!room||busy.has(actor))return fail('Poczekaj chwilę i spróbuj ponownie.');
  busy.add(actor);
  try{
   if(m.type==='safety_appeal'){
    if(typeof m.ticket!=='string'||!(/^[a-f0-9-]{36}$/).test(m.ticket)||
       !['mistake','context','review'].includes(m.reason))return fail('Wybierz decyzję i powód odwołania.');
    const result=await change(db=>db.query(`UPDATE blokoria_reports SET appeal=$1 WHERE ticket=$2 AND target=$3 AND appeal IS NULL
      AND outcome IS NULL AND ((status='restricted' AND until_ms>$4) OR (status='removed' AND created>$5))`,
      [m.reason,m.ticket,actor,Date.now(),Date.now()-30*DAY]));
    if(!result.rowCount)return fail('Ta decyzja nie przyjmuje już odwołań.');
    const record=cases(actor).find(r=>r.ticket===m.ticket);
    if(record)record.appealed=true;
    return {ok:true,message:'Odwołanie zapisane. Wynik znajdziesz w tym panelu.'};
   }
   if(m.type==='safety_unblock'){
    const row=[...(blocks.get(actor)?.values()||[])].find(r=>r.id===m.id);
    if(!row)return fail('Nie znaleziono tej blokady.');
    await transaction(pool,async db=>{
     await db.query('DELETE FROM blokoria_blocks WHERE id=$1 AND actor=$2',[row.id,actor]);
     return {ok:true};
    });
    blocks.get(actor).delete(row.target);
    return {ok:true,peer:row.target,message:'Twoja blokada została zdjęta.'};
   }
   const peer=[...room.members].find(p=>p.pid===m.id&&p!==ws&&p.guestKey&&!hidden(actor,p.guestKey));
   if(m.type==='safety_block'){
    if(!peer)return fail('Gracz jest niedostępny.');
    return saveBlock(actor,peer);
   }
   const category=m.category;
   if(m.alsoBlock===true&&category==='build')return fail('Możesz zablokować tylko wskazanego gracza.');
   let evidence,target,area=null;
   if(category==='build'){
    const {x,y,z}=m;
    if(![x,y,z].every(Number.isInteger)||x<0||x>=N||z<0||z>=N||y<0||y>=Y||
     Math.hypot(x+.5-ws.state.x,y+.5-ws.state.y,z+.5-ws.state.z)>7)
     return fail('Podejdź bliżej i wskaż blok celownikiem.');
    const n=index(x,y,z),block=room.world[n];
    if(!block||block!==m.block)return fail('Ten blok się zmienił. Wskaż go ponownie.');
    target=protectedBy(room,n);
    if(target===actor)return fail('To Twój blok. Wskaż inny fragment budowli.');
    evidence={x,y,z,block};
    area=require('./build-review').collect(room,evidence,target);
   }else{
    if(!peer||!['nick','harassment','cheating'].includes(category))return fail('Sprawdź gracza i powód zgłoszenia.');
    evidence={nick:peer.nick};
    target=peer.guestKey;
   }
   const now=Date.now();
   const recent=await pool.query('SELECT target,room,category,evidence FROM blokoria_reports WHERE actor=$1 AND created>$2 LIMIT 10',[actor,now-DAY]);
   if(recent.rowCount>=10)return fail('Wysłano już 10 zgłoszeń w ciągu ostatniej doby.');
   if(recent.rows.some(r=>r.room===room.code&&r.target===target&&r.category===category&&
    Object.keys(evidence).every(k=>r.evidence[k]===evidence[k])))return fail('To zgłoszenie już zapisano w ostatniej dobie.');
   const saveReport=db=>db.query('INSERT INTO blokoria_reports(id,actor,target,room,category,evidence,created,area) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
    [randomUUID(),actor,target,room.code,category,evidence,now,JSON.stringify(area)]);
   if(m.alsoBlock===true)return saveBlock(actor,peer,saveReport);
   await change(saveReport);
   return {ok:true,message:'Zgłoszenie zapisane do sprawdzenia. Dziękujemy!'};
  }finally{busy.delete(actor)}
 }
 return {load,refresh,prune,act,list,hidden,restricted,forget,jobs,cases};
}
module.exports={create,schema};
