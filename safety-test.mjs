// Create a disposable database. Do not reuse a single table from the caller.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {createServer} from 'node:net';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {WebSocket} from 'ws';
import pg from 'pg';
import storage from './room-storage.js';
import {spawnSync} from 'node:child_process';
import nickname from './nickname.js';

import terrain from './world-generator.js';

const url=new URL(process.env.BLOKORIA_TEST_POSTGRES_URL);
assert(['localhost','127.0.0.1'].includes(url.hostname)&&!url.search);
const admin=new pg.Client({connectionString:url.href});
const name='lab_safety_'+randomBytes(8).toString('hex');
url.pathname='/'+name;
const db=new pg.Client({connectionString:url.href});
const token=()=>randomBytes(32).toString('hex');
const a=token(),b=token(),paired=token(),key=storage.guestKey(a),other=storage.guestKey(b);
let server,port;
async function start(){
 const socket=createServer().listen(0,'127.0.0.1');
 await once(socket,'listening');port=socket.address().port;
 await new Promise(resolve=>socket.close(resolve));
 server=spawn(process.execPath,['server.js'],{env:{...process.env,BLOKORIA_DATABASE_URL:url.href,PORT:String(port)},stdio:'inherit'});
 for(let i=0;i<80;i++){
  try{if((await fetch('http://127.0.0.1:'+port+'/health')).ok)return}catch{}
  await wait(80);
 }
 throw Error('Game did not start');
}
async function stop(){
 if(!server)return;
 const exit=once(server,'exit');server.kill('SIGTERM');
 assert.equal((await exit)[0],0);server=null;
}
async function peer(){
 const socket=new WebSocket('ws://127.0.0.1:'+port+'/ws'),messages=[];
 socket.on('message',data=>messages.push(JSON.parse(data)));
 await once(socket,'open');
 return {socket,messages,send:m=>socket.send(JSON.stringify(m)),async read(type,test=()=>true){
  for(let i=0;i<500;i++){
   const j=messages.findIndex(m=>m.type===type&&test(m));
   if(j>=0)return messages.splice(j,1)[0];
   await wait(15);
  }
  throw Error('Missing '+type);
 }};
}
async function join(guestToken,code){
 const p=await peer();p.send({type:'join',code,guestToken});
 p.welcome=await p.read('welcome');p.coins=(await p.read('adv_progress')).coins;
 return p;
}
async function prepare(p,recoveryKey){
 p.send({type:'erase_prepare',recoveryKey});
 const challenge=await p.read('erase_ready');
 assert.match(challenge.nonce,/^[a-f0-9]{32}$/);
 assert.deepEqual(Object.keys(challenge).sort(),['nonce','room','type']);
 return {type:'erase_confirm',nonce:challenge.nonce,confirm:'USUN'};
}
async function act(p,m,ok=true){
 await wait(380);
 p.send(m);
 const result=await p.read('safety_state',m=>!!m.message);
 assert.equal(result.ok,ok,result.message);
 return result;
}
function cli(args,ok=true){
 const res=spawnSync(process.execPath,['moderate.mjs',...args],{env:{...process.env,BLOKORIA_DATABASE_URL:url.href},encoding:'utf8'});
 assert.equal(res.status===0,ok,res.stderr);
 assert(!res.stdout.includes(key)&&!res.stdout.includes(other));
 return res.stdout;
}
assert.equal(nickname('Żółty Ryś'),'Żółty Ryś');
for(const n of ['K-u-r-w-a','A D M I N','123456789','x@x.org','ł\u202ex','s3ks','<test>'])
 assert.equal(nickname(n),'Odkrywca');
