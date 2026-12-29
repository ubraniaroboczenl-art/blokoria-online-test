// The same isolated practice scene runs in the app and on the studio site.
function campPractice(host,lang,finish){
 const i=({pl:0,en:1,nl:2})[lang]??0;
 const t=s=>s.split('|')[i];
 const labels=[
 'Ruch|Move|Bewegen','Kamera|Look around|Kijken','Skok|Jump|Springen','Kop|Dig|Graven','Drewno|Wood|Hout','Buduj|Build|Bouwen','Obóz|Camp|Kamp','Gotowe!|Ready!|Klaar!'].map(t);
 const complete=t('W menu gry wybierz „Dom i krainy”, by zbudować swój dom w trybie solo.|Choose Home and realms from the game menu to build your solo home.|Kies Huis en werelden in het hoofdmenu om je eigen huis te bouwen.');
 const mobile=[
 'Przesuń lewy drążek do przodu i przytrzymaj.|Push the left stick up and hold it.|Duw de linker joystick omhoog en houd vast.',
 'Przesuń palcem w prawo po prawej stronie widoku.|Swipe right on the right half of the view.|Veeg op de rechterhelft naar rechts.',
 'Dotknij SKOK, żeby przeskoczyć przeszkodę.|Tap JUMP to clear the obstacle.|Tik op SPRING om over het blok te springen.',
 'Celownik jest na pniu. Dotknij KOP, żeby zebrać drewno.|The crosshair is on the trunk. Tap DIG to collect wood.|Het vizier staat op de stam. Tik op GRAAF om hout te verzamelen.',
 'Dotknij drewna na pasku materiałów.|Select wood on the materials bar.|Kies hout op de werkbalk.',
 'Dotknij BUDUJ, aby postawić blok przed sobą.|Tap BUILD to place a block in front of you.|Tik op BOUW om een blok voor je neer te zetten.',
 'Dotknij namiotu u góry, aby wrócić do obozu.|Tap the tent at the top to return to camp.|Tik bovenaan op de tent om terug te gaan naar het kamp.'
 ].map(t).concat(complete);
 const desktop=[
 'Naciśnij W, żeby ruszyć do przodu. W grze poruszasz się klawiszami W A S D.|Press W to move forward. Use W A S D to move in the game.|Druk op W om vooruit te lopen. In het spel beweeg je met W A S D.',
 'Przytrzymaj lewy przycisk myszy i przeciągnij widok w prawo.|Hold the left mouse button and drag the view to the right.|Houd de linkermuisknop ingedrukt en sleep naar rechts.',
 'Naciśnij spację, żeby przeskoczyć przeszkodę.|Press Space to jump over the obstacle.|Druk op de spatiebalk om over het blok te springen.',
 'Celownik jest na pniu. Kliknij lub przytrzymaj lewy przycisk myszy, by kopać.|The crosshair is on the trunk. Click or hold the left mouse button to mine.|Het vizier staat op de stam. Klik of houd de linkermuisknop ingedrukt om te graven.',
 'Naciśnij 1, aby wybrać drewno. W grze masz do wyboru klawisze 1–7.|Press 1 for wood. In the game, select materials with keys 1–7.|Druk op 1 voor hout. In het spel kies je materialen met 1–7.',
 'Kliknij prawym przyciskiem myszy lub naciśnij E, aby postawić blok.|Right-click or press E to place a block.|Klik met rechts of druk op E om een blok te plaatsen.',
 'Naciśnij R, by wrócić do obozu.|Press R to return to camp.|Druk op R om terug te gaan naar het kamp.'
 ].map(t).concat(complete);
 let pc=!matchMedia('(pointer:coarse)').matches;
 const root=host.shadowRoot||host.attachShadow({mode:'open'});
 root.innerHTML=`<style>
 :host{display:block;width:100%;margin:auto;max-width:740px;container-type:inline-size;font:700 16px/1.35 system-ui;color:#f4feff;text-align:left}
 *{box-sizing:border-box}
 .device{display:flex;padding:4px;gap:4px;border-radius:16px;background:#102840}
 .device button{flex:1;background:none;border:0;font-size:15px}
 .device button[aria-pressed=true]{color:#102840;background:#82f3d9}
 details{font-size:15px;line-height:1.55;padding:10px 12px;border-radius:12px;background:#102840}
 summary{cursor:pointer;color:#ffdd77}details p{margin:8px 0}
 .sky{position:relative;overflow:hidden;border:2px solid #649cb4;background:#72caec;border-radius:20px;isolation:isolate}
 canvas{width:100%;height:clamp(236px,38vh,358px);display:block;touch-action:none;cursor:grab}
 button{color:inherit;font:inherit;background:#15334c;border:1px solid #9dbdd4;min-height:44px;padding:8px 11px;cursor:pointer;border-radius:13px;touch-action:manipulation}
 button:focus-visible,canvas:focus-visible{outline:3px solid white;outline-offset:-4px}
 .sky button{position:absolute;font-size:12px;padding:4px 6px;min-width:44px;box-shadow:0 3px 4px #06244266}
 .sky b{display:block;font-size:19px}
 [data-n="6"]{top:10px;left:10px}
 [data-n="0"]{left:10px;bottom:12px;width:78px;height:78px;border:2px solid #eefaffaa;border-radius:50%;background:#102f4c9e;touch-action:none}
 .knob{display:block;margin:auto;width:32px;height:32px;border-radius:50%;background:linear-gradient(#fff,#bce0fa);box-shadow:0 3px 5px #06182688}
 [data-n="2"]{right:12px;bottom:78px}
 [data-n="3"]{right:81px;bottom:12px}
 [data-n="4"]{left:106px;bottom:12px}
 [data-n="5"]{right:12px;bottom:12px}
 .sky button.active,.sky .zone.active{color:#102a40;background:#ffdd65;box-shadow:0 0 0 3px #fff,0 0 0 6px #cc8e20,0 3px 22px #291b0da6}
 .sky [data-n="0"].active{background:#21516a}
 .zone{display:none;pointer-events:none;position:absolute;right:13px;top:15px;padding:7px 12px;border-radius:20px;font-size:14px}
 .zone.active{display:block}
 .info{display:flex;align-items:center;justify-content:space-between;margin:9px 0 6px;gap:14px;font-size:18px;color:#ffdd77}
 progress{accent-color:#5bf0cf;width:44%;height:12px}
 .hint{font-size:16px;min-height:2.75em;margin:0 0 15px}
 .foot{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;margin:12px 0}
 .foot button{font-size:14px}.next{background:#ffcf53;color:#091c33}
 @media(max-width:390px){.sky button{font-size:11px;padding:4px}[data-n="0"]{width:62px;height:62px}[data-n="4"]{left:86px}[data-n="3"]{right:74px}}
 @container(max-width:325px){.sky button{font-size:11px;padding:4px}[data-n="0"]{width:58px;height:58px;left:8px}[data-n="4"]{left:76px}[data-n="3"]{right:72px}}
 @container(max-width:250px){[data-n="4"]{left:10px;bottom:86px}}
 @media(max-height:500px) and (orientation:landscape){canvas{height:180px}.info{margin:2px 0}.hint{min-height:0;margin:3px 0 7px}.foot{margin:7px 0}}
 </style>
 <div class="device" role="group" aria-label="${t('Sterowanie|Controls|Besturing')}"><button data-device="phone">${t('Telefon|Phone|Telefoon')}</button><button data-device="pc">${t('Komputer|Computer|Computer')}</button></div>
 <div aria-live="polite"><div class="info"><span></span><progress max="7" value="0" aria-label="${t('Postęp|Progress|Voortgang')}"></progress></div><div class="hint"></div></div>
 <div class="sky"><canvas width="720" height="420" tabindex="0" aria-label="${labels[1]}"></canvas>
 <button data-n="0" aria-label="${labels[0]}"><span class="knob"></span></button>
 <span data-n="1" class="zone">${labels[1]} ⋯</span>
 <button data-n="2"><b>⤒</b>${t('SKOK|JUMP|SPRING')}</button>
 <button data-n="3"><b>⛏</b>${t('KOP|DIG|GRAAF')}</button>
 <button data-n="4" aria-label="${labels[4]}"><b>🪵</b> × <span>0</span></button>
 <button data-n="5"><b>🧱</b>${t('BUDUJ|BUILD|BOUW')}</button>
 <button data-n="6"><b>⛺</b>${labels[6]}</button></div>
 <div class="foot"><button class="again">${t('Od początku|Restart|Opnieuw')}</button><button class="next"></button></div>
 <details><summary>${t('Ściąga ze sterowania|Controls at a glance|Alle knoppen')}</summary>
 <p>${t('Telefon · lewy drążek do ruchu, prawy kciuk do rozglądania. Przytrzymaj KOP, żeby kopać podczas ruchu. KOP zmienia się w przycisk akcji przy drzwiach i skrzyniach.|Phone · move with the left stick and look with your right thumb. Hold DIG to keep mining while moving. DIG becomes an action button at doors and chests.|Telefoon · beweeg met de linker joystick en kijk met je rechterduim. Houd GRAAF ingedrukt om tijdens het lopen te graven. Bij deuren en kisten verandert GRAAF in een actieknop.')}</p>
 <p>${t('WASD · ruch, lewy Shift · bieg, spacja · skok. Przeciągnij lewym przyciskiem myszy, by się rozejrzeć.|WASD · move, left Shift · run, Space · jump. Hold the left mouse button and drag to look around.|WASD · lopen, linker Shift · rennen, spatie · springen. Sleep met de linkermuisknop om rond te kijken.')}</p>
 <p>${t('F lub lewy klik · kop, atakuj, otwieraj. E lub prawy klik · buduj. 1–7 · wybór materiału.|F or left-click · dig, attack, open. E or right-click · build. 1–7 · materials.|F of linkermuisknop · graaf, val aan, open. E of rechtermuisknop · bouw. 1–7 · materialen.')}</p>
 <p>${t('R · obóz, M · mapa, H · dom i krainy (solo), P · przygody, Esc · menu.|R · camp, M · map, H · home and realms (solo), P · adventures, Esc · menu.|R · kamp, M · kaart, H · huis en werelden (solo), P · avonturen, Esc · menu.')}</p></details>`;
 const $=s=>root.querySelector(s),cv=$('canvas'),ctx=cv.getContext('2d');
 let step=0,x=0,z=0,yaw=-.48,lift=0,frame=0,stick=null,look=null,dx=0,dz=0;
 function draw(){
  const w=cv.width,h=cv.height,k=Math.min(w*.82,h*.92),cx=w/2,cy=h*.50;
  const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#2c81ce');g.addColorStop(.55,'#fff3b1');g.addColorStop(.56,'#9bce64');g.addColorStop(1,'#34744f');
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  function point(a,b,c){
   const X=a-x,Z=c-z,dist=Math.cos(yaw)*Z+Math.sin(yaw)*X;
   if(dist<.18)return null;
   return [cx+k*(Math.cos(yaw)*X-Math.sin(yaw)*Z)/dist,cy+k*((1.5+lift-b)/dist-.20)];
  }
  function face(color,...p){if(p.includes(null))return;ctx.fillStyle=color;ctx.beginPath();for(let xy of p)ctx.lineTo(...xy);ctx.closePath();ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=1;ctx.stroke()}
  function cube(a,b,c,s,h,colors){
   const corners=y=>[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>point(a+s*u,y,c+s*v));
   let l=corners(b),r=corners(b+h);
   if(x<a)face(colors[1],l[0],l[3],r[3],r[0]);
   if(x>a+s)face(colors[1],l[1],l[2],r[2],r[1]);
   if(z<c)face(colors[0],l[0],l[1],r[1],r[0]);
   if(b+h<1.5+lift)face(colors[2],...r);
  }
  const wood=['#ad6232','#70412b','#ffca73'];
  for(let j=25;j>-1;j--)for(let a=-19;a<=18;a++){
   let d=Math.abs(a),floor=d<2?(j%2?'#e1ac59':'#edbc69'):(a+j)%2?'#66ac50':'#7abc56';
   cube(a,0,j,1,0,[floor,floor,floor]);
   if(j===21)cube(a,0,j,1,2+Math.cos(a*4)*1.8,['#397588','#325972','#458494']);
   if(d>2&&d<13&&(j*7+d*11)%23===2){
    cube(a,0,j,.5,2.4,wood);
    for(let n=0;n<3;n++)cube(a-.75+n*.25,1.55+n*.77,j-.75+n*.25,2-n*.5,.85,['#21836b','#146356','#9de274']);
   }
   if(a===0&&j===6&&step<4)cube(-.55,0,6,1.1,1.5,wood);
   if(a===0&&j===4&&step<3)cube(-.5,0,4,1,.42,['#758ca3','#465b75','#acbed5']);
   if(a===0&&j===5&&step===6)cube(-.5,0,5,1,1,wood);
   if(a===0&&j===9){for(let n=0;n<5;n++)cube(-1.5+n*.26,n*.5,9,3-n*.52,.5,['#f0a435','#b4663f','#ffd749']);cube(-.43,0,8.96,.86,1.46,['#194052','#173445','#2d5760'])}
  }
  ctx.beginPath();ctx.moveTo(cx-10,cy);ctx.lineTo(cx+10,cy);ctx.moveTo(cx,cy-10);ctx.lineTo(cx,cy+10);
  for(const [color,n] of [['#12354d',5],['white',2]]){ctx.strokeStyle=color;ctx.lineWidth=n;ctx.stroke()}
 }
 function show(n){
  step=n;$('.info span').textContent=(n<7?(n+1)+' / 7  ·  ':'✓ ')+labels[n];
  $('progress').value=n;$('.hint').textContent=(pc?desktop:mobile)[n];
  $('.next').textContent=n===7?finish.label:t('Pomiń krok|Skip step|Sla stap over');
  root.querySelectorAll('[data-n]').forEach(b=>b.classList.toggle('active',Number(b.dataset.n)===n));
  $('[data-n="4"] span').textContent=n===4||n===5?'1':'0';
  if(n===0||n===7){x=z=0;yaw=n===0?-.48:0}
  if(n===1){z=1.35;x=0;yaw=-.48}
  if(n>=2&&n<=6)yaw=0;
  if(n>=3&&n<7)z=2.65;
  draw()
 }
 function still(){cancelAnimationFrame(frame);frame=0;stick=look=null;dx=dz=lift=0;$('.knob').style.transform='none'}
 function act(n){
  if(n!==step)return;
  still();
  if(n!==2||matchMedia('(prefers-reduced-motion: reduce)').matches){show(n+1);return}
  const began=performance.now();
  function hop(t){if(!host.isConnected)return;let u=Math.min(1,Math.max(0,(t-began)/460));lift=Math.sin(Math.PI*u)*.94;z=1.35+1.3*u;draw();if(u<1)frame=requestAnimationFrame(hop);else{lift=0;show(3)}}
  frame=requestAnimationFrame(hop)
 }
 function move(){
  if(!host.isConnected||stick===null)return;
  x=Math.max(-.8,Math.min(.8,x+dx*.045));z=Math.max(0,z+dz*.06);draw();
  if(z>=1.35){act(0);return}
  frame=requestAnimationFrame(move)
 }
 const joy=$('[data-n="0"]');
 function steer(e){let r=joy.getBoundingClientRect(),a=e.clientX-r.left-r.width/2,b=e.clientY-r.top-r.height/2,d=Math.max(18,Math.hypot(a,b));dx=a/d;dz=-b/d;$('.knob').style.transform='translate('+dx*17+'px,'+(-dz)*17+'px)'}
 joy.onpointerdown=e=>{if(step||stick!==null)return;stick=e.pointerId;joy.setPointerCapture(stick);steer(e);move()};
 joy.onpointermove=e=>{if(e.pointerId===stick)steer(e)};
 joy.onlostpointercapture=joy.onpointerup=joy.onpointercancel=e=>{if(e.pointerId===stick)still()};
 function device(computer){
  pc=computer;
  root.querySelectorAll('[data-device]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.device==='pc')===pc)));
  $('.hint').textContent=(pc?desktop:mobile)[step];
 }
 root.querySelectorAll('[data-device]').forEach(b=>b.onclick=()=>{device(b.dataset.device==='pc');cv.focus({preventScroll:true})});
 device(pc);
 cv.onclick=e=>{if(step===3&&e.button===0)act(3)};
 cv.oncontextmenu=e=>{e.preventDefault();if(step===5)act(5)};
 cv.onpointerdown=e=>{if(step!==1||look!==null)return;look=e.pointerId;cv.setPointerCapture(look);dx=e.clientX};
 cv.onpointermove=e=>{if(step!==1||look!==e.pointerId)return;yaw=Math.max(-.82,yaw+(e.clientX-dx)*.008);dx=e.clientX;draw();if(yaw>=-.035)act(1)};
 cv.onlostpointercapture=cv.onpointercancel=cv.onpointerup=()=>look=null;
 root.querySelectorAll('button[data-n]').forEach(b=>b.onclick=e=>{if(b!==joy||!e.detail)act(+b.dataset.n)});
 const handleKeys=e=>{if(e.code==='Escape'||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;let n=['KeyW','ArrowRight','Space','KeyF','Digit1','KeyE','KeyR'].indexOf(e.code);if(n===step){e.preventDefault();act(n)}e.stopPropagation()};
 root.addEventListener('keydown',handleKeys);
 $('.next').onclick=()=>step===7?finish.go():act(step);
 $('.again').onclick=()=>{still();show(0)};
 const resize=()=>{if(!host.isConnected)return;cv.width=Math.max(1,Math.round(cv.clientWidth*1.5));cv.height=Math.max(1,Math.round(cv.clientHeight*1.5));draw()};
 const observer=new ResizeObserver(resize);observer.observe(cv);show(0);
 return ()=>{still();observer.disconnect();root.removeEventListener('keydown',handleKeys)}
}
