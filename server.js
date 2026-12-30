'use strict';
// BLOKORIA Online 2.0 LAB — prototyp, maksymalnie 4 osoby w prywatnym pokoju.
// New rooms start with server terrain. Saved rooms retain their own blocks.
const bridge80=require('./bridge80');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');
const battleReceipt = require('./battle-receipt.js');
const adventure = require('./adventure.js');
const healing=require('./camp-healing.js');
const recovery=require('./recovery');
const removal=require('./erase-profile');
const economy=require('./online-economy.js');
const mission=require('./team-mission.js');
const {campSurfaces}=require('./first-trip');
const heart=require('./heart');
const expedition=require('./expedition');
const limits=require('./reward-limits.js');
const energy=require('./expedition-energy.js');
const wardrobe=require('./wardrobe');
const equipment=require('./equipment.js');
const combat=require('./combat-geometry.js');
const movement=require('./movement');
const stream=require('./room-stream');
const protection=require('./block-protection.js');
const plots=require('./plot-claims.js');
const {createRoomStore,sanitizeProfile,guestKey,validToken} = require('./room-storage.js');
const {createPostgresRoomStore} = require('./postgres-room-storage.js');

const PORT = Number(process.env.PORT || 10000);
const HOST = '0.0.0.0';
const ROOMS = new Map();
const roomStore=process.env.BLOKORIA_DATABASE_URL?createPostgresRoomStore(undefined,saveStatus):createRoomStore();
const safety=roomStore.safety;
const monitor=require('./service-monitor').createMonitor(roomStore);
const capacity=require('./capacity-monitor').createCapacityMonitor(roomStore);
function saveStatus(delayed){
 monitor.saveChange(delayed);
 if(stopping)return;
 for(const ws of wss.clients)if(ws.room)send(ws,{type:'save_status',delayed});
 if(!delayed)console.log('[room-storage] saving resumed');
}
const loadingRooms=new Map();
const activeRoomCount=()=>[...ROOMS.values()].filter(room=>room.members.size>0).length;
const {N,Y,index,createWorld}=require('./world-generator.js');
const LIMIT = 4;
const MIME = { '.html':'text/html; charset=utf-8', '.js':'application/javascript; charset=utf-8', '.png':'image/png', '.webmanifest':'application/manifest+json', '.md':'text/plain; charset=utf-8' };
const staticRoot = path.resolve(__dirname);
const allowed = new Set(['/statystyki.html','/statystyki.js','/','/status.html','/status.js','/index.html','/prywatnosc.html','/usun-postac.html','/usun-postac.js','/combat-geometry.js','/sound-bank.js','/manifest.webmanifest','/service-worker.js','/icons/icon-192.png','/icons/icon-512.png','/icons/maskable-512.png','/icons/apple-touch-icon.png','/play-lab/feature-1024x500.png']);
const audience=require('./audience').createAudience(roomStore.audience,()=>{
 const profiles=new Set();
 for(const room of ROOMS.values())for(const ws of room.members)if(ws.readyState===WebSocket.OPEN)profiles.add(ws.guestKey||ws);
 return {connected:profiles.size,rooms:activeRoomCount()};
});
const server = http.createServer((req,res)=>{
 const pathname = new URL(req.url,'http://127.0.0.1').pathname;
 if(pathname==='/audience.json'||pathname==='/pulse')return audience.handle(req,res,pathname);
 if(pathname==='/health'){
  const commit=process.env.RENDER_GIT_COMMIT;
  const build=/^[0-9a-f]{40}$/.test(commit||'')?commit.slice(0,12):'lab-48';
  res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
  return res.end(JSON.stringify({ok:true,activeRooms:activeRoomCount(),version:'2.0-test',build}));
 }
 if(pathname==='/statystyki.html'||pathname==='/statystyki.js'||pathname==='/status.json'||pathname==='/status.html'||pathname==='/status.js'){
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{'Allow':'GET, HEAD'});return res.end()}
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; connect-src 'self'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  if(pathname==='/status.json'){
   const data=monitor.snapshot();
   res.writeHead(data.ok?200:503,{'Content-Type':'application/json; charset=utf-8'});
   return res.end(JSON.stringify(data));
  }
 }
 if(pathname==='/prywatnosc.html'){
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  res.setHeader('Referrer-Policy','no-referrer');
 }
 if(pathname==='/usun-postac.html'){
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self' wss://blokoria-2-0-lab.onrender.com ws://localhost:* ws://127.0.0.1:*; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  res.setHeader('Referrer-Policy','no-referrer');
 }
 if(!allowed.has(pathname)) {res.writeHead(404);return res.end('Not Found');}
 const filename = path.resolve(staticRoot, pathname==='/' ? 'index.html' : '.'+pathname);
 if(!filename.startsWith(staticRoot+path.sep)) {res.writeHead(403);return res.end();}
 res.writeHead(200,{'Content-Type':MIME[path.extname(filename)]||'application/octet-stream','Cache-Control':res.getHeader('Cache-Control')||(pathname.startsWith('/usun-postac.')?'no-store':['/service-worker.js','/prywatnosc.html'].includes(pathname)?'no-cache':'public, max-age=60'),'X-Content-Type-Options':'nosniff'});
 fs.createReadStream(filename).on('error',()=>{try{res.destroy()}catch{}}).pipe(res);
});
const wss = new WebSocketServer({noServer:true, maxPayload:60000, perMessageDeflate:false, clientTracking:true});
server.on('upgrade',(req,socket,head)=>{
 const pathname = new URL(req.url,'http://127.0.0.1').pathname;
 if(pathname!=='/ws'){socket.write('HTTP/1.1 404 Not Found\r\n\r\n');return socket.destroy();}
 wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));
});
function send(ws,data){
 if(data.type==='adv_state'&&!ws.maneClient&&data.monsters.some(e=>e.kind==='mane'))
  data={...data,monsters:data.monsters.filter(e=>e.kind!=='mane')};
 if(data.type==='adv_state'&&safety&&ws.room){
  const hidden=new Set([...ws.room.members].filter(p=>ws.hides(p.guestKey)).map(p=>p.pid));
  // Filter before compression. Never mutate the snapshot used by other recipients.
  if(hidden.size)data={...data,profiles:data.profiles.filter(p=>!hidden.has(p.id)),
   monsters:data.monsters.map(m=>({...m,fighters:m.fighters.filter(id=>!hidden.has(id))}))};
 }
 if(ws.readyState===WebSocket.OPEN)try{ws.send(data.type==='adv_state'?stream.adventurePacket(ws,data):JSON.stringify(data))}catch{}}
