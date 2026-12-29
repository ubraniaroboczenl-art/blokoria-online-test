const text89=items=>choose(...items);
const wardrobeTitle89=()=>choose('Garderoba','Wardrobe','Garderobe');
let fitting89=null,waiting89=false;
function door89(){
 return online.active?'<button translate="no" class="secondary" id="dress89">👕 '+wardrobeTitle89()+'</button>':'';
}
// Rasterize the same boxes as the world, with depth testing even for
// intersecting hair, sleeves and equipment. Only redraw when an option changes.
function mirror89(canvas,look,angle){
 const ctx=canvas.getContext('2d'),size=canvas.width;
 const image=ctx.createImageData(size,size),depth=new Float32Array(size*size).fill(-Infinity);
 const c=Math.cos(angle),s=Math.sin(angle),k=size*.52;
 function box(x,y,z,w,h,d,color){
  const vertices=FACES.map(face=>face.c.map(([i,j,l])=>{
   const a=x+(i-.5)*w,b=z+(l-.5)*d;
   const across=a*c-b*s,front=-a*s-b*c,up=y+j*h-.83;
   return [size/2+across*k,size*.51+(-up*.985+front*.17)*k,front*.985+up*.17];
  }));
  for(let f=0;f<6;f++){
   const [dx,dy,dz]=FACES[f].d;
   if(-dx*s*.985+dy*.17-dz*c*.985<=0)continue;
   const shade=dy?1.12:dz<0?1:dx<0?.77:.85;
   const rgb=color.map(v=>Math.round(v*shade*255));
   const [a,b,,e]=vertices[f],u=b[0]-a[0],v=b[1]-a[1],r=e[0]-a[0],t=e[1]-a[1],det=u*t-v*r;
   if(Math.abs(det)<.001)continue;
   const xs=vertices[f].map(p=>p[0]),ys=vertices[f].map(p=>p[1]);
   const right=Math.min(size,Math.ceil(Math.max(...xs))),bottom=Math.min(size,Math.ceil(Math.max(...ys)));
   for(let j=Math.max(0,Math.floor(Math.min(...ys)));j<bottom;j++){
    for(let i=Math.max(0,Math.floor(Math.min(...xs)));i<right;i++){
     const px=i+.5-a[0],py=j+.5-a[1],m=(px*t-py*r)/det,n=(py*u-px*v)/det;
     if(m<0||m>1||n<0||n>1)continue;
     const at=j*size+i,q=a[2]+m*(b[2]-a[2])+n*(e[2]-a[2]);
     if(q<depth[at])continue;
     depth[at]=q;
     const off=at*4;
     image.data[off]=rgb[0];image.data[off+1]=rgb[1];image.data[off+2]=rgb[2];image.data[off+3]=255;
    }
   }
  }
 }
 avatar89(box,look,ownProfile()||{});
 ctx.putImageData(image,0,0);
}
function openWardrobe89(back){
 if(!online.active)return;
 fitting89={back,tab:0,turn:0,note:'',look:null,quote:null};
 open('<section id="closet89" translate="no"></section>');
 renderWardrobe89();
 if(!online.wardrobe)emitOnline({type:'adv_progress_request'});
}
function wardrobeResult89(error){
 waiting89=false;
 const t=choose;
 const note=(!error?t('Wygląd zapisany','Look saved','Opgeslagen'):
  error==='funds'?t('Za mało monet','Not enough coins','Niet genoeg munten'):
  error==='delay'?t('Zapis opóźniony. Spróbuj za chwilę.','Saves delayed. Try again soon.','Opslaan vertraagd. Probeer het straks.'):
  t('Profil się zmienił. Sprawdź wybór.','Profile changed. Review your look.','Profiel gewijzigd. Controleer je keuze.'));
 if(!$('#closet89')||overlay.hidden||!fitting89){toast(note);return}
 Object.assign(fitting89,{note,quote:null,look:null});
 renderWardrobe89();
}
function renderWardrobe89(){
 const root=$('#closet89'),state=fitting89,w=online.wardrobe,t=choose;
 if(!root||overlay.hidden||!state||!online.active)return;
 const back=t('Wróć','Back','Terug');
 const header='<header><button id="leave89" aria-label="'+back+'">‹</button><strong>'+wardrobeTitle89()+'</strong><b>🪙 '+coins+'</b></header>';
 if(!online.sharedProgress||!w){
  root.innerHTML=header+'<p>'+(online.sharedProgress?t('Wczytuję profil…','Loading…','Laden…'):t('Włącz zapis postaci online.','Enable online character saves.','Schakel online opslaan in.'))+'</p>';
  $('#leave89').onclick=state.back;return;
 }
 if(!state.look||state.revision!==w.revision){
  state.look={...w.look};state.revision=w.revision;state.quote=null;
 }
 if(state.quote&&state.quote.balance!==coins){
  state.quote=null;state.note=t('Saldo się zmieniło. Sprawdź cenę.','Balance changed. Check price.','Saldo gewijzigd. Controleer de prijs.');
 }
 const a=state.look,cat=catalog89,suit=cat.suits[a.suit],price=w.owned.includes(a.suit)?0:suit.price;
 const changed=Object.keys(a).some(key=>a[key]!==w.look[key]);
 const disabled=waiting89||!changed||price>coins;
 const name=text89(suit.name),free=t('Gratis','Free','Gratis'),owned=t('Masz','Owned','In bezit');
 const tabs=[t('Stroje','Outfits','Kleding'),t('Włosy','Hair','Haar'),t('Postać','Body','Personage')];
 const options=(field,items,make)=>'<div class="choices89 '+field+'">'+items.map((item,i)=>
  '<button data-field="'+field+'" data-value="'+i+'" aria-pressed="'+(a[field]===i)+'">'+make(item,i)+'</button>').join('')+'</div>';
 const swatch=item=>'<i style="background:#'+item[0]+'"></i>'+text89(item.slice(1));
 const selected=state.quote;
 const buy=t('Kup i załóż','Buy & wear','Koop en draag'),apply=t('Zapisz wygląd','Save look','Opslaan');
 const label=waiting89?t('Zapisuję…','Saving…','Opslaan…'):!changed?t('✓ Założono','✓ Equipped','✓ Aan'):price>coins?
  t('Brakuje','Need','Nog nodig')+' '+(price-coins)+' 🪙':price?buy+' · '+price+' 🪙':apply;
 let controls='';
 if(selected){
  controls='<div class="review89"><strong>'+t('Kupić strój','Buy outfit','Koop outfit')+' „'+name+'”?</strong><p>'+
   t('Jednorazowy zakup za monety z gry.','One-time purchase with game coins.','Eenmalig met spelmunten.')+'</p><b>🪙 '+coins+' − '+price+' = '+(coins-price)+'</b></div>';
 }else{
  controls='<nav>'+tabs.map((name,i)=>'<button data-tab="'+i+'" aria-pressed="'+(i===state.tab)+'">'+name+'</button>').join('')+'</nav>';
  if(state.tab===0)controls+=options('suit',cat.suits,(item,i)=>
   '<i style="--cloth:#'+item.colors[0]+';--trim:#'+item.colors[1]+'"></i><span>'+text89(item.name)+'</span><small>'+
   (!item.price?free:w.owned.includes(i)?owned:item.price+' 🪙')+'</small>');
  if(state.tab===1)controls+=options('cut',cat.cuts,text89)+
   (a.cut===5?'':'<h3>'+t('Kolor włosów','Hair colour','Haarkleur')+'</h3>'+options('hair',cat.hair,swatch));
  if(state.tab===2)controls+=options('body',cat.bodies,text89)+'<h3>'+t('Odcień skóry','Skin tone','Huidskleur')+'</h3>'+options('tone',cat.tones,swatch);
 }
 const content=header+'<div class="mirror89"><button data-turn="-1" aria-label="'+t('Obróć w lewo','Turn left','Draai links')+'">↶</button>'+
 '<canvas width="320" height="320" aria-label="'+name+'"></canvas><button data-turn="1" aria-label="'+t('Obróć w prawo','Turn right','Draai rechts')+'">↷</button>'+
 '<strong>'+name+'</strong></div><div class="pick89">'+controls+'</div>'+
 '<footer><small role="status">'+(state.note||t('Wygląd online · bez zmian statystyk','Online look · no stat changes','Online · geen effect op kracht'))+'</small>'+
 (selected?'<button id="cancel89">'+t('Anuluj','Cancel','Annuleren')+'</button>':'')+
 '<button id="wear89" '+(disabled?'disabled':'')+'>'+(selected?t('Potwierdź zakup','Confirm purchase','Bevestig aankoop'):label)+'</button></footer>';
 if(root.last89===content&&root.turn89===state.turn)return;
 const scroll=panel.scrollTop;
 root.last89=content;root.turn89=state.turn;
 root.innerHTML=content;
 panel.scrollTop=scroll;
 const draw=()=>mirror89(root.querySelector('canvas'),a,.32+state.turn*Math.PI/4);
 draw();
 root.onclick=e=>{
  const b=e.target.closest('button');
  if(!b||b.disabled)return;
  if(b.id==='leave89')return state.back();
  if(waiting89)return;
  const d=b.dataset;
  if(d.turn){state.turn+=Number(d.turn);root.turn89=state.turn;draw();return}
  state.note='';
  if(d.tab!==undefined)state.tab=Number(d.tab);
  if(d.field)a[d.field]=Number(d.value);
  if(b.id==='cancel89')state.quote=null;
  if(b.id==='wear89'){
   if(price&&!selected)state.quote={balance:coins};
   else{
    waiting89=emitOnline({type:'wardrobe_change',look:a,revision:w.revision,price,buy:!!selected,balance:coins});
    if(!waiting89)state.note=t('Sprawdź połączenie','Check connection','Controleer de verbinding');
    state.quote=null;
   }
  }
  renderWardrobe89();
 };
}
