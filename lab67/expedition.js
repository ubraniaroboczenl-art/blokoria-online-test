function fresh67(){return {seen:0,wins:0,claims:0,terrace:false,chest:false,flowers:false,stock:0}}
function valid67(j){
 const a=j.extra,within=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
 return !!a&&within(a.seen,3)&&within(a.wins,3)&&within(a.claims,63)&&within(a.stock,20)&&
  [a.terrace,a.chest,a.flowers].every(v=>typeof v==='boolean')&&(!a.stock||a.chest)&&
  (!a.chest&&!a.flowers||a.terrace)&&(!a.terrace||j.stage===4)
}
function trails67(){
 const j=journal61,a=j.extra;
 const count=n=>(n&1)+(n>>1&1);
 const chests=[1,2].reduce((n,i)=>n+(i===j.area?openedChests.length:j.maps[i]?.opened.length||0),0);
 return [
  ['🦌',choose('Przywitaj jelonka i pingwina','Greet the fawn and the penguin','Begroet het hertje en de pinguïn'),count(a.seen),2,18,8],
  ['🏡',choose('Ukończ dom w dolinie','Finish the valley house','Voltooi het huis in de vallei'),j.stage,4,20,10],
  ['🗝️',choose('Otwórz dwa skarby w dolinie lub na grzbiecie','Open two treasures in the valley or on the ridge','Open twee schatkisten in de vallei of op de rug'),chests,2,24,12],
  ['⚔️',choose('Pokonaj dzika i lodowego strażnika','Defeat the boar and the ice guardian','Versla het zwijn en de ijswachter'),count(a.wins),2,35,20],
  ['🌷',choose('Zbuduj taras, schowek i kwietnik','Build a deck, storage chest and planter','Bouw een terras, opbergkist en bloembak'),+a.terrace+a.chest+a.flowers,3,28,12],
  ['⭐',choose('Ustaw wszystkie meble w domu','Place all four furnishings','Plaats alle vier de meubels'),j.decor.length,4,30,15]
 ]
}
function trailPage67(){
 const a=journal61.extra;
 const hint=choose('Od obozu idź na wschód do zwierząt. Wyceluj i wybierz UŻYJ lub F. Przeciwnicy patrolują południowy wschód.', 'Go east from camp to find animals. Aim and tap USE or press F. Enemies patrol the southeast.', 'Loop vanuit het kamp naar het oosten. Richt op een dier en kies GEBRUIK of druk op F. Vijanden patrouilleren in het zuidoosten.');
 return `<p>${hint}</p>`+trails67().map(([icon,title,n,max,points,gold],i)=>{
  const done=a.claims&(1<<i);
  return `<div class="detail61"><strong>${icon} ${title}</strong>
   <div class="progress67"><progress max="${max}" value="${Math.min(n,max)}"></progress>${Math.min(n,max)} / ${max}</div>
   <div class="prize67"><b>+${points} XP · 🪙 ${gold}</b>${done?'✓ '+choose('Odebrano','Claimed','Opgehaald'):n>=max?`<button id="claim67-${i}">${choose('Odbierz','Claim','Ophalen')}</button>`:'🔒'}</div></div>`
 }).join('')
}
// Persist the inventory, flags and rewards as one change, even on storage errors.
function change67(edit,tab){
 if(!localOnly()||soloBlocked)return;
 const a=journal61.extra,previous={...a},bag={...inv},points=xp,gold=coins;
 edit(a);
 if(!persist()){
  Object.assign(a,previous);inv=bag;xp=points;coins=gold;
  toast(choose('Nie zapisano. Cofnięto zmianę.','Save failed. Change undone.','Opslaan mislukt. Wijziging teruggedraaid.'));
  return false
 }
 updateUI();effects.play('gain');
 if(tab)homePanel61(tab);
 return true
}
function claim67(i){
 const task=trails67()[i];
 if(!task||task[2]<task[3]||journal61.extra.claims&(1<<i))return;
 change67(a=>{a.claims|=1<<i;xp+=task[4];coins+=task[5]},'trails')
}
const extras67={terrace:{8:4},chest:{4:2},flowers:{2:1,7:1}};
function names67(){
 return {terrace:choose('Taras','Deck','Terras'),chest:choose('Schowek na drewno','Wood storage','Houtopslag'),flowers:choose('Kwietnik','Flower box','Bloembak')}
}
function clear67(){
 for(let x=17;x<=23;x++)for(let z=18;z<=19;z++){
  if(![1,2].includes(at(x,3,z)))return false;
  for(let y=4;y<7;y++)if(at(x,y,z))return false
 }
 return true
}
function yardPage67(){
 const a=journal61.extra;
 if(area61()!==1||journal61.stage!==4)return `<p>${choose('Ukończ dom i wróć do doliny.','Complete your house and return to the valley.','Voltooi je huis en keer terug naar de vallei.')}</p>`;
 if(!a.terrace&&!clear67())return `<p>${choose('Wyrównaj dwa rzędy przed domem. Użyj ziemi i usuń przeszkody.','Level the two rows in front of the house. Use soil and remove obstacles.','Maak de twee rijen voor het huis vlak. Gebruik grond en verwijder obstakels.')}</p>`;
 const store=a.chest?`<div class="detail61"><strong>${names67().chest} · ${a.stock}/20</strong>
 <p>🎒 ${local55(NAME[4])} × ${inv[4]||0}</p><div class="prize67">
 <button id="deposit67" ${!inv[4]||a.stock>=20?'disabled':''}>${choose('Włóż','Store','Bewaar')} 1</button>
 <button id="take67" ${!a.stock?'disabled':''}>${choose('Wyjmij','Take','Pak')} 1</button></div></div>`:'';
 return store+Object.entries(extras67).map(([k,cost])=>`<div class="detail61"><strong>${names67()[k]}</strong>
 ${a[k]?' ✓':`<p>${cost61(cost)}</p><button id="${k}67" class="primary" ${!canPay61(cost)||!a.terrace&&k!=='terrace'?'disabled':''}>${choose('Zbuduj','Build','Bouw')}</button>`}</div>`).join('')
}
function useYard67(k){
 const a=journal61.extra;
 if(area61()!==1||journal61.stage!==4)return;
 if(k==='deposit'||k==='take'){
  const d=k==='deposit'?1:-1;
  if(!a.chest||a.stock+d<0||a.stock+d>20||(inv[4]||0)<d)return;
  return change67(b=>{b.stock+=d;inv[4]=(inv[4]||0)-d},'yard')
 }
 const cost=extras67[k];
 if(!cost||a[k]||!canPay61(cost)||(k==='terrace'?!clear67():!a.terrace))return;
 change67(b=>{for(const [id,n] of Object.entries(cost))inv[id]-=n;b[k]=true},'yard')
}
function bindBook67(){
 for(const k of [...Object.keys(extras67),'deposit','take']){
  const button=$('#'+k+'67');if(button)button.onclick=()=>useYard67(k)
 }
 for(let i=0;i<6;i++){
  const button=$('#claim67-'+i);if(button)button.onclick=()=>claim67(i)
 }
}
function drawDeck67(v,ray){
 const a=journal61.extra;
 if(!a.terrace)return;
 const wood=[.74,.39,.17],oak=[.46,.21,.10],brass=[1,.72,.21],teal=[.07,.42,.45];
 const cube=(...args)=>drawCube(v,...args);
 for(let i=0;i<8;i++)cube(20.5,4.005,18.125+i*.25,7,.055,.238,i%2?wood:[.83,.5,.24]);
 for(const x of [17.12,23.88]){
  for(const z of [18.15,19.83]){cube(x,4,z,.18,.81,.18,oak);cube(x,4.81,z,.23,.09,.23,brass)}
  cube(x,4.6,19,.14,.12,1.78,wood)
 }
 if(a.chest){
  const start=v.length;
  cube(18.5,4.07,18.93,1.25,.65,.82,teal);cube(18.5,4.73,18.93,1.3,.16,.88,oak);
  for(const x of [18.08,18.92])cube(x,4.1,18.93,.105,.81,.90,brass);
  cube(18.5,4.54,19.4,.21,.24,.1,brass);
  inspectMesh(ray,v,start,'fitting61','chest')
 }
 if(a.flowers){
  cube(22.5,4.07,18.91,1.54,.46,.74,oak);cube(22.5,4.43,18.91,1.61,.12,.8,wood);
  for(let i=0;i<5;i++){
   const x=21.93+i*.29,h=.32+(i%2)*.21;
   cube(x,4.55,18.9,.065,h,.075,[.18,.66,.17]);cube(x,4.55+h,18.9,.24,.22,.25,[brass,[1,.27,.39],[.8,.51,1]][i%3])
  }
 }
}
