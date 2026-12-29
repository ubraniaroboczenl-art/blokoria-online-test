function fresh80(){return {won:false,gentle:false}}
function seals80(j){
 const a=j.life;
 return [j.stage===4,a.route.festival,a.pets.includes(2),a.crown]
}
function valid80(j){
 const s=j.life.story;
 return !!s&&typeof s.gentle==='boolean'&&typeof s.won==='boolean'&&(!s.won||seals80(j).every(Boolean))
}
const campaign80=()=>choose('Kampania','Campaign','Campagne');
const skyName80=()=>choose('Serce Krain','Heart of the Realms','Hart van de werelden');
const snake80=[0,1,2,3,7,6,5,4,8,9,10,11,15,14,13,12];
function marks80(){
 // Each corner carries a lantern, in the order found on the trail.
 return [3,4,11].map((cell,i)=>({cell,lamp:lamps74[route74().order[i]]}))
}
function next80(path,i){
 if(!Number.isInteger(i)||i<0||i>15||path.includes(i))return false;
 const last=path[path.length-1],d=Math.abs(last%4-i%4)+Math.abs((last>>2)-(i>>2));
 const left=marks80().filter(m=>!path.includes(m.cell));
 return d===1&&(i!==12||path.length===15)&&!left.slice(1).some(m=>m.cell===i)
}
function finish80(path){
 if(!seals80(journal61).every(Boolean)||path.length!==16||path[0]!==0||
   !path.slice(1).every((n,i)=>next80(path.slice(0,i+1),n)))return false;
 return change73(a=>{
  if(a.story.won)return false;
  a.story.won=true;coins+=18;xp+=45;return true
 },'story')
}
function story80(){
 const t=choose,done=seals80(journal61),s=life73().story,n=done.filter(Boolean).length;
 const parts=[
  ['house','⌂',houseTitle61(),t('Mira widzi dym nad doliną. Zbuduj dom, by wędrowcy znaleźli schronienie.','Mira sees smoke over the valley. Build a home to shelter travellers.','Mira ziet rook boven het dal. Bouw een huis voor de reizigers.')],
  ['lights','✦',title74(),t('Teo zgubił drogę do wioski. Zapal trzy latarnie i rozpocznij święto.','Teo lost his way home. Light three lanterns and start the festival.','Teo is de weg kwijt. Steek drie lantaarns aan en begin het feest.')],
  ['pets','♥',t('Leśny trop','A wild trail','Een wild spoor'),t('Kto zostawił ślady pod oknem? Oswój jelonka lub pingwina. Jedzenie wyhodujesz w ogrodzie.','Who left tracks by the window? Befriend a fawn or penguin. Grow food in the garden.','Van wie zijn de sporen bij het raam? Sluit vriendschap met een hertje of pinguïn. Kweek voer in de tuin.')],
  ['aurora','♛',bossName73(),t('W śniegu lśni łuska. Pokonaj smoka i odzyskaj koronę ze skarbca.','A scale glints in the snow. Defeat the dragon and recover the crown from the vault.','Een schub glinstert in de sneeuw. Versla de draak en haal de kroon uit de schatkamer.')]
 ];
 const intro='<div class="sky80"><b>'+skyName80()+'</b><span>'+ (s.won?'✦ 5/5':n+'/5')+'</span></div>';
 if(s.won)return intro+'<article><strong>'+t('Wróciła zorza!','The aurora returns!','Het poollicht is terug!')+'</strong><p>'+t('Teo odnalazł drogę do domu. Mira wiesza nad drzwiami ostatnią gwiazdę. Nocą spójrz nad horyzont w każdej z trzech krain.','Teo found his way home. Mira hangs the last star above the door. Look up at night in all three realms.','Teo is weer thuis. Mira hangt de laatste ster boven de deur. Kijk in alle drie de werelden ’s nachts omhoog.')+'</p>✓ +18 🪙 · +45 XP</article>';
 if(n===4)return intro+'<p>'+t('Połącz wszystkie 16 gwiazd jednym szlakiem. Idź w pionie lub poziomie bez powtórek. Odwiedź latarnie w podanej kolejności i zakończ na ♛.','Visit all 16 stars once. Move horizontally or vertically. Pass the lanterns in order and finish at ♛.','Verbind alle 16 sterren zonder herhaling. Ga horizontaal of verticaal. Volg de lantaarns in de juiste volgorde en eindig bij ♛.')+'</p><div id="map80"></div>';
 return intro+'<p>'+t('Cztery pieczęcie otworzą mapę nieba. Wybierz dowolny rozdział.','Four seals reveal the star chart. Pick any chapter.','Vier zegels onthullen de sterrenkaart. Kies een hoofdstuk.')+'</p>'+parts.map(([tab,icon,name,copy],i)=>
  '<button class="part80" data-part="'+tab+'"><strong>'+(done[i]?'✓':icon)+'　'+name+' ›</strong>'+(done[i]?'':'<span>'+copy+'</span>')+'</button>').join('')
}
function bind80(){
 const t=choose;
 for(const el of panel.querySelectorAll('[data-part]'))el.onclick=()=>homePanel61(el.dataset.part);
 const gentle=$('#gentle80');
 if(gentle)gentle.onclick=()=>change73(a=>{a.story.gentle=!a.story.gentle;return true},'aurora');
 const map=$('#map80');
 if(!map)return;
 const path=[0],marks=marks80();
 let hint=false;
 function paint(){
  const moves=snake80.filter(n=>next80(path,n));
  const suggested=hint&&path.every((c,i)=>c===snake80[i])?snake80[path.length]:-1;
  map.innerHTML='<div class="order80">'+marks.map(m=>'<span>'+(path.includes(m.cell)?'✓ ':m.lamp.mark+' ')+m.lamp.name()+'</span>').join('')+'</div><div class="stars80">'+
   Array.from({length:16},(_,i)=>{
    const at=path.indexOf(i),mark=marks.find(m=>m.cell===i);
    return '<button data-star="'+i+'" class="'+(at===path.length-1?'here':at>=0?'lit':i===suggested?'hint':'')+'" '+(moves.includes(i)?'':'disabled')+'>'+(at>=0?at+1:mark?mark.lamp.mark:i===12?'♛':'✦')+'</button>'
   }).join('')+'</div><div aria-live="polite">'+path.length+'/16 · '+(moves.length?'+18 🪙 · +45 XP':path.length===16?t('Gotowe','Complete','Klaar'):t('Ślepa uliczka. Cofnij ruch.','Dead end. Undo a move.','Doodlopend. Ga een stap terug.'))+'</div>'+
   '<div class="tools80"><button id="undo80">↶ '+t('Cofnij','Undo','Terug')+'</button><button id="hint80">✧ '+t('Od nowa z pomocą','Restart with hints','Opnieuw met tips')+'</button></div>';
  for(const el of map.querySelectorAll('[data-star]'))el.onclick=()=>{
   const i=+el.dataset.star;
   if(!next80(path,i))return;
   path.push(i);
   if(path.length===16){if(finish80(path))return;path.pop()}
   paint()
  };
  $('#undo80').onclick=()=>{if(path.length>1)path.pop();paint()};
  $('#hint80').onclick=()=>{path.length=1;hint=true;paint()}
 }
 paint()
}
