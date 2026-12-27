// The CLI reads and writes ONLY freshly created databases in a local test cluster.
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {setTimeout as wait} from 'node:timers/promises';
import pg from 'pg';
import storage from './postgres-room-storage.js';
import recovery from './recovery.js';
import removal from './erase-profile.js';
import economy from './online-economy.js';
import terrain from './world-generator.js';
import {testCycle} from './backup-cycle-test.mjs';
import {readArchive} from './backup-archive.mjs';
import guard from './restore-guard.js';

const adminURL=new URL(process.env.BLOKORIA_TEST_POSTGRES_URL);
assert(['postgres:','postgresql:'].includes(adminURL.protocol));
assert(['localhost','127.0.0.1'].includes(adminURL.hostname)&&!adminURL.search);
const independent=process.argv.includes('--registry');
for(const name of ['BLOKORIA_MODERATION_KEY','BLOKORIA_REGISTRY_KEY','BLOKORIA_REGISTRY_URL','BLOKORIA_CURRENT_DATABASE_URL'])delete process.env[name];
const admin=new pg.Client({connectionString:adminURL.href});
const registryURL=new URL(process.env.BLOKORIA_TEST_REGISTRY_URL||adminURL);
assert(['postgres:','postgresql:'].includes(registryURL.protocol));
assert(['localhost','127.0.0.1'].includes(registryURL.hostname)&&!registryURL.search);
const other=new pg.Client({connectionString:registryURL.href});
const dir=await mkdtemp(join(tmpdir(),'lab-restore-'));
const created=[],key=()=>randomBytes(32).toString('hex');
const passphrase=key();
let file;
const gone=key(),reborn=key(),survivor=key(),oldPhone=key(),newPhone=key(),racing=key(),paired=key();
const world=Buffer.from(terrain.createWorld());world[47]=4;world[48]=2;
let source,target,wrong,live,restored;
async function fresh(server=admin){
 const name='lab_guard_'+randomBytes(9).toString('hex');
 await server.query('CREATE DATABASE '+name);
 const url=new URL(server===admin?adminURL:registryURL);url.pathname='/'+name;
 const pool=new pg.Pool({connectionString:url.href});
 const createdDB={name,pool,url:url.href,server};
 created.push(createdDB);return createdDB;
}
async function cli(mode,current=independent?'':source.url,confirm=true){
 const url=mode==='export'?source.url:target.url;
 const env={...process.env,BLOKORIA_BACKUP_DATABASE_URL:url,BLOKORIA_CURRENT_DATABASE_URL:current,
  BLOKORIA_BACKUP_PASSPHRASE:passphrase,BLOKORIA_RESTORE_CONFIRM:'RESTORE_TO_EMPTY_DATABASE'};
 if(independent)env.BLOKORIA_REGISTRY_CONFIRM=confirm?'REPLACE_OFFLINE_PRIMARY':'';
 const {stdout}=await promisify(execFile)(process.execPath,['encrypted-backup.mjs',mode,file],{
  cwd:new URL('./',import.meta.url),timeout:20000,env});
 return stdout;
}
async function seed(){
 const db=source.pool;
 for(const [id,coins] of [[gone,991],[reborn,553],[survivor,420],[racing,609]]){
  const progress={...economy.freshProgress(),coins};
  await db.query('INSERT INTO blokoria_player_progress(principal_key,progress,session_epoch,legacy) VALUES ($1,$2,$3,$4)',
   [id,progress,randomUUID(),{AAA001:progress}]);
 }
 const peer={guestKey:reborn,pid:'peer',nick:'Lis'};
 assert((await live.safety.act({guestKey:survivor,room:{members:new Set([peer])}},{type:'safety_block',id:peer.pid})).ok);
 for(const [device,id] of [[oldPhone,survivor],[paired,gone]])
  await db.query('INSERT INTO blokoria_device_bindings VALUES ($1,$2,1)',[device,id]);
 for(const code of ['AAA001','AAA002','AAA003']){
  const profiles={[gone]:{stars:91},[reborn]:{stars:80},[survivor]:{stars:42},[racing]:{stars:78}};
  const security={ownerKey:code==='AAA002'?survivor:gone,marks:{47:gone,48:survivor,49:reborn,50:racing},
   plots:{'0:0':{ownerKey:gone,ownerNick:'Deleted',grants:[]},
    '0:1':{ownerKey:survivor,ownerNick:'Neighbor',grants:[{key:reborn,id:'abcd12345678',nick:'OldNick'}]}},
   guardians:{mined:8,placed:6,defeated:1,helpers:[survivor,gone]}};
  await db.query('INSERT INTO blokoria_room_saves(code,world,guest_profiles,room_security,created_at,updated_at) VALUES($1,$2,$3,$4,1,1)',[code,world,profiles,security]);
 }
}
async function checkBlocks(){
 const actor={guestKey:survivor,room:{members:new Set()}};
 const peer={guestKey:gone,pid:'peer',nick:'Sowa'};
 actor.room.members.add(peer);
 const action=m=>live.safety.act(actor,m).then(r=>assert(r.ok));
 await cli('restore');
 const blocks=async()=> (await target.pool.query('SELECT actor,target,label FROM blokoria_blocks')).rows;
 assert.deepEqual(await blocks(),[{actor:survivor,target:reborn,label:'Lis'}]);
 await target.pool.query('DELETE FROM blokoria_blocks');
 await assert.rejects(cli('verify'),/Restored data changed/);
 await action({type:'safety_unblock',id:live.safety.list(survivor)[0].id});
 await assert.rejects(cli('verify'),/Identity changes/);
 await action({type:'safety_block',id:peer.pid});
 target=await fresh();
 await cli('restore');
 assert.deepEqual(await blocks(),[{actor:survivor,target:gone,label:'Gracz'}]);
 target=await fresh();
 console.log('PASS archived block, later unblock, replacement block and change during quarantine');
}
async function checkModeration(registry){
 const peer={guestKey:racing,pid:'peer',nick:'Sarna'};
 const room={code:'AAA001',members:new Set([peer]),world:Buffer.from(world),blockMarks:new Map([[47,racing]])};
 const ws={guestKey:survivor,room,state:{x:0,y:1,z:7}};
 const report=async input=>assert((await live.safety.act(ws,{type:'safety_report',...input})).ok);
 const moderate=async(...args)=>(await promisify(execFile)(process.execPath,['moderate.mjs',...args],{
  env:{...process.env,BLOKORIA_DATABASE_URL:source.url},timeout:15000})).stdout;
 const get=async(db,category)=> (await db.pool.query('SELECT * FROM blokoria_reports WHERE category=$1 ORDER BY created',[category])).rows;
 await report({id:peer.pid,category:'nick'});
 const id=(await get(source,'nick'))[0].id;
 await moderate('restrict',id);
 const saved=(await get(source,'nick'))[0];
 const previous=file;
 file=join(dir,'during-restriction.enc');
 // Mix an old map, a replacement of the same material and a changed plot.
 const marker=randomUUID(),ticket=randomUUID(),savedStamps={},reportStamps=new Map();
 const original=(await source.pool.query("SELECT room_security FROM blokoria_room_saves WHERE code='AAA001'")).rows[0].room_security;
 const security=structuredClone(original),fragment=Buffer.from(world);
 security.buildStamps=savedStamps;
 room.buildStamps=reportStamps;
 const states=new Map();
 for(const [x,z,state] of [[4,4,'original'],[5,4,'different-placement'],[6,4,'different-owner'],
   [4,5,'different-block'],[5,5,'removal-matches'],[6,5,'empty-unverified'],
   [4,6,'unknown-owner'],[5,6,'unknown-stamp'],[6,6,'original']]){
  const n=terrain.index(x,8,z);
  room.world[n]=4;
  room.blockMarks.set(n,racing);
  const stamp=randomUUID();
  reportStamps.set(n,stamp);
  fragment[n]=4;
  security.marks[n]=racing;
  savedStamps[n]=stamp;
  if(state==='different-placement')savedStamps[n]=randomUUID();
  if(state==='different-owner')security.marks[n]=survivor;
  if(state==='different-block')fragment[n]=3;
  if(state==='unknown-owner')delete security.marks[n];
  if(state==='unknown-stamp')delete savedStamps[n];
  if(state==='removal-matches'||state==='empty-unverified'){
   fragment[n]=0;
   security.marks[n]=null;
   savedStamps[n]=state==='removal-matches'?marker:randomUUID();
  }
  states.set(n,state);
 }
 const saveMap=(bytes,meta)=>source.pool.query("UPDATE blokoria_room_saves SET world=$1,room_security=$2 WHERE code='AAA001'",[bytes,meta]);
 await saveMap(fragment,security);
 await cli('export');
 await saveMap(world,original);
 assert(!JSON.stringify(readArchive(file,passphrase)).includes(saved.ticket));
 await cli('restore');
 const restricted=(await get(target,'nick'))[0];
 assert.equal(restricted.status,'restricted');
 assert.equal(restricted.until_ms,saved.until_ms);
 assert.equal(restricted.ticket,saved.ticket);
 const appeal={type:'safety_appeal',reason:'context',ticket:saved.ticket};
 assert((await live.safety.act({...peer,room},appeal)).ok);
 await assert.rejects(cli('activate'),/Identity changes/);
 target=await fresh();
 await cli('restore');
 assert.equal((await get(target,'nick'))[0].appeal,'context');
 await moderate('lift',id);
 await assert.rejects(cli('activate'),/Identity changes/);
 target=await fresh();
 ws.state={x:5,y:8,z:5};
 await report({category:'build',x:5,y:8,z:5,block:4});
 ws.state={x:0,y:1,z:7};
 const building=(await get(source,'build'))[0];
 const {token}=JSON.parse(await moderate('preview',building.id));
 await cli('restore');
 const lifted=(await get(target,'nick'))[0];
 assert.equal(lifted.status,'lifted');
 assert.equal(lifted.until_ms,'0');
 assert.equal(lifted.outcome,'accepted');
 assert.equal(lifted.appeal,'context');
 const opened=(await get(target,'build'))[0];
 assert.equal(opened.preview,null);
 assert.equal(opened.preview_until,null);
 await moderate('remove',building.id,token,'0,1,2,3,4,5,6,7,8');
 await assert.rejects(cli('verify'),/Identity changes/);
 target=await fresh();
 await report({category:'build',x:0,y:1,z:8,block:2});
 const current=(await get(source,'build')).find(r=>!r.target);
 // A pending undo, an expired case, and an unowned location on a surviving map.
 await recovery.transaction(source.pool,async db=>{
  await db.query(`INSERT INTO blokoria_reports(id,actor,target,room,category,evidence,created,status,area,picks,marker,ticket,appeal)
    SELECT gen_random_uuid(),actor,target,room,category,evidence,created,'restoring',area,picks,$2,$3,'mistake'
    FROM blokoria_reports WHERE id=$1`,[building.id,marker,ticket]);
  await db.query(`INSERT INTO blokoria_reports(id,actor,room,category,evidence,created)
    SELECT gen_random_uuid(),actor,room,category,evidence,1 FROM blokoria_reports WHERE id=$1`,[current.id]);
  return {ok:true};
 });
 if(registry){
  const secret=process.env.BLOKORIA_MODERATION_KEY;
  process.env.BLOKORIA_MODERATION_KEY=key();
  await assert.rejects(cli('restore'),/authenticate data/);
  process.env.BLOKORIA_MODERATION_KEY=process.env.BLOKORIA_REGISTRY_KEY;
  await assert.rejects(cli('restore'),/separate 32-byte moderation key/);
  process.env.BLOKORIA_MODERATION_KEY=secret;
  const before=(await registry.pool.query('SELECT payload FROM blokoria_moderation_snapshot')).rows[0].payload;
  for(const value of [survivor,'Sarna',ticket])assert(!before.includes(value));
  assert.equal((await live.safety.prune()).rowCount,1);
  const replace=async blob=>(await registry.pool.query('UPDATE blokoria_moderation_snapshot SET payload=$1',[blob]));
  const after=(await registry.pool.query('SELECT payload FROM blokoria_moderation_snapshot')).rows[0].payload;
  await replace(before);
  await assert.rejects(cli('restore'),/Mismatched moderation snapshot/);
  await replace(after);
 }
 await cli('restore');
 const builds=await get(target,'build');
 assert.equal(builds.length,3);
 const audit=await promisify(execFile)(process.execPath,['moderate.mjs','audit'],{
  env:{...process.env,BLOKORIA_DATABASE_URL:target.url},timeout:15000});
 const summary=audit.stdout.trim().split('\n').map(line=>JSON.parse(line));
 assert.equal(summary.length,3);
 assert(summary.some(x=>x.id===builds.find(b=>b.ticket===ticket).id&&x.check==='inspect-map'));
 for(const value of [racing,survivor,ticket,token,marker])assert(!audit.stdout.includes(value));
 await assert.rejects(moderate('audit'));

 assert(builds.some(r=>r.id===current.id));
 const reset=builds.find(r=>r.id===building.id);
 assert.equal(reset.status,'open');
 assert.equal(reset.picks,null);
 const undo=builds.find(r=>r.ticket===ticket);
 assert.equal(undo.marker,marker);
 assert.equal(undo.status,'removed');
 assert.equal(undo.appeal,'mistake');
 assert.equal(undo.picks.length,9);
 const inspect=async id=>JSON.parse((await promisify(execFile)(process.execPath,['moderate.mjs','inspect',id],{
  env:{...process.env,BLOKORIA_DATABASE_URL:target.url},timeout:15000})).stdout);
 const detail=await inspect(undo.id);
 const {stdout:page}=await promisify(execFile)(process.execPath,['moderate.mjs','inspect',undo.id,'html'],{
  env:{...process.env,BLOKORIA_DATABASE_URL:target.url},timeout:15000});
 assert(page.includes(JSON.stringify(detail.cells)));
 assert(!page.includes(undo.id)&&!page.includes(undo.room));
 assert.equal(detail.check,'inspect-map');
 assert.equal(detail.clearance,'pending');
 await reviewCli('keep',undo.id,detail.version,'ZACHOWAJ');
 await assert.rejects(cli('activate'),/Building review required before activation: 2/);
 await cli('verify');
 assert.equal(detail.scope,'selection');
 assert.equal(detail.cells.length,9);
 for(const c of detail.cells){
  assert.equal(c.state,states.get(terrain.index(c.x,c.y,c.z)));
  assert.equal(c.otherPlot,true);
 }
 for(const value of [racing,survivor,gone,ticket,token,marker,...reportStamps.values(),...Object.values(savedStamps)])
  assert(!JSON.stringify(detail).includes(value)&&!page.includes(value));
 assert.equal((await inspect(reset.id)).cells.length,1);
 assert.equal((await inspect(current.id)).scope,'focus');
 for(const bad of [id,randomUUID()])await assert.rejects(inspect(bad));
 await assert.rejects(moderate('inspect',undo.id));
 assert.deepEqual((await target.pool.query("SELECT world,room_security FROM blokoria_room_saves WHERE code='AAA001'")).rows[0],
  {world:fragment,room_security:security});
 assert.deepEqual(await get(target,'build'),builds);
 console.log('PASS isolated nine-cell comparison, replacement, different plot, no identity leaks or map edits');
 assert.equal((await target.pool.query("SELECT 1 FROM blokoria_reports WHERE status IN ('queued','restoring')")).rowCount,0);
 // A fully matching removal needs no override. A missing room cannot be
 // approved, even with the code that was valid before the room disappeared.
 const empty=Buffer.from(fragment),cleared=structuredClone(security);
 cleared.plots={};
 for(const n of states.keys()){
  empty[n]=0;
  cleared.marks[n]=null;
  cleared.buildStamps[n]=marker;
 }
 await target.pool.query("UPDATE blokoria_room_saves SET world=$1,room_security=$2 WHERE code='AAA001'",[empty,cleared]);
 assert.equal((await inspect(undo.id)).clearance,'matched');
 await target.pool.query("DELETE FROM blokoria_room_saves WHERE code='AAA001'");
 assert.equal((await inspect(undo.id)).clearance,'missing-room');
 await assert.rejects(reviewCli('keep',undo.id,detail.version,'ZACHOWAJ'));
 await assert.rejects(cli('activate'),/Building review required before activation: 3/);
 await target.pool.query("UPDATE blokoria_reports SET appeal='context' WHERE id=$1",[undo.id]);
 await assert.rejects(cli('activate'),/Building reports changed/);
 await target.pool.query("DELETE FROM blokoria_reports WHERE id=$1",[undo.id]);
 await assert.rejects(cli('activate'),/Building reports changed/);
 await assert.rejects(cli('verify'),/Restored data changed/);
 file=previous;
 target=await fresh();
 console.log('PASS unchanged restriction expiry, appeal and lift fencing, preview exclusion, expiry and no replay of building actions');
}
async function erase(id){
 assert(await removal.erase(source.pool,{key:id,device:id},()=>{}));
}
async function race(){
 // Hold the first destination INSERT until the real source deletion commits.
 const db=target.pool,lock=await db.connect();
 try{
  await lock.query(`CREATE TABLE blokoria_room_saves (code CHAR(6) PRIMARY KEY,world BYTEA NOT NULL,guest_profiles JSONB NOT NULL,
    created_at BIGINT NOT NULL,updated_at BIGINT NOT NULL,room_security JSONB NOT NULL)`);
  await lock.query(`CREATE FUNCTION hold_first() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN PERFORM pg_advisory_xact_lock(28640,51); RETURN NEW; END $$`);
  await lock.query('CREATE TRIGGER pause_restore BEFORE INSERT ON blokoria_room_saves FOR EACH ROW EXECUTE FUNCTION hold_first()');
  await lock.query('SELECT pg_advisory_lock(28640,51)');
  const pending=cli('restore').then(()=>null,err=>err);
  try{
   let blocked=false;
   for(let i=0;i<200;i++){
    const check=await lock.query("SELECT 1 FROM pg_locks WHERE locktype='advisory' AND database=(SELECT oid FROM pg_database WHERE datname=current_database()) AND classid=28640 AND objid=51 AND NOT granted");
    if(check.rowCount){blocked=true;break}
    await wait(35);
   }
   assert(blocked,'restore paused on first insert');
   await erase(racing);
  }finally{await lock.query('SELECT pg_advisory_unlock(28640,51)')}
  const error=await pending;
  assert.match(error?.stderr||'',/Identity changes during or after restore/);
  assert.equal((await db.query('SELECT 1 FROM blokoria_room_saves')).rowCount,0);
  assert.equal((await db.query("SELECT to_regclass('blokoria_player_progress') AS t")).rows[0].t,null);
  await lock.query('DROP TRIGGER pause_restore ON blokoria_room_saves');
  console.log('PASS deletion during restore rolls back all writes to the isolated destination');
 }finally{lock.release(true)}
}
async function reviewCli(...args){
 const {stdout}=await promisify(execFile)(process.execPath,['moderate.mjs',...args],{
  env:{...process.env,BLOKORIA_DATABASE_URL:target.url},timeout:15000});
 return stdout;
}
async function checkClearance(otherTarget){
 const db=target.pool;
 const raw=await reviewCli('audit');
 const entry=JSON.parse(raw);
 assert.equal(entry.clearance,'pending');
 assert(!('version' in entry));
 const inspect=async()=>JSON.parse(await reviewCli('inspect',entry.id));
 const confirm=(version,word='ZACHOWAJ')=>reviewCli('keep',entry.id,version,word);
 const read=async()=> (await db.query("SELECT world,room_security FROM blokoria_room_saves WHERE code='AAA001'")).rows[0];
 const before=await read();
 const decision=(await db.query('SELECT * FROM blokoria_reports ORDER BY id')).rows;
 await assert.rejects(cli('activate'),/Building review required/);
 await cli('verify'); // a refused activation must not consume the registry
 await assert.rejects(guard.initialize(db),/quarantined/);
 const first=await inspect();
 assert.match(first.version,/^[a-f0-9]{64}$/);
 const page=await reviewCli('inspect',entry.id,'html');
 assert(page.includes(first.version.slice(0,12))&&!page.includes(first.version));
 await assert.rejects(confirm(first.version,'NIE'));
 const here=target;
 target=otherTarget;
 try{await assert.rejects(confirm(first.version))}finally{target=here}
 await confirm(first.version);
 assert.equal((await inspect()).clearance,'kept');
 await assert.rejects(confirm(first.version));
 const lock=await db.connect();
 try{
  await lock.query('BEGIN');
  await lock.query("UPDATE blokoria_room_saves SET updated_at=updated_at+1 WHERE code='AAA001'");
  await assert.rejects(cli('activate'),/could not obtain lock/);
 }finally{await lock.query('ROLLBACK');lock.release()}
 // A changed map outside the reported cell is still a new version.
 await db.query("UPDATE blokoria_room_saves SET world=set_byte(world,500,9) WHERE code='AAA001'");
 assert.equal((await inspect()).clearance,'pending');
 await assert.rejects(confirm(first.version));
 await assert.rejects(cli('activate'),/Building review required/);
 await db.query("UPDATE blokoria_room_saves SET world=$1 WHERE code='AAA001'",[before.world]);
 await assert.rejects(confirm(first.version));
 const second=await inspect();
 await confirm(second.version);
 await db.query("UPDATE blokoria_room_saves SET room_security=room_security||'{\"plots\":{}}'::jsonb WHERE code='AAA001'");
 await assert.rejects(cli('activate'),/Building review required/);
 await db.query("UPDATE blokoria_room_saves SET room_security=$1 WHERE code='AAA001'",[before.room_security]);
 const final=await inspect();
 await confirm(final.version);
 await assert.rejects(guard.initialize(db),/quarantined/);
 assert.equal((await inspect()).clearance,'kept');
 assert.deepEqual(await read(),before);
 assert.deepEqual((await db.query('SELECT * FROM blokoria_reports ORDER BY id')).rows,decision);
 console.log('PASS activation gated before rotation, isolated approval, concurrent writes, changed map and plots, stale and repeated approvals');
}

