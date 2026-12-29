'use strict';
const el=id=>document.getElementById(id);
let socket,nonce,timer,sent=false;
const local=['localhost','127.0.0.1'].includes(location.hostname);
const safe=local||location.protocol==='https:';
function finish(text,done=false){
 clearTimeout(timer);
 const previous=socket;
 socket=null;nonce=null;sent=false;
 previous?.close();
 el('room').textContent=el('secret').value=el('phrase').value='';
 el('confirm').hidden=true;el('verify').hidden=done;
 el('secret').disabled=el('cancel').disabled=el('phrase').disabled=false;
 el('remove').disabled=el('check').disabled=true;
 el('status').textContent=text;
 el('status').focus();
}
function interrupted(){
 finish(sent?'Połączenie przerwane. Wynik usuwania jest nieznany. Nie ponowimy operacji automatycznie.':'Brak połączenia. Nie wysłano żądania usunięcia.');
}
if(!safe)el('status').textContent='Otwórz stronę przez bezpieczne połączenie HTTPS.';
el('secret').oninput=()=>{
 el('check').disabled=!safe||!/^[a-f0-9]{32}$/i.test(el('secret').value.replace(/[\s-]/g,''));
};
el('check').onclick=()=>{
 if(!safe||socket)return;
 el('secret').disabled=el('check').disabled=true;
 el('status').textContent='Sprawdzam dostęp…';
 try{socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws')}
 catch{return interrupted()}
 const active=socket;
 timer=setTimeout(interrupted,30000);
 active.onopen=()=>{
  if(socket!==active)return;
  active.send(JSON.stringify({type:'erase_prepare',recoveryKey:el('secret').value}));
  el('secret').value='';
 };
 active.onmessage=e=>{
  if(socket!==active)return;
  const msg=JSON.parse(e.data);
  if(msg.type==='erase_ready'&&!nonce&&/^[a-f0-9]{32}$/.test(msg.nonce)&&/^[A-F0-9]{6}$/.test(msg.room)){
   nonce=msg.nonce;
   el('verify').hidden=true;el('confirm').hidden=false;
   el('room').textContent=msg.room;
   el('status').textContent='';
   el('phrase').focus();
   clearTimeout(timer);timer=setTimeout(()=>finish('Minął czas na potwierdzenie. Postać pozostała w grze.'),120000);
  }else if(sent&&msg.type==='profile_erased'){
   finish('Postać online usunięta. Zapis solo pozostał na urządzeniu.',true);
  }else if(msg.type==='erase_failed'||msg.type==='error'){
   finish(msg.busy?'Serwer jest zajęty. Spróbuj za chwilę.':'Nie usunięto postaci. Sprawdź klucz i ważność potwierdzenia.');
  }
 };
 active.onclose=()=>{if(active===socket)interrupted()};
};
el('cancel').onclick=()=>{if(!sent)finish('Anulowano. Postać i klucz pozostały bez zmian.')};
el('phrase').oninput=()=>{el('remove').disabled=sent||!nonce||el('phrase').value.toUpperCase()!=='USUN'};
el('remove').onclick=()=>{
 if(!nonce||sent||el('phrase').value.toUpperCase()!=='USUN')return;
 if(socket?.readyState!==WebSocket.OPEN)return interrupted();
 sent=el('remove').disabled=el('cancel').disabled=el('phrase').disabled=true;
 el('status').textContent='Czekam na wynik usuwania…';
 clearTimeout(timer);timer=setTimeout(interrupted,30000);
 socket.send(JSON.stringify({type:'erase_confirm',nonce,confirm:'USUN'}));
};
window.addEventListener('pagehide',()=>finish(sent?'Wynik usuwania wymaga sprawdzenia.':''));