await admin.connect();await admin.query('CREATE DATABASE '+name);
try{
 await db.connect();await start();
 const first=await peer();
 first.send({type:'create',guestToken:a,nick:'Lis'});
 const w=await first.read('welcome'),code=w.code;
 assert(w.safety);
 const second=await peer();
 second.send({type:'join',guestToken:b,code,nick:'A D M I N'});
 const v=await second.read('welcome');
 assert.equal(v.nick,'Odkrywca');
 assert.equal((await first.read('joined')).player.nick,v.nick);
 first.send({type:'link_issue'});
 const link=await first.read('link_code');
 const linked=await peer();
 linked.send({type:'link_redeem',code:link.code,guestToken:paired});
 await linked.read('link_redeemed');
 const report={type:'safety_report',category:'nick',id:v.id,actor:'fake',nick:'fake',text:'free text',room:'FAKE00'};
 await act(first,{...report,id:w.id},false);
 await act(first,{...report,category:'test'},false);
 await act(first,report);
 await act(first,report,false);
 const row=(await db.query('SELECT * FROM blokoria_reports')).rows[0];
 assert.equal(row.actor,key);assert.equal(row.target,other);assert.equal(row.room,code);
 assert.deepEqual(row.evidence,{nick:'Odkrywca'});
 const build={type:'safety_report',category:'build',x:20,z:20,y:3,block:Buffer.from(w.world,'base64')[terrain.index(20,3,20)]};
 await act(first,{...build,x:1},false);
 await act(first,{...build,block:99},false);
 await act(first,build);
 const location=(await db.query("SELECT * FROM blokoria_reports WHERE category='build'")).rows[0];
 assert.equal(location.target,null);
 assert(cli(['list']).includes(location.id));
 cli(['restrict',location.id],false);
 cli(['dismiss',location.id]);
 second.send({type:'block',x:21,y:4,z:20,id:4});
 await first.read('block',m=>m.x===21&&m.id===4);
 await act(first,{...build,x:21,y:4,block:4});
 const placed=(await db.query("SELECT * FROM blokoria_reports WHERE category='build' AND status='open'")).rows[0];
 assert.equal(placed.target,other);
 cli(['restrict',placed.id],false);
 await db.query('UPDATE blokoria_reports SET created=1 WHERE id=$1',[location.id]);
 await db.query("INSERT INTO blokoria_reports (id,actor,room,category,evidence,created) SELECT gen_random_uuid(),$1,$2,'build','{}',$3 FROM generate_series(1,8)",[key,code,Date.now()]);
 await act(first,{...report,category:'cheating'},false);
 console.log('PASS filtered names, linked device, fixed reasons, server evidence, duplicate prevention, location checks, private CLI');
 const blocked=await act(first,{type:'safety_block',id:v.id});
 const handle=blocked.blocked[0].id;
 assert(!JSON.stringify(blocked).includes(other));
 await first.read('left',m=>m.id===v.id);
 await second.read('left',m=>m.id===w.id);
 for(const [p,id] of [[first,v.id],[second,w.id]]){
  p.messages.length=0;
  for(const type of ['teleport_to','adv_gift','adv_pvp_attack','plot_grant']){
   p.send({type,id,playerId:id,plot:'0:0'});
   await p.read('notice',m=>m.message==='Gracz jest niedostępny.');
  }
  p.send({type:'adv_pet',pet:'fox'});
  const state=await p.read('adv_state');
  assert(!state.profiles.some(q=>q.id===id));
 }
 assert(!first.messages.some(m=>m.player?.id===v.id));
 await act(second,{type:'safety_unblock',id:handle},false);
 console.log('PASS private block handles, both directions, positions, profiles, teleportation, gifts, PvP and plot invitations');
 await stop();
 cli(['restrict',row.id]);
 await start();
 assert.equal((await db.query('SELECT * FROM blokoria_reports WHERE id=$1',[location.id])).rowCount,0);
 const player=await join(paired,code),friend=await peer();
 friend.send({type:'join',guestToken:b,code,nick:'NewName'});
 const after=await friend.read('welcome');
 assert.equal(after.nick,'Odkrywca');
 assert.deepEqual(after.players,[]);
 friend.send({type:'plot_claim'});
 await friend.read('notice',m=>m.message.includes('ograniczenie'));
 player.send({type:'safety_list'});
 assert.equal((await player.read('safety_state')).blocked[0].id,handle);
 assert(!player.messages.some(m=>m.type==='joined'));
 await act(player,{type:'safety_unblock',id:handle});
 assert.equal((await player.read('joined')).player.id,after.id);
 await friend.read('joined');
 cli(['lift',row.id]);
 await act(player,{type:'safety_block',id:after.id});
 player.send(await prepare(player));await player.read('profile_erased');
 for(const table of ['blocks','reports'])assert.equal((await db.query('SELECT * FROM blokoria_'+table)).rowCount,0);
 friend.send({type:'safety_list'});assert.deepEqual((await friend.read('safety_state')).blocked,[]);
 console.log('PASS restriction and lift, restart, renamed peer, paired device, unblock and erasure');
}finally{
 await stop();await db.end();
 await admin.query('DROP DATABASE '+name);await admin.end();
}