async function checkIntegrity(){
 const db=target.pool;
 const run=async(sql,args=[])=>assert.equal((await db.query(sql,args)).rowCount,1);
 const changed=/Restored data changed during quarantine/;
 const lock=await db.connect();
 try{
  await lock.query('BEGIN');
  await lock.query('UPDATE blokoria_player_progress SET revision=revision+1');
  for(const action of ['verify','activate'])await assert.rejects(cli(action),/could not obtain lock/);
 }finally{await lock.query('ROLLBACK');lock.release()}
 await run("UPDATE blokoria_player_progress SET progress=jsonb_set(progress,'{coins}','421')");
 for(const action of ['verify','activate'])await assert.rejects(cli(action),changed);
 await run("UPDATE blokoria_player_progress SET progress=jsonb_set(progress,'{coins}','420')");
 const extra=key();
 await run('INSERT INTO blokoria_device_bindings VALUES ($1,$2,1)',[extra,survivor]);
 await assert.rejects(cli('activate'),changed);
 await run('DELETE FROM blokoria_device_bindings WHERE device_key=$1',[extra]);
 await run("INSERT INTO blokoria_recovery_keys VALUES ($1,$2,'AAA001')",[survivor,key()]);
 await assert.rejects(cli('verify'),changed);
 await run('DELETE FROM blokoria_recovery_keys');
 await run('INSERT INTO blokoria_link_codes VALUES ($1,$2,1)',[key(),survivor]);
 await assert.rejects(cli('activate'),changed);
 await run('DELETE FROM blokoria_link_codes');
 await cli('verify');
 await assert.rejects(guard.initialize(db),/quarantined/);
 console.log('PASS quarantine detects concurrent wallet writes, changed coins, extra phone, recovery and pairing codes');
}

