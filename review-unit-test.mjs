import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import protection from './block-protection.js';
import review from './build-review.js';
import backup from './safety-backup.js';
import terrain from './world-generator.js';
const {index,createWorld}=terrain;
const owner='a'.repeat(64),actor='b'.repeat(64);
const room={code:'ABCD12',world:createWorld(),members:new Set()};
function build(x,key){
 const n=index(x,6,20);
 protection.placed(room,n,{guestKey:key});
 room.world[n]=4;
}
build(20,owner);build(21,owner);build(22,actor);
const evidence={x:20,y:6,z:20,block:4};
const job={room:room.code,evidence,status:'queued',target:owner,picks:[0,1],area:review.collect(room,evidence,owner)};
assert.equal(job.area.length,2);
assert.deepEqual(review.collect(room,{x:20,y:3,z:20,block:1},null),[]);
const unchanged=room.world.slice();
const restart={...room,...protection.decode(JSON.parse(JSON.stringify(protection.encode(room))))};
const result=review.apply(restart,job);
assert.equal(result.status,'removed');
const undo={...job,status:'restoring',marker:result.marker};
restart.members.add({state:{x:21.5,y:7.6,z:20.5}});
assert.equal(review.apply(restart,undo).status,'conflict');
assert.equal(restart.world[index(20,6,20)],0);
restart.members.clear();
assert.equal(review.apply(restart,undo).status,'restored');
assert.deepEqual(restart.world,unchanged);
assert.equal(review.apply(restart,job).status,'stale');
build(21,owner);
for(const picks of [[0,1],[0,2],[0,0],[1],[],[0,-1]]){
 assert.equal(review.apply(room,{...job,picks}).status,'stale');
 assert.deepEqual(room.world,unchanged);
}
const relation={actor,target:owner,label:'Lis',id:randomUUID()};
const valid=new Set([actor,owner]);
backup.validate([relation],valid,true);
for(const invalid of [[relation,relation],[{...relation,target:actor}],[{...relation,target:'d'.repeat(64)}],[{...relation,label:''}]]){
 assert.throws(()=>backup.validate(invalid,valid,true));
}
assert.deepEqual(backup.reconcile({blocks:[relation]},[],valid),[]);
assert.throws(()=>backup.reconcile({blocks:[relation]},undefined,valid));
assert.deepEqual(backup.reconcile({},[relation],valid),[{...relation,label:'Gracz'}]);
console.log('PASS selection boundaries, save/reload, occupied restore, old approval replay, malformed and stale block lists');
