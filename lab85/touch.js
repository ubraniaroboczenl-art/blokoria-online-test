// A second finger often has pointer events but no click. Handle a touch once,
// on release, while keeping mouse and keyboard activation on the click path.
const touchKeys85=new Map();
const actionKey=$('#mine'),jumpKey=$('#jump');
function stopTouch85(key){
 const press=touchKeys85.get(key);
 if(!press)return;
 clearTimeout(press.timer);
 touchKeys85.delete(key);
 key.classList.remove('held85');
}
function resetTouch85(){
 stopTouch85(actionKey);
 stopTouch85(jumpKey);
}
function playable85(){
 return running&&overlay.hidden&&!document.hidden&&!checking&&!reconnect.locked&&!journeyPaused;
}
function insideKey85(key,e){
 const b=key.getBoundingClientRect();
 return e.clientX>=b.left&&e.clientX<=b.right&&e.clientY>=b.top&&e.clientY<=b.bottom;
}
function sameBlock85(a,b){
 return a&&b&&a.x===b.x&&a.y===b.y&&a.z===b.z;
}
function blockReply85(m){
 const press=touchKeys85.get(actionKey);
 if(!sameBlock85(press?.waiting,m))return;
 if(m.type==='block'&&m.own&&m.id===0)press.waiting=null;
 else stopTouch85(actionKey);
}
function digAgain85(press){
 if(touchKeys85.get(actionKey)!==press)return;
 if(!playable85()||press.landscape!==(innerWidth>innerHeight)||press.online!==online.active||
    focusPress||tapLock)return stopTouch85(actionKey);
 if(press.waiting){
  if(performance.now()-press.sentAt>2500)return stopTouch85(actionKey);
  press.timer=setTimeout(()=>digAgain85(press),100);
  return;
 }
 // Keep the hold across gaps. Never replay a tap (or another action) on
 // release, even if the crosshair moved before the first swing.
 press.repeating=true;
 actionKey.classList.add('held85');
 const aim=inspectWorld(false);
 if(aim.mode!=='mine'||!aim.h){
  press.timer=setTimeout(()=>digAgain85(press),120);
  return;
 }
 if(online.active){press.waiting=aim.h;press.sentAt=performance.now()}
 mineBlock(aim.h);
 if(touchKeys85.get(actionKey)===press)press.timer=setTimeout(()=>digAgain85(press),340);
}
function touchAction85(press){
 if(press.focus){
  // The tracking finger must still be holding the same live target.
  const id=press.mob;
  if(id==null||press.focus!==focusPress||!focusPress.tracking||pressedMob!==id||
     !huntOpen()||inSafeCamp()||isArena())return;
  if(!focusMonster(id)){cancelFocus();return}
  const a=inspectWorld(false);
  if(a.mode==='attack'&&a.enemy?.id===id)attack(a.enemy);
  return;
 }
 mine(press.mob,press.aim);
}
function bindTouch85(key){
 // Older WebViews may synthesize a plain MouseEvent after a touch.
 let touched=false;
 key.addEventListener('contextmenu',e=>e.preventDefault());
 key.addEventListener('pointerdown',e=>{
  touched=e.pointerType==='touch';
  if(!touched){
   if(key===actionKey)touchedMob=shownMob;
   return;
  }
  e.preventDefault();
  if(!playable85()||touchKeys85.has(key))return;
  const press={id:e.pointerId,landscape:innerWidth>innerHeight,online:online.active};
  if(key===actionKey){
   if(focusPress){
    if(!focusPress.tracking)return;
    press.focus=focusPress;
    press.mob=pressedMob;
   }else{
    press.mob=shownMob;
    press.aim=inspectWorld(false);
   }
  }
  key.setPointerCapture(e.pointerId);
  touchKeys85.set(key,press);
  if((press.aim?.mode==='mine'||press.aim?.distantBlock)&&press.mob==null&&!tapLock){
   press.timer=setTimeout(()=>digAgain85(press),380);
  }
 });
 for(const type of ['pointermove','pointerup','pointercancel','lostpointercapture']){
  key.addEventListener(type,e=>{
   const press=touchKeys85.get(key);
   if(!press||press.id!==e.pointerId)return;
   if(type==='pointercancel'||type==='lostpointercapture'||!playable85()||
      press.landscape!==(innerWidth>innerHeight)||press.online!==online.active||
      !insideKey85(key,e))return stopTouch85(key);
   if(type!=='pointerup')return;
   stopTouch85(key);
   if(key===jumpKey)jump();
   else if(!press.repeating)touchAction85(press);
  });
 }
 key.onclick=e=>{
  if(e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents||
     (touched&&!e.pointerType&&e.detail))return;
  if(key===jumpKey)return jump();
  const expected=e.detail?touchedMob:shownMob;
  touchedMob=null;
  mine(expected);
 };
}
bindTouch85(actionKey);
bindTouch85(jumpKey);
