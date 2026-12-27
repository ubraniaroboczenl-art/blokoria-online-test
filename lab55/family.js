// Device setting, never exported or sent to LAB. Legacy locks keep their original challenge.
async function familyHash(pin,salt){
 const encoder=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',encoder.encode(pin),'PBKDF2',false,['deriveBits']);
 const value=await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoder.encode(salt),iterations:310000,hash:'SHA-256'},key,256);
 return Array.from(new Uint8Array(value),x=>x.toString(16).padStart(2,'0')).join('')
}
function familyPanel(){
 if(!localOnly())return;
 const initial=pref(FAMILY_KEY,'error'),locked=familyOnly(),legacy=locked&&initial==='1';
 const a=12+Math.floor(Math.random()*8),b=4+Math.floor(Math.random()*6);
 const field=(id,label)=>`<label>${label}<input type="password" id="${id}" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="8"></label>`;
 open(`<section id="family55" translate="no"><div class="tag">${choose('DLA OPIEKUNA','FOR PARENTS','VOOR OUDERS')}</div>
 <h2>${choose('Tryb rodzinny','Family mode','Gezinsmodus')}</h2>
 <p>${choose('Tylko gra solo. Blokuje wejście do pokojów, zastępowanie zapisów i usuwanie świata. Pobranie kopii nadal działa.','Solo play only. Blocks room entry, replacing saves and deleting the world. You can still export a copy.','Alleen solo. Blokkeert kamers, het vervangen van opgeslagen spellen en het wissen van de wereld. Een kopie downloaden blijft mogelijk.')}</p>
 <p>${choose('Ustawienie działa w tej aplikacji lub przeglądarce. Nie zastępuje kontroli urządzenia. Zachowaj PIN poza grą. Wyczyszczenie danych usuwa blokadę i lokalny świat.','This setting applies to this app or browser. Use device controls as well. Keep the PIN safe outside the game. Clearing app data removes the lock and the local world.','Deze instelling geldt in deze app of browser. Gebruik ook ouderlijk toezicht op het apparaat. Bewaar de pincode apart. Bij het wissen van gegevens verdwijnen de blokkering en je lokale wereld.')}</p>
 ${legacy?'<label for="adultAnswer">'+choose('Poprzednia blokada. Wyłącz ją i włącz ponownie z PIN-em. Ile to','Old lock. Unlock and enable again with a PIN. What is','Oude blokkering. Ontgrendel en stel een pincode in. Hoeveel is')+' <b id="adultTask">'+a+' × '+b+'</b>?</label><input id="adultAnswer" inputmode="numeric" maxlength="3">':field('pin55',locked?choose('PIN opiekuna','Parent PIN','Pincode ouder'):choose('Ustaw PIN opiekuna (4–8 cyfr)','Set a parent PIN (4–8 digits)','Kies een pincode (4–8 cijfers)'))+(locked?'':field('repeat55',choose('Powtórz PIN','Repeat PIN','Herhaal pincode')))}
 <p role="status" id="familyNote"></p>
 <button class="primary" id="familyApply">${locked?choose('Wyłącz tryb rodzinny','Disable family mode','Gezinsmodus uitzetten'):choose('Włącz tylko grę solo','Enable solo only','Alleen solo inschakelen')}</button>
 <button class="secondary" id="familyBack">${choose('Wróć do menu','Back to menu','Terug naar menu')}</button></section>`);
 $('#familyBack').onclick=()=>menu(!hadSave);
 const apply=$('#familyApply'),note=$('#familyNote'),delayKey='blokoria_retry55';
 apply.onclick=async()=>{
  if(apply.disabled||!localOnly())return;
  apply.disabled=true;
  try{
   if(legacy){
    if($('#adultAnswer').value.trim()!==String(a*b)){note.textContent=choose('Sprawdź wynik z opiekunem.','Check with a parent.','Vraag een ouder om hulp.');return}
   }else{
    const code=$('#pin55').value,reset=Number(pref(delayKey));
    if(locked&&reset>Date.now()){note.textContent=choose('Odczekaj chwilę.','Wait a moment.','Wacht even.')+' '+Math.ceil((reset-Date.now())/1000)+' s';return}
    if(!/^\d{4,8}$/.test(code)||!locked&&code!==$('#repeat55').value){note.textContent=choose('Sprawdź PIN. Wpisz od 4 do 8 cyfr.','Check the PIN. Enter 4 to 8 digits.','Controleer de pincode. Gebruik 4 tot 8 cijfers.');return}
    const [,oldSalt,proof]=initial.split('.');
    const salt=locked?oldSalt:crypto.getRandomValues(new Uint32Array(4)).join('-');
    const digest=await familyHash(code,salt);
    if(!apply.isConnected||!localOnly())return;
    if(locked&&digest!==proof){
     localStorage.setItem(delayKey,String(Date.now()+5000));$('#pin55').value='';
     note.textContent=choose('Błędny PIN. Spróbuj za 5 sekund.','Wrong PIN. Try again in 5 seconds.','Onjuiste pincode. Probeer over 5 seconden opnieuw.');return
    }
    if(!locked&&pref(FAMILY_KEY,'error')===initial)localStorage.setItem(FAMILY_KEY,'pin.'+salt+'.'+digest)
   }
   if(locked&&pref(FAMILY_KEY,'error')===initial){localStorage.removeItem(delayKey);localStorage.removeItem(FAMILY_KEY)}
   menu(!hadSave)
  }catch{note.textContent=choose('Nie udało się zmienić ustawienia. Sprawdź pamięć i bezpieczne połączenie.','Unable to change this setting. Check device storage and secure connection.','Kan de instelling niet wijzigen. Controleer de opslag en de beveiligde verbinding.')}
  finally{apply.disabled=false}
 }
}
