// The bag is a view of the existing save or the latest server snapshot.
// Receipts only describe rewards. Reading them never changes the inventory.
const bagName91=()=>choose('Plecak','Backpack','Rugzak');
let lastLoot91=null;
function bag91(){
 const t=choose;
 open(`<section id="pack91" translate="no">
  <header><h2>🎒 ${bagName91()}</h2><button id="leave91" aria-label="${t('Wróć do gry','Return to game','Terug naar spel')}">✕</button></header>
  <div id="contents91"></div>
  <div class="buttons"><button class="secondary" id="work91">🔨 ${t('Warsztat','Workshop','Werkplaats')}</button>
  <button class="primary" id="back91">${t('Wróć do gry','Resume','Verder')}</button></div>
 </section>`);
 $('#leave91').onclick=$('#back91').onclick=close;
 $('#work91').onclick=()=>craftMenu(true);
 refreshBag91();
}
function refreshBag91(){
 const box=$('#contents91');
 if(!box||overlay.hidden)return;
 const t=choose;
 if(online.active&&!online.progressReady){
  box.textContent=t('Wczytuję zasoby…','Loading items…','Voorraad laden…');return
 }
 const farm=localOnly()?life73():null;
 const loot=lastLoot91;
 const title=t('Wybierz materiał do budowania','Pick a building material','Kies een bouwmateriaal');
 const material=id=>{
  const n=inv[id]||0;
  const name=[null,null,t('Ziemia','Dirt','Aarde'),t('Kamień','Stone','Steen'),t('Drewno','Wood','Hout'),
   t('Liście','Leaves','Bladeren'),t('Kryształ','Crystal','Kristal'),t('Piasek','Sand','Zand'),
   t('Deski','Planks','Planken'),t('Świetlny blok','Light block','Lichtblok')][id];
  return `<button data-block91="${id}" ${n?'':'disabled'} aria-pressed="${selected===id}">
   <span aria-hidden="true">${ICON[id]}</span><b>${n}</b><small>${name}</small></button>`
 };
 const html=`<div class="wallet91"><strong>🪙 ${coins}</strong><b>⭐ ${xp} XP</b>${online.energy&&online.active?'<b>⚡ '+online.energy.left+'</b>':''}</div>
  ${loot?'<div id="receipt91"><b>'+t('Ostatnia walka','Last battle','Laatste gevecht')+' · '+safeHTML(loot.title)+'</b><br>'+safeHTML(loot.value)+'</div>':''}
  <h3>${title}</h3>
  <div class="items91">${[...hotKeys,6].map(material).join('')}</div>
  <div class="gear91">⚔️ ${t('Miecz','Sword','Zwaard')} · ${online.active?1+(online.gear?.blade||0):sword}
    ${online.active?'　🛡️ '+t('Zbroja','Armor','Pantser')+' · '+(online.gear?.armor||0):''}
   　🏆 ${t('Pokonano','Defeated','Verslagen')} · ${stats.defeated||0}</div>
  ${farm?`<div class="gear91">🌾 ${t('Ziarno','Grain','Graan')} · ${farm.grain}　🥕 ${t('Korzenie','Roots','Wortels')} · ${farm.roots}　🥚 ${t('Jaja','Eggs','Eieren')} · ${farm.eggs}</div>`:''}
  <p>${t('Dwa kryształy i dwie deski wystarczą na świetlny blok w warsztacie.','Craft a light block with two crystals and two planks in the workshop.','Maak een lichtblok met twee kristallen en twee planken in de werkplaats.')}</p>`;
 if(box.cached91===html)return;
 box.innerHTML=box.cached91=html;
 for(const b of box.querySelectorAll('button[data-block91]'))b.onclick=()=>{
  const id=Number(b.dataset.block91);
  if(!inv[id])return refreshBag91();
  selected=id;close();toast(ICON[id]+' '+local55(NAME[id])+' · '+inv[id]);
 };
}
function lootCard91(title,value,note){
 lastLoot91={title,value};
 const card=$('#battleResult');
 if(card.hidden||card.dataset.defeat==='true')$('#guardianResult').replaceChildren();
 card.dataset.defeat='false';
 card.querySelector('b').textContent=title;
 card.querySelector('span').textContent=value;
 card.querySelector('small').textContent=note;
 $('#toast').classList.remove('visible');
 displayResult(card);refreshBag91();
}
function lootValue91(crystals,gold,points){
 const parts=[];
 if(crystals!=null)parts.push(crystals?'+'+crystals+' 💎':choose('Limit kryształów','Crystal limit','Kristallimiet'));
 if(gold)parts.push('+'+gold+' 🪙');
 if(points)parts.push('+'+points+' XP');
 return parts.join('   ·   ');
}
function soloLoot91(crystals,gold,points,note){
 lootCard91(choose('🏆 Zwycięstwo','🏆 Victory','🏆 Gewonnen'),lootValue91(crystals,gold,points),note||'🎒 '+bagName91());
}
function onlineLoot91(m){
 const h=m.hunt,t=choose;
 if(!h)return lootCard91(t('👑 Korona zdobyta','👑 Crown won','👑 Kroon gewonnen'),lootValue91(m.crownCrystals),t('Strażnik Doliny','Valley guardian','Wachter van de vallei'));
 const role=h.role==='assist'?t('🤝 Asysta','🤝 Assist','🤝 Assist'):h.role==='finish'?t('🏆 Ostatni cios','🏆 Final strike','🏆 Laatste klap'):t('🏆 Zwycięstwo','🏆 Victory','🏆 Gewonnen');
 const note=h.cost?'−'+h.cost+' ⚡  ·  '+t('Ryzyko','At risk','Risico')+' '+h.risk+' 🪙':
  t('Monety i XP wymagają 5 energii','Coins and XP need 5 energy','Munten en XP kosten 5 energie');
 lootCard91((m.type==='battle_return'?'✓ ':'')+role,lootValue91(h.crystals,h.coins,h.xp),note);
}
