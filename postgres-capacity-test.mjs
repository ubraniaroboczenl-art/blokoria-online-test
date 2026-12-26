// 14 rounds of synthetic closing saves. Never point at a game or registry database.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import pg from 'pg';
import adapter from './postgres-room-storage.js';
import world from './world-generator.js';
import protection from './block-protection.js';
import limits from './reward-limits.js';
import economy from './online-economy.js';
import monitor from './capacity-monitor.js';

assert.ok(!process.env.BLOKORIA_DATABASE_URL && !process.env.BLOKORIA_REGISTRY_URL,
  'Unset game and registry URLs before the test');
const root = new URL(process.env.BLOKORIA_TEST_POSTGRES_URL);
assert.ok(['postgres:', 'postgresql:'].includes(root.protocol) &&
  ['127.0.0.1','localhost'].includes(root.hostname) && !root.search && !root.hash,
  'Only a disposable local PostgreSQL cluster is supported');
const admin = new pg.Client({connectionString:root.href});
const days=14, edits=20, group=4;
const terrain=world.createWorld(), sites=[];
for(let x=0;x<world.N;x++) for(let z=0;z<world.N;z++){
  for(let y=world.Y-1;y>0;y--){
    const k=world.index(x,y,z);
    if(!terrain[k])continue;
    if([1,5,7].includes(terrain[k]))sites.push(k);
    break;
  }
}
assert.ok(sites.length>=days*edits*group);
const firstDay=Math.floor(Date.now()/86400000)-days+1;
function play(room,member,day,slot){
  const progress=member.profile.progress;
  const now=(firstDay+day)*86400000;
  // Simulate fresh daily energy without advancing the machine clock.
  delete progress.expedition;
  for(let n=0;n<edits;n++){
    const k=sites[(day*group+slot)*edits+n];
    const block=room.world[k], material=block===1?2:block;
    assert.ok([1,5,7].includes(block));
    assert.ok(limits.claimCell(progress,'mined',k,now));
    economy.mined(member.profile,block);
    room.world[k]=material;
    assert.ok(protection.placed(room,k,member));
    assert.ok(limits.claimCell(progress,'placed',k,now));
    assert.ok(economy.placed(member.profile,material));
  }
  assert.equal(progress.stats.mined,(day+1)*edits);
  assert.equal(progress.expedition.left,60);
}
async function run(players,reuse){
  const keys=Array.from({length:players},()=>randomBytes(32).toString('hex'));
  const name='lab_capacity_'+randomBytes(8).toString('hex');
  const url=new URL(root);
  url.pathname='/'+name;
  await admin.query('CREATE DATABASE '+name);
  const db=new pg.Client({connectionString:url.href});
  try {
    await db.connect();
    const samples=[];
    for(let day=0;day<days;day++){
      const store=adapter.createPostgresRoomStore(url.href);
      const rooms=[];
      try{
        await store.load();
        if(!day){
          const bytes=Number(await store.databaseBytes());
          assert.ok(bytes>0);
          samples.push(bytes);
          const signals=[];
          const watcher=monitor.createCapacityMonitor(store,{reference:bytes,log:l=>signals.push(l),warn:l=>signals.push(l)});
          await watcher.start();
          watcher.stop();
          assert.match(signals[0],/^\[lab-capacity\] CRITICAL /);
          assert.equal(await store.probe(),true);
        }
        for(let i=0;i<players;i+=group){
          const code=(1+i/group+(reuse?0:day*players/group)).toString(16).padStart(6,'0').toUpperCase();
          let room;
          if(day&&reuse)room=await store.findRoom(code);
          else{
            room={code,world:world.createWorld(),ownerKey:keys[i],members:new Set()};
            assert.ok(await store.reserveRoom(room));
          }
          for(let slot=0;slot<group;slot++){
            const guestKey=keys[i+slot];
            const member={guestKey,profile:{progress:await store.progressFor(guestKey)}};
            room.members.add(member);
            play(room,member,day,slot);
          }
          rooms.push(room);
        }
      }finally{
        await store.flush(rooms);
      }
      const {rows:[s]}=await db.query('SELECT pg_database_size(current_database()) AS bytes, '+
        '(SELECT count(*) FROM blokoria_player_progress) AS players, '+
        '(SELECT count(*) FROM blokoria_room_saves) AS rooms');
      assert.equal(Number(s.players),players);
      assert.equal(Number(s.rooms),players/group*(reuse?1:day+1));
      samples.push(Number(s.bytes));
    }
    const growth=samples.at(-1)-samples[0];
    assert.ok(growth>0);
    console.log('CAPACITY '+JSON.stringify({players,reuse,days,rooms:players/group*(reuse?1:days),
      editsPerPlayerPerDay:edits*2,growth,peakGrowth:Math.max(...samples)-samples[0],samples}));
  }finally{
    await db.end();
    await admin.query('DROP DATABASE '+name);
  }
}
await admin.connect();
try{
  for(const players of [12,80])for(const reuse of [true,false])await run(players,reuse);
}finally{await admin.end()}
