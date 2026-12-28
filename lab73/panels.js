const tabs73=()=>({farm:choose('Ogród','Garden','Tuin'),pets:choose('Zwierzęta','Animals','Dieren'),village:choose('Wioska','Village','Dorp'),aurora:choose('Zorza','Aurora','Poollicht')});
const produce73=()=>[choose('Zboże','Grain','Graan'),choose('Marchew','Carrots','Wortels'),choose('Jajka','Eggs','Eieren')];
const icon73=['🌾','🥕','🥚'];
const petName73=i=>life73().names[i]||wildName67(i?'penguin67':'fawn67');
const bossName73=()=>choose('Smok zorzy','Aurora dragon','Poollichtdraak');
const card73=(title,body)=>`<article class="card73"><strong>${title}</strong>${body}</article>`;
const button73=(id,title,disabled=false)=>`<button data-verb73="${id}" id="do73-${id}" ${disabled?'disabled':''}>${title}</button>`;
const timer73=at=>`<p>⏳ ${Math.ceil(at-gameTime)} s · ${choose('Wróć do gry, aby czas płynął.','Resume play to advance time.','Speel verder om de tijd te laten lopen.')}</p>`;
function inventory73(){
 const a=life73();
 return `<div class="stock73">${['grain','roots','eggs'].map((k,i)=>`<span title="${produce73()[i]}">${icon73[i]} ${a[k]}</span>`).join('')}<span>🪙 ${coins}</span></div>`
}
function weatherLabel73(w=sky73()){
 const h=Math.floor(w.hour);
 return `${w.snow?'❄️':w.rain?'🌧️':w.alt<0?'🌙':'☀️'} ${String(h).padStart(2,'0')}:${String(Math.floor(60*(w.hour-h))).padStart(2,'0')} · ${w.snow?choose('Śnieg','Snow','Sneeuw'):w.rain?choose('Deszcz','Rain','Regen'):w.alt<0?choose('Noc','Night','Nacht'):w.sunset?choose('Zachód słońca','Sunset','Zonsondergang'):choose('Pogodnie','Clear','Helder')}`
}
function page73(tab){
 const a=life73(),v=valley73(),b=button73,c=card73,t=choose;
 const go=i=>b('visit-'+i,'➜ '+region61(i),i===2&&level61()<2);
 const blocked='<p>'+t('Zwolnij miejsce i wyrównaj ziemię. Własne bloki zostaną zachowane.','Step away, clear the site and level it with soil. Your blocks are preserved.','Ga opzij en maak de grond vrij en vlak. Je blokken blijven behouden.')+'</p>';
 const head=`<div class="season73">${weatherLabel73()}${a.crown?' · 👑':''}</div>`+inventory73();
 if(tab==='aurora'){
  const beast=area61()===2&&enemies.find(e=>e.kind==='dragon73');
  return head+c('🐉 '+bossName73()+(beast&&!a.fallen?' · '+beast.hp+' ♥':''),
   `<p>${a.crown?t('Skarbiec otwarty. Korona zorzy ozdabia Twój dom.','Vault opened. The Aurora Crown adorns your house.','De schatkamer is open. De Poollichtkroon siert je huis.'):a.fallen?t('Wejdź do jaskini pod belką z latarniami. Idź prosto do tylnej ściany. Wyceluj w złotą skrzynię i użyj F lub UŻYJ.','Enter the cave under the lantern arch. Walk straight to the back wall. Aim at the gold chest and press F or tap USE.','Ga onder de lantaarns de grot in. Loop rechtdoor tot de achterwand. Richt op de gouden kist en druk op F of tik op GEBRUIK.'):t('Poziom 2 · Na Grzbiecie odwróć się w obozie i idź w prawo na południowy zachód. Atakuj z bliska. Gdy pojawi się czerwony krąg, wycofaj się przed uderzeniem.','Level 2 · On the ridge, turn around at camp and head right towards the southwest. Attack up close. Step out of the red circle before the strike.','Niveau 2 · Draai je bij het kamp op de Saffierrug om en ga rechts naar het zuidwesten. Val van dichtbij aan. Stap voor de klap uit de rode cirkel.')}</p>
   <div class="prize67">${a.crown?'✓ ':''}👑 · 45 🪙 · 60 XP · 3 💎</div>`+(area61()!==2&&!a.crown?go(2):''))+
   (a.fallen?'':'<p>'+t('Pierwszy cios kończy ochronę. Spokojny tryb wydłuża ostrzeżenie o sekundę. Nagroda zostaje taka sama.','Your first strike ends protection. Calm mode gives one extra second to dodge. Rewards stay the same.','Je eerste slag beëindigt de bescherming. In de rustige modus krijg je één seconde extra om te ontwijken. De beloning blijft gelijk.')+'</p><button id="gentle80" aria-pressed="'+a.story.gentle+'">'+t('Spokojna walka','Calm combat','Rustig gevecht')+' · '+(a.story.gentle?'✓':'–')+'</button>')
 }
 if(tab==='pets'){
  return head+`<p>${t('Znajdź zwierzę na wschód od obozu. Przywitaj je przyciskiem UŻYJ lub F. Nakarm dwa razy w jego krainie, aby Ci towarzyszyło.','Find the animal east of camp. Greet it with USE or F. Feed it twice in its realm to gain a companion.','Zoek het dier ten oosten van het kamp. Begroet het met GEBRUIK of F. Voer het twee keer in zijn eigen wereld om een maatje te krijgen.')}</p>`+
  a.pets.map((n,i)=>{
   const here=area61()===i+1,friend=!!(journal61.extra.seen&(1<<i));
   let body=`<p>${region61(i+1)} · ${i?t('Poziom 2','Level 2','Niveau 2')+' · ':''}♥ ${n}/2</p>`;
   if(!here)body+=go(i+1);
   if(n<2&&here)body+=friend?b('feed-'+i,t('Nakarm','Feed','Voer')+' · '+icon73[1-i]+' 1',!(i?a.grain:a.roots)):'<p>'+t('Najpierw się przywitaj.','Say hello first.','Begroet het dier eerst.')+'</p>';
   if(n===2)body+=`<label>${t('Imię','Name','Naam')}<input type="text" autocomplete="off" id="name73-${i}" maxlength="16" value="${safeHTML(a.names[i])}"></label>`+b('rename-'+i,t('Zapisz imię','Save name','Naam opslaan'))+(here?b('follow-'+i,a.follow===i+1?t('Zostań w obozie','Stay in camp','Blijf in het kamp'):t('Chodź ze mną','Follow me','Volg mij')):'');
   return c((i?'🐧 ':'🦌 ')+safeHTML(petName73(i)),body)
  }).join('')+b('tab-farm','🌾 '+tabs73().farm)
 }
 if(!v)return head+c('🌲 '+region61(1),`<p>${t('Ogród i wioska są w dolinie za obozem.','Your garden and village are behind the camp in the valley.','Je tuin en dorp liggen achter het kamp in de vallei.')}</p>`+go(1));
 if(tab==='farm'){
  const beds=a.beds.map((bed,i)=>{
   const ready=bed&&matured73(bed.ready);
   const actions=bed?(ready?b('harvest-'+i,t('Zbierz','Harvest','Oogst')+' ×3'):timer73(bed.ready)):
    space73('beds',i)?`<div class="row73">${b('plant-'+i,'🌾 40 s',!inv[2])}${b('root-'+i,'🥕 60 s',!inv[2])}</div>`:blocked;
   return c(t('Grządka','Bed','Bed')+' '+(i+1)+(bed?' · '+icon73[bed.kind]+' '+produce73()[bed.kind]:''),actions)
  }).join('');
  let coop='';
  if(!a.birds)coop=space73('birds')?`<p>${cost61({4:2})}</p>`+b('coop',t('Postaw kurnik','Build coop','Bouw kippenhok'),!canPay61({4:2})):blocked;
  else{
   coop+=a.lay===null?b('lay',t('Nakarm kury','Feed hens','Voer kippen')+' · 1 🌾',!a.grain):matured73(a.lay)?b('collect',t('Zbierz jajka','Collect eggs','Raap eieren')+' ×'+a.birds):timer73(a.lay);
   if(a.birds<4)coop+=a.hatch===null?b('hatch',t('Wysiaduj','Incubate','Broed uit')+' · 1 🥚',!a.eggs):matured73(a.hatch)?b('chick',t('Przyjmij pisklę','Welcome chick','Verwelkom kuiken')):timer73(a.hatch)
  }
  return head+`<p>${t('Wybierz roślinę. Ziemia wraca po zbiorach. Czas płynie podczas gry solo.','Pick a crop. Harvesting returns the soil. Time advances during solo play.','Kies een gewas. Na de oogst krijg je de grond terug. De tijd loopt tijdens het solospel.')}</p><p>${cost61({2:1})}</p>`+beds+c('🐔 '+t('Kurnik','Henhouse','Kippenhok')+' · '+a.birds+'/4',coop)
 }
 const stand=a.market?produce73().map((p,i)=>b('sell-'+i,`${icon73[i]} ${p} → ${[2,3,6][i]} 🪙`,![a.grain,a.roots,a.eggs][i])).join('')+b('carrot','4 🪙 → 1 🥕',coins<4)+b('supply','6 🪙 → 2 🪵',coins<6):space73('market')?`<p>${cost61({4:2,3:1})}</p>`+b('market',t('Postaw stragan','Build stall','Bouw kraam'),!canPay61({4:2,3:1})):blocked;
 const inn=a.lodge?b('buy','9 🪙 → 1 💎',coins<9):!a.market?`<p>${t('Najpierw postaw stragan.','Build the stall first.','Bouw eerst de kraam.')}</p>`:space73('lodge')?`<p>${cost61({8:4,3:2})}</p>`+b('lodge',t('Zbuduj chatę','Build cottage','Bouw huisje'),!canPay61({8:4,3:2})):blocked;
 return head+`<p>${t('Rozbuduj osadę za obozem. Sprzedawaj plony i kupuj materiały za monety z gry.','Expand behind camp. Sell your harvest and buy materials with game coins.','Breid je dorp achter het kamp uit. Verkoop je oogst en koop materialen met spelmunten.')}</p>`+c('🧺 Mira · '+t('Targ','Market','Markt'),stand)+c('⚒ Teo · '+t('Chata jubilera','Jeweller’s cottage','Huis van de juwelier'),inn)
}
function bind73(){
 const host=$('#book61');
 for(const el of host.querySelectorAll('[data-verb73]'))el.onclick=()=>{
  const [action,i]=el.dataset.verb73.split('-');
  if(action==='visit')return travel61(+i);
  if(action==='tab')return homePanel61(i);
  const old=panel.scrollTop;
  act73(action,+i);
  if(host!==$('#book61'))panel.scrollTop=old
 }
}
