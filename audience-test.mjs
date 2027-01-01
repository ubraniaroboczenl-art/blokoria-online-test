import assert from 'node:assert/strict';
import {createAudience} from './audience.js';
let now=Date.parse('2026-12-29T22:59:55Z');
const first={id:'d'.repeat(32),seq:1,open:true,start:false,mode:'menu',fb:true};
const counter=createAudience(null,()=>({rooms:0,connected:0}),()=>now);
assert.equal(counter.accept({...first,id:'room'}),400);
assert.equal(counter.accept(first),204);
assert.equal(counter.accept(first),204);
const play={...first,seq:2,open:false,start:true,mode:'solo'};
counter.accept(play);
counter.accept({...play,seq:3});
counter.accept(first);
let d=await counter.snapshot();
assert.deepEqual(d.live,{solo:1,online:0});
assert.deepEqual(d.all,{opens:1,plays:1,facebook:1,fbplays:1});
assert.ok(!JSON.stringify(d).includes(first.id));
now+=45000;
d=await counter.snapshot();
assert.equal(d.live.solo,0);
assert.equal(d.week.at(-1).opens,0);
assert.equal(d.week.at(-2).day,'2026-12-29');
counter.accept({...play,seq:4,mode:'online',start:false});
assert.equal((await counter.snapshot()).live.online,1);
counter.accept({...play,seq:5,mode:'away',start:false});
assert.equal((await counter.snapshot()).live.online,0);
await counter.stop();
let fail=true;
const writes=[];
const retry=createAudience({
 async save(day,row){if(fail)throw Error('offline');writes.push({day,...row})},
 async read(){return {rows:writes,profiles:5}}
},()=>({rooms:1,connected:2}),()=>now);
retry.accept(first);
await assert.rejects(retry.flush());
fail=false;
retry.accept(play);
await Promise.all([retry.flush(),retry.flush()]);
d=await retry.snapshot();
assert.equal(d.all.plays,1);
assert.equal(d.all.opens,1);
assert.equal(writes.length,1);
assert.equal(d.profiles,5);
await retry.stop();
console.log('PASS session deduplication, expiry, Amsterdam day, private aggregates and write retries');

import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const source=runInNewContext(html.slice(html.indexOf('function audienceSource('),html.indexOf('function startAudience('))+';audienceSource',{URLSearchParams,URL});
for(const [query,ref,expect] of [
 ['?utm_source=YouTube','https://m.facebook.com/','youtube'],
 ['?utm_source=tiktok','','tiktok'],['?utm_source=instagram','','instagram'],
 ['?utm_source=facebook','','facebook'],['','https://youtu.be/','youtube'],
 ['','https://music.youtube.com/','youtube'],['','https://l.instagram.com/','instagram'],
 ['','https://vm.tiktok.com/','tiktok'],['','https://lm.facebook.com/','facebook'],
 ['','https://notfacebook.com','other'],['','https://youtube.com.unknown.example','other'],
 ['?utm_source=constructor','','other'],['','bad url','other'],['','','other']
])assert.equal(source(query,ref),expect);

const sources=createAudience(null,()=>({}),()=>now);
assert.equal(sources.accept({...first,source:'youtube'}),400);
assert.equal(sources.accept({...first,source:'__proto__',fb:false}),400);
for(const [i,name] of ['facebook','youtube','tiktok','instagram','other'].entries()){
 const open={...first,id:i.toString().repeat(32),fb:i===0,source:name};
 assert.equal(sources.accept(open),204);
 for(const seq of [2,3])sources.accept({...open,fb:false,source:'other',seq,mode:'solo',start:true,open:false});
}
let stats=(await sources.snapshot()).periods.today;
for(const name of ['facebook','youtube','tiktok','instagram','other'])assert.deepEqual(stats[name],{opens:1,plays:1});
assert.deepEqual(stats.total,{opens:5,plays:5});
assert.deepEqual(stats.legacy,{opens:0,plays:0});
await sources.stop();

const oldRows=['2026-03-01','2026-03-02','2026-03-24','2026-03-25','2026-03-31'].map(day=>
 ({day,opens:'40',plays:'7',facebook:'10',fbplays:'3'}));
const ranges=createAudience({read:async()=>({rows:oldRows,profiles:0})},()=>({}),()=>Date.parse('2026-03-30T22:04:00Z'));
const before=await ranges.snapshot();
assert.equal(before.sourcesSince,null);
for(const [key,n] of Object.entries({today:1,last7:2,last30:4,total:5})){
 const period=before.periods[key];
 assert.deepEqual(period.total,{opens:40*n,plays:7*n});
 assert.deepEqual(period.legacy,{opens:30*n,plays:4*n});
 assert.equal(period.youtube.opens,0);
}
await ranges.stop();
console.log('PASS source precedence, legacy totals, attribution, Amsterdam 7/30-day boundaries across DST');
