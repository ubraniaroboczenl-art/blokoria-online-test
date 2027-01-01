'use strict';
(()=>{
 const el=id=>document.getElementById(id);
 const set=(id,v)=>{el(id).textContent=v??'—'};
 const links={
  facebook:'https://blokoria-2-0-lab.onrender.com/?lang=pl&utm_source=facebook',
  youtube:'https://blokoriagames.com/youtube',tiktok:'https://blokoriagames.com/tiktok',
  instagram:'https://blokoria-2-0-lab.onrender.com/?lang=pl&utm_source=instagram'
 };
 const sources=[
  ['facebook','Facebook','#659fff'],['youtube','YouTube','#ff626b'],
  ['tiktok','TikTok','#58edee'],['instagram','Instagram','#f197dc'],
  ['other','Pozostałe','#c7d7e3'],['legacy','Bez podziału','#8597af'],['total','Razem']
 ];
 const labels={today:'dzisiaj',last7:'7 dni',last30:'30 dni',total:'od początku'};
 const pretty=d=>d.split('-').reverse().join('.');
 const ratio=({opens,plays})=>opens&&plays<=opens?Math.round(plays/opens*100)+'%':'—';
 let secret=location.hash.slice(1),latest,selected='today',request;
 if(secret)history.replaceState(null,'',location.pathname);
 const name='lab-owner';
 try{secret=secret||sessionStorage.getItem(name)}catch{}
 function logout(){
  secret='';latest=null;request?.abort();
  try{sessionStorage.removeItem(name)}catch{}
  el('dash').hidden=el('logout').hidden=true;
  el('gate').hidden=false;
  set('msg','');
 }
 function period(){
  const data=latest.periods[selected],today=latest.week.at(-1).day;
  for(const key of Object.keys(labels))el(key).setAttribute('aria-pressed',selected===key);
  set('opens',data.total.opens);
  set('plays',data.total.plays);
  set('ratio',ratio(data.total));
  const span={today:1,last7:7,last30:30}[selected];
  const from=span?new Date(Date.parse(today+'T12:00Z')-(span-1)*86400000).toISOString().slice(0,10):latest.since;
  const start=latest.since&&from<latest.since?latest.since:from;
  set('sourcesTitle','Źródła wejść · '+labels[selected]);
  set('dateRange',(start&&start!==today?pretty(start)+' – ':'')+pretty(today)+' · Amsterdam');
  el('sourceRows').replaceChildren();
  el('sourceTotal').replaceChildren();
  const legacy=data.legacy.opens||data.legacy.plays;
  for(const [key,label,color] of sources){
   if(key==='legacy'&&!legacy)continue;
   const tr=el(key==='total'?'sourceTotal':'sourceRows').insertRow();
   tr.dataset.source=key;
   const th=document.createElement('th');
   th.scope='row';th.textContent=label;
   if(color)th.style.setProperty('--source',color);
   tr.append(th);
   const item=data[key];
   const missing=key!=='facebook'&&key!=='legacy'&&key!=='total'&&!latest.sourcesSince;
   for(const v of [item.opens,item.plays,ratio(item)])tr.insertCell().textContent=missing?'—':v;
  }
  set('sourceNote',(latest.sourcesSince?'YouTube, TikTok, Instagram i pozostałe od '+pretty(latest.sourcesSince)+'.':'Czekamy na pierwszy pomiar nowych źródeł.')+
   (legacy?' „Bez podziału” to starsze wejścia bez rozpoznanego źródła.':''));
 }
 function show(data){
  latest=data;
  el('gate').hidden=true;
  el('dash').hidden=el('logout').hidden=false;
  set('updated',new Date(data.time).toLocaleTimeString('pl-PL',{timeZone:'Europe/Amsterdam'})+' · odświeżanie co 15 s');
  set('live',data.live.solo+data.live.online);
  for(const k of ['solo','online'])set(k,data.live[k]);
  for(const k of ['connected','rooms','profiles'])set(k,data[k]);
  period();
  const max=Math.max(1,...data.week.flatMap(r=>[r.opens,r.plays]));
  el('trend').replaceChildren(...data.week.map(row=>{
   const div=document.createElement('div');
   div.className='day';
   const before=!data.since||row.day<data.since;
   div.innerHTML='<span></span><div class="bars"><i></i><i></i></div><small></small>';
   div.firstChild.textContent=before?'—':row.opens+' / '+row.plays;
   div.lastChild.textContent=row.day.slice(5).split('-').reverse().join('.');
   div.querySelectorAll('i').forEach((bar,i)=>bar.style.height=(i?row.plays:row.opens)*100/max+'%');
   return div;
  }));
  set('since',data.since?'Pierwszy pomiar '+data.since.split('-').reverse().join('.')+' · Amsterdam':'Czekam na pierwsze wejście do gry.');
  set('msg',data.persistent?'':'Tryb lokalny. Liczniki znikną po restarcie serwera.');
 }
 async function refresh(){
  if(!secret||request||document.hidden)return;
  request=new AbortController();
  const timer=setTimeout(()=>request?.abort(),10000);
  try{
   const r=await fetch('/audience.json',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
     headers:{Authorization:'Bearer '+secret},signal:request.signal});
   if(r.status===401){logout();set('msg','Nieprawidłowy klucz. Skopiuj go w całości z pliku dostępu.');return}
   if(!r.ok)throw Error();
   const data=await r.json();
   if(!secret)return;
   try{sessionStorage.setItem(name,secret)}catch{}
   show(data);
  }catch{
   if(secret){
    set('msg','Brak aktualnych danych. Ponowię próbę za 15 sekund.');
    if(latest){set('updated','Ostatni odczyt · '+new Date(latest.time).toLocaleTimeString('pl-PL',{timeZone:'Europe/Amsterdam'}));for(const k of ['live','solo','online','rooms','connected'])set(k,'—')}
   }
  }finally{clearTimeout(timer);request=null}
 }
 el('gate').onsubmit=e=>{
  e.preventDefault();
  secret=el('key').value.trim().split('#').at(-1);el('key').value='';
  refresh();
 };
 el('refresh').onclick=refresh;
 el('logout').onclick=logout;
 for(const key of Object.keys(labels))el(key).onclick=()=>{selected=key;period()};
 el('platform').onchange=()=>{el('share').hidden=true;set('copied','')};
 el('copy').onclick=async()=>{
  const platform=el('platform').value,url=links[platform];
  try{
   await navigator.clipboard.writeText(url);
   if(platform===el('platform').value)set('copied','Skopiowano link · '+el('platform').selectedOptions[0].textContent);
  }catch{
   if(platform!==el('platform').value)return;
   set('copied','Skopiuj zaznaczony adres.');
   el('share').hidden=false;el('share').value=url;el('share').select();
  }
 };
 document.addEventListener('visibilitychange',refresh);
 setInterval(refresh,15000);
 refresh();
})();
