// Four virtual players; tests the local server, not the public players.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
const PORT=19122;
const proc=spawn(process.execPath,['server.js'],{cwd:new URL('./',import.meta.url),env:{...process.env,PORT:String(PORT)},stdio:'ignore'});
class Client {
 constructor(ws){this.ws=ws;this.queue=[];this.waiters=[];ws.addEventListener('message',ev=>{let m=JSON.parse(ev.data.toString()),i=this.waiters.findIndex(x=>x.filter(m));if(i>=0)this.waiters.splice(i,1)[0].resolve(m);else this.queue.push(m)})}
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
const clients=[];
try{
 let ready=false;
 for(let i=0;i<60;i++){try{let r=await fetch('http://127.0.0.1:'+PORT+'/health');if(r.ok){ready=true;break}}catch{}await delay(100)}
 assert.ok(ready,'Test server health');
 const a=await Client.connect();clients.push(a);
 a.send({type:'create',nick:'A'});
 const room=await a.until('welcome');
 const b=await Client.connect();clients.push(b);
 b.send({type:'join',nick:'B',code:room.code});
 const bw=await b.until('welcome');
 const c=await Client.connect();clients.push(c);
 c.send({type:'join',nick:'C',code:room.code});
 const cw=await c.until('welcome');
 const d=await Client.connect();clients.push(d);
 d.send({type:'join',nick:'D',code:room.code});
 const dw=await d.until('welcome');
 for(const peer of [bw,cw,dw])assert.equal(peer.world,room.world);
 assert.equal(dw.players.length,3,'Fourth player sees other three');
 const four=await a.until('adv_state',s=>s.profiles.length===4);
 assert.equal(new Set(four.profiles.map(p=>p.id)).size,4);
 console.log('PASS four players share room');
 const e=await Client.connect();clients.push(e);
 e.send({type:'join',nick:'E',code:room.code});
 assert.match((await e.until('error')).message,/pełny/i);
 console.log('PASS fifth player rejected');
 a.send({type:'adv_team',team:'red'});b.send({type:'adv_team',team:'red'});
 c.send({type:'adv_team',team:'blue'});d.send({type:'adv_team',team:'blue'});
 await a.until('adv_state',s=>s.profiles.filter(p=>p.team==='red').length===2&&s.profiles.filter(p=>p.team==='blue').length===2);
 console.log('PASS four-player team sync');
 for(const player of [a,b,c])player.send({type:'adv_portal',where:'las'});
 await c.until('teleported',m=>m.x===9.5); // nearby spectator, no hits
 await a.until('teleported',m=>m.x===9.5);await b.until('teleported',m=>m.x===9.5);
 await delay(450);
 a.send({type:'player',x:10.5,y:4.62,z:15.5,yaw:3.14});
 b.send({type:'player',x:10.8,y:4.62,z:15.8,yaw:3.14});
 await delay(300);
 a.send({type:'adv_mob_attack',id:'mob0'});
 await a.until('adv_state',s=>s.monsters.some(m=>m.id==='mob0'&&m.hp===2));
 b.send({type:'adv_mob_attack',id:'mob0'});
 const fight=await b.until('adv_state',s=>s.monsters.some(m=>m.id==='mob0'&&m.hp===1));
 assert.deepEqual(fight.monsters.find(m=>m.id==='mob0').fighters.sort(),[room.id,bw.id].sort());
 await delay(800);
 a.send({type:'adv_mob_attack',id:'mob0'});
 await a.until('adv_reward',m=>m.coins===12);assert.match((await b.until('adv_reward',m=>m.coins===12&&m.xp===9)).message,/Asysta/);
 const win=await a.until('adv_state',s=>s.monsters.some(m=>m.id==='mob0'&&m.hp===0));
 const profile=id=>win.profiles.find(p=>p.id===id);
 assert.equal(profile(room.id).mobKills,1);
 assert.equal(profile(bw.id).mobKills,1);
 assert.equal(profile(cw.id).mobKills,0);
 assert.equal(profile(dw.id).mobKills,0);
 for(const spectator of [c,d]){
   await spectator.until('adv_state',s=>s.monsters.some(m=>m.id==='mob0'&&m.hp===0));
   assert.ok(!spectator.queue.some(m=>m.type==='adv_reward'));
 }
 console.log('PASS two active teammates rewarded equally, nearby spectator and distant player not rewarded');
 await delay(5100);
 a.send({type:'adv_portal',where:'arena'});b.send({type:'adv_portal',where:'arena'});
 await a.until('teleported',m=>m.x===34);await b.until('teleported',m=>m.x===34);
 a.send({type:'player',x:35,y:3.62,z:34,yaw:-1.57});
 await delay(3600);
 a.send({type:'adv_pvp_attack',id:bw.id});
 assert.match((await a.until('notice',m=>m.message.includes('drużyny'))).message,/drużyny/);
 console.log('PASS friendly fire disabled');
 b.send({type:'adv_team',team:'blue'});
 await a.until('adv_state',s=>s.profiles.find(p=>p.id===bw.id)?.team==='blue');
 await delay(1000);
 a.send({type:'adv_pvp_attack',id:bw.id});
 await b.until('adv_event',m=>m.kind==='pvp');
 await a.until('adv_state',s=>s.profiles.find(p=>p.id===bw.id)?.hp===4);
 console.log('PASS opponent takes one PvP heart');
 console.log('BLOKORIA 2.0 LAB four-player test: all passed');
}finally{for(const c of clients)c.close();proc.kill()}
