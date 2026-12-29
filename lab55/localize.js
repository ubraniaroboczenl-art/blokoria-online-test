// Look up source text only. Keep the game protocol, inputs, player names,
// identity keys and the Polish source for subsequent language switches intact.
const labels55=LABEL_DATA;
const original55=new WeakMap(),memo55=new Map(),parts55=new Map();
for(const key of Object.keys(labels55)){
 const initial=key[0];
 if(!parts55.has(initial))parts55.set(initial,[]);
 parts55.get(initial).push(key)
}
for(const bucket of parts55.values())bucket.sort((a,b)=>b.length-a.length);
function local55(s){
 if(locale55==='pl'||!s||typeof s!=='string')return s;
 if(memo55.has(s))return memo55.get(s);
 const col=locale55==='nl'?1:0;
 const source=s.replace(/[\u00a0\t\n ]+/g,' ');
 let result='',j=0;
 const isLetter=c=>!!c&&/\p{L}/u.test(c);
 while(j<source.length){
  const first=source[j];
  if(!isLetter(first)||isLetter(source[j-1])){result+=first;j++;continue}
  const phrase=parts55.get(first)?.find(k=>source.startsWith(k,j)&&!isLetter(source[j+k.length]));
  if(phrase){result+=labels55[phrase][col];j+=phrase.length}
  else {const x=j++;while(isLetter(source[j]))j++;result+=source.slice(x,j)}
 }
 if(memo55.size>700)memo55.clear();
 memo55.set(s,result);return result
}
function translatedNode55(node,attr){
 const el=attr?node:node.parentElement;
 if(!el||!el.isConnected||el.closest('script,style,[translate=no],code,textarea,#rescueSecret,#shownDeviceCode,#roomIdentity,.peerName,.radar-person span,#onlineIndicator'))return;
 const value=attr?node.getAttribute(attr):node.data;
 if(!value||!/[A-Za-ząćśłóńżęź]/i.test(value))return;
 const bag=original55.get(node)||{},key=attr||'text',prev=bag[key];
 if(prev&&prev.value===value&&prev.lang===locale55)return;
 const src=prev?.value===value?prev.src:value;
 const out=local55(src);
 bag[key]={src,value:out,lang:locale55};original55.set(node,bag);
 if(out!==value){if(attr)node.setAttribute(attr,out);else node.data=out}
}
const attrs55=['aria-label','placeholder','title','aria-valuetext','alt'];
function visit55(node){
 if(node.nodeType===3){translatedNode55(node);return}
 if(node.nodeType!==1||node.matches('script,style,[translate=no],textarea'))return;
 for(const k of attrs55)if(node.hasAttribute(k))translatedNode55(node,k);
 for(const child of node.childNodes)visit55(child)
}
const watch55=new MutationObserver(records=>{
 for(const change of records){
  if(change.type==='attributes')translatedNode55(change.target,change.attributeName);
  else if(change.type==='characterData')translatedNode55(change.target);
  else for(const n of change.addedNodes)if(n.isConnected)visit55(n)
 }
});
function switch55(lang){
 watch55.disconnect();memo55.clear();
 locale55=['pl','en','nl'].includes(lang)?lang:'pl';
 document.documentElement.lang=locale55;
 $('#mini91').setAttribute('aria-label',choose('Powiększ mapę','Expand map','Kaart vergroten'));
 document.title=choose('BLOKORIA · Odkrywcy Krain','BLOKORIA · Realm Explorers','BLOKORIA · Ontdekkingsreis');
 visit55(document.body);
 if(locale55!=='pl')watch55.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs55})
}
const confirm=s=>window.confirm(local55(s)),alert=s=>window.alert(local55(s));
const locationLang=new URLSearchParams(location.search).get('lang');
if(['pl','nl','en'].includes(locationLang)){try{localStorage.setItem('blokoria_language55',locationLang)}catch{}}
switch55(locationLang||pref('blokoria_language55','pl'));
