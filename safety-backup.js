'use strict';
// Only the opaque relation belongs in the registry. Never copy a report, a
// nickname or a moderator decision into that separate identity authority.
const {validKey}=require('./device-links');
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
async function snapshot(db,labels=false){
 const result=await db.query('SELECT id,actor,target'+(labels?',label':'')+' FROM blokoria_blocks ORDER BY id');
 return result.rows;
}
function validate(rows,known,labels){
 if(!Array.isArray(rows))throw Error('Missing block list');
 const ids=new Set(),pairs=new Set(),counts=new Map();
 for(const r of rows){
  const pair=r?.actor+':'+r?.target;
  if(!r||!uuid.test(r.id)||!validKey(r.actor)||!validKey(r.target)||r.actor===r.target||
     (known&&(!known.has(r.actor)||!known.has(r.target)))||ids.has(r.id)||pairs.has(pair)||
     (labels&&(typeof r.label!=='string'||!r.label.length||r.label.length>16)))
   throw Error('Invalid character block');
  ids.add(r.id);pairs.add(pair);
  counts.set(r.actor,(counts.get(r.actor)||0)+1);
  if(counts.get(r.actor)>100)throw Error('Character block limit exceeded');
 }
}
function reconcile(archive,latest,keep){
 // Legacy archives without blocks require a current source as well. If the
 // registry predates this feature, never silently drop a known protection.
 if(latest===undefined&&!archive.blocks?.length)return [];
 validate(latest,null,false);
 const old=new Map((archive.blocks||[]).map(r=>[r.id,r]));
 const nickname=require('./nickname');
 return latest.filter(r=>keep.has(r.actor)&&keep.has(r.target)).map(({id,actor,target})=>{
  const saved=old.get(id);
  const label=saved?.actor===actor&&saved.target===target?nickname(saved.label):'Gracz';
  return {id,actor,target,label};
 });
}
module.exports={snapshot,validate,reconcile};