async function checkRestored(){
 const db=target.pool;
 const cases=(await db.query('SELECT actor,target,category,evidence FROM blokoria_reports')).rows;
 assert.deepEqual(cases,[{actor:survivor,target:null,category:'build',evidence:{x:0,y:1,z:8,block:2}}]);
 assert.equal((await db.query('SELECT 1 FROM blokoria_blocks')).rowCount,0);
 const rooms=(await db.query('SELECT * FROM blokoria_room_saves')).rows;
 assert.equal(rooms.length,3);
 const players=(await db.query('SELECT * FROM blokoria_player_progress')).rows;
 assert.equal(players.length,1);assert.equal(players[0].principal_key,survivor);
 assert.equal(players[0].progress.coins,420);
 const bindings=(await db.query('SELECT * FROM blokoria_device_bindings')).rows;
 const data=JSON.stringify({rooms,players,bindings});
 for(const value of [gone,reborn,paired,racing,'Deleted','OldNick'])assert(!data.includes(value));
 for(const r of rooms){
  assert.deepEqual(r.world,world);
  assert.deepEqual(r.guest_profiles,{[survivor]:{stars:42}});
  const s=r.room_security;
  assert.equal(s.ownerKey,r.code==='AAA002'?survivor:null);
  assert.deepEqual(s.marks,{47:null,48:survivor,49:null,50:null});
  assert.deepEqual(s.plots,{'0:1':{ownerKey:survivor,ownerNick:'Neighbor',grants:[]}});
  assert.equal(s.guardians.helpers.length,2);
  assert(s.guardians.helpers.includes(survivor));
 }
 for(const table of ['link_codes','recovery_keys'])
  assert.equal((await db.query('SELECT 1 FROM blokoria_'+table)).rowCount,0);
 assert.equal(await recovery.resolve(db,newPhone),survivor);
 for(const id of [survivor,oldPhone])assert.notEqual(await recovery.resolve(db,id),survivor);
 console.log('PASS old archive kept map bytes, neighbor balance and land, removed obsolete profiles and excluded retired phones');
}
async function configure(mode){
 const env={...process.env,BLOKORIA_DATABASE_URL:source.url,BLOKORIA_REGISTRY_CONFIRM:'OFFLINE_ORIGINAL_PRIMARY'};
 return promisify(execFile)(process.execPath,['identity-registry.mjs',mode],{timeout:15000,env});
}
async function destroy(db){
 await db.pool.end();
 await db.server.query('DROP DATABASE '+db.name);
 created.splice(created.indexOf(db),1);
}
async function testDisaster(){
 await other.connect();
 const registry=await fresh(other);
 process.env.BLOKORIA_REGISTRY_KEY=key();
 process.env.BLOKORIA_MODERATION_KEY=key();
 process.env.BLOKORIA_REGISTRY_URL=source.url;
 await assert.rejects(configure('init'),/dedicated writable registry/);
 process.env.BLOKORIA_REGISTRY_URL=registry.url;
 await configure('init');
 await assert.rejects(configure('init'),/Already registered/);
 await guard.initialize(source.pool);
 await seed();
 file=await testCycle(dir,source,passphrase,independent);
 await checkBlocks();
 await checkModeration(registry);
 const {rows}=await registry.pool.query('SELECT payload FROM blokoria_identity_registry');
 for(const id of [gone,reborn,survivor,oldPhone,paired])assert(!rows[0].payload.includes(id));
 assert.equal((await registry.pool.query("SELECT to_regclass('blokoria_room_saves') AS t")).rows[0].t,null);
 const empty=target;
 target=registry;
 await assert.rejects(cli('restore'),/Never use the registry/);
 target=empty;
 const secret=process.env.BLOKORIA_REGISTRY_KEY;
 process.env.BLOKORIA_REGISTRY_KEY=key();
 await assert.rejects(cli('restore'),/authenticate data/);
 process.env.BLOKORIA_REGISTRY_KEY=secret;
 delete process.env.BLOKORIA_REGISTRY_URL;
 await assert.rejects(guard.initialize(source.pool),/Dedicated registry required/);
 await assert.rejects(cli('restore',source.url),/Wrong identity authority/);
 await assert.rejects(live.activateRecovery(gone,gone,key(),'AAA001'),/Dedicated registry required/);
 assert.equal((await source.pool.query('SELECT 1 FROM blokoria_recovery_keys')).rowCount,0);
 process.env.BLOKORIA_REGISTRY_URL=registry.url;
 console.log('PASS isolated encrypted registry, missing registry, incorrect key and primary fallback refused');
 // A process stops on either side of COMMIT. Never guess its outcome.
 for(const end of ['ROLLBACK','COMMIT']){
  const tx=await source.pool.connect();
  try{
   await tx.query('BEGIN');
   await tx.query('SELECT pg_advisory_xact_lock(28640,2)');
   await guard.advance(tx);
   await tx.query(end);
  }finally{tx.release(true)}
  await assert.rejects(cli('restore'),/Pending registry change/);
  await assert.rejects(guard.initialize(source.pool),/Pending registry change/);
  await configure('repair');
  await guard.initialize(source.pool);
 }
 console.log('PASS interrupted updates on both sides of COMMIT block recovery until reconciliation');
 await cli('restore');
 assert.equal((await target.pool.query('SELECT 1 FROM blokoria_player_progress')).rowCount,4);
 await assert.rejects(cli('activate','',false),/explicit REPLACE_OFFLINE_PRIMARY/);
 const stale=target;
 await erase(gone);
 await assert.rejects(cli('activate'),/Identity changes during or after restore/);
 target=await fresh();
 await erase(reborn);
 assert.equal((await live.progressFor(reborn)).coins,25);
 const rescue=recovery.prepare();
 assert((await live.activateRecovery(survivor,survivor,rescue.hash,'AAA001')).ok);
 assert((await live.recoverAvatar(rescue.code,newPhone)).ok);
 await race();
 // This later archive includes the replacement character. The earlier one
 // must not transfer its report to the previous incarnation on the same phone.
 const early=file;
 file=join(dir,'after-rebirth.enc');
 await cli('export');
 const peer={guestKey:survivor,pid:'now',nick:'Sowa'};
 const room={code:'AAA001',members:new Set([peer])};
 assert((await live.safety.act({guestKey:reborn,room},{type:'safety_report',category:'cheating',id:'now'})).ok);
 const incident=(await source.pool.query("SELECT id FROM blokoria_reports WHERE category='cheating'")).rows[0];
 await promisify(execFile)(process.execPath,['moderate.mjs','restrict',incident.id],{
  env:{...process.env,BLOKORIA_DATABASE_URL:source.url},timeout:15000});
 const sanction=(await source.pool.query('SELECT ticket,until_ms FROM blokoria_reports WHERE id=$1',[incident.id])).rows[0];
 assert((await live.safety.act({...peer,room},{type:'safety_appeal',reason:'review',ticket:sanction.ticket})).ok);
 await live.flush([]);live=null;
 await destroy(source);
 assert.equal((await admin.query('SELECT 1 FROM pg_database WHERE datname=$1',[source.name])).rowCount,0);
 const original=target;
 target=await fresh();
 await cli('restore');
 const afterLoss=(await target.pool.query('SELECT ticket,until_ms,status,appeal FROM blokoria_reports WHERE id=$1',[incident.id])).rows;
 assert.deepEqual(afterLoss,[{...sanction,status:'restricted',appeal:'review'}]);
 await cli('verify');
 console.log('PASS restriction and appeal newer than world archive recovered after complete loss of original database');
 target=original;
 file=early;
 assert.match(await cli('restore'),/excluded 3 obsolete characters and 9 room profiles/);
 await cli('verify');
 await checkRestored();
 await assert.rejects(guard.initialize(target.pool),/quarantined/);
 const first=target;
 target=await fresh();
 await cli('restore');
 const second=target;
 target=first;
 await checkClearance(second);
 await checkIntegrity();
 // Registry commits the new origin before activation. Retry is safe
 // after losing the last acknowledgement from the target.
 await first.pool.query("CREATE FUNCTION stop_release() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'injected'; END $$");
 await first.pool.query('CREATE TRIGGER stop_release BEFORE UPDATE ON blokoria_restore_guard FOR EACH ROW EXECUTE FUNCTION stop_release()');
 await assert.rejects(cli('activate'),/injected/);
 await first.pool.query('DROP TRIGGER stop_release ON blokoria_restore_guard');
 for(const db of [second,stale]){
  target=db;
  await assert.rejects(cli('activate'),/superseded/);
  await assert.rejects(guard.initialize(db.pool),/quarantined/);
 }
 target=first;
 await cli('activate');
 await assert.rejects(cli('activate'),/already activated/);
 assert.equal((await target.pool.query('SELECT * FROM blokoria_build_clearance')).rowCount,0);
 assert.equal((await target.pool.query('SELECT * FROM blokoria_restore_integrity')).rowCount,0);
 await assert.rejects(reviewCli('audit'));
 restored=storage.createPostgresRoomStore(target.url);await restored.load();
 assert.equal((await restored.progressFor(await restored.resolveDeviceKey(newPhone))).coins,420);
 for(const id of [reborn,gone,oldPhone,survivor])assert.equal((await restored.progressFor(await restored.resolveDeviceKey(id))).coins,25);
 assert.equal((await restored.findRoom('AAA001')).guestProfiles.size,1);
 source=target;
 await removal.erase(target.pool,{device:newPhone,key:survivor},()=>{}).then(ok=>assert(ok));
 await guard.initialize(target.pool);
 const nextEnv={...process.env,BLOKORIA_BACKUP_DATABASE_URL:target.url,BLOKORIA_BACKUP_PASSPHRASE:passphrase};
 await promisify(execFile)(process.execPath,['encrypted-backup.mjs','export',join(dir,'after.enc')],{env:nextEnv});
 target=await fresh();
 await assert.rejects(cli('restore'),/Wrong source database/);
 console.log('PASS full primary loss, restored maps and balances, revoked phones denied, only one replacement primary');
}
try{
 await admin.connect();
 source=await fresh();target=await fresh();wrong=await fresh();
 await guard.initialize(wrong.pool);
 live=storage.createPostgresRoomStore(source.url);await live.load();
 if(independent)await testDisaster();
 else{
 await seed();file=await testCycle(dir,source,passphrase,independent);
 await checkBlocks();
 await checkModeration();
 await assert.rejects(cli('restore',''),/separate current primary/);
 await assert.rejects(cli('restore',target.url),/separate current primary/);
 await assert.rejects(cli('restore',wrong.url),/Wrong source database/);
 assert.equal((await target.pool.query("SELECT to_regclass('blokoria_room_saves') AS t")).rows[0].t,null);
 console.log('PASS missing and unrelated current databases refused before any import');
 await erase(gone);await erase(reborn);
 // Same phone and principal key, genuinely new character. No inheritance.
 assert.equal((await live.progressFor(reborn)).coins,25);
 const rescue=recovery.prepare();
 assert((await live.activateRecovery(survivor,survivor,rescue.hash,'AAA001')).ok);
 assert((await live.recoverAvatar(rescue.code,newPhone)).ok);
 await race();
 assert.match(await cli('restore'),/excluded 3 obsolete characters and 9 room profiles/);
 await assert.rejects(guard.initialize(target.pool),/quarantined/);
 await cli('verify');
 await assert.rejects(guard.initialize(target.pool),/quarantined/);
 await assert.rejects(guard.stamp(target.pool),/initialized restore guard/);
 await checkRestored();
 const first=target,delayed=await fresh();
 target=delayed;
 await cli('restore');
 await cli('verify');
 target=first;
 await checkClearance(delayed);
 await checkIntegrity();
 await cli('activate');
 await assert.rejects(cli('activate'),/already activated/);
 assert.equal((await target.pool.query('SELECT * FROM blokoria_build_clearance')).rowCount,0);
 assert.equal((await target.pool.query('SELECT * FROM blokoria_restore_integrity')).rowCount,0);
 await assert.rejects(reviewCli('audit'));
 console.log('PASS restore cannot be used by the game before separate, single-use activation');
 restored=storage.createPostgresRoomStore(target.url);await restored.load();
 const room=await restored.findRoom('AAA001');
 assert.equal(room.guestProfiles.size,1);
 assert.equal((await restored.progressFor(await restored.resolveDeviceKey(newPhone))).coins,420);
 assert.equal((await restored.progressFor(reborn)).coins,25);
 assert.equal((await restored.progressFor(gone)).coins,25);
 console.log('PASS restart and first login cannot re-import erased progress from legacy room snapshots');
 await removal.erase(source.pool,{device:newPhone,key:survivor},()=>{}).then(ok=>assert(ok));
 await assert.rejects(cli('verify'),/Identity changes during or after restore/);
 target=delayed;
 await assert.rejects(cli('activate'),/Identity changes during or after restore/);
 await assert.rejects(guard.initialize(target.pool),/quarantined/);
 console.log('PASS a later deletion invalidates the previously restored target at cutover verification');
 }
}finally{
 if(restored)await restored.flush([]);
 if(live)await live.flush([]);
 for(const db of [...created])await destroy(db);
 if(independent)await other.end();
 await admin.end();
 await rm(dir,{recursive:true,force:true});
}
