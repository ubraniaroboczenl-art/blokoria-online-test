'use strict';
// Aggregate counts only. No link to character identity, cookies or network addresses.
const {createHash,timingSafeEqual}=require('node:crypto');
const ownerDigest=process.env.BLOKORIA_STATS_SHA256??'e6e01b4005c6786c22bcc00d93e0777a5e273dfaeaf3144997ac6e208760e4d2';
const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Amsterdam'});
const day=ms=>date.format(ms);
// Keep the original aggregate columns and the original JSON summary contract.
const original=['opens','plays','facebook','fbplays'];
const pairs={
 facebook:['facebook','fbplays'],youtube:['ytopens','ytplays'],
 tiktok:['ttopens','ttplays'],instagram:['igopens','igplays'],other:['otheropens','otherplays']
};
const extra=Object.values(pairs).slice(1).flat();
const fields=[...original,...extra];
const zero=()=>Object.fromEntries(fields.map(k=>[k,0]));
const summary=row=>Object.fromEntries(original.map(k=>[k,row[k]]));
function breakdown(row){
 const result={total:{opens:row.opens,plays:row.plays}};
 // Older clients cannot distinguish direct visits from previously untracked platforms.
 const legacy={...result.total};
 for(const [source,[o,p]] of Object.entries(pairs)){
  result[source]={opens:row[o],plays:row[p]};
  legacy.opens-=row[o];legacy.plays-=row[p];
 }
 return {...result,legacy};
}
function add(a,b,multiplier=1){
 for(const k of fields)a[k]+=Number(b[k]??0)*multiplier;
 return a;
}
function postgresCounters(pool){
 let ready;
 function init(){
  if(!ready)ready=(async()=>{
   await pool.query(`CREATE TABLE IF NOT EXISTS blokoria_audience_days(
    day text PRIMARY KEY, opens bigint NOT NULL, plays bigint NOT NULL,
    facebook bigint NOT NULL, fbplays bigint NOT NULL)`);
   // NULL on old rows preserves the distinction between no data and zero visits.
   await pool.query('ALTER TABLE blokoria_audience_days '+
    extra.map(k=>'ADD COLUMN IF NOT EXISTS '+k+' bigint').join(','));
  })().catch(err=>{ready=null;throw err});
  return ready;
 }
 // Only fixed column names. A single upsert keeps totals and sources in sync.
 const upsert=`INSERT INTO blokoria_audience_days AS a(day,${fields.join(',')})
  VALUES ($1,${fields.map((_,i)=>'$'+(i+2)).join(',')}) ON CONFLICT(day) DO UPDATE SET
  ${fields.map(k=>k+'=COALESCE(a.'+k+',0)+EXCLUDED.'+k).join(',')}`;
 return {
  async save(d,row){
   await init();
   await pool.query(upsert,[d,...fields.map(k=>row[k]??0)]);
  },
  async read(){
   await init();
   const {rows}=await pool.query('SELECT day,'+fields.join(',')+' FROM blokoria_audience_days ORDER BY day');
   const {rows:[{profiles}]}=await pool.query('SELECT count(*)::int AS profiles FROM blokoria_player_progress');
   return {rows,profiles};
  }
 };
}
function createAudience(storage,connected,now=Date.now){
 const tabs=new Map(),pending=new Map();
 let flushing,stopped=false,budget=300,last=now();
 function accept({id,seq,mode,open,start,fb,source}){
  if(stopped||typeof id!=='string'||!/^[a-f0-9]{32}$/.test(id)||
   !Number.isSafeInteger(seq)||seq<1||!['menu','solo','online','away'].includes(mode)||
   (source!==undefined&&(typeof source!=='string'||!Object.hasOwn(pairs,source)||fb!==(source==='facebook')))||
   ![open,start,fb].every(v=>typeof v==='boolean')||(start&&mode!=='solo'&&mode!=='online'))return 400;
  const time=now();
  let tab=tabs.get(id);
  if(!tab){
   budget=Math.min(300,budget+Math.max(0,time-last)*.025);last=time;
   if(tabs.size>=20000||budget<1)return 429;
   budget--;
   tab={seq:0,opened:false,played:false,keys:source?pairs[source]:fb?pairs.facebook:null,day:day(time)};
   tabs.set(id,tab);
  }
  if(seq<=tab.seq)return 204;
  Object.assign(tab,{seq,mode,time});
  // A heartbeat after a server restart is not another page load or play.
  if((open&&!tab.opened)||(start&&!tab.played)){
   const d=tab.day,row=pending.get(d)||zero();
   if(open&&!tab.opened){row.opens++;if(tab.keys)row[tab.keys[0]]++;tab.opened=true}
   if(start&&!tab.played){row.plays++;if(tab.keys)row[tab.keys[1]]++;tab.played=true}
   pending.set(d,row);
  }
  return 204;
 }
 function flush(){
  if(!storage)return Promise.resolve();
  if(!flushing)flushing=(async()=>{
   for(const [d,row] of [...pending]){
    const batch={...row};
    await storage.save(d,batch);
    add(row,batch,-1);
    if(!row.opens&&!row.plays)pending.delete(d);
   }
  })().finally(()=>{flushing=null});
  return flushing;
 }
 const timer=setInterval(()=>{
  for(const [id,tab] of tabs)if(now()-tab.time>1800000)tabs.delete(id);
  flush().catch(()=>{}); // Keep unsaved deltas in memory. Never interrupt game saves.
 },5000);
 timer.unref();
 async function stop(){
  stopped=true;clearInterval(timer);
  try{await flush();if(pending.size)await flush()}catch{console.warn('[audience] counters unavailable')}
 }
 async function snapshot(){
  await flush();
  const {rows,profiles}=storage?await storage.read():{rows:[...pending].map(([day,r])=>({day,...r})),profiles:null};
  const time=now(),today=day(time),all=zero(),days=new Map();
  for(const r of rows){days.set(r.day,add(zero(),r));add(all,r)}
  const month=Array.from({length:30},(_,i)=>{
   const d=new Date(Date.parse(today+'T12:00:00Z')-(29-i)*86400000).toISOString().slice(0,10);
   return {day:d,...(days.get(d)||zero())};
  });
  const last7=month.slice(-7);
  const sum=range=>range.reduce((result,row)=>add(result,row),zero());
  const periods={today:breakdown(month.at(-1)),last7:breakdown(sum(last7)),
   last30:breakdown(sum(month)),total:breakdown(all)};
  const week=last7.map(r=>({day:r.day,...summary(r)}));
  const sourcesSince=rows.find(r=>r.ytopens!=null)?.day||null;
  const live={solo:0,online:0};
  for(const t of tabs.values())if(time-t.time<45000&&(t.mode==='solo'||t.mode==='online'))live[t.mode]++;
  return {time,live,...connected(),profiles,all:summary(all),week,periods,sourcesSince,since:rows[0]?.day||null,persistent:!!storage};
 }
 async function handle(req,res,path){
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  const end=(code,body='')=>{res.writeHead(code);res.end(body)};
  try{
   if(path==='/audience.json'){
    if(req.method!=='GET')return end(405);
    const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization||'')?.[1];
    if(!token||!/^[a-f0-9]{64}$/.test(ownerDigest)||
     !timingSafeEqual(createHash('sha256').update(token).digest(),Buffer.from(ownerDigest,'hex')))return end(401);
    const result=await snapshot();
    res.setHeader('Content-Type','application/json; charset=utf-8');
    return end(200,JSON.stringify(result));
   }
   if(req.method!=='POST')return end(405);
   if(req.headers['content-type']!=='application/json'||!req.headers.origin||
    new URL(req.headers.origin).host!==req.headers.host||
    (req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'))return end(403);
   if(Number(req.headers['content-length'])>256)return end(413);
   let body='';
   for await(const part of req){body+=part;if(body.length>256)return end(413)}
   let data;
   try{data=JSON.parse(body)}catch{return end(400)}
   return end(accept(data||{}));
  }catch{return end(503)}
 }
 return {handle,stop,accept,snapshot,flush};
}
module.exports={createAudience,postgresCounters};
