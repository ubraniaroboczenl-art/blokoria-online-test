// One invocation per timer tick. No activation, deletion of archives, or network notifications.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {isAbsolute,join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {link,lstat,open,readFile,readdir,realpath,unlink} from 'node:fs/promises';
import {readArchive} from './backup-archive.mjs';
import {constants as fs} from 'node:fs';
import {publishReplica} from './backup-replica.mjs';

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
 await markerCheck(directory);
}
async function markerCheck(path){
 const marker=join(path,'.blokoria-origin');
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
async function check(path=directory){
 const last=(await readdir(path)).filter(n=>daily.test(n)).sort().at(-1);
 if(!last)fail('MISSING');
 const {time,iso}=inspect(join(path,last));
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

// Pin both mounts for the entire copy, including the directory fsync.
// Linux /proc/self/fd keeps a lazy unmount from redirecting writes.
async function replicate(){
 const target=process.env.BLOKORIA_REPLICA_DIR;
 if(!target||!isAbsolute(target)||process.env.BLOKORIA_BACKUP_DATABASE_URL||
    process.env.BLOKORIA_CURRENT_DATABASE_URL||process.env.BLOKORIA_REGISTRY_URL)fail('CONFIG');
 const flags=fs.O_RDONLY|fs.O_DIRECTORY|fs.O_NOFOLLOW;
 const handles=[];
 async function pin(path){
  if(await realpath(path)!==path)fail('UNSAFE_DIRECTORY');
  const handle=await open(path,flags);
  handles.push(handle);
  const meta=await handle.stat(),root='/proc/self/fd/'+handle.fd;
  if(meta.mode&0o077||await realpath(root)!==path)fail('UNSAFE_DIRECTORY');
  await markerCheck(root);
  return {root,dev:meta.dev};
 }
 try{
  const source=await pin(directory),dest=await pin(target);
  if(source.dev===dest.dev)fail('SAME_FILESYSTEM');
  const snapshot=await check(source.root);
  const name=filename(snapshot.snapshot);
  let result;
  try{
   result=await publishReplica(source.root,dest.root,name,path=>{
    if(inspect(path).iso!==snapshot.snapshot)fail('DATE_MISMATCH');
   });
  }catch(error){
   if(error instanceof Alarm)throw error;
   fail('REPLICA_FAILED');
  }
  const verified=await check(dest.root);
  if(verified.snapshot!==snapshot.snapshot)fail('REPLICA_FAILED');
  if(await realpath(source.root)!==directory||await realpath(dest.root)!==target)fail('WRONG_VOLUME');
  return {result,...verified};
 }finally{await Promise.all(handles.map(handle=>handle.close()))}
}

const action=process.argv[2];
try{
 if(!['run','check','replicate'].includes(action))fail('CONFIG');
 await volume();
 const report=action==='replicate'?await replicate():
  {result:action==='run'?await run():'checked',...await check()};
 console.log(JSON.stringify({status:'OK',...report}));
}catch(error){
 // Avoid disclosing raw child output, database URLs, paths or identities.
 console.error(JSON.stringify({status:'ALERT',code:error instanceof Alarm?error.message:'STORAGE'}));
 process.exitCode=2;
}
