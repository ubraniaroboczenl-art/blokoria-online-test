'use strict';
(()=>{
 const el=id=>document.getElementById(id);
 const set=(id,v)=>{el(id).textContent=v??'—'};
 const url='https://blokoria-2-0-lab.onrender.com/?lang=pl&utm_source=facebook';
 let secret=location.hash.slice(1),latest,all=false,request;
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
  const row=all?latest.all:latest.week.at(-1);
  el('today').setAttribute('aria-pressed',!all);
  el('total').setAttribute('aria-pressed',all);
  for(const k of ['opens','plays','facebook','fbplays'])set(k,row[k]);
  set('ratio',row.opens&&row.plays<=row.opens?Math.round(row.plays/row.opens*100)+'%':'—');
  set('fbtitle','Facebook · '+(all?'łącznie':'dzisiaj'));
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
 el('today').onclick=()=>{all=false;period()};
 el('total').onclick=()=>{all=true;period()};
 el('copy').onclick=async()=>{
  try{
   await navigator.clipboard.writeText(url);
   set('copy','Skopiowano link do gry');
   setTimeout(()=>set('copy','Kopiuj link do reklamy'),2500);
  }catch{el('share').hidden=false;el('share').value=url;el('share').select()}
 };
 document.addEventListener('visibilitychange',refresh);
 setInterval(refresh,15000);
 refresh();
})();
