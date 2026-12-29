import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const code = html.slice(html.indexOf('let hintSeq='), html.indexOf('function firstTripState('));
const events = [], timers = new Map(), classes = new Set();
const button = {setAttribute(){},removeAttribute(){}};
const env = {
  $: id => id==='#nextBlock' ? button : {classList:{
    add: name => classes.add(id+name), remove: name => classes.delete(id+name)
  }},
  running:true, checking:false, reconnect:{locked:false}, document:{hidden:false},
  player:{yaw:0,pitch:0}, lookPointer:null, firstTripState:()=>({stage:0}),
  inSafeCamp:()=>true, tripPanel:()=>events.push('panel'),
  setTimeout(fn){timers.set(fn,fn); return fn},
  clearTimeout(fn){timers.delete(fn)},
  emitOnline(message){events.push(message.type); return true},
  toast(){events.push('notice')}
};
runInNewContext(code+`
 function aimAtSurface(cells){
   if(!cells.length)return false;
   markedBlock=cells[0];return true;
 }`,env);
const h={x:22,y:3,z:18,id:1};
env.pointToBlock();
env.pointToBlock();
assert.equal(events.length,1);
assert.ok(button.disabled);
env.player.yaw=.1;
env.quickReply(1,[h]);
env.drawBlockGuide({mode:'mine',h});
assert.equal(classes.size,0);
assert.equal(button.disabled,false);
env.pointToBlock();
env.quickReply(1,[h]);
assert.ok(button.disabled);
env.quickReply(2,[h]);
env.drawBlockGuide({mode:'mine',h});
assert.equal(classes.size,2);
env.drawBlockGuide({mode:'mine',h:{...h,id:3}});
assert.equal(classes.size,0);
env.pointToBlock();
env.clearBlockGuide();
env.quickReply(3,[h]);
env.drawBlockGuide({mode:'mine',h});
assert.equal(classes.size,0);
env.pointToBlock();
assert.equal(timers.size,1);
[...timers.values()][0]();
assert.equal(button.disabled,false);
assert.equal(timers.size,0);
env.inSafeCamp=()=>false;
env.pointToBlock();
assert.deepEqual(events,['camp_hint','camp_hint','camp_hint','camp_hint','notice','panel']);
console.log('PASS camp guide ignores stale replies, cancels after turning, removes highlights, handles timeout and never mines');
