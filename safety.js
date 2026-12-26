'use strict';
const {randomUUID}=require('node:crypto');
const {N,Y,index}=require('./world-generator');
const {protectedBy}=require('./block-protection');
const DAY=86400000;
const schema=`
 CREATE TABLE IF NOT EXISTS blokoria_blocks(
  id uuid PRIMARY KEY, actor text NOT NULL, target text NOT NULL, label text NOT NULL,
  UNIQUE(actor,target),CHECK(actor<>target));
 CREATE TABLE IF NOT EXISTS blokoria_reports(
  id uuid PRIMARY KEY, actor text NOT NULL, target text, room text NOT NULL,
  category text NOT NULL, evidence jsonb NOT NULL, created bigint NOT NULL,
  status text NOT NULL DEFAULT 'open', until_ms bigint NOT NULL DEFAULT 0);
 CREATE INDEX IF NOT EXISTS blokoria_reports_actor ON blokoria_reports(actor,created)`;
// One active LAB writer. State is shared by all sessions of a character.
function create(pool){
 const blocks=new Map(),busy=new Set();
 let limits=new Map();
 function list(key){return [...(blocks.get(key)?.values()||[])].map(({id,label})=>({id,label}))}
 function add(row){
  if(!blocks.has(row.actor))blocks.set(row.actor,new Map());
  blocks.get(row.actor).set(row.target,row);
 }
 function hidden(a,b){return !!(blocks.get(a)?.has(b)||blocks.get(b)?.has(a))}
 function restricted(key){return (limits.get(key)||0)>Date.now()}
 function forget(key){
  blocks.delete(key);limits.delete(key);
  for(const [actor,map] of blocks){
   map.delete(key);
   if(!map.size)blocks.delete(actor);
  }
 }
 async function refresh(){
  const {rows}=await pool.query('SELECT target, max(until_ms) AS expiry FROM blokoria_reports WHERE until_ms>$1 GROUP BY target',[Date.now()]);
  limits=new Map(rows.map(r=>[r.target,Number(r.expiry)]));
 }
 const prune=()=>pool.query('DELETE FROM blokoria_reports WHERE created<$1 AND until_ms<$2',[Date.now()-30*DAY,Date.now()]);
 async function load(){
  await pool.query(schema);
  await prune();
  await refresh();
  for(const row of (await pool.query('SELECT * FROM blokoria_blocks')).rows)add(row);
 }
 const fail=message=>({ok:false,message});
 async function act(ws,m){
  const actor=ws.guestKey,room=ws.room;
  if(!actor||!room||busy.has(actor))return fail('Poczekaj chwilę i spróbuj ponownie.');
  busy.add(actor);
  try{
   if(m.type==='safety_unblock'){
    const row=[...(blocks.get(actor)?.values()||[])].find(r=>r.id===m.id);
    if(!row)return fail('Nie znaleziono tej blokady.');
    await pool.query('DELETE FROM blokoria_blocks WHERE id=$1 AND actor=$2',[row.id,actor]);
    blocks.get(actor).delete(row.target);
    return {ok:true,peer:row.target,message:'Twoja blokada została zdjęta.'};
   }
   const peer=[...room.members].find(p=>p.pid===m.id&&p!==ws&&p.guestKey&&!hidden(actor,p.guestKey));
   if(m.type==='safety_block'){
    if(!peer)return fail('Gracz jest niedostępny.');
    if(list(actor).length>=100)return fail('Limit 100 blokad. Sprawdź listę.');
    const row={id:randomUUID(),actor,target:peer.guestKey,label:peer.nick};
    const saved=await pool.query('INSERT INTO blokoria_blocks(id,actor,target,label) VALUES($1,$2,$3,$4) ON CONFLICT(actor,target) DO UPDATE SET label=EXCLUDED.label RETURNING *',[row.id,actor,row.target,row.label]);
    add(saved.rows[0]);
    return {ok:true,peer:row.target,message:'Blokada działa we wszystkich pokojach.'};
   }
   const category=m.category;
   let evidence,target;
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
   await pool.query('INSERT INTO blokoria_reports(id,actor,target,room,category,evidence,created) VALUES($1,$2,$3,$4,$5,$6,$7)',
    [randomUUID(),actor,target,room.code,category,evidence,now]);
   return {ok:true,message:'Zgłoszenie zapisane do sprawdzenia. Dziękujemy!'};
  }finally{busy.delete(actor)}
 }
 return {load,refresh,prune,act,list,hidden,restricted,forget};
}
module.exports={create};
