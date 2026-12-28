const prefKey67='blokoria_controls_67';
const prefs67={speed:100,invert:false,steady:true};
try{
 const p=JSON.parse(localStorage.getItem(prefKey67));
 if(p&&Number.isInteger(p.speed)&&p.speed>=40&&p.speed<=180)Object.assign(prefs67,{speed:p.speed,invert:p.invert===true,steady:p.steady!==false})
}catch{}
function controls67(){
 open(`<section id="camera67" translate="no"><h2>${choose('Sterowanie','Controls','Besturing')}</h2>
 <label for="speed67">${choose('Czułość kamery','Camera sensitivity','Cameragevoeligheid')} · <output>${prefs67.speed}%</output></label>
 <input id="speed67" type="range" min="40" max="180" step="10" value="${prefs67.speed}">
 <label><input id="invert67" type="checkbox" ${prefs67.invert?'checked':''}> ${choose('Odwróć ruch w pionie','Invert vertical look','Verticaal kijken omkeren')}</label>
 <label><input id="steady67" type="checkbox" ${prefs67.steady?'checked':''}> ${choose('Ignoruj drobne ruchy joysticka','Ignore small joystick movements','Kleine joystickbewegingen negeren')}</label>
 <p>${choose('Telefon · Lewy joystick służy do chodzenia. Przeciągnij po prawej stronie, żeby się rozejrzeć.','Phone · Walk with the left stick. Drag on the right to look around.','Telefoon · Loop met de linker joystick. Veeg rechts om rond te kijken.')}</p>
 <p>${choose('Komputer · WASD lub ↑ ↓ chodzenie, ← → obrót, PgUp / PgDn widok w pionie, kółko myszy zmienia materiał. F akcja, E budowanie, H dom i krainy, J misje solo, V wioska, L Szlak Latarni.', 'Computer · WASD or ↑ ↓ to walk, ← → to turn, PgUp / PgDn to look up or down. Scroll to change material. F action, E build, H home and realms, J solo missions, V village, L Lantern Trail.', 'Computer · WASD of ↑ ↓ om te lopen, ← → om te draaien, PgUp / PgDn om omhoog of omlaag te kijken. Scroll om materiaal te wisselen. F actie, E bouwen, H huis en werelden, J solomissies, V dorp, L Lantaarnroute.')}</p>
 <button class="primary" id="apply67">${choose('Zapisz','Save','Opslaan')}</button>
 <button class="secondary" id="reset67">${choose('Domyślne','Defaults','Standaard')}</button></section>`);
 const slider=$('#speed67'),invert=$('#invert67'),steady=$('#steady67');
 slider.oninput=()=>$('#camera67 output').textContent=slider.value+'%';
 $('#reset67').onclick=()=>{slider.value=100;slider.oninput();invert.checked=false;steady.checked=true};
 $('#apply67').onclick=()=>{
  Object.assign(prefs67,{speed:+slider.value,invert:invert.checked,steady:steady.checked});
  menu(!hadSave);
  try{localStorage.setItem(prefKey67,JSON.stringify(prefs67))}catch{toast(choose('Ustawienia tylko na tę sesję','Settings for this session only','Alleen voor deze sessie'))}
 }
}
function rotate67(dt){
 const turn=Number(!!pressed.ArrowRight)-Number(!!pressed.ArrowLeft),tilt=Number(!!pressed.PageUp)-Number(!!pressed.PageDown);
 if(turn)player.yaw=Math.atan2(Math.sin(player.yaw+turn*dt*.019*prefs67.speed),Math.cos(player.yaw+turn*dt*.019*prefs67.speed));
 if(tilt)player.pitch=clamp(player.pitch+tilt*dt*.013*prefs67.speed*(prefs67.invert?-1:1),-1.34,1.34)
}
let wheelAt67=-Infinity;
window.addEventListener('wheel',e=>{
 if(!running||!overlay.hidden||e.ctrlKey||!e.deltaY||document.hidden||checking||!hotKeys.length)return;
 e.preventDefault();
 const now=performance.now();if(now-wheelAt67<100)return;
 wheelAt67=now;selected=hotKeys[(hotKeys.indexOf(selected)+Math.sign(e.deltaY)+hotKeys.length)%hotKeys.length];updateUI()
},{passive:false})
