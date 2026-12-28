const bridgeTitle80=()=>choose('Most Iskier','Bridge of Sparks','Vonkenbrug');
function bridgeMenu80(){
 if(!online.active)return;
 open('<section id="bridge80" translate="no"><div class="sky80"><b>'+bridgeTitle80()+'</b><span>2–4</span></div><p>'+choose('Wybierz na dole taki sam znak jak na niebie. Po każdym trafieniu ruch przechodzi do innego gracza. Zbudujcie sześć przęseł, aby rozświetlić niebo w tym pokoju.','Match the symbol in the sky with its twin below. Take turns with another player. Complete six spans to light up the sky in this room.','Kies het teken dat overeenkomt met de hemel. Speel om de beurt. Bouw zes brugdelen om de lucht in deze kamer te verlichten.')+'</p><div id="turn80" aria-live="polite"></div><button id="leave80" class="secondary">'+choose('Wróć do gry','Return to game','Terug naar het spel')+'</button></section>');
 $('#leave80').onclick=close;paintBridge80()
}
function paintBridge80(){
 const el=$('#turn80'),r=online.bridge80,t=choose;
 if(!el||!online.active)return;
 if(!r){el.textContent=t('Oczekiwanie na pokój…','Waiting for room…','Wachten op de kamer…');return}
 const runes=['✦','☾','❄'];
 el.innerHTML='<div class="spans80">'+Array.from({length:6},(_,i)=>'<i class="'+(i<r.step?'lit':'')+'"></i>').join('')+'</div><strong>'+r.step+'/6 · '+
 (r.step===6?t('Most gotowy! Spójrz w niebo.','Bridge complete! Look up.','Brug klaar! Kijk omhoog.'):r.count<2?t('Zaproś drugą osobę z LAB 91 RC','Invite a second LAB 91 RC player','Nodig een tweede LAB 91 RC-speler uit'):r.turn?t('Twój ruch','Your turn','Jouw beurt'):t('Ruch innej osoby','Another player’s turn','Een ander is aan de beurt'))+'</strong>';
 if(r.step===6)return;
 el.innerHTML+='<div class="rune80">'+runes[r.index]+'</div><div class="tools80">'+[0,1,2].map(n=>{
  const i=(n+r.step)%3;
  return '<button data-rune80="'+i+'" '+(r.turn?'':'disabled')+'>'+runes[i]+'</button>'
 }).join('')+'</div>';
 for(const b of el.querySelectorAll('button'))b.onclick=()=>{
  const i=+b.dataset.rune80;
  if(i!==r.index){toast(t('Poszukaj takiego samego znaku','Find the matching sign','Zoek hetzelfde teken'));return}
  emitOnline({type:'bridge_move80',index:i,step:r.step})
 }
}
let sample80=null,report80=null;
function meterTitle80(){return choose('Próba płynności','Frame test','Vloeiendheidstest')}
function meter80(){
 const t=choose;
 open('<section translate="no"><h2>'+meterTitle80()+'</h2><p>'+t('Przez 30 sekund poruszaj się i obracaj kamerę. Wróć tu po wynik. Menu i ukrycie gry wstrzymują pomiar. Wynik pozostaje na urządzeniu do przeładowania gry.','Move and look around for 30 seconds. Return here for results. Menus and hiding the game pause the test. Results stay on this device until reload.','Loop en kijk 30 seconden rond. Kom hier terug voor de uitslag. Menu’s en een verborgen spel pauzeren de test. De uitslag blijft op dit apparaat tot het spel herlaadt.')+'</p>'+
 (sample80?Math.floor(sample80.time/1000)+' / 30 s':report80?'<div class="sky80"><b>'+report80.fps+' FPS</b><span>'+report80.size+'</span></div><p>'+t('Odstępy powyżej 100 ms','Intervals over 100 ms','Intervallen boven 100 ms')+' · '+report80.slow+'</p>':'')+
 '<button class="primary" id="start80">'+t('Rozpocznij pomiar','Start test','Start de test')+'</button><button class="secondary" id="resume80">'+t('Wróć do gry','Back to game','Terug naar het spel')+'</button></section>');
 $('#start80').onclick=()=>{sample80={last:0,time:0,frames:0,slow:0};close()};
 $('#resume80').onclick=close
}
function sampleFrame80(t){
 const s=sample80;
 if(!s)return;
 if(!localOnly()){sample80=null;return}
 if(s.last){
  const d=t-s.last;
  s.time+=d;s.frames++;if(d>100)s.slow++
 }
 s.last=t;
 if(s.time>=30000){
  report80={fps:Math.round(s.frames*10000/s.time)/10,slow:s.slow,size:gl.drawingBufferWidth+' × '+gl.drawingBufferHeight};
  sample80=null;toast(meterTitle80()+' · '+report80.fps+' FPS')
 }
}
document.addEventListener('visibilitychange',()=>{if(sample80)sample80.last=0});
