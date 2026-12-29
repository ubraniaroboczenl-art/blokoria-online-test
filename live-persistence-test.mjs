// Public Render/PostgreSQL recovery probe for BLOKORIA 2.0 LAB.
// Creates only one disposable synthetic room. Never touches player rooms.
// Run on GitHub Actions after deployment:
//   node live-persistence-test.mjs seed
//   node live-persistence-test.mjs verify ABCDEF
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

const ENDPOINT='wss://blokoria-2-0-lab.onrender.com/ws';
const HEALTH='https://blokoria-2-0-lab.onrender.com/health';
const BLOCK_INDEX=(20*19+3)*40+20;
const TOKEN='cd'.repeat(32); // Dummy CI guest only, not a real player's token.
const MODE=process.argv[2];
if(!['seed','verify'].includes(MODE))throw Error('Use seed or verify');
const CODE=process.argv[3]||'';
if(MODE==='verify'&&!/^[A-F0-9]{6}$/.test(CODE))throw Error('Invalid 6-character room code');

async function reachable(){
 for(let n=0;n<40;n++){
  try{
   const response=await fetch(HEALTH,{signal:AbortSignal.timeout(10000)});
   if(response.ok){
    const body=await response.json();
    assert.equal(body.version,'2.0-test');
    console.log('PASS public Render health');
    return;
   }
  }catch{}
  await delay(3000);
 }
 throw Error('Public Render health endpoint unavailable');
}
class Peer{
 constructor(ws){
  this.ws=ws;this.queue=[];this.waiters=[];
  ws.addEventListener('message',e=>{
   const msg=JSON.parse(e.data.toString());
   const idx=this.waiters.findIndex(x=>x.filter(msg));
   if(idx>=0)this.waiters.splice(idx,1)[0].resolve(msg);
   else this.queue.push(msg);
  });
 }
 static async connect(){
  let lastError;
  for(let n=0;n<5;n++){
   const ws=new WebSocket(ENDPOINT);
   try{
    await new Promise((ok,fail)=>{
     const timer=setTimeout(()=>fail(new Error('WebSocket connection timeout')),15000);
     ws.addEventListener('open',()=>{clearTimeout(timer);ok()},{once:true});
     ws.addEventListener('error',()=>{clearTimeout(timer);fail(new Error('WebSocket failed'))},{once:true});
    });
    return new Peer(ws);
   }catch(e){lastError=e;ws.close();await delay(2000)}
  }
  throw lastError;
 }
 send(msg){this.ws.send(JSON.stringify(msg))}
 until(type,pred=()=>true,timeout=20000){
  const match=m=>m.type===type&&pred(m),idx=this.queue.findIndex(match);
  if(idx>=0)return Promise.resolve(this.queue.splice(idx,1)[0]);
  return new Promise((resolve,reject)=>{
   const waiter={filter:match,resolve:m=>{clearTimeout(timer);resolve(m)}};
   const timer=setTimeout(()=>{
    this.waiters=this.waiters.filter(w=>w!==waiter);
    reject(new Error('Timed out waiting for '+type));
   },timeout);
   this.waiters.push(waiter);
  });
 }
 close(){this.ws.close()}
}
await reachable();
let peer;
try{
 peer=await Peer.connect();
 if(MODE==='seed'){
  peer.send({type:'create',nick:'CIProbe',guestToken:TOKEN});
  const welcome=await peer.until('welcome');
  assert.equal(Buffer.from(welcome.world,'base64')[BLOCK_INDEX],1);
  assert.match(welcome.code,/^[A-F0-9]{6}$/);
  await peer.until('adv_state',s=>s.profiles.length===1);
  peer.send({type:'adv_team',team:'blue'});
  peer.send({type:'adv_pet',pet:'wolf'});
  await peer.until('adv_state',s=>s.profiles.some(p=>p.team==='blue'&&p.pet==='wolf'));
  peer.send({type:'block',x:20,y:3,z:20,id:0});
  await peer.until('block',m=>m.x===20&&m.y===3&&m.z===20&&m.id===0);
  await delay(2100); // Allow pending PostgreSQL writes to settle.
  console.log('PASS public world created, profile modified, and block removed');
  console.log('PUBLIC_ROOM_CODE='+welcome.code);
 }else{
  peer.send({type:'join',nick:'CIProbe',code:CODE,guestToken:TOKEN});
  const result=await peer.until('welcome');
  assert.equal(result.code,CODE);
  // The original synthetic CI room had one block at y=4, then was mined empty.
  const snapshot=Buffer.from(result.world,'base64');
  assert.equal(snapshot.length,40*19*40);
  assert.equal(snapshot[BLOCK_INDEX+40],0,'Original probe block remains absent');
  assert.equal(snapshot[BLOCK_INDEX],0,'mined block persisted across deploy');
  const profile=await peer.until('adv_state',s=>s.profiles.some(p=>p.team==='blue'&&p.pet==='wolf'));
  assert.equal(profile.profiles[0].team,'blue');
  assert.equal(profile.profiles[0].pet,'wolf');
  const progress=await peer.until('adv_progress');
  assert.ok(Number.isSafeInteger(progress.coins)&&progress.coins>=0);
  assert.ok(Number.isSafeInteger(progress.xp)&&progress.xp>=0);
  assert.equal(progress.level,Math.floor(progress.xp/45)+1);
  assert.ok(Number.isSafeInteger(progress.inv?.[4]));
  console.log('PASS public server-authoritative coins, XP, level and inventory received');
  console.log('PASS public world and profile restored from PostgreSQL after fresh deploy');
 }
}finally{peer?.close()}
