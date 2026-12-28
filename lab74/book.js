function lights74(){
 const a=life73(),r=a.route,t=choose,n=r.order.length,here=valley73();
 const btn=(id,label,disabled=false)=>'<button type="button" class="action74" id="'+id+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
 const tab=(key,label)=>'<button class="link74" data-go74="'+key+'">'+label+' ›</button>';
 const back=button73('visit-1','➜ '+region61(1));
 const trade=tab('village',tabs73().village),garden=tab('farm',tabs73().farm);
 const card=(who,body)=>'<article class="card73"><strong>'+who+'</strong>'+body+'</article>';
 const festival=t('Święto Świateł','Festival of Lights','Lichtfeest');
 const route=r.order.map(i=>lamps74[i].mark+' '+lamps74[i].name()).join(' → ');
 let s='<div class="banner74"><div class="lanes74" aria-hidden="true"><i></i><i></i><i></i></div><b>'+(r.festival?festival:title74())+'</b><span>'+n+' / 3</span></div>';
 if(r.festival){
  s+=card('Mira & Teo','<p>'+t('Znów widać drogę do domu! O zmierzchu spójrz nad targ. Lampiony uniosą się nad dachami.','We can see the way home again! At dusk, look above the market to see lanterns rise over the rooftops.','We zien de weg naar huis weer! Kijk bij schemering boven de markt hoe de lampionnen opstijgen.')+'</p><p>'+route+'</p>✓ +32 🪙 · +30 XP · +3 💎');
  if(!here)s+=back;
  return s+btn('toggle74',r.show?t('Ukryj lampiony','Hide lanterns','Lampionnen verbergen'):t('Pokaż lampiony','Show lanterns','Lampionnen tonen'))
 }
 if(!r.started){
  s+=card('Mira','<p>'+t('Po burzy zgasły trzy latarnie. Przynieś mi zboże i marchew na prowiant. Pokażę Ci, gdzie zacząć.','The storm put out three lanterns. Bring grain and a carrot for the journey. I’ll show you where to start.','Door de storm zijn drie lantaarns uitgegaan. Breng graan en een wortel voor onderweg. Ik wijs je de weg.')+'</p>'+inventory73()+'<p>+6 🪙 · +15 XP</p>');
  if(!here)return s+back;
  if(!a.market)return s+'<p>'+t('Postaw stragan Miry w zakładce Wioska.','Build Mira’s stall in the Village tab.','Bouw de kraam van Mira in het tabblad Dorp.')+'</p>'+trade;
  return s+btn('offer74',t('Przekaż zapasy','Give supplies','Geef proviand')+' · 1 🌾 + 1 🥕',!a.roots||!a.grain)+garden
 }
 if(n===3){
  s+=card('Teo','<p>'+t('Powtórz kolejność, w jakiej zapaliłeś latarnie. Ułożę tak samo kamienie i rozświetlimy wioskę.','Repeat the order in which you lit the lanterns. I’ll arrange my gems to light up the village.','Herhaal de volgorde waarin je de lantaarns aanstak. Ik leg mijn edelstenen in die volgorde en verlicht het dorp.')+'</p>+32 🪙 · +30 XP · +3 💎');
  if(!here)return s+back;
  if(!a.lodge){
   s+='<p>'+t('Zbuduj chatę jubilera w wiosce.','Build the jeweller’s cottage in the village.','Bouw het huisje van de juwelier in het dorp.')+'</p><p>'+cost61({8:4,3:2})+'</p>';
   if((inv[8]||0)<4)s+=btn('planks74',t('Zrób 4 deski','Make 4 planks','Maak 4 planken')+' · 2 🪵',(inv[4]||0)<2);
   return s+trade
  }
  return s+'<div class="gems74">'+[2,0,1].map(i=>'<button data-gem74="'+i+'"><b>'+lamps74[i].mark+'</b>'+lamps74[i].name()+'</button>').join('')+'</div><p role="status" id="sequence74">○　○　○</p>'+
   '<details><summary>'+t('Podpowiedź','Hint','Tip')+'</summary><p>'+route+'</p></details>'
 }
 const hints=[
  t('Na zachód od obozu, za skałami.','West of camp, past the rocks.','Ten westen van het kamp, voorbij de rotsen.'),
  t('W jaskini na lewo od domu. Wejdź pod belką z lampami.','Inside the cave left of the house. Walk under the lit arch.','In de grot links van het huis. Loop onder de verlichte boog door.'),
  t('W jaskini naprzeciw obozu na Grzbiecie.','In the cave opposite the ridge camp.','In de grot tegenover het kamp op de Saffierrug.')
 ];
 s+='<p>'+t('Wyceluj w latarnię i dotknij UŻYJ lub naciśnij F. Zapamiętaj kolejność.','Aim at a lantern and tap USE or press F. Remember the order.','Richt op een lantaarn en tik op GEBRUIK of druk op F. Onthoud de volgorde.')+'</p>';
 if(n)s+='<p>✓ '+route+'</p>';
 const remaining=lamps74.filter((l,i)=>!r.order.includes(i));
 const dest=remaining[0].area;
 if(!remaining.some(l=>l.area===area61()))s+=dest===1?back:button73('visit-2','➜ '+region61(2),level61()<2);
 for(const l of remaining){
  s+=card(l.mark+' '+l.name()+' · '+region61(l.area),'<p>'+hints[lamps74.indexOf(l)]+'</p>+6 🪙 · +15 XP')
 }
 return s+btn('toggle74',r.track?t('Ukryj kompas','Hide compass','Kompas verbergen'):t('Pokaż kompas','Show compass','Kompas tonen'))
}
function bind74(){
 const host=$('#book61');
 for(const el of host.querySelectorAll('[data-go74]'))el.onclick=()=>homePanel61(el.dataset.go74);
 if($('#planks74'))$('#planks74').onclick=()=>buy61('make',0,'lights');
 if($('#offer74'))$('#offer74').onclick=offer74;
 if($('#toggle74'))$('#toggle74').onclick=toggle74;
 const seq=[],keys=host.querySelectorAll('[data-gem74]');
 for(const key of keys)key.onclick=()=>{
  if(key.disabled||host!==$('#book61'))return;
  seq.push(+key.dataset.gem74);key.disabled=true;
  const status=$('#sequence74');
  status.textContent=seq.map(i=>lamps74[i].mark).join(' → ')+'　○'.repeat(3-seq.length);
  if(seq.length<3)return;
  if(!seq.every((v,i)=>route74().order[i]===v)){
   status.textContent=choose('Spróbuj ponownie. Zajrzyj do podpowiedzi.','Try again. Check the hint.','Probeer het opnieuw. Bekijk de tip.')
  }else if(feast74(seq))return;
  else status.textContent=choose('Sprawdź zapis i spróbuj ponownie.','Check your save and retry.','Controleer de opslag en probeer het opnieuw.');
  status.scrollIntoView({block:'nearest'});
  seq.length=0;for(const b of keys)b.disabled=false
 }
}
