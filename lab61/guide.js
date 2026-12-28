const houseTitle61=()=>choose('Mój pierwszy dom','My first home','Mijn eerste huis');
 const guideName61=()=>choose('Dom i krainy','Home and realms','Huis en werelden');
 function homeLinks61(){
  return localOnly()?`<button id="open61" translate="no"><span class="cabin61" aria-hidden="true"></span><strong>${guideName61()}</strong><small>${choose('6 krain','6 realms','6 werelden')} · 120 × 120</small><b>H</b></button>`:''
 }
 function badge61(){
  if(!localOnly()||!area61())return;
  const j=journal61;
  const short=area61()>=3?region61(area61()):area61()===2?choose('Szafirowy Grzbiet','Sapphire Ridge','Saffierrug'):j.stage===4?choose('Urządź dom','Furnish your home','Richt je huis in'):steps61()[j.stage];
  const q=$('#quest');
  q.innerHTML=`<button translate="no" id="hud61">${area61()===1?'🏡':'💎'} ${short} · ${area61()>=2?openedChests.length+'/'+treasures61().length:j.stage===4?j.decor.length+'/4':j.stage+'/4'}</button>`;
  $('#hud61').onclick=()=>homePanel61();badge74(q)
 }
 function homePanel61(tab=area61()>=2?'atlas':'house'){
  if(!localOnly())return;
  const j=journal61,n=j.stage,l=level61();
  const tabs={house:choose('Dom','Home','Huis'),atlas:choose('Krainy','Realms','Werelden'),levels:choose('Poziomy','Levels','Niveaus'),trails:choose('Misje','Missions','Missies'),yard:choose('Taras','Deck','Terras'),...tabs73(),lights:'✦ '+title74()+' · '+route74().order.length+'/3',story:'✧ '+campaign80()};
  const go=(id,label,off=false)=>`<button class="primary" id="${id}" ${off?'disabled':''}>${label}</button>`;
  const detail=(a,b)=>`<div class="detail61"><strong>${a}</strong><p>${b}</p></div>`;
  const travel=(i,label)=>go('visit61-'+i,label,i===2&&l<2);
  const title=choose('Poziom','Level','Niveau');
  const progress=`<div class="xp61"><b>★ ${title} ${l}</b><progress value="${xp%45}" max="45"></progress><span>${xp%45} / 45 XP</span></div>`;
  let body='';
  if(tab==='story')body=story80();
  else if(tab==='lights')body=lights74();
  else if(Object.prototype.hasOwnProperty.call(tabs73(),tab))body=page73(tab);
  else if(tab==='trails')body=trailPage67();
  else if(tab==='yard')body=yardPage67();
  else if(tab==='atlas'){
   const trails=[
    choose('Twoja pierwsza osada i obóz.','Your original settlement and camp.','Je eerste dorp en kamp.'),
    choose('Dom stoi na polanie. Szukaj oświetlonej bramy na lewo od domu, za sosnami.','Find the lit cave entrance left of the house, beyond the pines.','Zoek de verlichte ingang links van je huis, achter de dennen.'),
    choose('Wejdź pod belkę z latarniami i szukaj skarbów w obu odnogach jaskini.','Pass under the lanterns and search both branches of the cave.','Loop onder de lantaarns door en zoek in beide gangen van de grot.'),...trails83()];
   body=trails.map((t,i)=>{
    const seen=j.area===i?openedChests:j.maps[i]?.opened||[];
    return `<article data-land="${i}"><strong>${landIcons83[i]} ${region61(i)}</strong><p>${t}</p><small>120 × 120　·　🎁 ${seen.length}/${allChests83(i).length}</small>`+
     travel(i,i===2&&l<2?'🔒 '+title+' 2':i===j.area?choose('Wróć do obozu','Return to camp','Terug naar het kamp'):choose('Podróżuj','Travel','Reizen'))+'</article>'
   }).join('')+`<p>${choose('Ekwipunek zabierasz ze sobą. R przenosi do obozu w bieżącej krainie.','You keep your inventory. R returns to the current realm’s camp.','Je neemt je spullen mee. R brengt je terug naar het kamp in deze wereld.')}</p>`
  }else if(tab==='levels'){
   const unlocks=[houseTitle61(),region61(2)+' · '+decorNames61().slice(0,2).join(' · '),decorNames61()[2],decorNames61()[3]];
   body=`<p>${choose('Zbieraj XP za wydobycie, budowanie, walkę i odkrywanie skrzyń. Każde 45 XP daje kolejny poziom.','Earn XP by mining, building, fighting and finding chests. Gain a level every 45 XP.','Verdien XP met graven, bouwen, vechten en schatkisten. Elke 45 XP stijg je een niveau.')}</p>`+
   unlocks.map((s,i)=>detail((l>i?'✓ ':'🔒 ')+title+' '+(i+1)+' · '+i*45+' XP',s)).join('')+`<p>${choose('Łącznie','Total','Totaal')} · ${xp} XP</p>`
  }else{
   body=`<div class="drawing61" data-stage="${n}"><span></span><i></i><b></b></div><h2>${houseTitle61()} · ${n}/4</h2><ol>${steps61().map((s,i)=>`<li data-current="${i===n}">${i<n?'✓':i+1}　${s}</li>`).join('')}</ol>`;
   if(area61()!==1)body+=detail(region61(1),choose('Postaw dom na wyznaczonej polanie. Weź ze sobą 3 kamienie, 4 kawałki drewna, 4 deski i 2 porcje piasku. Braki uzupełnisz na miejscu.','Build on the marked plot. Bring 3 stone, 4 wood, 4 planks and 2 sand. Gather anything missing in the valley.','Bouw op de gemarkeerde plek. Neem 3 stenen, 4 stukken hout, 4 planken en 2 porties zand mee. Verzamel de rest in de vallei.'))+travel(1,choose('Idź na polanę','Visit the clearing','Ga naar de open plek'));
   else if(n<4){
    const c=costs61[n],ok=canPay61(c);
    body+=`<p>${cost61(c)}</p>`+go('build61',steps61()[n]+' · +'+(n===3?'36 XP · 30 🪙':'24 XP'),!ok);
    if(!ok||n===2)body+=supplies61()
   }else{
    body+=`<p>${choose('Wyceluj w drzwi i użyj F lub dotknij przycisku akcji. Łóżko odnawia serca, stół otwiera warsztat.','Aim at the door and press F or tap the action button. The bed heals you and the table opens the workshop.','Richt op de deur en druk op F of tik op de actieknop. Het bed herstelt hartjes en de tafel opent de werkplaats.')}</p>`;
    body+=decorNames61().map((label,i)=>{
     const done=j.decor.includes(i),lock=l<levels61[i],cost=furniture61[i];
     return `<article><strong>${['🛏️','🪑','📚','💎'][i]} ${label}</strong>${done?'　✓':`<p>${cost61(cost)}</p>`+go('decor61-'+i,lock?'🔒 '+title+' '+levels61[i]:choose('Ustaw','Place','Plaatsen')+' · +10 XP',lock||!canPay61(cost))}</article>`
    }).join('')+supplies61()
   }
  }
  open(`<section id="book61" translate="no"><header><b>SOLO</b><button id="menu61">${choose('Menu','Menu','Menu')}</button></header>
   <h2>${guideName61()}</h2>${progress}
   <nav>${Object.entries(tabs).map(([k,label])=>`<button data-tab61="${k}" aria-pressed="${k===tab}">${label}</button>`).join('')}</nav>
   ${body}<button class="secondary" id="return61">${choose('Wróć do gry','Return to game','Terug naar het spel')}</button></section>`);
  bind73();bindBook67();bind74();bind80();
  for(const a of panel.querySelectorAll('[data-tab61]'))a.onclick=()=>homePanel61(a.dataset.tab61);
  for(let i=0;i<6;i++){
   const route=$('#visit61-'+i),object=$('#decor61-'+i);
   if(route)route.onclick=()=>travel61(i);
   if(object)object.onclick=()=>buy61('decor',i)
  }
  if($('#make61'))$('#make61').onclick=()=>buy61('make',0);
  if($('#build61'))$('#build61').onclick=()=>buy61('build',n);
  if($('#guide61'))$('#guide61').onclick=()=>travel61(1);
  $('#menu61').onclick=()=>menu(!hadSave);
  $('#return61').onclick=()=>close()
 }
 function supplies61(){
  return `<div class="detail61"><strong>${choose('Gdzie szukać?','Where to look','Waar zoeken?')}</strong><p>${choose('Stań twarzą do domu. Po lewej są kamienie, po prawej piasek. Z pni sosen zbierzesz drewno. W jaskini po lewej znajdziesz kryształy. Celuj i użyj KOP lub F.','Face the house. Mine stone on the left, sand on the right, wood from pines and crystals in the cave on the left. Aim and use DIG or F.','Kijk naar het huis. Links ligt steen, rechts zand. Haal hout uit de dennen en kristallen uit de grot links. Richt en gebruik GRAAF of F.')}</p>
   <button id="guide61">${choose('Stań przed domem','Face the house','Ga voor het huis staan')}</button>
   <button id="make61" ${(inv[4]||0)<2?'disabled':''}>${choose('Wytwórz','Craft','Maak')} 4 ${local55('deski')} · 2 🪵</button></div>`
 }
