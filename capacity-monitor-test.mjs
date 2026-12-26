import assert from 'node:assert/strict';
import capacity from './capacity-monitor.js';
const halfHour = 1800000;
function rig(reference = '1000'){
  let bytes='100', time=0, next, delay;
  const lines=[];
  const log=line=>lines.push(line);
  const store={async databaseBytes(){
    if(bytes==='error')throw Error('SECRET');
    return bytes;
  }};
  const task=capacity.createCapacityMonitor(store,{reference,now:()=>time,log,warn:log,
    schedule(fn,ms){ assert.ok(!next); next=fn; delay=ms; return 1; },
    cancel(){next=null}});
  async function step(n,ms=delay){
    bytes=n;
    time+=ms;
    const fn=next;
    next=null;
    await fn();
  }
  return {task,lines,step,delay:()=>delay,pending:()=>!!next};
}

const a=rig();
await a.task.start();
await a.task.start();
assert.equal(a.lines.length,1);
assert.equal(a.delay(),halfHour);
await a.step(699);
assert.equal(a.lines.length,1);
await a.step(700);
assert.match(a.lines.at(-1),/WARNING /);
await a.step(699);
await a.step(849);
assert.equal(a.lines.length,2);
await a.step('850');
assert.match(a.lines.at(-1),/CRITICAL /);
await a.step(1200);
await a.step(831);
assert.equal(a.lines.length,3);
await a.step(829);
assert.match(a.lines.at(-1),/WARNING /);
await a.step(679);
assert.match(a.lines.at(-1),/BELOW_THRESHOLD /);
await a.step('error');
assert.equal(a.delay(),60000);
await a.step('error');
assert.match(a.lines.at(-1),/MEASUREMENT_UNAVAILABLE/);
await a.step(null);
await a.step('SECRET');
assert.equal(a.lines.length,6);
assert.ok(!a.lines.join('').includes('SECRET'));
await a.step(678);
assert.match(a.lines.at(-1),/MEASUREMENT_RESUMED BELOW_THRESHOLD/);
a.task.stop();
assert.ok(!a.pending());
await a.task.start();
assert.ok(!a.pending());

const b=rig();
await b.task.start();
for(let i=1;i<48;i++)await b.step(100+i*2);
assert.equal(b.lines.length,1);
await b.step(196);
assert.match(b.lines.at(-1),/TREND_14D .*projection_14d_bytes=1540/);
await b.step(203,3*3600000);
assert.match(b.lines.at(-1),/BELOW_THRESHOLD/);
assert.ok(!b.lines.at(-1).includes('projection'));
b.task.stop();
const c=rig('SECRET');
await c.task.start();
assert.match(c.lines[0],/INVALID_REFERENCE/);
assert.match(c.lines[1],/reference_bytes=1000000000/);
assert.ok(!c.lines.join('').includes('SECRET'));
c.task.stop();

let finish;
const late=capacity.createCapacityMonitor({databaseBytes:()=>new Promise(resolve=>{finish=resolve})},
  {log:assert.fail,warn:assert.fail,schedule:assert.fail});
const measuring=late.start();
late.stop();
finish(100);
await measuring;
await capacity.createCapacityMonitor({}, {schedule:assert.fail}).start();
console.log('PASS private capacity levels, trend window, recovery, limited retries, stop and redaction');
