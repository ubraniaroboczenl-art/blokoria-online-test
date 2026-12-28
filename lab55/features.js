// Device-only options. Do not mix profile settings with transferable worlds.
const pref=(key,fallback='')=>{try{return localStorage.getItem(key)??fallback}catch{return fallback}};
const choose=(pl,en,nl)=>({pl,en,nl})[locale55];
let locale55='pl',practiceOff=null,saver55=pref('blokoria_eco55')==='1',lastScene55=-Infinity;
function practiceMenu(){
 if(!localOnly())return;
 open('<div id="playground" translate="no"></div><button id="leaveTraining" class="secondary">'+choose('Wróć do menu','Back to menu','Terug naar menu')+'</button>');
 practiceOff=campPractice($('#playground'),locale55,{label:choose('Wyspa Iskry','Spark Island','Eiland van Iskra'),go:sparkPlay});
 $('#playground').shadowRoot.querySelector('canvas').focus({preventScroll:true});
 $('#leaveTraining').onclick=()=>menu(!hadSave);
}
function exitPractice(){if(practiceOff){practiceOff();practiceOff=null}}
function intro55(){
 return `<div id="welcome55" translate="no">
 <div class="langs55" role="group" aria-label="Language">${['pl','en','nl'].map(k=>'<button type="button" lang="'+k+'" data-lang55="'+k+'" aria-pressed="'+(k===locale55)+'">'+k.toUpperCase()+'</button>').join('')}</div>
 <div class="lab55">LAB 91 RC</div>
 <h1>BLOKORIA</h1><b>${choose('Odkrywcy Krain','Realm Explorers','Ontdekkingsreis')}</b></div>
 ${localOnly()?`<button id="training55" translate="no"><span aria-hidden="true">✦</span><strong>${choose('Poznaj sterowanie','Learn the controls','Leer de besturing')}</strong><small>${choose('Telefon lub komputer · 7 kroków','Phone or computer · 7 steps','Telefoon of computer · 7 stappen')}</small></button>`:''}`
}
function menu55(){
 if($('#training55'))$('#training55').onclick=practiceMenu;
 if($('#awards55'))$('#awards55').onclick=awardMenu;
 for(const el of panel.querySelectorAll('[data-lang55]'))el.onclick=()=>{
  const next=el.dataset.lang55;
  if(next===locale55)return;
  switch55(next);
  try{localStorage.setItem('blokoria_language55',next)}catch{toast(choose('Język zmieni się tylko na tę sesję.','Language set for this session only.','De taal geldt alleen voor deze sessie.'))}
  // Keep the address of the embedded Android client unchanged.
  if(location.search.includes('lang=')){try{const u=new URL(location.href);u.searchParams.set('lang',next);history.replaceState(null,'',u)}catch{}}
  menu(!hadSave)
 };
}
// One ledger inside the existing atomic solo save. Only actual crafting,
// mining and building contribute to the current UTC week.
function week55(){
 const today=new Date();
 today.setUTCDate(today.getUTCDate()-(today.getUTCDay()+6)%7);
 return today.toISOString().slice(0,10)
}
const day55=()=>new Date().toISOString().slice(0,10);
function readAwards(source){
 const date=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)?v:'';
 const week=week55();
 return {day:[date(source?.day),date(pref('blokoria_2_daily'))].sort().pop(),week,
  work:source?.week===week&&Number.isSafeInteger(source.work)?Math.min(12,Math.max(0,source.work)):0,
  collected:date(source?.collected)}
}
let awards55=readAwards();
function work55(){
 if(!localOnly())return;
 if(awards55.week!==week55())awards55=readAwards(awards55);
 awards55.work=Math.min(12,awards55.work+1);
}
function claim55(weekly){
 if(!localOnly())return false;
 awards55=readAwards(awards55);
 const stamp=weekly?week55():day55(),key=weekly?'collected':'day';
 if(awards55[key]>=stamp||weekly&&awards55.work<12){toast(choose('Nagroda niedostępna','Reward unavailable','Beloning niet beschikbaar'));return false}
 const previous=awards55[key],money=weekly?40:15,points=weekly?25:10;
 awards55[key]=stamp;coins+=money;xp+=points;
 if(!persist()){
  coins-=money;xp-=points;awards55[key]=previous;
  toast(choose('Sprawdź zapis i spróbuj ponownie.','Check your save and try again.','Controleer je opslag en probeer opnieuw.'));return false
 }
 if(!weekly){try{localStorage.setItem('blokoria_2_daily',stamp)}catch{}}
 updateUI();toast('🎁 +'+money+' 🪙 · +'+points+' XP');return true
}
function awardMenu(){
 if(!localOnly())return;
 awards55=readAwards(awards55);
 const badges=[
  ['mined',8,'⛏',choose('Poszukiwacz · wydobądź 8 bloków','Prospector · mine 8 blocks','Mijnwerker · graaf 8 blokken uit')],
  ['crafted',4,'🪵',choose('Rzemieślnik · wytwórz 4 przedmioty','Crafter · craft 4 items','Maker · maak 4 voorwerpen')],
  ['placed',15,'🏡',choose('Budowniczy · postaw 15 bloków','Builder · place 15 blocks','Bouwer · plaats 15 blokken')],
  ['treasures',2,'🗝',choose('Odkrywca · otwórz 2 skrzynie','Explorer · open 2 chests','Ontdekker · open 2 kisten')],
  ['defeated',3,'🛡',choose('Obrońca · pokonaj 3 strażników','Defender · defeat 3 guardians','Verdediger · versla 3 wachters')]
 ];
 const reward=(id,title,amount,claimed,ready)=>`<button id="${id}" class="secondary" ${claimed||!ready?'disabled':''}>${title}<br><b>${claimed?choose('✓ Odebrano','✓ Claimed','✓ Ontvangen'):amount}</b></button>`;
 open(`<section id="medals55" translate="no"><div class="tag">SOLO</div>
 <h2>${choose('Osiągnięcia','Achievements','Prestaties')}</h2>
 <div class="gifts55">${reward('day55',choose('Dziś','Today','Vandaag'),'+15 🪙 · 10 XP',awards55.day>=day55(),true)}
 ${reward('week55',choose('Tydzień','Week','Week'),'+40 🪙 · 25 XP',awards55.collected>=week55(),awards55.work>=12)}</div>
 <p>${choose('Wykop blok, buduj lub użyj przepisu łącznie 12 razy. Nowy tydzień zaczyna się w poniedziałek o 00:00 UTC.','Mine, build or craft 12 times in total. The week starts on Monday at 00:00 UTC.','Graaf, bouw of maak in totaal 12 keer iets. De week begint maandag om 00:00 UTC.')}</p>
 <strong>${awards55.work}/12</strong> <progress max="12" value="${awards55.work}"></progress>
 ${badges.map(([key,max,icon,title])=>{const n=Math.min(stats[key]||0,max);return `<div class="badge55" data-earned="${n>=max}"><span>${icon} ${title}</span><b>${n>=max?'✓':n+'/'+max}</b></div>`}).join('')}
 <button class="primary" id="awardBack">${choose('Wróć do menu','Back to menu','Terug naar menu')}</button></section>`);
 $('#day55').onclick=()=>{if(claim55(false))awardMenu()};
 $('#week55').onclick=()=>{if(claim55(true))awardMenu()};
 $('#awardBack').onclick=()=>menu(!hadSave)
}
function eco55(refresh){
 const btn=$('#eco55');
 function renderChoice(){
  btn.setAttribute('aria-pressed',String(saver55));
  btn.textContent=choose('Oszczędzanie baterii','Battery saver','Batterijbesparing')+' · '+(saver55?'30 FPS':choose('Wył.','Off','Uit'));
 }
 btn.onclick=()=>{
  saver55=!saver55;lastScene55=-Infinity;resize();renderChoice();refresh();
  try{localStorage.setItem('blokoria_eco55',saver55?'1':'0')}catch{$('#graphicsWarning').textContent=choose('Wybór tylko na tę sesję.','This session only.','Alleen deze sessie.')}
 };
 renderChoice()
}
