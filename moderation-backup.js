'use strict';
// Never put these rows in world archives. Only the current authority can
// supply them. Preview tokens and their expiry never leave the primary.
const {validKey}=require('./device-links');
const {N,Y,index}=require('./world-generator');
const review=require('./build-review');
const plots=require('./plot-claims');
const fields='id,actor,target,room,category,evidence,created,status,until_ms,area,picks,marker,ticket,appeal,outcome';
const sortedFields=fields.split(',').sort().join(',');
const retention=30*86400000;
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value);
const time=value=>typeof value==='string'&&/^\d+$/.test(value)&&Number.isSafeInteger(+value);
const shape=(value,keys)=>value&&Object.keys(value).sort().join(',')===keys;
function cell(c){
 return [c.x,c.y,c.z,c.block].every(Number.isInteger)&&c.x>=0&&c.x<N&&c.y>=0&&c.y<Y&&
  c.z>=0&&c.z<N&&c.block>=1&&c.block<=10;
}
function valid(r){
 if(!shape(r,sortedFields)||!uuid(r.id)||!validKey(r.actor)||
    (r.target!==null&&(!validKey(r.target)||r.target===r.actor))||!/^[A-F0-9]{6}$/.test(r.room)||
    !time(r.created)||!time(r.until_ms)||(r.ticket!==null&&!uuid(r.ticket))||
    ![null,'mistake','context','review'].includes(r.appeal)||
    ![null,'accepted','denied','conflict'].includes(r.outcome))return false;
 const decided=['restricted','lifted','removed','restoring','restored','conflict'].includes(r.status);
 if(decided!==!!r.ticket||(!decided&&(r.appeal||r.outcome))||
    (r.status==='restricted')!==(Number(r.until_ms)>0))return false;
 if(r.category!=='build'){
  return r.target&&['nick','harassment','cheating'].includes(r.category)&&
   ['open','dismissed','restricted','lifted'].includes(r.status)&&
   shape(r.evidence,'nick')&&typeof r.evidence.nick==='string'&&r.evidence.nick.length>0&&r.evidence.nick.length<=16&&
   r.area===null&&r.marker===null&&r.picks===null;
 }
 if(!['open','dismissed','queued','stale','removed','restoring','restored','conflict'].includes(r.status)||
    !shape(r.evidence,'block,x,y,z')||!cell(r.evidence))return false;
 if(r.area!==null&&(!Array.isArray(r.area)||r.area.length>125||!r.area.every(c=>
    shape(c,'block,stamp,x,y,z')&&cell(c)&&(uuid(c.stamp)||c.stamp==='legacy'))))return false;
 if(r.status==='open'||r.status==='dismissed')return r.picks===null&&r.marker===null;
 return !!review.selected(r)&&(r.marker===null||uuid(r.marker));
}
async function snapshot(db,now=Date.now()){
 const {rows}=await db.query('SELECT '+fields+' FROM blokoria_reports WHERE created>$1 OR until_ms>$2 ORDER BY id',[now-retention,now]);
 return rows;
}
function reconcile(rows,keep,now=Date.now()){
 if(!Array.isArray(rows))throw Error('Missing current moderation snapshot');
 const reports=[];
 for(const r of rows){
  if(!valid(r))throw Error('Invalid current moderation record');
  if(+r.created<=now-retention&&+r.until_ms<=now)continue;
  if(!keep.has(r.actor)||(r.target!==null&&!keep.has(r.target)))continue;
  // A new map may not match the evidence. Never replay a destructive job.
  // Undo must also be authorized again against the original removal marker.
  if(r.status==='queued')reports.push({...r,status:'open',picks:null,marker:null});
  else if(r.status==='restoring')reports.push({...r,status:'removed'});
  else reports.push(r);
 }
 return reports;
}
async function insert(db,rows){
 if(rows.length)await db.query('INSERT INTO blokoria_reports ('+fields+') SELECT '+fields+
  ' FROM jsonb_populate_recordset(NULL::blokoria_reports,$1::jsonb)',[JSON.stringify(rows)]);
}
// Compare a quarantined map with the actual decision, never replay the job.
// Stamps are opaque identities. Different stamps cannot establish chronology.
function compareBuild(r){
 const {x,y,z,block}=r.evidence;
 if(!cell(r.evidence))throw Error('Invalid focus');
 const hasSelection=r.picks!==null;
 const selected=hasSelection?review.selected(r):null;
 if(hasSelection&&!selected)throw Error('Invalid selection');
 const focus=r.area?.[0];
 const cells=selected?[r.area[0],...selected.filter((_,i)=>r.picks[i]!==0)]:[focus&&['x','y','z','block'].every(k=>focus[k]===r.evidence[k])?focus:{x,y,z,block}];
 const seen=new Set();
 const details=cells.map(c=>{
  const n=index(c.x,c.y,c.z);
  if(seen.has(n))throw Error('Duplicate coordinate');
  seen.add(n);
  const current=r.world?.[n]??null;
  const item={x:c.x,y:c.y,z:c.z,reported:c.block,current};
  if(!r.world)return {...item,state:'missing-room'};
  if(r.world.length!==N*N*Y||current===null||current>10)throw Error('Invalid world');
  const owner=r.marks?.[n],stamp=r.stamps?.[n];
  const plot=r.plots?.[plots.idAt(c.x,c.z)];
  const otherPlot=!!r.target&&!!plot&&plot.ownerKey!==r.target;
  let state;
  if(current===0){
   state=r.status==='removed'&&selected&&uuid(r.marker)&&stamp===r.marker&&owner===null?
    'removal-matches':'empty-unverified';
  }else if(current!==c.block)state='different-block';
  else if(!r.target||!owner)state='unknown-owner';
  else if(owner!==r.target)state='different-owner';
  else if(!uuid(c.stamp)||!uuid(stamp))state='unknown-stamp';
  else state=stamp===c.stamp?'original':'different-placement';
  return {...item,state,otherPlot};
 });
 const matched=r.status==='removed'&&selected&&details.every(c=>c.state==='removal-matches'&&!c.otherPlot);
 const check=!r.world?'missing-room':matched?'removal-matches':'inspect-map';
 return {id:r.id,room:r.room,status:r.status,x,y,z,check,scope:hasSelection?'selection':'focus',cells:details};
}
// Caller uses a single repeatable, read-only snapshot for guard and map.
async function audit(db,now=Date.now(),id=null){
 const {rows}=await db.query('SELECT released,restored_from FROM blokoria_restore_guard WHERE singleton');
 if(rows[0]?.released!==false||!rows[0].restored_from)throw Error('Expected quarantined database');
 const builds=await db.query(`SELECT r.id,r.room,r.status,r.evidence,r.area,r.picks,r.marker,r.target,
   b.world,b.room_security->'buildStamps' AS stamps,b.room_security->'marks' AS marks,
   b.room_security->'plots' AS plots
   FROM blokoria_reports r LEFT JOIN blokoria_room_saves b ON b.code=r.room
   WHERE r.category='build' AND r.created>$1 AND ($2::uuid IS NULL OR r.id=$2) ORDER BY r.room,r.id`,[now-retention,id]);
 if(id&&builds.rows.length!==1)throw Error('Expected one current build report');
 return builds.rows.map(r=>{
  const {scope,cells,...summary}=compareBuild(r);
  return id?{...summary,scope,cells}:summary;
 });
}
module.exports={snapshot,reconcile,insert,retention,audit,compareBuild};