// Only the same character's connected devices receive their private balances.
function sendAction(ws,data,activity='play',privateFields){
 // Only the acting connection gets attribution. A linked device gets the
 // same balance but cannot count this action as part of its own trip.
 send(ws,ws.journeyClient&&data.type==='adv_progress'?{...data,activity,...privateFields}:data);
 if(data.type!=='adv_progress'||!ws.guestKey)return;
 for(const other of wss.clients){
  if(other!==ws&&other.room&&other.guestKey===ws.guestKey)send(other,data);
 }
}
function broadcast(room,data,skip){for(const member of room.members)if(member!==skip&&!(skip&&data.player&&member.hides(skip.guestKey)))send(member,data)}
function broadcastPlots(room){for(const member of room.members)send(member,plots.state(room,member))}
function fail(ws,message,issue){send(ws,{type:'error',message,issue})}
function code(){let c;do{c=randomBytes(4).toString('hex').slice(0,6).toUpperCase()}while(ROOMS.has(c)||roomStore.hasCode(c));return c}
const cleanNick=require('./nickname');
function positionOkay(p){return p&&['x','y','z','yaw'].every(k=>typeof p[k]==='number'&&Number.isFinite(p[k]))&&p.x>=.5&&p.x<=39.5&&p.z>=.5&&p.z<=39.5&&p.y>=0&&p.y<=25&&Math.abs(p.yaw)<=20}
function snapshot(room){return Buffer.from(room.world).toString('base64')}
function leave(ws){const room=ws.room;if(!room)return;
 if(ws.guestKey&&ws.profile){room.guestProfiles??=new Map();room.guestProfiles.set(ws.guestKey,sanitizeProfile(ws.profile))}
 room.members.delete(ws);
 bridge80.sync(room,send);
 if(roomStore.enabled)expedition.pause(room,ws,Date.now());
 heart.leave(room,ws);ws.room=null;
 for(const peer of room.members)if(!peer.hides(ws.guestKey))send(peer,{type:'left',id:ws.pid});
 adventure.onLeave(ws,room,send);
 mission.sync(room,send);
 roomStore.schedule(room);
 if(room.members.size===0&&!roomStore.enabled)ROOMS.delete(room.code);
}
// Single LAB process. Retry lookups that overlapped a change of identity.
let identityRevision=0;
const bindingDevices=new Set();
async function principalFor(token){
 if(!validToken(token))return null;
 const device=guestKey(token);
 for(;;){
  const revision=identityRevision;
  const key=await roomStore.resolveDeviceKey(device);
  if(revision===identityRevision)return key;
 }
}
async function enter(ws,room,nick,token,expectedTag,shortcut=false){
 // One mutable progress object per resolved identity. Never take balances
 // from the room snapshot after the first import. Check revocations after I/O.
 let key,progress,revision;
 do{
  revision=identityRevision;
  key=await principalFor(token);
  if(expectedTag!==undefined&&key&&roomStore.canResume&&!await roomStore.canResume(key)){
   ws.close(4001,'Sesja wygasła');return false;
  }
  progress=key?await roomStore.progressFor(key):null;
 }while(revision!==identityRevision);
 if(ws.readyState!==WebSocket.OPEN||ws.room)return false;
 // A private consistency check, never a credential. Resolve the device first,
 // even when resuming. Recovery may have changed its owner while offline.
 const epoch=key&&roomStore.sessionEpoch?.(key);
 const resumeTag=key?guestKey('resume-v1:'+room.code+':'+guestKey(token)+':'+key+(epoch?':'+epoch:'')):null;
 if((shortcut||expectedTag!==undefined)&&(!resumeTag||expectedTag!==resumeTag)){
  ws.close(4001,'Zmiana postaci');return false;
 }
 if(room.members.size>=LIMIT){fail(ws,'Pokój jest pełny (4 osoby)','room_full');return false}
 if(key&&[...room.members].some(other=>other.guestKey===key)){
  fail(ws,'Ta postać jest już zalogowana w tym pokoju');return false;
 }
 ws.pid=randomBytes(5).toString('hex');ws.nick=safety?.restricted(key)?'Odkrywca':cleanNick(nick);ws.room=room;
 ws.deviceKey=validToken(token)?guestKey(token):null;ws.guestKey=key;
 // A returning guest can recover the same server-side profile in a saved room.
 // No account or authentication system exists yet; guest keys are local secrets.
 if(ws.guestKey&&room.guestProfiles?.has(ws.guestKey))ws.profile=sanitizeProfile(room.guestProfiles.get(ws.guestKey));
 ws.state={id:ws.pid,nick:ws.nick,yaw:0};
 movement.relocate(ws,20.5,20.5);
 ws.hides=other=>!!safety?.hidden(key,other);
 ws.mask=other=>ws.hides(other)||safety?.restricted(other);
 const prev=[...room.members].filter(p=>!ws.hides(p.guestKey)).map(p=>p.state);
 ws.expeditionTag=ws.trialClient?resumeTag:null;
 ws.battleTag=ws.battleClient?resumeTag:null;
 // A saved shortcut checks the same binding but starts a fresh journey.
 const returning=!!expectedTag&&!shortcut;
 const receipt=battleReceipt.onEntry(resumeTag,returning&&ws.battleClient);
 // Only a validated automatic return can continue an abandoned attempt.
 const continued=expedition.resume(room,returning&&ws.expeditionTag,Date.now());
 room.members.add(ws);
 send(ws,{type:'welcome',strikeFeedback:true,canSave:!!(roomStore.enabled&&progress),...(ws.trialClient?{continued,trialClock:true,trialPause:!!roomStore.enabled}:{}),nick:ws.nick,liveSafety:!!(key&&safety&&ws.liveSafety),safety:!!(key&&safety),saveDelayed:!!roomStore.delayed,resumeTag,code:room.code,id:ws.pid,world:snapshot(room),players:prev,sharedProgress:!!progress,recoveryAvailable:!!(key&&roomStore.activateRecovery),eraseAvailable:!!(key&&roomStore.eraseProfile&&key!==removal.probe)});
 // A participant who disconnected before victory receives the prize on return.
 const guardianTag=resumeTag?'guardian:'+resumeTag:null;
 ws.guardianTag=ws.guardianClient?guardianTag:null;
 const pendingBonus=mission.resume(guardianTag,returning&&ws.guardianClient);
 const paid=mission.settle(ws,progress);
 // Pair the missed result with the returning device's first balance only.
 // Never copy this room's receipt into a linked device's journey.
 let recovered=null;
 if(ws.journeyClient&&receipt?.defeat?.loss)
  recovered={lossId:receipt.battleId,recoveredLoss:receipt.defeat.loss};
 if(ws.journeyClient&&receipt?.hunt)
  recovered={huntId:receipt.battleId,hunt:receipt.hunt};
 if(paid||pendingBonus)recovered={...recovered,...(paid||pendingBonus)};
 function initialState(peer,data){
  if(peer!==ws||data.type!=='adv_progress')return send(peer,data);
  if(paid)return sendAction(peer,data,ws.guardianTag?'sync':'play',recovered);
  send(peer,recovered?{...data,...recovered}:data);
 }
 if(progress&&ws.wardrobeClient)wardrobe.initialize(progress,room);
 adventure.onEnter(ws,room,initialState,progress);
 if(receipt)send(ws,receipt);
 if(ws.heartClient)send(ws,heart.state(room));
 bridge80.sync(room,send);
 mission.sync(room,send,{paid:paid?new Set([ws]):undefined});
 send(ws,plots.state(room,ws));
 roomStore.schedule(room);
 broadcast(room,{type:'joined',player:ws.state},ws);
 pushSafety(ws,true);
 return true;
}

