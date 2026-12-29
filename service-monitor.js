'use strict';
// The public status handler only reads this small, process-local snapshot.
// Never let visits to the status page produce database queries or player records.
const PERIOD = 300000, RETRY = 15000, MAX_AGE = PERIOD + 30000;
function createMonitor(store, {now=Date.now, log=console.log, schedule=setTimeout, cancel=clearTimeout}={}) {
  const history=[];
  let timer, running=false, stopped=false, incident=null, failures=0;
  let database=store.probe?'checking':'unconfigured', delayed=!!store.delayed;
  function snapshot() {
    const time=now(), last=history.at(-1);
    const stale=last && (time-last.at>MAX_AGE || time<last.at);
    const db=stale?'stale':database;
    const ok=!stopped && db==='ok' && !delayed && failures===0;
    const status=stopped?'stopping':ok?'ok':db==='checking'?'checking':
      db==='unconfigured'?'unconfigured':db==='stale'?'stale':failures>=2?'incident':'warning';
    return {ok,status,database:db,saves:delayed?'delayed':ok?'clear':'unknown',
      time,history:history.slice(),incident};
  }
  function arm(ms) {
    if(stopped||!store.probe)return;
    cancel(timer);
    timer=schedule(check,ms);
    timer.unref?.();
  }
  async function check() {
    if(running||stopped||!store.probe)return;
    running=true;
    let available=false;
    try{ available=(await store.probe())===true; }catch{ /* No SQL or connection details in logs. */ }
    running=false;
    if(stopped)return;
    database=available?'ok':'unavailable';
    delayed=!!store.delayed;
    const at=now(), ok=available&&!delayed;
    history.push({at,ok});
    if(history.length>24)history.shift();
    failures=ok?0:failures+1;
    if(failures===2){
      incident={start:history.at(-2).at,end:null};
      log('[monitor] ALERT '+(available?'save-delay':'database'));
    }else if(ok&&incident&&incident.end===null){
      incident={...incident,end:at};
      log('[monitor] RECOVERED');
    }
    arm(ok?PERIOD:RETRY);
  }
  function saveChange(value) {
    delayed=value;
    // Do not accelerate retries on a failure, even under frequent save changes.
    if(!running&&((value&&!failures)||(!value&&failures)))arm(1000);
  }
  function stop(){stopped=true;cancel(timer)}
  return {start:check,snapshot,saveChange,stop};
}
module.exports={createMonitor};
