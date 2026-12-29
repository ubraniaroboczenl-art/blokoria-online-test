// The shortcut is opt-in. A local bookmark alone is never a server receipt.
let saveRequest90=null,saveId90=0;
function saveMenu90(){
 const t=choose;
 const label=online.active?t('Zapisz grę i zapamiętaj pokój','Save game and remember room','Spel opslaan en kamer onthouden'):t('Zapisz grę solo','Save solo game','Solospel opslaan');
 const note=online.active?t('Kod i pseudonim pojawią się w menu na tym urządzeniu.','Room code and nickname will appear on this device.','Kamercode en naam verschijnen op dit apparaat.'):
  soloProblem||t('Zapis na tym urządzeniu','Saved on this device only','Opslag op dit apparaat');
 return '<section id="save90" translate="no"><button class="secondary" id="saveGame90">💾 '+label+'</button><small id="saveNote90" role="status">'+safeHTML(note)+'</small></section>';
}
function storePin90(){
 if(!online.active||!reconnect.tag||!reconnect.token||localStorage.getItem('blokoria_lab_guest_token_v1')!==reconnect.token)throw Error();
 localStorage.setItem(pinnedKey,JSON.stringify({code:online.code,tag:reconnect.tag,nick:online.nick}));
 if(pinnedRoom()?.tag!==reconnect.tag)throw Error();
}
function cancelSave90(){
 clearTimeout(saveRequest90?.timer);
 saveRequest90=null;
}
function confirmSave90(m){
 const req=saveRequest90;
 if(!req||req.id!==m.id)return;
 cancelSave90();
 const t=choose;
 req.button.disabled=false;
 if(!req.button.isConnected||overlay.hidden)return;
 if(!m.ok){
  req.note.textContent=t('Brak potwierdzenia zapisu. Nie zamykaj gry. Spróbuj ponownie.','Save unconfirmed. Keep the game open and try again.','Opslag niet bevestigd. Houd het spel open en probeer opnieuw.');
  return;
 }
 const current=pinnedRoom();
 try{
  if(req.tag!==reconnect.tag||current?.tag!==req.before)throw Error();
  storePin90();
  req.note.textContent='✓ '+t('Zapisano. W menu wybierz „Kontynuuj online”. Wrócisz do obozu w tym pokoju.','Saved. Choose “Continue online” to return to camp in this room.','Opgeslagen. Kies “Online verder” om terug te keren naar het kamp in deze kamer.');
  const leave=document.createElement('button');
  leave.className='secondary';leave.id='savedExit90';
  leave.textContent=t('Opuść pokój i wróć do menu','Leave room and return to menu','Verlaat kamer en ga naar het menu');
  leave.onclick=exitRoom;
  req.note.after(leave);
 }catch{
  req.note.textContent=t('Serwer zapisał postęp. Nie udało się dodać skrótu. Zachowaj kod pokoju ','Server saved. Shortcut unavailable. Keep room code ','Opgeslagen op server. Bewaar kamercode ')+online.code;
 }
}
function saveGame90(){
 const t=choose,button=$('#saveGame90'),note=$('#saveNote90');
 if(localOnly()){
  if(!persist()){note.textContent=soloProblem||t('Nie zapisano. Sprawdź kopię solo.','Save failed. Check your solo backup.','Opslaan mislukt. Controleer je back-up.');return}
  hadSave=true;
  const start=$('#startGame');
  start.dataset.original=start.textContent=t('Kontynuuj solo','Continue solo','Solo verder')+' ▶';
  note.textContent='✓ '+t('Zapisano na tym urządzeniu','Saved on this device','Op dit apparaat opgeslagen')+' · '+new Date().toLocaleTimeString()+(soloProblem?' · '+soloProblem:'');
  return;
 }
 if(!online.canSave||!online.active||!online.progressReady){
  note.textContent=t('Serwer nie potwierdził dostępu do zapisu.','Server saves unavailable.','Opslaan op de server is niet beschikbaar.');return;
 }
 if(saveRequest90)return;
 const before=pinnedRoom()?.tag;
 if(before&&before!==reconnect.tag&&!confirm(t('Zastąpić poprzedni skrót do pokoju na tym urządzeniu?','Replace the previous room shortcut on this device?','Vorige snelkoppeling vervangen op dit apparaat?')))return;
 $('#savedExit90')?.remove();
 button.disabled=true;
 note.textContent=t('Czekam na zapis serwera…','Waiting for server save…','Wachten op opslag…');
 const id=++saveId90;
 saveRequest90={button,note,id,before,tag:reconnect.tag,timer:setTimeout(()=>confirmSave90({id,ok:false}),10000)};
 if(!emitOnline({type:'checkpoint',id}))confirmSave90({id,ok:false});
}
