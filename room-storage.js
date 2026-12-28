'use strict';
// BLOKORIA 2.0 LAB – local durable room snapshots for development/testing.
// Disabled unless BLOKORIA_DATA_DIR is explicitly configured.
// WARNING: Render Free does not provide a persistent disk. Do not rely on this
// local adapter for public production player data.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {mergeLegacy}=require('./player-progress.js');
const economy=require('./online-economy.js');
const protection=require('./block-protection.js');
const {createMemoryDeviceLinks}=require('./device-links.js');
const WORLD_BYTES=40*19*40;
const ROOM_LIMIT=40, PROFILE_LIMIT=100;
const VALID_CODE=/^[A-F0-9]{6}$/;
const VALID_GUEST_KEY=/^[a-f0-9]{64}$/;
function safeCount(v,max=1000000){return Number.isSafeInteger(v)&&v>=0?Math.min(v,max):0}
function sanitizeProfile(p){
 const base={team:'none',pet:'none',hp:5,maxHp:5,mobKills:0,pvpKills:0,score:0,stars:5,lastAttack:0,shieldUntil:0,progress:economy.freshProgress()};
 if(!p||typeof p!=='object')return base;
 base.team=['none','red','blue'].includes(p.team)?p.team:'none';
 base.pet=['none','fox','dragon','wolf'].includes(p.pet)?p.pet:'none';
 base.maxHp=Number.isInteger(p.maxHp)?Math.max(1,Math.min(p.maxHp,20)):5;
 base.hp=Number.isInteger(p.hp)?Math.max(0,Math.min(p.hp,base.maxHp)):base.maxHp;
 // Unknown damage in legacy saves is never assumed to be a monster wound.
 const wounds=safeCount(p.mobWounds,base.maxHp-base.hp);
 if(wounds)base.mobWounds=wounds;
 for(const n of ['mobKills','pvpKills','score','stars'])if(p[n]!==undefined)base[n]=safeCount(p[n]);
 base.progress=economy.sanitizeProgress(p.progress);
 // Daily claims live only in the shared player save, never in every room copy.
 delete base.progress.rewards;
 delete base.progress.expedition;
 delete base.progress.gear;
 delete base.progress.wardrobe;
 delete base.progress.guardiansClaimed;
 // Time-sensitive fields are NOT restored: no stale attack cooldown or
 // indefinite protective shield survives a restart.
 return base;
}
function guestKey(token){return crypto.createHash('sha256').update(token).digest('hex')}
function validToken(token){return typeof token==='string'&&VALID_GUEST_KEY.test(token)}
function createRoomStore(dir=process.env.BLOKORIA_DATA_DIR){
 const enabled=typeof dir==='string'&&dir.trim().length>0;
 const root=enabled?path.resolve(dir):null;
 const pending=new Map(),devices=createMemoryDeviceLinks();
 const players=new Map();
 const playerFile=enabled?path.join(root,'player-progress.json'):null;
 function progressFor(key){
  if(!players.has(key))players.set(key,economy.freshProgress());
  return players.get(key);
 }
 function writePlayers(){
  const tmp=playerFile+'.'+process.pid+'.tmp';
  fs.writeFileSync(tmp,JSON.stringify(Object.fromEntries(players)),{mode:0o600});
  fs.renameSync(tmp,playerFile);
 }
 if(enabled)fs.mkdirSync(root,{recursive:true,mode:0o700});
 function filename(code){return path.join(root,code+'.json')}
 function load(){
  const rooms=[];
  if(!enabled)return rooms;
  for(const name of fs.readdirSync(root).filter(n=>/^[A-F0-9]{6}\.json$/.test(n)).slice(0,ROOM_LIMIT)){
   try{
    const code=name.slice(0,6),stat=fs.statSync(filename(code));
    if(stat.size>750000)throw Error('oversized room file');
    const data=JSON.parse(fs.readFileSync(filename(code),'utf8'));
    if(data.version!==1||data.code!==code||typeof data.world!=='string')throw Error('invalid room structure');
    const bytes=Buffer.from(data.world,'base64');
    if(bytes.length!==WORLD_BYTES||bytes.toString('base64')!==data.world)throw Error('invalid world data');
    const entries=Object.entries(data.guestProfiles||{}).filter(([id])=>VALID_GUEST_KEY.test(id)).slice(0,PROFILE_LIMIT);
    rooms.push({
     code,world:Uint8Array.from(bytes),members:new Set(),
     guestProfiles:new Map(entries.map(([id,p])=>[id,sanitizeProfile(p)])),
     ...protection.decode(data.security),
     createdAt:Number.isSafeInteger(data.createdAt)?data.createdAt:Date.now()
    });
   }catch(e){console.error('[room-storage] ignored invalid snapshot '+name+': '+e.message)}
  }
  if(fs.existsSync(playerFile)){
   const saved=JSON.parse(fs.readFileSync(playerFile,'utf8'));
   for(const [key,value] of Object.entries(saved)){
    if(VALID_GUEST_KEY.test(key))players.set(key,economy.sanitizeProgress(value));
   }
  }
  const legacy=new Map();
  for(const room of rooms)for(const [key,p] of room.guestProfiles){
   if(players.has(key))continue;
   if(!legacy.has(key))legacy.set(key,{});
   legacy.get(key)[room.code]=p.progress;
  }
  for(const [key,records] of legacy)players.set(key,mergeLegacy(records));
  return rooms;
 }
 function snapshot(room){
  if(!enabled)return null;
  if(!room.guestProfiles)room.guestProfiles=new Map();
  for(const ws of room.members||[])if(ws.guestKey&&ws.profile){
   room.guestProfiles.set(ws.guestKey,sanitizeProfile(ws.profile));
  }
  return {
   version:1,code:room.code,createdAt:room.createdAt||Date.now(),
   updatedAt:Date.now(),world:Buffer.from(room.world).toString('base64'),
   security:protection.encode(room),
   guestProfiles:Object.fromEntries([...room.guestProfiles].slice(0,PROFILE_LIMIT).map(([id,p])=>[id,sanitizeProfile(p)]))
  };
 }
 function write(room){
  if(!enabled)return;
  const data=snapshot(room),dest=filename(room.code);
  const tmp=dest+'.'+process.pid+'.tmp';
  try{
   fs.writeFileSync(tmp,JSON.stringify(data),{mode:0o600});
   fs.renameSync(tmp,dest);
   writePlayers();
   return true;
  }catch(e){
   console.error('[room-storage] snapshot write failed:',e.message);
   try{fs.unlinkSync(tmp)}catch{}
  }
 }
 function checkpoint(room){
  if(!enabled)return false;
  const ok=write(room)===true;
  if(ok){clearTimeout(pending.get(room.code));pending.delete(room.code)}
  else schedule(room);
  return ok;
 }
 function schedule(room){
  if(!enabled)return;
  const old=pending.get(room.code);
  if(old)clearTimeout(old);
  const timer=setTimeout(()=>{pending.delete(room.code);write(room)},250);
  timer.unref?.();
  pending.set(room.code,timer);
 }
 function flush(rooms){
  if(!enabled)return;
  for(const timer of pending.values())clearTimeout(timer);
  pending.clear();
  for(const room of rooms)write(room);
 }
 return {enabled,load,schedule,checkpoint,flush,progressFor,hasCode:code=>enabled&&VALID_CODE.test(code)&&fs.existsSync(filename(code)),
  resolveDeviceKey:devices.resolveDeviceKey,issueDeviceLink:devices.issueDeviceLink,
  redeemDeviceLink:devices.redeemDeviceLink};
}
module.exports={createRoomStore,sanitizeProfile,guestKey,validToken};
