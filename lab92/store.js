const title92=()=>choose('Działki i domy','Land & homes','Grond en huizen');
const door92=()=>'<button class="secondary" translate="no" id="estate92">🏡 '+title92()+'</button>';
const label92=id=>'ABCDE'[id[0]]+(+id[2]+1);
function map92(){
 if(online.active)return Object.fromEntries((plotState?.plots||[]).map(p=>[p.id,p]));
 return area61()?{}:journal61.estates92||{}
}
function owned92(map){return estate92.roots(map).filter(id=>!online.active||map[id].mine)}
function name92(i){return [choose('Chatka','Cabin','Hut'),choose('Dom leśny','Forest lodge','Boshuis'),choose('Willa','Villa','Villa')][i-1]}
function roof92(v,visible){
 if(area61())return;
 for(const p of Object.values(map92())){
  const h=p.house;if(!h)continue;
  const [w,d]=estate92.houses[h.model-1],cx=h.x+w/2,cz=h.z+d/2,base=h.y+4;
  if(!visible(cx,base,cz,7))continue;
  // Hide the canopy once all supporting posts have been dismantled.
  if(![h.x,h.x+w-1].some(x=>[h.z,h.z+d-1].some(z=>at(x,h.y+3,z))))continue;
  // A decorative roof leaves the block collision grid walkable indoors.
  const tone=[[.84,.28,.14],[.04,.52,.52],[.28,.32,.72]][h.model-1];
  const timber=[.36,.19,.12],trim=[1,.72,.28];
  for(let i=0;i<=w>>1;i++){
   const k=i*.51,span=w+.44-2*i;
   drawCube(v,cx,base+k,cz,span,.53,d+.48,tone);
   for(const side of [-1,1])drawCube(v,cx,base+k,cz+side*(d/2+.24),span,.19,.15,trim)
  }
  drawCube(v,cx,base+(w>>1)*.51+.53,cz,.6,.18,d+.68,timber);
  drawCube(v,cx,base-.24,h.z+d,1.3,.24,.25,timber);
  drawCube(v,cx,base-.53,h.z+d+.08,.28,.28,.28,[1,.87,.32]);
  if(h.model>1)drawCube(v,cx-1.6,base+.5,cz-1, .74,1.86,.74,timber)
 }
}
function outline92(ctx,pos,scale){
 if(area61())return;
 const map=map92();
 ctx.save();ctx.strokeStyle='#87ffbf';ctx.fillStyle='#39cf8c38';ctx.lineWidth=2;
 for(const root of owned92(map)){
  const ids=estate92.cells(map,root),end=ids[ids.length-1];
  const [x,z]=pos({x:8*root[0],z:8*root[2]});
  const w=(end[0]-root[0]+1)*8*scale,d=(end[2]-root[2]+1)*8*scale;
  ctx.fillRect(x,z,w,d);ctx.strokeRect(x+1,z+1,w-2,d-2)
 }
 ctx.restore()
}
function solo92(q){
 if(!localOnly()||area61()||coins!==q.balance||coins<q.price)return 'stale';
 const e=estate92,old=map92(),next={...old};
 let blocks92=[];
 if(q.item==='land'){
  const ids=e.parcel(q.root,q.count,q.vertical);
  if(!ids.length||owned92(old).length>=2||ids.some(id=>old[id]))return 'busy';
  for(const id of ids)next[id]={lot:q.root}
 }else{
  if(!old[q.root]||old[q.root].house)return 'busy';
  const plan=e.plan(blocks,e.cells(old,q.root),q.model);
  if(!plan||['x','y','z'].some(k=>plan.house[k]!==q.site[k]))return 'site';
  if(plan.blocks.some(([x,y,z])=>Math.floor(player.x)===x&&Math.floor(player.z)===z))return 'stand';
  blocks92=plan.blocks;next[q.root]={...old[q.root],house:plan.house}
 }
 const marks=journal61.prefab92||{};
 journal61.prefab92={...marks};journal61.estates92=next;coins-=q.price;
 for(const [x,y,z,b] of blocks92){put(x,y,z,b);journal61.prefab92[idx(x,y,z)]=1}
 if(!persist()){
  coins+=q.price;journal61.estates92=old;journal61.prefab92=marks;
  for(const [x,y,z] of blocks92)put(x,y,z,0);
  return 'delay'
 }
 hadSave=true;updateUI();return null
}
function visit92(root){
 const p=map92()[root];
 if(!p)return;
 if(online.active){if(emitOnline({type:'estate_visit',root}))close();return}
 const {x,z}=estate92.arrival(root,p.house);
 Object.assign(player,{x,z,y:surface(x,z)+1.62,yaw:0,pitch:-.08,vy:0,ground:true});
 resetTouch85();close();persist()
}
function thumb92(model){
 const roof=['#f5754e','#40ceb0','#9085fd'][model-1],wide=model===1?10:1;
 return '<svg viewBox="0 0 80 58" width="72" height="52" aria-hidden="true"><path fill="#327369" d="M1 43L46 32L79 42V47L34 58L1 48Z"/><path fill="#82ce73" d="M1 43L46 32L79 42L34 53Z"/><g transform="translate('+wide+' 0) scale('+((80-wide*2)/80)+' 1)"><path fill="#d08b53" d="M10 24L40 30V50L10 43Z"/><path fill="#ffd28a" d="M40 28L55 12L70 20V43L40 50Z"/><path fill="#713f37" d="M50 48V32L60 30V46Z"/><path stroke="#6b453a" stroke-width="2" fill="#bffbff" d="M17 29L32 32V40L17 37Z"/><path fill="'+roof+'" d="M4 23L24 3L56 9L37 30Z"/><path stroke="#ffedbb" stroke-width="4" fill="none" d="M37 30L55 10L75 24"/><path fill="#936248" d="M15 15V4H22V14Z"/></g></svg>'
}
let shopping92=null;
function store92(back=()=>menu(false)){
 if(!online.active&&!localOnly())return;
 if(area61()){
  open('<h2>🏡 '+title92()+'</h2><p>'+choose('Działki znajdziesz w Zielonej Krainie.','Plots are in the Green Realm.','Kavels liggen in de Groene Wereld.')+'</p><button id="travel92">'+region61(0)+' ›</button><button id="back92" class="secondary">← '+choose('Wróć','Back','Terug')+'</button>');
  $('#travel92').onclick=()=>{travel61(0);if(!area61())store92(back)};$('#back92').onclick=back;return
 }
 const root=owned92(map92())[0];
 shopping92={back,online:online.active,tab:root?'mine':'land',count:1,vertical:false,root,model:1};
 open('<section translate="no" id="market92"></section>');
 render92();
 if(online.active)emitOnline({type:'plot_state_request'})
}
function result92(error){
 const s=shopping92;
 if(!s?.waiting)return;
 clearTimeout(s.timer);s.waiting=false;s.quote=null;s.note=error||'ok';
 if(!error||error==='pending'){s.tab='mine';s.root=s.picked}
 render92()
}
function render92(){
 const host=$('#market92'),s=shopping92,t=choose,e=estate92;
 if(!host||overlay.hidden||!s||s.online!==online.active)return;
 const map=map92(),mine=owned92(map),land=s.tab==='land',house=s.tab==='house';
 const labels={land:t('Działki','Plots','Kavels'),house:t('Domy','Homes','Huizen'),mine:t('Moje','Mine','Mijn')};
 const msg={
 unknown:t('Brak potwierdzenia. Sprawdź saldo i zakładkę Moje.','No confirmation. Check your balance and Mine.','Geen bevestiging. Controleer je saldo en Mijn.'),
 ok:t('Zapisano zakup.','Purchase saved.','Aankoop opgeslagen.'),
 delay:t('Zakup niedostępny. Sprawdź zapis.','Unavailable. Check your save.','Controleer de opslag.'),
 pending:t('Zakup w grze. Trwa ponawianie zapisu.','Purchased. Retrying save.','Gekocht. Opnieuw opslaan.'),
 busy:t('Teren zajęty lub zawiera cudzą budowlę.','Occupied or contains another build.','Bezet of al bebouwd.'),
 site:t('Brak miejsca. Wybierz inny model lub działkę.','No space. Try another home or plot.','Geen ruimte. Kies een ander huis of kavel.'),
 stand:t('Zejdźcie z miejsca budowy i spróbuj ponownie.','Move off the site and try again.','Verlaat de bouwplaats en probeer opnieuw.'),
 limit:t('Limit dwóch działek osiągnięty.','Two-plot limit reached.','Maximaal twee kavels.'),
 stale:t('Oferta zmieniona. Sprawdź saldo i teren.','Offer changed. Check balance and land.','Aanbod gewijzigd. Controleer saldo en grond.')
 };
 const button=(act,txt,selected=false,disabled=false)=>'<button data-act92="'+act+'" class="'+(selected?'on92':'')+'" '+(disabled?'disabled':'')+'>'+txt+'</button>';
 const dims=(n,v)=>v?'8 × '+8*n:8*n+' × 8';
 const label=id=>e.cells(map,id).map(label92).join(' · ');
 const btnHome=id=>button('home'+id,'＋ '+t('Kup dom','Buy home','Koop huis'));
 const free=id=>{const cells=e.parcel(id,s.count,s.vertical);return cells.length&&!cells.some(k=>map[k])};
 let content='',order,subtitle='',blocked='';
 if(s.quote){
  const q=s.quote;
  content='<div class="tile92"><h3>'+q.text+'</h3><p>'+t('Koszt','Cost','Kosten')+' <b>🪙 '+q.price+'</b> · '+t('Zostanie','Left','Over')+' 🪙 '+(q.balance-q.price)+'</p><p>'+t('Zakup bez zwrotu monet.','Coins are not refundable.','Geen terugbetaling.')+'</p></div>'+
   (s.waiting?'<p role="status">'+t('Zapisywanie…','Saving…','Opslaan…')+'</p>':button('confirm',t('Potwierdź zakup','Confirm purchase','Bevestig aankoop')+' · 🪙 '+q.price,true)+button('cancel',t('Anuluj','Cancel','Annuleren')))
 }else if(land){
  if(!free(s.picked))s.picked=e.grid.find(free);
  const ids=e.parcel(s.picked,s.count,s.vertical),price=e.lots[s.count-1];
  content='<div class="row92">'+e.lots.map((c,i)=>button('size'+(i+1),dims(i+1,s.vertical)+'<br>🪙 '+c,i+1===s.count)).join('')+'</div>';
  if(s.count>1)content+=button('rotate','↻ '+t('Obróć działkę','Rotate plot','Draai kavel'));
  content+='<div class="grid92">'+e.grid.map(id=>button('pick'+id,!e.allowed(id)?'—':map[id]?((!online.active||map[id].mine)?'⚑':'×'):label92(id),ids.includes(id),!free(id))).join('')+'</div>';
  subtitle=t('Wybierz położenie. ⚑ Twoje · × zajęte · — wspólne','Pick a location. ⚑ Yours · × Taken · — Shared','Kies een plek. ⚑ Van jou · × Bezet · — Gedeeld');
  if(ids.length&&mine.length<2){
   const fits=[1,2,3].filter(m=>e.plan(blocks,ids,m)).map(name92);
   subtitle+='<br>'+t('Tu zmieści się','Suitable for','Geschikt voor')+' · '+(fits.join(', ')||t('tylko własna budowa','custom builds only','alleen zelfbouw'))
  }
  if(mine.length>=2)blocked=msg.limit;
  else if(!ids.length)blocked=t('Brak miejsca. Zmień rozmiar lub kierunek.','Try another size or direction.','Kies een andere maat of richting.');
  else order={item:'land',root:s.picked,count:s.count,vertical:s.vertical,price,text:ids.map(label92).join(' · ')+' / '+dims(s.count,s.vertical)}
 }else if(house){
  const available=mine.filter(id=>!map[id].house);
  if(!available.includes(s.root))s.root=available[0];
  if(s.root)content+='<div class="row92">'+available.map(id=>button('home'+id,label(id),s.root===id)).join('')+'</div>';
  content+='<div class="row92 models92">'+e.houses.map(([w,d,c],i)=>button('model'+(i+1),thumb92(i+1)+name92(i+1)+'<br>'+w+' × '+d+'<br>🪙 '+c,s.model===i+1)).join('')+'</div>';
  subtitle=t('Jeden dom na działkę. Możesz przebudować ściany i podłogę. Dach jest ozdobny.','One per plot. Remodel walls and floors. Decorative roof.','Eén per kavel. Pas muren en vloer aan. Decoratief dak.');
  if(!s.root)content+=button('land',t('Potrzebujesz wolnej działki','You need an empty plot','Je hebt een lege kavel nodig')+' ›');
  else{
   const plan=e.plan(blocks,e.cells(map,s.root),s.model);
   if(!plan)blocked=msg.site;
   else{
    const h=plan.house;
    order={item:'house',root:s.root,model:s.model,site:h,price:e.houses[s.model-1][2],text:name92(s.model)+' / '+label92(Math.floor(h.x/8)+':'+Math.floor(h.z/8))};
    subtitle+=' '+t('Poziom podłogi','Floor level','Vloerhoogte')+' '+h.y+'.'
   }
  }
 }else{
  for(const id of mine){
   const h=map[id].house,c=e.cells(map,id);
   content+='<article class="tile92"><h3>'+label(id)+'　'+dims(c.length,c.length>1&&c[1][0]===id[0])+'</h3><p>'+(h?'🏠 '+name92(h.model):t('Działka budowlana','Building plot','Bouwkavel'))+'</p><div class="row92">'+button('visit'+id,t('Idź tam','Visit','Ga erheen'),true)+(h?'':btnHome(id))+'</div></article>'
  }
  if(!mine.length)content+=button('land',t('Wybierz pierwszą działkę','Pick your first plot','Kies je eerste kavel')+' ›');
  subtitle=t('Twoje granice są zielone na mapie.','Green outlines mark your plots on the map.','Groene randen op de kaart markeren je kavels.');
  if(online.active)content+=button('manage',t('Zajmij tu 8 × 8 gratis lub zarządzaj dostępem','Claim 8 × 8 here for free or manage access','Claim hier gratis 8 × 8 of beheer toegang'))
 }
 if(online.active&&(!online.progressReady||!online.canSave||!plotState))blocked=msg.delay;
 if(order&&coins<order.price)blocked=t('Brakuje','Need','Nog nodig')+' 🪙 '+(order.price-coins);
 host.innerHTML='<header><b>'+title92()+'</b><strong>🪙 '+coins+'</strong></header><small>'+(online.active?t('W tym pokoju','This room','Deze kamer'):region61(0))+'　·　'+mine.length+' / 2</small>'+
  (s.quote?'':'<nav class="row92">'+Object.entries(labels).map(([id,a])=>button(id,a,s.tab===id)).join('')+'</nav>')+
  (s.note?'<p class="notice92" role="status">'+(msg[s.note]||msg.stale)+'</p>':'')+content+(subtitle?'<p>'+subtitle+'</p>':'')+
  (blocked?'<p class="notice92">'+blocked+'</p>':order?button('order',t('Kup','Buy','Koop')+' · '+order.text+' · 🪙 '+order.price,true):'')+
  (s.quote?'':button('back','← '+t('Wróć','Back','Terug')));
 host.onclick=ev=>{
  const a=ev.target.closest('button')?.dataset.act92;if(!a||s.waiting)return;
  s.note=null;
  if(a==='back')return s.back();
  if(a==='manage')return openPlotsMenu();
  if(a.startsWith('visit'))return visit92(a.slice(5));
  if(a==='confirm'){
   const q=s.quote;s.waiting=true;s.picked=q.root;render92();
   if(s.online!==online.active)return;
   if(!online.active)return result92(solo92(q));
   if(!emitOnline({...q,type:'estate_buy',confirm:true}))result92('delay');
   else s.timer=setTimeout(()=>{if(s===shopping92&&s.waiting){result92('unknown');emitOnline({type:'plot_state_request'})}},12500);
   return
  }
  if(a==='cancel')s.quote=null;
  if(a==='order')s.quote={...order,balance:coins};
  if(a.startsWith('size'))s.count=+a.slice(4);
  if(a.startsWith('model'))s.model=+a.slice(5);
  if(a.startsWith('home')){s.root=a.slice(4);s.tab='house'}
  if(a.startsWith('pick'))s.picked=a.slice(4);
  if(a==='rotate')s.vertical=!s.vertical;
  if(labels[a])s.tab=a;
  render92();
  if(['order','cancel','mine','house','land'].includes(a)||a.startsWith('home'))panel.scrollTop=0
 }
}
