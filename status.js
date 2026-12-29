'use strict';
const byId=id=>document.getElementById(id);
const clock=t=>new Date(t).toLocaleTimeString('pl-PL');
const text=(id,value)=>{byId(id).textContent=value};
function row(id,label,tone){
 text(id,label);
 byId(id).dataset.tone=tone;
}
const summaries={
 ok:['good','Gra działa','Serwer i baza odpowiadają. Brak sygnału o opóźnieniu zapisu.'],
 warning:['wait','Sprawdzamy zapis','Serwer ponowi kontrolę. Jeśli grasz, poczekaj z wyjściem z pokoju.'],
 incident:['bad','Problem z zapisem','Problem powtórzył się. Jeśli grasz, pozostań w pokoju i zaczekaj na wznowienie zapisu.'],
 checking:['wait','Trwa kontrola','Serwer sprawdza połączenie z bazą.'],
 stopping:['wait','Przerwa techniczna','Serwer kończy pracę. Sprawdź ponownie za chwilę.'],
 stale:['wait','Brak nowego pomiaru','Ostatni wynik jest nieaktualny. Odśwież stronę za chwilę.'],
 unconfigured:['wait','Brak kontroli bazy','Ten serwer nie korzysta z monitoringu PostgreSQL.'],
 unknown:['wait','Brak aktualnych danych','Sprawdź połączenie z internetem i odśwież stronę. Serwer może się uruchamiać.']
};
function show(d){
 const [tone,title,note]=summaries[d?.status]||summaries.unknown;
 document.body.dataset.tone=tone;
 text('summary',title);text('info',note);
 row('server',d?'Odpowiada':'Brak danych',d?'good':'wait');
 if(d?.database==='ok')row('database','Dostępna','good');
 else if(d?.database==='unavailable')row('database','Błąd kontroli',tone);
 else row('database',d?.database==='checking'?'Sprawdzam':'Brak danych','wait');
 if(d?.saves==='clear')row('saves','Bez opóźnień','good');
 else if(d?.saves==='delayed')row('saves','Opóźniony',tone);
 else row('saves','Brak danych','wait');
 const history=d?.history||[];
 const passed=history.filter(h=>h.ok).length;
 text('counts',history.length?'Udane próby · '+passed+' z '+history.length:'Brak pomiarów');
 const bars=Array.from({length:24},(_,i)=>{
  const item=document.createElement('i'), h=history[i+history.length-24];
  if(h){item.className=h.ok?'pass':'fail';item.title=clock(h.at)+(h.ok?' · OK':' · Błąd')}
  return item;
 });
 byId('track').replaceChildren(...bars);
 text('first',history.length>1?clock(history[0].at):'');
 text('last',history.length?'Ostatnia próba · '+clock(history.at(-1).at):'');
 const e=d?.incident;
 const date=t=>new Date(t).toLocaleString('pl-PL');
 text('event',e?(e.end?'Ostatni problem ustąpił '+date(e.end):'Problem od '+date(e.start)):'');
 text('checked',(d?'Odczyt stanu · ':'Próba odczytu · ')+clock(Date.now()));
}
let pending=false;
async function refresh(){
 if(pending)return;
 pending=byId('refresh').disabled=true;
 try{
  const response=await fetch('/status.json',{cache:'no-store',signal:AbortSignal.timeout(10000),redirect:'error'});
  const data=await response.json();
  if(!Object.hasOwn(summaries,data.status)||data.status==='unknown'||!Array.isArray(data.history)||
     data.ok!==(data.status==='ok')||response.status!==(data.ok?200:503))throw Error();
  show(data);
 }catch{show(null)}
 finally{pending=byId('refresh').disabled=false}
}
byId('refresh').onclick=refresh;
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
window.addEventListener('offline',()=>show(null));
window.addEventListener('online',refresh);
setInterval(()=>{if(!document.hidden)refresh()},30000);
refresh();
