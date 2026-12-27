// BLOKORIA 2.0 LAB: end-to-end protocol regression test.
// Run: npm test (Node.js >=20)
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
const PORT=19121;
const proc=spawn(process.execPath,['server.js'],{cwd:new URL('./',import.meta.url),env:{...process.env,PORT:String(PORT)},stdio:'ignore'});
class Client {
 constructor(ws){this.ws=ws;this.queue=[];this.waiters=[];ws.addEventListener('message',ev=>{let m=JSON.parse(ev.data.toString());let i=this.waiters.findIndex(x=>x.filter(m));if(i>=0)this.waiters.splice(i,1)[0].resolve(m);else this.queue.push(m)})}
 static async connect(){
  const ws=new WebSocket('ws://127.0.0.1:'+PORT+'/ws');
  await new Promise((ok,fail)=>{let t=setTimeout(()=>fail(new Error('WebSocket timeout')),5000);ws.addEventListener('open',()=>{clearTimeout(t);ok()},{once:true});ws.addEventListener('error',()=>{clearTimeout(t);fail(new Error('WebSocket error'))},{once:true})});
  return new Client(ws)
 }
 send(m){this.ws.send(JSON.stringify(m))}
 async until(type,pred=()=>true,timeout=5000){
  let match=m=>m.type===type&&pred(m),i=this.queue.findIndex(match);
  if(i>=0)return this.queue.splice(i,1)[0];
  return new Promise((resolve,reject)=>{let w={filter:match,resolve:m=>{clearTimeout(timer);resolve(m)}},timer=setTimeout(()=>{this.waiters=this.waiters.filter(x=>x!==w);reject(new Error('Missing '+type))},timeout);this.waiters.push(w)})
 }
 close(){this.ws.close()}
}
let a,b,other;
try{
 let ready=false;
 for(let i=0;i<50;i++){try{let r=await fetch('http://127.0.0.1:'+PORT+'/health');if(r.ok){assert.equal((await r.json()).version,'2.0-test');ready=true;break}}catch{}await delay(100)}
 assert.ok(ready,'Server health');console.log('PASS health');
 a=await Client.connect();a.send({type:'create',world:Buffer.alloc(40*19*40,10).toString('base64'),seed:7,nick:'A'});
 let welcome=await a.until('welcome');assert.match(welcome.code,/^[A-F0-9]{6}$/);
 // Fixture digest from the original standalone game before server generation.
 const initial=Buffer.from(welcome.world,'base64');
 assert.equal(initial.length,30400);
 assert.equal(createHash('sha256').update(initial).digest('hex'),
  'a54bdf88769fc38db3e78eb25a1eeb5132c25d83cfe7c402b41bace4d4a275b2');
 console.log('PASS client terrain ignored, exact original map returned');
 await a.until('adv_state',s=>s.monsters.length===5);console.log('PASS create and monsters');
 b=await Client.connect();b.send({type:'join',nick:'B',code:welcome.code});
 let joined=await b.until('welcome');assert.equal(joined.players.length,1);await a.until('joined');
 assert.equal(joined.world,welcome.world,'Both players see the same map');
 a.send({type:'block',x:20,y:4,z:20,id:4});const remote=await b.until('block',m=>m.id===4);
 assert.equal(remote.own,undefined);assert.equal(remote.collected,undefined);
 const built=await a.until('block',m=>m.id===4);assert.equal(built.own,true);assert.equal(built.collected,false);
 other=await Client.connect();
 other.send({type:'create',nick:'Other'});
 const fresh=await other.until('welcome');
 assert.notEqual(fresh.code,welcome.code);
 assert.equal(fresh.world,welcome.world,'Edits cannot change another room or the template');
 console.log('PASS independent server worlds and map-free creation');
 b.send({type:'block',x:20,y:4,z:20,id:0});await a.until('block',m=>m.id===0);
 const removed=await b.until('block',m=>m.id===0);assert.equal(removed.own,true);assert.equal(removed.collected,false);
 console.log('PASS synchronized blocks');
 a.send({type:'adv_team',team:'red'});b.send({type:'adv_team',team:'blue'});
 a.send({type:'adv_pet',pet:'dragon'});b.send({type:'adv_pet',pet:'fox'});
 await a.until('adv_state',s=>s.profiles.length===2&&s.profiles.every(p=>p.team!=='none'&&p.pet!=='none'));
 console.log('PASS teams and pets');
 a.send({type:'adv_portal',where:'las'});await a.until('teleported',m=>m.x===9.5);
 a.send({type:'player',x:30.5,y:4.62,z:15.5,yaw:0});
 const reset=await a.until('position_fix');
 assert.equal(reset.x,9.5);
 assert.equal(reset.z,12.5);
 await delay(450);
 a.send({type:'player',x:10.5,y:4.62,z:15.5,yaw:3.14});
 await b.until('player',m=>m.player.x===10.5&&m.player.z===15.5);
 assert.ok(!b.queue.some(m=>m.type==='player'&&m.player.x===30.5));
 console.log('PASS server corrects illegal movement privately, then accepts normal movement');
 a.send({type:'adv_mob_attack',id:'mob0'});await a.until('adv_event',m=>m.kind==='hit');
 console.log('PASS portals and PvE');
 await delay(5100);a.send({type:'adv_portal',where:'arena'});b.send({type:'adv_portal',where:'arena'});
 await a.until('teleported',m=>m.x===34);await b.until('teleported',m=>m.x===34);
 a.send({type:'player',x:35,y:3.62,z:34,yaw:-1.57});
 await delay(3600);a.send({type:'adv_pvp_attack',id:joined.id});
 await b.until('adv_event',m=>m.kind==='pvp');await a.until('adv_state',s=>s.profiles.some(p=>p.id===joined.id&&p.hp===4));
 console.log('PASS PvP');
 await delay(2750);
 await a.until('adv_state',s=>s.profiles.some(p=>p.id===joined.id&&p.hp===4));
 a.send({type:'adv_pvp_attack',id:joined.id});
 await a.until('adv_state',s=>s.profiles.some(p=>p.id===joined.id&&p.hp===3));
 console.log('PASS arena has no mob damage between player hits');
 a.send({type:'adv_gift',id:joined.id});await a.until('adv_state',s=>s.profiles.some(p=>p.id===joined.id&&p.stars===6));
 console.log('PASS gifts');console.log('BLOKORIA 2.0 LAB: all protocol checks passed');
}finally{a?.close();b?.close();other?.close();proc.kill()}
