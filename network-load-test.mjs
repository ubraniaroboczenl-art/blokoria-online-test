// Synthetic players on a private, memory-only server. No public endpoint.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { setTimeout as wait } from 'node:timers/promises';
import { WebSocket } from 'ws';

const rooms = 10, delay = 120, interval = 160, steps = 40;
const baseline = process.argv.includes('--baseline');
const listener = createServer().listen(0, '127.0.0.1');
await once(listener, 'listening');
const port = listener.address().port;
await new Promise(resolve => listener.close(resolve));
const env = { ...process.env, HOST:'127.0.0.1', PORT:String(port), BLOKORIA_DATABASE_URL:'', BLOKORIA_DATA_DIR:'' };
const server = spawn(process.execPath, ['server.js'], { env, stdio:['ignore','pipe','inherit'] });
const peers = [], errors = [];
let stats;
const until = async check => {
  for (let i=0; i<200; i++) {
    if (check()) return;
    await wait(25);
  }
  assert.fail('Timed out waiting for room state');
};

async function enter(r, n, code) {
  const socket = new WebSocket('ws://127.0.0.1:'+port+'/ws');
  const peer = {socket,r,n,positions:new Map(),clocks:0};
  peers.push(peer);
  socket.on('message', raw=>{
    const m=JSON.parse(raw);
    if(stats){
      stats.bytes+=raw.length;
      stats[m.type]=(stats[m.type]||0)+1;
    }
    if(m.type==='error'||m.type==='position_fix') errors.push(m);
    if(m.type==='welcome')Object.assign(peer,{code:m.code,id:m.id});
    if(m.type==='adv_state')peer.profiles=m.profiles;
    if(m.type==='adv_clock')peer.clocks++;
    if(m.type==='player')peer.positions.set(m.player.id,m.player.x);
    if(m.type==='move')peer.positions.set(m.pos[0],m.pos[1]);
  });
  await once(socket,'open');
  socket.send(JSON.stringify({type:code?'join':'create',nick:'P'+r+'x'+n,code,compact:true}));
  await until(()=>peer.code);
  return peer;
}

async function phase(walking) {
  // Identical uplink on both versions, including redundant stationary samples.
  // Pause for 240 ms every eight steps and deliver a delayed burst in order.
  stats={bytes:0};
  const start=performance.now();
  for(let i=0;i<steps;i++){
    const at=start+i*interval+delay+(i%8===3?240:i%8===4?80:0);
    await wait(Math.max(0,at-performance.now()));
    for(const peer of peers){
      const x=walking?20.5+(peer.n%2?1:-1)*(1-Math.abs(5-i%10)/5):20.5;
      peer.last=x;
      peer.socket.send(JSON.stringify({type:'player',x,y:5.62,z:20.5,yaw:0}));
    }
  }
  await wait(Math.max(0,start+steps*interval+delay-performance.now()));
  const sample=stats;
  stats=null;
  console.log(walking?'walking':'idle',JSON.stringify(sample));
  assert.deepEqual(errors,[]);
  for(const p of peers) {
    assert.equal(p.socket.readyState,WebSocket.OPEN);
    if(walking){
      assert.equal(p.positions.size,3);
      for(const q of peers)if(q.r===p.r&&q!==p)assert.equal(p.positions.get(q.id),q.last);
    }
    if(!baseline)assert.ok(p.clocks>0);
  }
  if(!baseline&&!walking)assert.ok((sample.player||0)+(sample.move||0)<=peers.length*3);
}
try{
  let output='';server.stdout.on('data',chunk=>{output+=chunk});
  await until(()=>output.includes('http://localhost:'));
  await Promise.all(Array.from({length:rooms},async(_,r)=>{
    const a=await enter(r,0);
    await Promise.all([1,2,3].map(n=>enter(r,n,a.code)));
  }));
  await until(()=>peers.every(p=>p.profiles?.length===4));
  const health=await (await fetch('http://127.0.0.1:'+port+'/health')).json();
  assert.equal(health.activeRooms,rooms);
  console.log('Connected',rooms,'rooms,',peers.length,'players');
  await phase(false);
  await phase(true);
  peers[0].socket.send(JSON.stringify({type:'adv_team',team:'blue'}));
  await until(()=>peers.filter(p=>p.r===peers[0].r).every(p=>p.profiles.some(q=>q.id===peers[0].id&&q.team==='blue')));
  assert.ok(peers.filter(p=>p.r!==peers[0].r).every(p=>!p.profiles.some(q=>q.team==='blue')));
  console.log('PASS delayed movement, final positions, profile updates and room isolation');
}finally{
  for(const p of peers)p.socket.terminate();
  server.kill();
}
