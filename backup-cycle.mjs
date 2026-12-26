// One invocation per timer tick. No activation, deletion of archives, or network notifications.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {isAbsolute,join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {link,lstat,open,readFile,readdir,realpath,unlink} from 'node:fs/promises';
import {readArchive} from './backup-archive.mjs';

const hour=3600000;
const daily=/^blokoria-(\d{4}-\d{2}-\d{2})\.enc$/;
const filename=iso=>'blokoria-'+iso.slice(0,10)+'.enc';
const directory=process.env.BLOKORIA_BACKUP_DIR;
const origin=process.env.BLOKORIA_BACKUP_ORIGIN;
const version=process.env.BLOKORIA_BACKUP_FORMAT;
const password=process.env.BLOKORIA_BACKUP_PASSPHRASE;
class Alarm extends Error {}
function fail(code){throw new Alarm(code)}

async function volume(){
 if(!directory||!isAbsolute(directory)||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(origin||'')||
    !['v3','v4'].includes(version)||!password||password.length<24)fail('CONFIG');
 const stat=await lstat(directory);
 if(!stat.isDirectory()||stat.mode&0o077||await realpath(directory)!==directory)fail('UNSAFE_DIRECTORY');
 // A missing mount must not redirect backups onto the worker's local disk.
 const marker=join(directory,'.blokoria-origin');
 const info=await lstat(marker);
 if(!info.isFile()||info.size>64||(await readFile(marker,'utf8')).trim()!==origin)fail('WRONG_VOLUME');
}
function inspect(path){
 let data;
 try{data=readArchive(path,password,{privateFile:true})}catch{fail('UNREADABLE_ARCHIVE')}
 if(data.guard?.origin!==origin||data.format!=='blokoria-pg-backup-'+version)fail('WRONG_SOURCE');
 const time=Date.parse(data.exportedAt);
 if(!Number.isFinite(time)||new Date(time).toISOString()!==data.exportedAt)fail('BAD_TIMESTAMP');
 if(time>Date.now()+5*60000)fail('FUTURE');
 if(!data.rooms.length||!data.players.length)fail('EMPTY_SNAPSHOT');
 return {time,iso:data.exportedAt};
}
async function check(){
 const last=(await readdir(directory)).filter(n=>daily.test(n)).sort().at(-1);
 if(!last)fail('MISSING');
 const {time,iso}=inspect(join(directory,last));
 if(last!==filename(iso))fail('DATE_MISMATCH');
 const now=Date.now();
 if(now-time>26*hour||last<filename(new Date(now-2*hour).toISOString()))fail('STALE');
 return {snapshot:iso,ageMinutes:Math.max(0,Math.floor((now-time)/60000))};
}
async function sync(path){
 const handle=await open(path,'r');
 try{await handle.sync()}finally{await handle.close()}
}
async function run(){
 const source=process.env.BLOKORIA_BACKUP_DATABASE_URL;
 if(!source||process.env.BLOKORIA_CURRENT_DATABASE_URL||
   Boolean(process.env.BLOKORIA_REGISTRY_URL)!==(version==='v4')||
   (version==='v4'&&(!process.env.BLOKORIA_REGISTRY_KEY||!process.env.BLOKORIA_MODERATION_KEY)))fail('CONFIG');
 const today=filename(new Date().toISOString());
 if((await readdir(directory)).includes(today))return 'existing';
 const temp=join(directory,'.blokoria-'+randomUUID()+'.partial');
 try{
  try{
   await promisify(execFile)(process.execPath,[fileURLToPath(new URL('./encrypted-backup.mjs',import.meta.url)),'export',temp],
    {timeout:300000,killSignal:'SIGKILL',maxBuffer:65536});
  }catch{fail('EXPORT_FAILED')}
  const {iso}=inspect(temp);
  await sync(temp);
  // Atomic publish without replacement. Concurrent invocations can race
  // here, but the loser must validate the published file as well.
  let result='published';
  try{await link(temp,join(directory,filename(iso)))}
  catch(error){
   if(error.code!=='EEXIST')throw error;
   result='existing';
  }
  await sync(directory);
  return result;
 }finally{
  await unlink(temp).catch(error=>{if(error.code!=='ENOENT')throw error});
 }
}

const action=process.argv[2];
try{
 if(!['run','check'].includes(action))fail('CONFIG');
 await volume();
 const result=action==='run'?await run():'checked';
 console.log(JSON.stringify({status:'OK',result,...await check()}));
}catch(error){
 // Avoid disclosing raw child output, database URLs, paths or identities.
 console.error(JSON.stringify({status:'ALERT',code:error instanceof Alarm?error.message:'STORAGE'}));
 process.exitCode=2;
}