async function createSavedRoom(ws,m){
 try{
  for(let attempt=0;attempt<8;attempt++){
   if(ws.readyState!==WebSocket.OPEN||ws.room)return;
   const ownerKey=await principalFor(m.guestToken);
   const room={code:code(),world:createWorld(),members:new Set(),
    guestProfiles:new Map(),createdAt:Date.now(),adventure:adventure.createAdventure(),
    ownerKey,blockMarks:new Map()};
   if(!await roomStore.reserveRoom(room))continue; // collision; do not overwrite
   if(ws.readyState!==WebSocket.OPEN)return;
   ROOMS.set(room.code,room);
   await enter(ws,room,m.nick,m.guestToken);
   return;
  }
  fail(ws,'Nie udało się utworzyć unikalnego pokoju');
 }catch(err){
  console.error('[postgres-room-storage] create failed');
  fail(ws,'Nie można zapisać pokoju w bazie danych');
 }
}
async function loadRoom(code){
  let room=ROOMS.get(code);
  if(!room&&roomStore.findRoom){
   let loading=loadingRooms.get(code);
   if(!loading){
    loading=roomStore.findRoom(code).then(saved=>{
     if(!saved)return null;
     if(!ROOMS.has(code)){
      saved.adventure=adventure.createAdventure();
      ROOMS.set(code,saved);
     }
     return ROOMS.get(code);
    }).finally(()=>loadingRooms.delete(code));
    loadingRooms.set(code,loading);
   }
   room=await loading;
  }
  return room;
}
async function joinSavedRoom(ws,m){
 const code=String(m.code||'').trim().toUpperCase();
 try{
  const room=await loadRoom(code);
  if(ws.room||ws.readyState!==WebSocket.OPEN)return;
  if(!room)return fail(ws,'Nie znaleziono pokoju – sprawdź kod','room_missing');
  if(room.members.size>=LIMIT)return fail(ws,'Pokój jest pełny (4 osoby)','room_full');
  if(activeRoomCount()>=40&&room.members.size===0)return fail(ws,'Limit aktywnych pokojów – spróbuj później');
  await enter(ws,room,m.nick,m.guestToken,m.resumeTag,m.shortcut===true);
 }catch(err){
  console.error('[postgres-room-storage] join failed');
  fail(ws,'Nie można odczytać pokoju z bazy danych');
 }
}

// The LAB has one active server. Wait for in-flight room loads, device
// reassignments and profile creation before admitting a deletion. No identity
// operation can load a stale snapshot until the database and RAM agree.
let identityWork=0,removing=null;
function track(promise){
 identityWork++;
 return promise.finally(()=>{identityWork--});
}
function finishRemoval(key){
 safety?.forget(key);
 identityRevision++;
 for(const peer of wss.clients){
  if(peer.guestKey!==key||!peer.room)continue;
  leave(peer);
  peer.pendingRemoval=null;
  peer.pendingRecovery=null;
  peer.profile=null;peer.guestKey=null;
  send(peer,{type:'profile_erased'});
  peer.close(4003,'Usunięto postać');
 }
 for(const room of ROOMS.values()){
  removal.forget(room,key);
  if(room.members.size){broadcastPlots(room);mission.sync(room,send)}
 }
}
function deletion(ws,m,now){
 const refuse=(busy=false)=>send(ws,{type:'erase_failed',busy});
 if(m.type==='erase_cancel'){ws.pendingRemoval=null;return}
 if(!roomStore.eraseProfile||ws.connecting||ws.removalCheck||removing)return refuse(true);
 if(m.type==='erase_prepare'){
  ws.pendingRemoval=null;
  if(now-(ws.lastRemoval||0)<1000)return refuse(true);
  ws.lastRemoval=now;
  const prepare=(key,room,proof)=>{
   if(!key||key===removal.probe||ws.readyState!==WebSocket.OPEN)return refuse();
   const nonce=randomBytes(16).toString('hex');
   ws.pendingRemoval={...proof,key,nonce,until:Date.now()+120000};
   send(ws,{type:'erase_ready',nonce,room});
  };
  if(ws.room)return prepare(ws.guestKey,ws.room.code,{device:ws.deviceKey});
  const hash=recovery.digest(m.recoveryKey);
  if(!hash||++ws.linkAttempts>3)return refuse();
  ws.removalCheck=true;
  void roomStore.fromRecovery(hash).then(row=>prepare(row?.principal_key,row?.room_code,{hash}))
   .catch(()=>refuse(true)).finally(()=>{ws.removalCheck=false});
  return;
 }
 const proof=ws.pendingRemoval;
 ws.pendingRemoval=null;
 if(!proof||proof.nonce!==m.nonce||now>=proof.until||m.confirm!=='USUN')return refuse();
 if(proof.hash?ws.room:(!ws.room||ws.guestKey!==proof.key||ws.deviceKey!==proof.device))return refuse();
 if(identityWork||roomStore.delayed)return refuse(true);
 const external=!!proof.hash;
 removing=roomStore.eraseProfile(proof,()=>finishRemoval(proof.key))
  .then(ok=>{
   if(!ok)return refuse();
   if(external)send(ws,{type:'profile_erased'});
  }).catch(()=>refuse(true)).finally(()=>{removing=null});
}

