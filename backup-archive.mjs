// Shared archive codec and validation for manual restores and unattended checks.
import {isDeepStrictEqual} from 'node:util';
import {createCipheriv,createDecipheriv,randomBytes,scryptSync} from 'node:crypto';
import {constants,openSync,closeSync,readFileSync,fstatSync} from 'node:fs';
import safetyBackup from './safety-backup.js';
import economy from './online-economy.js';
export const MAX_FILE=120*1024*1024,MAX_ROOMS=25000;
const KEY=/^[a-f0-9]{64}$/,CODE=/^[A-F0-9]{6}$/;
export function encrypt(value,PASSWORD){
 const salt=randomBytes(16),iv=randomBytes(12),key=scryptSync(PASSWORD,salt,32);
 const cipher=createCipheriv('aes-256-gcm',key,iv);
 const encrypted=Buffer.concat([cipher.update(Buffer.from(JSON.stringify(value))),cipher.final()]);
 return Buffer.from(JSON.stringify({version:1,salt:salt.toString('base64'),iv:iv.toString('base64'),
  tag:cipher.getAuthTag().toString('base64'),ciphertext:encrypted.toString('base64')}));
}
function decrypt(file,PASSWORD){
 if(file.length>MAX_FILE)throw Error('Encrypted file is too large');
 const env=JSON.parse(file.toString('utf8'));
 if(env.version!==1)throw Error('Unsupported encrypted backup version');
 const salt=Buffer.from(env.salt,'base64'),iv=Buffer.from(env.iv,'base64'),tag=Buffer.from(env.tag,'base64');
 if(salt.length!==16||iv.length!==12||tag.length!==16)throw Error('Invalid encryption header');
 const decipher=createDecipheriv('aes-256-gcm',scryptSync(PASSWORD,salt,32),iv);
 decipher.setAuthTag(tag);
 const obj=JSON.parse(Buffer.concat([decipher.update(Buffer.from(env.ciphertext,'base64')),decipher.final()]).toString('utf8'));
 if(obj.format!==(obj.guard?.registry?'blokoria-pg-backup-v4':'blokoria-pg-backup-v3'))throw Error('Unsafe legacy backup: no verifiable profile generations');
 const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
 if(!uuid.test(obj.guard?.origin)||!/^\d+$/.test(obj.guard.generation)||
    (obj.guard.registry!=null&&!uuid.test(obj.guard.registry)))throw Error('Invalid source identity');
 if(!Array.isArray(obj.rooms)||!Array.isArray(obj.players))throw Error('Invalid backup content');
 if(obj.rooms.length>MAX_ROOMS)throw Error('Too many rooms to restore');
 return obj;
}

export function readArchive(path,password,{privateFile=false}={}){
 const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 let obj;
 try{
  const stat=fstatSync(fd);
  if(!stat.isFile()||stat.size>MAX_FILE||!stat.size)throw Error('Invalid archive file');
  if(privateFile&&(stat.mode&0o077)!==0)throw Error('Archive is not private');
  obj=decrypt(readFileSync(fd),password);
 }finally{closeSync(fd)}
  // Validate content before opening transaction. Encryption tag prevents tampering.
  const seen=new Set();
  for(const item of obj.rooms){
   const code=String(item.code||'').trim();
   if(!CODE.test(code)||seen.has(code))throw Error('Invalid or duplicate room code');
   seen.add(code);
   const world=Buffer.from(item.world||'','base64');
   if(world.length!==30400)throw Error('Invalid room world length');
   if(!item.guest_profiles||typeof item.guest_profiles!=='object'||Array.isArray(item.guest_profiles))throw Error('Invalid profiles');
   if(!item.room_security||typeof item.room_security!=='object'||Array.isArray(item.room_security))throw Error('Invalid room security');
  }
  const players=new Set();
  for(const item of obj.players){
   const key=item.principal_key;
   if(typeof key!=='string'||!KEY.test(key)||players.has(key))throw Error('Invalid or duplicate character');
   players.add(key);
   if(typeof item.session_epoch!=='string'||(item.session_epoch!==''&&!/^[a-f0-9-]{36}$/.test(item.session_epoch)))
    throw Error('Invalid character incarnation');
   if(!Number.isSafeInteger(item.revision)||item.revision<0||item.revision>2147483647)throw Error('Invalid revision');
   if(!item.legacy||typeof item.legacy!=='object'||Array.isArray(item.legacy))throw Error('Invalid legacy snapshot');
   for(const room of Object.keys(item.legacy))if(!CODE.test(room))throw Error('Invalid legacy room');
   if(!isDeepStrictEqual(item.progress,economy.sanitizeProgress(item.progress)))throw Error('Invalid shared progress');
  }
  if(obj.blocks!==undefined)safetyBackup.validate(obj.blocks,players,true);
  return obj;
}
