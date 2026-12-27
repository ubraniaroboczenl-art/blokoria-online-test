// Publish ciphertext without replacing any existing daily copy. Input directories
// are pinned by the CLI. This module never receives credentials or opens a DB.
import {constants as fs} from 'node:fs';
import {open,link,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {MAX_FILE} from './backup-archive.mjs';

async function encryptedBytes(path){
 const handle=await open(path,fs.O_RDONLY|fs.O_NOFOLLOW|fs.O_NONBLOCK);
 try{
  const meta=await handle.stat();
  if(!meta.isFile()||meta.mode&0o077||!meta.size||meta.size>MAX_FILE)throw Error('Invalid file');
  const bytes=await handle.readFile();
  if(bytes.length!==meta.size)throw Error('Size changed');
  return bytes;
 }finally{await handle.close()}
}

export async function publishReplica(source,target,name,validate){
 const bytes=await encryptedBytes(join(source,name));
 const destination=join(target,name);
 const temp=join(target,'.blokoria-'+randomUUID()+'.partial');
 const verify=async path=>{
  if(!(await encryptedBytes(path)).equals(bytes))throw Error('Different ciphertext');
  validate(path);
 };
 let created=false;
 try{
  let result='existing';
  try{
   await verify(destination);
  }catch(error){
   if(error.code!=='ENOENT')throw error;
   const handle=await open(temp,'wx',0o600);
   created=true;
   try{await handle.writeFile(bytes);await handle.sync()}finally{await handle.close()}
   await verify(temp);
   try{await link(temp,destination);result='replicated'}
   catch(error){if(error.code!=='EEXIST')throw error}
   await verify(destination);
  }
  const dir=await open(target,'r');
  try{await dir.sync()}finally{await dir.close()}
  return result;
 }finally{
  if(created)await unlink(temp);
 }
}
