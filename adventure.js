'use strict';
// BLOKORIA 2.0 LAB — wspólna logika przygody. Wszystkie obrażenia i punkty walki
// są liczone na serwerze. To wersja testowa, nie system kont ani płatności.
const battleReceipt=require('./battle-receipt.js');
const economy=require('./online-economy.js');
const mission=require('./team-mission.js');
const limits=require('./reward-limits.js');
const energy=require('./expedition-energy.js');
const equipment=require('./equipment.js');
const combat=require('./combat-geometry.js');
const movement=require('./movement');
const {hunt}=require('./monster-path');
const PVP_RESPAWN_MS = 12000;
const CAMP = {x: 20.5, z: 20.5, radius: 6.25};
const ARENA = {x: 34, z: 34, radius: 5.3};
const PORTALS = Object.freeze({
  oboz: {x: 20.5, z: 20.5, label: '🏕️ Obozowisko'},
  las: {x: 9.5, z: 12.5, label: '🌲 Szmaragdowy Las'},
  pustynia: {x: 33.5, z: 6.5, label: '🏜️ Pustynia'},
  ruiny: {x: 29.5, z: 16.5, label: '💎 Kryształowe Ruiny'},
  arena: {x: 34.0, z: 34.0, label: '⚔️ Arena PvP'}
});
const SPAWNS = [
  ['goblin', 10.5, 17.5, 3, 1],
  ['goblin', 27.5, 13.5, 3, 1],
  ['golem', 31.5, 28.5, 6, 2],
  ['slime', 8.5, 31.5, 2, 1],
  ['boss', 28.5, 33.5, 14, 3]
];
const near = (a,b) => Math.hypot(a.x - b.x, a.z - b.z);
const inCamp = p => Math.hypot(p.x - CAMP.x, p.z - CAMP.z) < CAMP.radius;
const inArena = p => Math.hypot(p.x - ARENA.x, p.z - ARENA.z) < ARENA.radius;
const roamingArea = p => !inCamp(p)&&!inArena(p);
const ASSIST_MS=20000, REWARD_RADIUS=10;
function participants(enemy,now){
  for(const [id,at] of enemy.hits)if(now-at>=ASSIST_MS)enemy.hits.delete(id);
  return [...enemy.hits.keys()];
}
function createAdventure(){
  return {monsters:SPAWNS.map(([kind,x,z,hp,strength],i)=>({id:'mob'+i,kind,homeX:x,homeZ:z,x,z,hp,maxHp:hp,strength,respawnAt:0,lastStrikeAt:0,hits:new Map()})),
    events:0, since:Date.now(), worldClock:0, weather:'☀️ Pogodnie'};
}
// Only the pact survives a restart. Combat and the roar deadline belong to this session.
const MANE_HP=9, ROAR_MS=5000;
function ensure(room){
  const a=room.adventure??=createAdventure();
  if(room.heartAwake===true&&!a.monsters.some(e=>e.kind==='mane')){
    a.monsters.push({kind:'mane',id:'mane',x:17.5,z:33.25,hp:room.maneWon?0:MANE_HP,
      maxHp:MANE_HP,hits:new Map(),strikes:0,roar:0});
  }
  return a;
}
function expireRoar(e,now){
  if(e.roar&&now>=e.roar){
    e.hp=Math.min(e.maxHp,e.hp+2);
    e.roar=0;
  }
}
function guardMane(ws,m,send){
  const e=ensure(ws.room).monsters.find(e=>e.kind==='mane');
  if(!ws.maneClient||!e?.roar||m.roar!==e.roar)return true;
  expireRoar(e,Date.now());
  if(!e.roar||!combat.canHit(ws.room.world,ws.state,e,'mob')||combat.aimScore(ws.state,e,'mob')<0)return true;
  e.roar=0;
  update(ws.room,send);
  return true;
}
function defaultProfile(){return {team:'none',pet:'none',hp:5,maxHp:5,mobKills:0,pvpKills:0,score:0,stars:5,lastAttack:0,shieldUntil:Date.now()+12000,progress:economy.freshProgress()}}
function publicProfile(ws){const p=ws.profile||defaultProfile();return {id:ws.pid,nick:ws.nick,...(p.progress?.wardrobe?{look:p.progress.wardrobe.look}:{}),blade:p.progress?.gear?.blade||0,armor:p.progress?.gear?.armor||0,team:p.team,pet:p.pet,hp:p.hp,maxHp:p.maxHp,mobKills:p.mobKills,pvpKills:p.pvpKills,score:p.score,stars:p.stars,shieldMs:Math.max(0,p.shieldUntil-Date.now())}}
function snapshot(room){
  const a=ensure(room),now=Date.now();
  return {type:'adv_state',...(a.monsters.some(e=>e.roar)?{sentAt:now}:{}),monsters:a.monsters.map(m=>({id:m.id,kind:m.kind,x:Math.floor(m.x*1000)/1000,z:Math.floor(m.z*1000)/1000,hp:m.hp,maxHp:m.maxHp,alive:m.hp>0,fighters:participants(m,now),...(m.kind==='mane'?{roar:m.roar,strikes:m.strikes,crowned:room.maneWon===true}:{})})),
    profiles:[...room.members].map(publicProfile),arena:ARENA,portals:PORTALS,worldClock:a.worldClock,weather:a.weather};
}
function update(room,send){const s=snapshot(room);for(const ws of room.members)send(ws,s)}
function onEnter(ws,room,send,progress){
  if(!ws.profile)ws.profile=defaultProfile();
  if(progress)ws.profile.progress=progress;
  ensure(room);
  // welcome jest wysyłany przez server.js; stan przygody trafia tuż po nim.
  send(ws,snapshot(room));
  send(ws,economy.state(ws.profile));
  update(room,send);
}
function onLeave(ws,room,send){
  for(const enemy of ensure(room).monsters)enemy.hits.delete(ws.pid);
  if(room.members.size)update(room,send);
  else if(!room.maneWon)room.adventure.monsters=room.adventure.monsters.filter(e=>e.kind!=='mane');
}
function sendNotice(ws,send,message){send(ws,{type:'notice',message})}
function teleport(ws,send,portal,where){
  ws.lastTeleportAt=Date.now();
  movement.relocate(ws,portal.x,portal.z,ws.lastTeleportAt);
  ws.profile.shieldUntil=Date.now()+3500;
  send(ws,{type:'teleported',x:portal.x,z:portal.z,portal:where,message:'✨ Portal: '+portal.label});
}
function reward(ws,send,coins,xp,title,role=null){
 const isMonster=role!==null;
 const {coins:before,xp:previousXp}=economy.ensure(ws.profile);
 const grant=economy.settleBattle(ws.profile,coins,xp,isMonster);
 const state=economy.state(ws.profile);
 let summary=!grant.earned?'Wygrana! Poniżej 5 energii walka nie daje monet ani XP.':
   isMonster?title+' +'+grant.coins+' monet, +'+grant.xp+' XP':title;
 if(isMonster)summary+=grant.crystals?' · +1 💎':' · Limit kryształów';
 // Include a quest paid by the same progress update in the journey totals,
 // but show only the actual combat grant in the combat notification.
 const hunt={role,crystals:grant.crystals,coins:grant.coins,xp:grant.xp,cost:grant.earned?energy.rules.prize:0,
  totalCoins:state.coins-before,totalXp:state.xp-previousXp,day:state.energy.day,risk:state.energy.risk};
 const receipt=isMonster?battleReceipt.record(ws.battleTag,summary,{hunt}):{};
 send(ws,state,'play',receipt.battleId?{huntId:receipt.battleId,hunt}:null);
 if(!grant.earned)return send(ws,{type:'notice',message:summary,...receipt});
 let message=summary;
 if(isMonster&&state.energy.risk)message+=' · Ryzykujesz '+state.energy.risk+' 🪙';
 send(ws,{type:'adv_reward',coins:grant.coins,xp:grant.xp,message,...receipt});
}
function mobAttack(ws,m,send){
  const a=ensure(ws.room), profile=ws.profile, now=Date.now();
  // The sequence number correlates a UI response only. Never trust client damage or timing.
  const tagged=Number.isSafeInteger(m.swing)&&m.swing>0;
  function result(outcome,message){
    if(tagged)send(ws,{type:'adv_strike',swing:m.swing,outcome});
    else if(message)sendNotice(ws,send,message);
    return true;
  }
  if(!profile||now-profile.lastAttack<650)return result('wait');
  profile.lastAttack=now;
  const enemy=a.monsters.find(e=>e.id===m.id&&e.hp>0);
  if(!enemy)return result('gone','Podejdź bliżej potwora');
  if(near(ws.state,enemy)>3.45)return result('far','Podejdź bliżej potwora');
  if(inCamp(ws.state))return result('camp','Najpierw wyjdź z bezpiecznego obozu');
  if(inArena(ws.state))return result('arena','Wyjdź z areny, żeby walczyć z potworami');
  if(!combat.canHit(ws.room.world,ws.state,enemy,'mob'))return result('blocked','Podejdź bliżej potwora i omiń przeszkodę');
  if(combat.aimScore(ws.state,enemy,'mob')<0)return result('miss','Obróć się w stronę potwora i wyceluj');
  if(enemy.kind==='mane'){
    if(!ws.maneClient)return result('gone');
    expireRoar(enemy,now);
    if(enemy.roar)return result('guard');
  }
  // Only a server-verified blow earns credit for this life of the monster.
  enemy.hits.set(ws.pid,now);
  const power=equipment.power(profile.progress,enemy.kind);enemy.hp=Math.max(0,enemy.hp-power);
  if(enemy.kind==='mane'){
    // The room keeps the crown. Each active fighter can also earn a daily crystal drop.
    result('hit');
    enemy.strikes=(enemy.strikes+1)%3;
    if(!enemy.hp){
      ws.room.maneWon=true;
      const fighters=participants(enemy,now);
      for(const member of ws.room.members){
        if(!fighters.includes(member.pid)||!member.profile||near(member.state,enemy)>=REWARD_RADIUS)continue;
        const p=economy.ensure(member.profile);
        if(!limits.claimFight(p,'mane',now,86400000)){
          sendNotice(member,send,'Korona zdobyta! Kryształy za tę walkę można otrzymać raz na 24 godziny.');
          continue;
        }
        const crystals=economy.trophy(p,2);
        const message='👑 Korona zdobyta! '+(crystals?'+'+crystals+' 💎':'Limit kryształów');
        const receipt=battleReceipt.record(member.battleTag,message,{crownCrystals:crystals});
        send(member,economy.state(member.profile));
        send(member,{type:'notice',message,...receipt});
      }
      enemy.hits.clear();
      enemy.strikes=0;
    }else if(!enemy.strikes)enemy.roar=now+ROAR_MS;
    update(ws.room,send);
    return true;
  }
  for(const other of ws.room.members)if(!other.hides?.(ws.guestKey))send(other,{type:'adv_event',kind:'hit',power,x:enemy.x,z:enemy.z,who:ws.nick,monster:enemy.kind});
  result('hit');
  if(!enemy.hp){
    enemy.respawnAt=now+(enemy.kind==='boss'?40000:20000);
    const fighters=participants(enemy,now),credited=[];
    enemy.hits.clear();
    for(const member of ws.room.members){
      if(!fighters.includes(member.pid)||near(member.state,enemy)>=REWARD_RADIUS)continue;
      const p=member.profile;if(!p)continue;
      if(!limits.claimFight(economy.ensure(p),enemy.id,now,enemy.respawnAt-now)){
        sendNotice(member,send,'Nagroda za tego potwora wróci po jego odrodzeniu');
        continue;
      }
      credited.push(member);
    }
    for(const member of credited){
      const p=member.profile;
      p.mobKills++;p.score+=enemy.kind==='boss'?50:10;
      const coins=enemy.kind==='boss'?40:energy.rules.monsterCoins,xp=enemy.kind==='boss'?28:9;
      const together=credited.some(other=>other!==member&&!member.hides?.(other.guestKey));
      const role=!together?'solo':member===ws?'finish':'assist';
      const title=role==='assist'?'🤝 Asysta!':enemy.kind==='boss'?'👑 Pokonano bossa!':'🏆 Pokonano potwora!';
      reward(member,send,coins,xp,title,role);
    }
    mission.record(ws.room,'defeated',credited,send);
  }
  update(ws.room,send);return true;
}
function pvpAttack(ws,m,send){
  const now=Date.now(),p=ws.profile;
  if(!p||now-p.lastAttack<850)return true;
  p.lastAttack=now;
  if(!inArena(ws.state)){sendNotice(ws,send,'⚔️ Pojedynki są możliwe tylko na arenie');return true}
  const other=[...ws.room.members].find(w=>w.pid===m.id&&w!==ws);
  if(!other||!other.profile||!inArena(other.state)||near(ws.state,other.state)>3.25){sendNotice(ws,send,'Przeciwnik jest za daleko');return true}
  const q=other.profile;
  if(p.team!=='none'&&p.team===q.team){sendNotice(ws,send,'Nie możesz atakować członka swojej drużyny');return true}
  if(now<p.shieldUntil||now<q.shieldUntil){sendNotice(ws,send,'Chwilowa ochrona po teleportacji');return true}
  if(!combat.canHit(ws.room.world,ws.state,other.state,'pvp')){sendNotice(ws,send,'Podejdź bliżej przeciwnika i omiń przeszkodę');return true}
  if(combat.aimScore(ws.state,other.state,'pvp')<0){sendNotice(ws,send,'Zrób krok w tył i wyceluj w przeciwnika');return true}
  q.hp=Math.max(0,q.hp-1);
  sendNotice(other,send,'❤️ Otrzymano cios PvP: '+q.hp+'/'+q.maxHp+' serc');
  for(const w of ws.room.members)if(!w.hides?.(ws.guestKey)&&!w.hides?.(other.guestKey))send(w,{type:'adv_event',kind:'pvp',x:other.state.x,z:other.state.z,who:ws.nick,target:other.nick});
  if(q.hp===0){
    if(limits.claimFight(economy.ensure(p),'pvp',now,PVP_RESPAWN_MS)){
      p.pvpKills++;p.score+=25;reward(ws,send,20,20,'🏆 Wygrany pojedynek!');
    }else sendNotice(ws,send,'Pojedynek wygrany. Kolejna nagroda po przerwie.');

    q.hp=q.maxHp;q.mobWounds=0;teleport(other,send,PORTALS.oboz);
    q.shieldUntil=now+PVP_RESPAWN_MS;sendNotice(other,send,'❤️ Odrodzenie po pojedynku');
  }
  update(ws.room,send);return true;
}
function handle(ws,m,send,broadcast){
  if(!ws.room||!ws.profile)return false;
  const p=ws.profile;
  if(m.type==='adv_team'){
    if(!['none','red','blue'].includes(m.team))return true;
    p.team=m.team;ws.state.team=p.team;update(ws.room,send);
    sendNotice(ws,send,'🛡️ Drużyna: '+({none:'bez drużyny',red:'Czerwona',blue:'Niebieska'}[p.team]));return true;
  }
  if(m.type==='adv_pet'){
    if(!['none','fox','dragon','wolf'].includes(m.pet))return true;
    p.pet=m.pet;ws.state.pet=p.pet;update(ws.room,send);
    broadcast(ws.room,{type:'player',player:ws.state},ws);return true;
  }
  if(m.type==='adv_portal'){
    const valley=m.where==='dolina';
    if(valley&&ws.room.heartAwake!==true){sendNotice(ws,send,'Obrońcie Serce BLOKORII w obozie');return true}
    if(!valley&&(typeof m.where!=='string'||!Object.hasOwn(PORTALS,m.where)))return true;
    const dest=valley?{x:17.5,z:36.5,label:'Kryształowa Dolina'}:{...PORTALS[m.where]};
    if(Date.now()-(ws.lastTeleportAt||0)<5000){sendNotice(ws,send,'⚡ Poczekaj 5 sekund na kolejny portal');return true}
    if(m.where==='las'&&ws.huntClient){
      // Avoid stacking players inside each other's view at the forest gate.
      const world=ws.room.world;
      for(const x of [9.5,10.5,11.5,8.5,12.5]){
        const place={x,z:dest.z};
        if([...ws.room.members].some(p=>p!==ws&&!ws.hides?.(p.guestKey)&&near(p.state,place)<.85))continue;
        if(!combat.canWalk(world,dest,place)||!combat.canWalk(world,place,dest))continue;
        dest.x=x;break;
      }
    }
    if(valley&&ws.maneClient){
      const lion=ensure(ws.room).monsters.find(e=>e.kind==='mane');
      // Keep new arrivals clear of each other's line of sight on the original map.
      for(const [x,z] of [[17.5,36.5],[16.56,36.44],[18.33,36.42],[15.62,35.92]]){
        if([...ws.room.members].some(p=>p!==ws&&near(p.state,{x,z})<.8))continue;
        const y=combat.surface(ws.room.world,x,z)+1.62;
        if(!combat.canHit(ws.room.world,{x,y,z},lion,'mob'))continue;
        dest.x=x;dest.z=z;break;
      }
    }
    teleport(ws,send,dest,m.where);broadcast(ws.room,{type:'player',player:ws.state},ws);return true;
  }
  if(m.type==='adv_craft'){
    const error=economy.craftOrder(p,m.recipe);
    if(error){sendNotice(ws,send,error);return true}
    send(ws,economy.state(p));
    sendNotice(ws,send,m.recipe==='planks'?'🔨 Wytworzono 4 deski':'✨ Wytworzono świetlny blok');
    return true;
  }
  if(m.type==='adv_mane_guard')return guardMane(ws,m,send);
  if(m.type==='adv_mob_attack')return mobAttack(ws,m,send);
  if(m.type==='adv_pvp_attack')return pvpAttack(ws,m,send);
  if(m.type==='adv_gift'){
    const target=[...ws.room.members].find(w=>w.pid===m.id&&w!==ws);
    if(!target||!target.profile){sendNotice(ws,send,'Brak znajomego');return true}
    if(near(ws.state,target.state)>9){sendNotice(ws,send,'Podejdź na odległość 9 bloków');return true}
    const n=1;
    if(p.stars<n){sendNotice(ws,send,'Nie masz już gwiazdek do przekazania');return true}
    p.stars-=n;target.profile.stars+=n;
    sendNotice(ws,send,'🎁 Wysłano gwiazdkę do '+target.nick);
    sendNotice(target,send,'🎁 '+ws.nick+' wysłał Ci gwiazdkę!');
    update(ws.room,send);return true;
  }
  return false;
}
function tick(room,deltaMs,send){
  if(!room.members.size)return;
  const a=ensure(room),now=Date.now(),dt=Math.min(.5,Math.max(0,deltaMs/1000));
  a.worldClock=(a.worldClock+dt)%720;
  a.weather=a.worldClock>500?'🌧️ Deszcz':a.worldClock>360?'🌙 Noc':a.worldClock>200?'☁️ Chmury':'☀️ Pogodnie';
  for(const e of a.monsters){
    if(e.kind==='mane'){expireRoar(e,now);continue}
    if(e.hp<=0){if(e.respawnAt&&now>e.respawnAt){e.hp=e.maxHp;e.x=e.homeX;e.z=e.homeZ;e.respawnAt=0;e.lastStrikeAt=0;e.hits.clear()}continue}
    const candidates=[...room.members].filter(m=>m.profile&&m.state&&roamingArea(m.state)
      &&now>=m.profile.shieldUntil&&near(e,m.state)<6.4);
    candidates.sort((a,b)=>near(e,a.state)-near(e,b.state));
    const target=hunt(room.world,e,candidates,dt,roamingArea);
    if(target&&now-e.lastStrikeAt>2400){
      e.lastStrikeAt=now;
      const progress=economy.ensure(target.profile);
      const blocked=equipment.block(progress);
      if(blocked){
        send(target,economy.state(target.profile));
        send(target,{type:'adv_event',kind:'blocked',monster:e.kind});
        continue;
      }
      target.profile.hp=Math.max(0,target.profile.hp-1);
      target.profile.mobWounds=(target.profile.mobWounds||0)+1;
      send(target, {type:'adv_event',kind:'hurt',x:e.x,z:e.z,monster:e.kind,who:e.kind});
      if(target.profile.hp===0){
        // A passive player or a bystander must not lose currency.
        const hit=e.hits.get(target.pid);
        const engaged=hit!==undefined&&now-hit<ASSIST_MS;
        const loot=energy.view(progress,now).loot;
        const loss=engaged?energy.lose(progress,now):0;
        const message=loss?'💔 Porażka. Z dzisiejszego łupu tracisz '+loss+' 🪙.':'💔 Wracasz do obozu. Monety są bezpieczne.';
        const receipt=battleReceipt.record(target.battleTag,message,{defeat:{engaged,loot,loss,balance:progress.coins}});
        e.hits.delete(target.pid);
        target.profile.hp=target.profile.maxHp;target.profile.mobWounds=0;
        teleport(target,send,PORTALS.oboz);
        target.profile.shieldUntil=now+14000;
        if(loss||progress.gear?.armor)send(target,economy.state(target.profile),receipt.battleId);
        send(target,{type:'notice',message,...receipt});
      }else if(progress.gear?.armor)send(target,economy.state(target.profile));
    }
  }
  update(room,send);
}
module.exports={ROAR_MS,createAdventure,ensure,snapshot,onEnter,onLeave,handle,tick,PORTALS,ARENA,inArena,inCamp};