// The private list never contains principal keys, only revocable block IDs.
function safetyState(ws,message='',ok=true){
 send(ws,{type:'safety_state',blocked:safety?.list(ws.guestKey)||[],decisions:safety?.cases(ws.guestKey)||[],message,ok});
}
// Never broadcast a ticket or the identity of a reporter. Older APKs can
// display a generic notice, even if they have no appeals interface.
function pushSafety(ws,entering=false){
 if(!safety||!ws.guestKey||!ws.room)return;
 const decisions=safety.cases(ws.guestKey),limited=safety.restricted(ws.guestKey);
 const version=JSON.stringify([limited,decisions]);
 if(ws.lastSafetyVersion===version)return;
 ws.lastSafetyVersion=version;
 if(entering)ws.wasLimited=limited;
 if(entering&&!limited&&!decisions.length)return;
 if(ws.liveSafety)send(ws,{type:'safety_update',decisions,limited});
 else send(ws,{type:'notice',message:limited?
  'Czasowe ograniczenie działań. Sprawdź decyzję w najnowszej wersji LAB.':
  'Sprawdź „Moje decyzje” w najnowszej wersji LAB.'});
}
function changeSafety(ws,m,now){
 if(!safety||!ws.guestKey||removing||ws.safetyBusy||now-(ws.lastSafety||0)<350)
  return safetyState(ws,'Poczekaj chwilę i spróbuj ponownie.',false);
 ws.lastSafety=now;
 ws.safetyBusy=true;
 const actor=ws.guestKey;
 void track(safety.act(ws,m)).then(result=>{
  if(result.peer){
   for(const room of ROOMS.values()){
    const a=[...room.members].find(p=>p.guestKey===actor);
    const b=[...room.members].find(p=>p.guestKey===result.peer);
    if(a&&b){
     for(const [p,q] of [[a,b],[b,a]])send(p,p.hides(q.guestKey)?{type:'left',id:q.pid}:{type:'joined',player:q.state});
     broadcast(room,adventure.snapshot(room));
    }
    if(room.members.size&&(a||b)){bridge80.sync(room,send);broadcastPlots(room)}
    if(a&&a!==ws)safetyState(a);
   }
  }
  const combined=m.type==='safety_report'&&m.alsoBlock===true;
  safetyState(ws,result.message+(combined&&!result.ok?' Nie dodano blokady. Możesz użyć „Zablokuj” osobno.':''),result.ok);
 }).catch(()=>safetyState(ws,'Brak potwierdzenia zapisu. Sprawdź listę lub spróbuj ponownie.',false))
 .finally(()=>{ws.safetyBusy=false});
}
wss.on('connection',ws=>{
 ws.room=null;ws.pid=null;ws.rate={t:Date.now(),n:0};ws.isAlive=true;
 ws.linkAttempts=0;ws.lastLinkIssue=0;
 ws.on('pong',()=>{ws.isAlive=true});
 ws.on('message',buffer=>{
  if(stopping)return;
  const now=Date.now();if(now-ws.rate.t>1000){ws.rate={t:now,n:0}}if(++ws.rate.n>45){ws.close(1008,'Zbyt dużo wiadomości');return}
  let m;try{m=JSON.parse(buffer.toString())}catch{return}
  if(!m||typeof m!=='object'||typeof m.type!=='string')return;
  if(ws.readyState!==WebSocket.OPEN)return;
  if(['erase_prepare','erase_confirm','erase_cancel'].includes(m.type))return deletion(ws,m,now);
  if((removing||ws.removalCheck)&&['create','join','link_redeem','link_issue','recovery_redeem','recovery_prepare','recovery_activate'].includes(m.type))
   return fail(ws,'Trwa aktualizacja danych. Spróbuj za chwilę.');
  if(ws.connecting&&['create','join','link_redeem','recovery_redeem'].includes(m.type))return;
  if((m.type==='join'||m.type==='create')&&!ws.room){
   if(safety&&!validToken(m.guestToken))return fail(ws,'Potrzebny jest identyfikator postaci. Włącz zapis lokalny.');
   ws.compact=m.compact===true;
   ws.wardrobeClient=m.wardrobe89===true;
   ws.liveSafety=m.liveSafety===true;
   ws.bridgeClient=m.bridge80===true;
   ws.heartClient=m.heart===true;ws.maneClient=m.mane===true;
   ws.journeyClient=m.journey===true;
   ws.battleClient=m.battleReceipt===true;
   ws.huntClient=m.groupHunt===true;
   ws.guardianClient=ws.journeyClient&&m.guardianReceipt===true;
   ws.trialClient=ws.heartClient&&ws.maneClient&&m.trial===true;
  }
  if((m.type==='join'||m.type==='create')&&!ws.room&&validToken(m.guestToken)){
   const device=guestKey(m.guestToken);
   if(bindingDevices.has(device))return fail(ws,'Trwa przypisywanie postaci. Spróbuj ponownie.');
   ws.deviceKey=device;
  }
  if(m.type==='recovery_prepare'||m.type==='recovery_activate'){
   const refuse=()=>send(ws,{type:'recovery_failed'});
   if(!ws.room||!ws.guestKey||!roomStore.activateRecovery)return refuse();
   if(m.type==='recovery_prepare'){
    if(now-(ws.lastRecovery||0)<3000)return refuse();
    ws.lastRecovery=now;
    const {hash,code}=recovery.prepare();
    ws.pendingRecovery={hash,until:now+5*60*1000};
    send(ws,{type:'recovery_key',code});
   }else{
    const pending=ws.pendingRecovery;
    ws.pendingRecovery=null;
    if(!pending||now>pending.until||recovery.digest(m.code)!==pending.hash)return refuse();
    void track(roomStore.activateRecovery(ws.deviceKey,ws.guestKey,pending.hash,ws.room.code))
     .then(result=>result.ok?send(ws,{type:'recovery_active'}):refuse()).catch(refuse);
   }
   return;
  }
  // A one-time code is issued only from an authenticated active player session.
  if(m.type==='link_issue'){
   if(!ws.room||!ws.guestKey)return fail(ws,'Najpierw wejdź do swojego pokoju online');
   if(now-ws.lastLinkIssue<20000)return fail(ws,'Kolejny kod za kilka sekund');
   ws.lastLinkIssue=now;
   void track(roomStore.issueDeviceLink(ws.guestKey,ws.deviceKey)).then(link=>{
    if(ws.readyState===WebSocket.OPEN&&link)send(ws,{type:'link_code',...link});
   }).catch(()=>fail(ws,'Nie udało się utworzyć kodu przeniesienia'));
   return;
  }
  // Redemption is allowed only BEFORE joining a room: no guest profile merges.
  if(m.type==='link_redeem'||m.type==='recovery_redeem'){
   const recovering=m.type==='recovery_redeem';
   const rejected=reason=>send(ws,{type:recovering?'recovery_failed':'link_failed',reason});
   if(ws.room)return rejected('already-played');
   if(++ws.linkAttempts>3){ws.close(1008,'Zbyt wiele prób');return}
   if(!validToken(m.guestToken))return rejected('invalid');
   if(recovering&&!roomStore.recoverAvatar)return rejected('unavailable');
   const device=guestKey(m.guestToken);
   // Cover active sessions and the window before a scheduled save reaches PostgreSQL.
   if(bindingDevices.has(device)||
      [...wss.clients].some(peer=>peer.deviceKey===device&&(peer.room||peer.connecting))||
      [...ROOMS.values()].some(room=>room.guestProfiles.has(device)||room.ownerKey===device)){
    return rejected('already-played');
   }
   ws.connecting=true;
   bindingDevices.add(device);
   const redeem=recovering?roomStore.recoverAvatar:roomStore.redeemDeviceLink;
   void track(redeem(m.code,device)).then(result=>{
    if(!result.ok)return rejected(result.reason);
    identityRevision++;
    if(recovering){
     // The transaction may have committed even if the new connection dropped.
     for(const peer of wss.clients){
      if(peer.guestKey!==result.principal||!peer.room)continue;
      leave(peer);
      peer.close(4001,'Odzyskano postać na innym urządzeniu');
     }
     send(ws,{type:'recovery_redeemed',room:result.room});
    }else send(ws,{type:'link_redeemed'});
   }).catch(()=>rejected('unavailable')).finally(()=>{
    bindingDevices.delete(device);ws.connecting=false;
   });
   return;
  }
  if(m.type==='create'&&!ws.room){
   if(activeRoomCount()>=40)return fail(ws,'Limit aktywnych pokojów – spróbuj później');
   // Older clients still send a world. Never use client terrain or seed.
   if(roomStore.reserveRoom){
    ws.connecting=true;
    void track(createSavedRoom(ws,m)).finally(()=>{ws.connecting=false});
    return;
   }
   ws.connecting=true;
   void (async()=>{
    const ownerKey=await principalFor(m.guestToken);
    const room={code:code(),world:createWorld(),members:new Set(),guestProfiles:new Map(),
     createdAt:Date.now(),adventure:adventure.createAdventure(),ownerKey,blockMarks:new Map()};
    if(ws.readyState!==WebSocket.OPEN)return;
    ROOMS.set(room.code,room);
    await enter(ws,room,m.nick,m.guestToken);
    roomStore.schedule(room);
   })().catch(()=>fail(ws,'Błąd tworzenia pokoju')).finally(()=>{ws.connecting=false});
   return;
  }
  if(m.type==='join'&&!ws.room){
   if(roomStore.findRoom){
    ws.connecting=true;
    void track(joinSavedRoom(ws,m)).finally(()=>{ws.connecting=false});
    return;
   }
   const room=ROOMS.get(String(m.code||'').trim().toUpperCase());
   if(!room)return fail(ws,'Nie znaleziono pokoju – sprawdź kod','room_missing');
   if(room.members.size>=LIMIT)return fail(ws,'Pokój jest pełny (4 osoby)','room_full');
   ws.connecting=true;
   void enter(ws,room,m.nick,m.guestToken,m.resumeTag,m.shortcut===true).catch(()=>fail(ws,'Błąd wejścia do pokoju'))
    .finally(()=>{ws.connecting=false});
   return;
  }
  if(!ws.room)return fail(ws,'Najpierw wybierz pokój');
  if(m.type==='guardian_ack')return battleReceipt.acknowledge(ws.guardianTag,m.guardianId);
  if(m.type==='battle_ack')return battleReceipt.acknowledge(ws.battleTag,m.battleId);
  if(m.type==='safety_list')return safetyState(ws);
  if(['safety_report','safety_block','safety_unblock','safety_appeal'].includes(m.type))return changeSafety(ws,m,now);
  if(['adv_gift','adv_pvp_attack','teleport_to','plot_grant'].includes(m.type)){
   const id=m.type==='plot_grant'?m.playerId:m.id;
   const peer=[...ws.room.members].find(p=>p.pid===id);
   if(peer&&ws.hides(peer.guestKey))return send(ws,{type:'notice',message:'Gracz jest niedostępny.'});
  }
  if(safety?.restricted(ws.guestKey)&&['adv_gift','adv_pvp_attack','plot_grant','plot_claim'].includes(m.type))
   return send(ws,{type:'notice',message:'Czasowe ograniczenie po sprawdzeniu zgłoszenia.'});
  if(m.type==='bridge_move80')return bridge80.move(ws,m,send,now);
  if(m.type==='heart_start'||m.type==='heart_hit'){
   if(heart.act(ws,m,send,now))roomStore.schedule(ws.room);
   return;
  }
  if(m.type==='trial_ping'&&ws.trialClient){
   if(Number.isSafeInteger(m.id)&&m.id>0)send(ws,{type:'trial_pong',id:m.id});
   return;
  }
  if(m.type==='checkpoint'){
   if(!Number.isSafeInteger(m.id)||m.id<=0)return;
   const room=ws.room,id=m.id;
   const reply=ok=>{if(ws.room===room)send(ws,{type:'checkpoint_result',id,ok:ok===true})};
   if(!ws.guestKey||!roomStore.enabled||ws.saving||now<ws.nextSave)return reply(false);
   ws.saving=true;ws.nextSave=now+1200;
   Promise.resolve().then(()=>roomStore.checkpoint(room)).then(reply,()=>reply(false))
    .finally(()=>{ws.saving=false});
   return;
  }
  if(m.type==='session_check'){
   if(ws.heartClient)send(ws,heart.state(ws.room));
   if(Number.isSafeInteger(m.id)&&m.id>0)send(ws,{type:'session_ok',id:m.id,code:ws.room.code,player:ws.pid});
   return;
  }
  if(m.type==='wardrobe_change'){
   const p=economy.ensure(ws.profile);
   const error=!ws.guestKey||!p.wardrobe?'profile':roomStore.delayed?'delay':wardrobe.change(p,m,now);
   if(error)send(ws,economy.state(ws.profile));
   else{
    roomStore.schedule(ws.room);
    sendAction(ws,economy.state(ws.profile),m.price?'shop':'sync');
    const changed=new Set([ws.room]);
    for(const peer of wss.clients)if(peer.room&&peer.guestKey===ws.guestKey)changed.add(peer.room);
    for(const room of changed)broadcast(room,adventure.snapshot(room));
   }
   send(ws,{type:'wardrobe_result',error});
   return;
  }
  if(m.type==='gear_upgrade'){
   const error=ws.guestKey?equipment.upgrade(economy.ensure(ws.profile),m,now):'Wyposażenie wymaga zapisanego profilu.';
   const state=economy.state(ws.profile);
   if(!error){
    roomStore.schedule(ws.room);
    sendAction(ws,state,'shop');
    broadcast(ws.room,adventure.snapshot(ws.room));
   }else send(ws,state);
   send(ws,{type:'gear_result',ok:!error,message:error||(m.slot==='blade'?'Miecz wyposażony.':'Zbroja założona.')});
   return;
  }
  if(m.type==='potion_preview'){
   send(ws,{type:'potion_offer',quote:healing.offer(ws)});
   return;
  }
  if(m.type==='potion_confirm'){
   const error=healing.confirm(ws,m,now);
   if(!error){
    roomStore.schedule(ws.room);
    sendAction(ws,economy.state(ws.profile),'shop');
    broadcast(ws.room,adventure.snapshot(ws.room));
   }
   send(ws,{type:'potion_result',ok:!error,message:error||'Mikstura wypita. +'+m.hearts+' ♥',quote:healing.offer(ws)});
   return;
  }
  if(m.type==='energy_pack'){
   const error=ws.guestKey?energy.purchase(economy.ensure(ws.profile),m,now):'Doładowanie wymaga zapisanego profilu.';
   const state=economy.state(ws.profile);
   if(!error){roomStore.schedule(ws.room);sendAction(ws,state,'shop')}
   else send(ws,state);
   send(ws,{type:'energy_result',ok:!error,message:error||'Energia doładowana za monety z gry.'});
   return;
  }
  if(m.type==='camp_hint'){
   if(!Number.isSafeInteger(m.seq)||m.seq<1)return;
   const allowed=!safety?.restricted(ws.guestKey)&&now-(ws.lastHint||0)>=350;
   if(allowed)ws.lastHint=now;
   send(ws,{type:'camp_hint',seq:m.seq,cells:allowed?campSurfaces(ws,now):[]});
   return;
  }
  if(m.type==='adv_progress_request'){send(ws,economy.state(ws.profile));return}
  if(m.type==='estate_buy'){
   const room=ws.room;
   const reply=error=>{if(ws.room===room)send(ws,{type:'estate_result',error})};
   if(!ws.guestKey||safety?.restricted(ws.guestKey)||roomStore.delayed||!roomStore.enabled||ws.estatePending)return reply('delay');
   const outcome=plots.purchase(room,ws,economy.ensure(ws.profile),m,now);
   if(outcome.error){
    send(ws,economy.state(ws.profile));send(ws,plots.state(room,ws));return reply(outcome.error)
   }
   for(const [x,y,z,id] of outcome.blocks)broadcast(room,{type:'block',x,y,z,id});
   sendAction(ws,economy.state(ws.profile),'shop');
   broadcastPlots(room);
   roomStore.schedule(room);
   ws.estatePending=true;
   Promise.resolve().then(()=>roomStore.checkpoint(room)).then(ok=>reply(ok?null:'pending'),()=>reply('pending'))
    .finally(()=>{ws.estatePending=false});
   return;
  }
  if(m.type==='plot_state_request'){send(ws,plots.state(ws.room,ws));return}
  if(['plot_claim','plot_grant','plot_revoke','plot_release'].includes(m.type)){
   const room=ws.room;
   let outcome;
   if(m.type==='plot_claim')outcome=plots.claim(room,ws);
   if(m.type==='plot_grant'){
    const target=[...room.members].find(other=>other.pid===m.playerId);
    outcome=plots.grant(room,ws,m.plot,target);
   }
   if(m.type==='plot_revoke')outcome=plots.revoke(room,ws,m.plot,m.grantId);
   if(m.type==='plot_release')outcome=plots.release(room,ws,m.plot);
   send(ws,{type:'notice',message:outcome.message});
   if(outcome.ok){
    roomStore.schedule(room);
    broadcastPlots(room);
   }else send(ws,plots.state(room,ws));
   return;
  }
  if(m.type==='player'){
   const previous=ws.state;
   if(!positionOkay(m)||!movement.move(ws,m,now)){
    const {x,y,z}=ws.state;
    send(ws,{type:'position_fix',x,y,z});
    return;
   }
   // Always validate movement first. A relocation creates a new state
   // outside this path, so its first report still reaches other players.
   const relocated=!!ws.reportedState&&ws.reportedState!==previous;
   const changed=ws.reportedState!==previous||!stream.samePosition(previous,ws.state);
   ws.reportedState=ws.state;
   if(changed){
    const small=stream.motionPacket(ws.state),full={type:'player',player:ws.state};
    if(relocated)small.snap=full.snap=true;
    for(const peer of ws.room.members)if(peer!==ws&&!peer.hides(ws.guestKey))send(peer,peer.compact?small:full);
   }
   return;
  }
  // Serwer wyznacza cel w tym samym pokoju: gracza, obóz lub własną działkę.
  if(m.type==='teleport_to'||m.type==='teleport_camp'||m.type==='estate_visit'){
   if(now-(ws.lastTeleportAt||0)<5000){send(ws,{type:'notice',message:'⚡ Teleportacja dostępna co 5 sekund'});return}
   let x=20.5,z=20.5,description='🏕️ Powrót do bezpiecznego obozu';
   if(m.type==='estate_visit'){
    const estate=require('./estate');
    const plot=estate.allowed(m.root)&&ws.room.plots?.[m.root];
    if(!plot||plot.ownerKey!==ws.guestKey)return send(ws,{type:'notice',message:'Działka niedostępna'});
    ({x,z}=estate.arrival(m.root,plot.house));
    description='🏡 '+String.fromCharCode(65+Number(m.root[0]))+(Number(m.root[2])+1)
   }
   if(m.type==='teleport_to'){
    const friend=Array.from(ws.room.members).find(other=>other!==ws&&other.pid===m.id);
    if(!friend)return fail(ws,'Nie znaleziono znajomego w tym pokoju');
    const fp=friend.state;
    if(!positionOkay(fp))return fail(ws,'Znajomy nie ma jeszcze pozycji');
    // Odsuwamy przybywającego gracza o około dwa bloki, aby postacie nie nachodziły na siebie.
    x=Math.max(.6,Math.min(N-.6,fp.x+2));z=Math.max(.6,Math.min(N-.6,fp.z+1));
    description='⚡ Jesteś obok gracza '+friend.nick;
   }
   ws.lastTeleportAt=now;
   const y=movement.relocate(ws,x,z,now);
   send(ws,{type:'teleported',x,y,z,...(m.type==='estate_visit'?{estate:true}:{}),message:description});
   send(ws,plots.state(ws.room,ws));
   broadcast(ws.room,{type:'player',player:ws.state},ws);
   return;
  }
  if(adventure.handle(ws,m,sendAction,broadcast)){if(m.type==='adv_portal')send(ws,plots.state(ws.room,ws));roomStore.schedule(ws.room);return;}
  if(m.type==='block'){
   const {x,y,z,id}=m;
   if(![x,y,z,id].every(Number.isInteger)||x<0||x>=N||z<0||z>=N||y<1||y>=Y||id<0||id>10)return;
   const k=index(x,y,z), old=ws.room.world[k];
   // Do not turn a late open into removal of a replacement building block.
   if(m.chest===true&&(old!==10||id!==0))return send(ws,{type:'block_reject',x,y,z,id:old,chestError:'gone'});
   if(Math.hypot(x+.5-ws.state.x,z+.5-ws.state.z)>7 || Math.abs(y+.5-(ws.state.y-1))>7){send(ws,{type:'block_reject',x,y,z,id:old});return}
   if(old===id)return;
   if(safety?.restricted(ws.guestKey)||ws.hides(protection.protectedBy(ws.room,k))){
    send(ws,{type:'block_reject',x,y,z,id:old});
    return send(ws,{type:'notice',message:'Edycja tego miejsca jest zablokowana.'});
   }
   // Newly built blocks are protected: only the builder or room owner can demolish.
   if(id===0&&!protection.canBreak(ws.room,k,ws)&&!(plots.isClaimed(ws.room,x,z)&&plots.canEditAt(ws.room,x,z,ws))){
    send(ws,{type:'block_reject',x,y,z,id:old});
    send(ws,{type:'notice',message:'🛡️ Ten blok należy do innego gracza'});
    return;
   }
   // Online resources and rewards are server-owned, never client-supplied.
   if(!plots.canEditAt(ws.room,x,z,ws)){
    send(ws,{type:'block_reject',x,y,z,id:old});
    send(ws,{type:'notice',message:'🔒 Ta działka należy do innego gracza'});
    return;
   }
   if(id!==0&&!economy.canPlace(ws.profile,id)){
    send(ws,{type:'block_reject',x,y,z,id:old});
    send(ws,{type:'notice',message:'Brakuje materiału do budowania'});
    return;
   }
   // Nie dopuszczamy dowolnego wytwarzania materiałów: można usunąć blok lub postawić na pustym polu.
   if(!((id===0&&old!==0)||(id!==0&&old===0))){send(ws,{type:'block_reject',x,y,z,id:old});return}
   const wasBuilt=protection.everPlaced(ws.room,k);
   const blockOwner=protection.protectedBy(ws.room,k);
   const mining=id===0&&!wasBuilt;
   const chest=mining&&old===10;
   if(chest&&!combat.canOpen(ws.room.world,ws.state,x,y,z)){
    send(ws,{type:'block_reject',x,y,z,id:old,chestError:'reach'});
    send(ws,{type:'notice',message:'Podejdź bliżej skrzyni i usuń przeszkodę.'});
    return;
   }
   const progress=economy.ensure(ws.profile);
   if(chest&&energy.view(progress,now).left<energy.rules.prize){
    send(ws,{type:'block_reject',x,y,z,id:old,chestError:'energy'});
    send(ws,{type:'notice',message:'Skrzynia wymaga 5 energii. Skarb zostaje na miejscu.'});
    return;
   }
   const minedReward=mining&&limits.claimCell(progress,'mined',k);
   if(chest&&!minedReward){
    send(ws,{type:'block_reject',x,y,z,id:old,chestError:'claimed'});
    send(ws,{type:'notice',message:'Dziś masz już skarb z tego miejsca. Skrzynia zostaje dla innych.'});
    return;
   }
   const resource=chest?6:old===1?2:old;
   const before=progress.inv[resource];
   ws.room.world[k]=id;
   let placementReward=false;
   if(id===0){
    if(wasBuilt){
     // Demolition of player-placed materials is not mining.
     // Refund only the original builder; never grant coins/XP.
     if(blockOwner&&blockOwner===ws.guestKey)economy.refundMaterial(ws.profile,old);
     protection.removed(ws.room,k);
    }else if(minedReward)economy.mined(ws.profile,old);
    else send(ws,{type:'notice',message:'Dziś masz już surowiec z tego miejsca.'});
   }else{
    const firstUse=protection.placed(ws.room,k,ws);
    placementReward=firstUse&&limits.claimCell(progress,'placed',k);
    economy.placed(ws.profile,id,placementReward);
    if(firstUse&&!placementReward)send(ws,{type:'notice',message:'Blok postawiony. Dzisiejsza nagroda za to miejsce już odebrana.'});
   }
   roomStore.schedule(ws.room);
   // Only the actor hears the confirmation. A capped inventory earns no pickup chime.
   send(ws,{type:'block',x,y,z,id,own:true,collected:id===0&&progress.inv[resource]>before});
   broadcast(ws.room,{type:'block',x,y,z,id},ws);
   sendAction(ws,economy.state(ws.profile));
   if(minedReward&&!chest)mission.record(ws.room,'mined',[ws],sendAction);
   if(placementReward)mission.record(ws.room,'placed',[ws],sendAction);
   if(chest)send(ws,{type:'notice',message:'🎁 Skarb! Zdobywasz monety, XP i kryształy.'});
   return;
  }
 });
 ws.on('close',()=>leave(ws));ws.on('error',()=>leave(ws));
});
function sendTick(ws,data,lossId){
 if(data.type==='adv_progress')roomStore.schedule(ws.room);
 sendAction(ws,data,'defeat',lossId?{lossId}:null);
}
let currentDay=energy.day(Date.now());
let lastAdventureTick=Date.now();const adventureInterval=setInterval(()=>{const now=Date.now(),dt=now-lastAdventureTick;lastAdventureTick=now;
 if(energy.day(now)!==currentDay){
  currentDay=energy.day(now);
  for(const ws of wss.clients)if(ws.room&&ws.profile)send(ws,economy.state(ws.profile));
 }
 for(const room of ROOMS.values()){expedition.expire(room,now);heart.tick(room,send,now);adventure.tick(room,dt,sendTick)}
},500);
const storageInterval=setInterval(()=>{if(roomStore.enabled)for(const room of ROOMS.values())if(room.members.size)roomStore.schedule(room)},5000);
storageInterval.unref?.();
const interval=setInterval(()=>{for(const ws of wss.clients){if(!ws.isAlive){ws.terminate();continue}ws.isAlive=false;ws.ping()}},30000);
wss.on('close',()=>{clearInterval(interval);clearInterval(adventureInterval);clearInterval(storageInterval)});
async function handleRemovals(){
 for(const job of await safety.jobs()){
  if(stopping||roomStore.delayed)return;
  const room=await loadRoom(job.room);
  if(!room||stopping||room.reviewWrites?.has(job.id))continue;
  const result=require('./build-review').apply(room,job);
  (room.reviewWrites??=new Map()).set(job.id,{id:job.id,previous:job.status,
   status:result.status,marker:result.marker||null});
  roomStore.schedule(room);
  for(const change of result.changes)broadcast(room,change);
 }
}
let refreshing=false;
const moderationTimer=safety&&setInterval(async()=>{
 if(refreshing||stopping||removing)return;
 refreshing=true;
 try{
  await track(handleRemovals());
  if(removing||stopping)return;
  await track(safety.refresh());
  for(const room of ROOMS.values()){
   let changed=false;
   for(const p of room.members){
    const limited=safety.restricted(p.guestKey);
    if(p.wasLimited!==undefined&&p.wasLimited!==limited)changed=true;
    p.wasLimited=limited;
    pushSafety(p);
    if(!limited||p.nick==='Odkrywca')continue;
    p.nick=p.state.nick='Odkrywca';
    // LAB 10 treats a full 'player' update as position-only. Its 'joined'
    // handler replaces the cached entry by ID, including the masked name.
    for(const recipient of room.members)if(recipient!==p&&!recipient.hides(p.guestKey))
     send(recipient,{type:recipient.liveSafety?'player':'joined',player:p.state});
    send(p,{type:'moderation',nick:p.nick});
    changed=true;
   }
   if(changed){bridge80.sync(room,send);broadcastPlots(room);broadcast(room,adventure.snapshot(room))}
  }
 }catch{console.warn('[moderation] refresh delayed')}
 finally{refreshing=false}
},5000);
const expiryTimer=safety&&setInterval(()=>safety.prune().catch(()=>console.warn('[moderation] expiry delayed')),3600000);
let stopping=false;
async function stop(signal){
 if(stopping)return;stopping=true;
 const finalCounters=audience.stop();
 monitor.stop();
 capacity.stop();
 clearInterval(moderationTimer);clearInterval(expiryTimer);
 clearInterval(adventureInterval);clearInterval(storageInterval);
 console.log('[server] '+signal+' – flushing LAB snapshots');
 setTimeout(()=>process.exit(1),10000).unref();
 try{if(removing)await removing;await roomStore.flush(ROOMS.values())}
 catch{console.error('[room-storage] final flush failed');process.exitCode=1}
 await finalCounters;
 for(const client of wss.clients)client.terminate();
 server.close(()=>process.exit(process.exitCode||0));
}
process.once('SIGTERM',()=>stop('SIGTERM'));
process.once('SIGINT',()=>stop('SIGINT'));

async function start(){
 const restored=await roomStore.load();
 for(const room of restored){
  room.adventure=adventure.createAdventure();
  ROOMS.set(room.code,room);
 }
 console.log('[room-storage] mode: '+(roomStore.mode||(!roomStore.enabled?'memory':'local LAB snapshots'))+
  '; restored on startup: '+restored.length);
 void monitor.start().then(()=>capacity.start());
 server.listen(PORT,HOST,()=>console.log('BLOKORIA 2.0 LAB: http://localhost:'+PORT));
}
start().catch(err=>{
 console.error('[room-storage] startup failed: '+err.message);
 process.exit(1);
});
