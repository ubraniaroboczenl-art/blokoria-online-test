// Used only by the synthetic restore tests. The returned file is subsequently
// restored through the ordinary CLI, including after destruction of the source.
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,readFile,readdir,writeFile,symlink,unlink,stat,chmod,utimes} from 'node:fs/promises';
import {join} from 'node:path';
import {rm} from 'node:fs/promises';
import {publishReplica} from './backup-replica.mjs';
import {readArchive,encrypt} from './backup-archive.mjs';

export async function testCycle(dir,source,passphrase,independent){
 const {rows}=await source.pool.query('SELECT origin FROM blokoria_restore_guard WHERE singleton');
 const origin=rows[0].origin;
 const format=independent?'v4':'v3';
 const vault=await mkdtemp(join(dir,'vault-'));
 const env={...process.env,BLOKORIA_BACKUP_DATABASE_URL:source.url,BLOKORIA_BACKUP_DIR:vault,
  BLOKORIA_BACKUP_ORIGIN:origin,BLOKORIA_BACKUP_PASSPHRASE:passphrase,BLOKORIA_BACKUP_FORMAT:format};
 async function tick(action,overrides={},expected=''){
  const vars={...env,...overrides};
  if(action!=='run'){
   delete vars.BLOKORIA_BACKUP_DATABASE_URL;
   delete vars.BLOKORIA_REGISTRY_URL;
   delete vars.BLOKORIA_REGISTRY_KEY;
   delete vars.BLOKORIA_MODERATION_KEY;
  }
  const reply=await promisify(execFile)(process.execPath,['backup-cycle.mjs',action],{
   env:vars,cwd:new URL('./',import.meta.url),timeout:20000}).catch(err=>err);
  for(const secret of [passphrase,origin,source.url,env.BLOKORIA_REGISTRY_KEY,env.BLOKORIA_MODERATION_KEY].filter(Boolean))
   assert(!(reply.stdout+reply.stderr).includes(secret),'private value leaked');
  if(expected){
   assert.equal(reply.code,2);
   assert.equal(reply.stdout,'');
   assert.deepEqual(JSON.parse(reply.stderr),{status:'ALERT',code:expected});
   return;
  }
  assert.equal(reply.stderr,'');
  const message=JSON.parse(reply.stdout);
  assert.equal(message.status,'OK');
  return message;
 }
 const mark=async(folder,id)=>writeFile(join(folder,'.blokoria-origin'),id+'\n',{mode:0o600});
 await tick('run',{},'STORAGE');
 await mark(vault,randomUUID());
 await tick('run',{},'WRONG_VOLUME');
 await mark(vault,origin);
 await tick('check',{},'MISSING');
 await tick('run',{BLOKORIA_BACKUP_DATABASE_URL:'postgres://lab@127.0.0.1:1/unreachable'},'EXPORT_FAILED');
 assert.deepEqual(await readdir(vault),['.blokoria-origin']);
 const replies=await Promise.all([tick('run'),tick('run')]);
 assert.deepEqual(replies.map(r=>r.result).sort(),['existing','published']);
 const verified=await tick('check');
 assert.equal(verified.snapshot,replies[0].snapshot);
 assert.equal(verified.snapshot,replies[1].snapshot);
 const name='blokoria-'+verified.snapshot.slice(0,10)+'.enc';
 const archive=join(vault,name);
 assert.deepEqual((await readdir(vault)).sort(),['.blokoria-origin',name]);
 const original=await readFile(archive);
 assert.equal((await stat(archive)).mode&0o777,0o600);
 assert.equal((await tick('run')).result,'existing');
 assert.deepEqual(await readFile(archive),original);
 await tick('check',{BLOKORIA_BACKUP_PASSPHRASE:randomBytes(32).toString('hex')},'UNREADABLE_ARCHIVE');
 const data=readArchive(archive,passphrase);
 assert.equal(data.players.length,4);
 assert.equal(data.rooms.length,3);
 console.log('PASS '+format+' scheduled export, concurrent runs, private single archive and independent check');

 // Fault injection uses a second test directory. Never modify the good file.
 const bad=await mkdtemp(join(dir,'bad-'));
 const overrides={BLOKORIA_BACKUP_DIR:bad};
 await mark(bad,origin);
 const path=join(bad,name);
 await symlink(archive,path);
 await tick('check',overrides,'UNREADABLE_ARCHIVE');
 await unlink(path);
 await writeFile(path,original.subarray(0,100),{mode:0o600});
 await tick('check',overrides,'UNREADABLE_ARCHIVE');
 await tick('run',overrides,'UNREADABLE_ARCHIVE');
 assert.equal((await stat(path)).size,100);
 const envelope=JSON.parse(original);
 const body=Buffer.from(envelope.ciphertext,'base64');
 body[30]^=1;
 await writeFile(path,JSON.stringify({...envelope,ciphertext:body.toString('base64')}));
 await tick('check',overrides,'UNREADABLE_ARCHIVE');
 await writeFile(path,encrypt({...data,guard:{...data.guard,origin:randomUUID()}},passphrase));
 await tick('check',overrides,'WRONG_SOURCE');
 await writeFile(path,encrypt({...data,rooms:[]},passphrase));
 await tick('check',overrides,'EMPTY_SNAPSHOT');
 await writeFile(path,encrypt({...data,exportedAt:new Date(Date.now()+3600000).toISOString()},passphrase));
 await tick('check',overrides,'FUTURE');
 const past=new Date(Date.now()-27*3600000).toISOString();
 const old=encrypt({...data,exportedAt:past},passphrase);
 await writeFile(path,old);
 await tick('check',overrides,'DATE_MISMATCH');
 await unlink(path);
 const previous=join(bad,'blokoria-'+past.slice(0,10)+'.enc');
 await writeFile(previous,old,{mode:0o600});
 await utimes(previous,new Date(),new Date());
 await tick('check',overrides,'STALE');
 await tick('run',overrides);
 await tick('check',overrides);
 assert.deepEqual(await readFile(previous),old);
 await chmod(bad,0o755);
 await tick('check',overrides,'UNSAFE_DIRECTORY');
 await chmod(bad,0o700);
 console.log('PASS '+format+' alerts for missing, stale, future, corrupt, empty and wrong-source copies, successful retry kept prior file');
 // Use the replica for all following restores, including after loss of the
 // primary. The local fixture never writes outside its private directories.
 const replica=await mkdtemp(join(dir,'replica-'));
 const config={BLOKORIA_REPLICA_DIR:replica};
 const copy=join(replica,name);
 await tick('replicate',config,'STORAGE');
 await mark(replica,randomUUID());
 await tick('replicate',config,'WRONG_VOLUME');
 await mark(replica,origin);
 await tick('replicate',config,'SAME_FILESYSTEM');
 assert.deepEqual(await readdir(replica),['.blokoria-origin']);
 let shm;
 try{
  try{shm=await mkdtemp('/dev/shm/blokoria-ci-')}
  catch(error){
   if(process.env.GITHUB_ACTIONS==='true'||!['EACCES','EROFS','ENOENT'].includes(error.code))throw error;
  }
  if(shm){
   await mark(shm,origin);
   const sourceFile=join(shm,name);
   const options={...config,BLOKORIA_BACKUP_DIR:shm};
   await writeFile(sourceFile,original.subarray(0,10),{mode:0o600});
   await tick('replicate',options,'UNREADABLE_ARCHIVE');
   assert.deepEqual(await readdir(replica),['.blokoria-origin']);
   await writeFile(sourceFile,original);
   await chmod(replica,0o755);
   await tick('replicate',options,'UNSAFE_DIRECTORY');
   await chmod(replica,0o700);
   await symlink(archive,copy);
   await tick('replicate',options,'REPLICA_FAILED');
   await unlink(copy);
   await writeFile(copy,original.subarray(0,100),{mode:0o600});
   await tick('replicate',options,'REPLICA_FAILED');
   assert.equal((await stat(copy)).size,100);
   await unlink(copy);
   const runs=await Promise.all([tick('replicate',options),tick('replicate',options)]);
   assert.deepEqual(runs.map(r=>r.result).sort(),['existing','replicated']);
   assert.equal((await tick('replicate',options)).result,'existing');
   console.log('PASS '+format+' cross-filesystem replica CLI, isolation, damaged input, collision and concurrent publish');
  }else{
   // Sandboxes without writable tmpfs can still exercise atomic publication.
   // There is deliberately no same-device override in the production CLI.
   const publish=()=>publishReplica(vault,replica,name,path=>{
    assert.equal(readArchive(path,passphrase,{privateFile:true}).exportedAt,verified.snapshot);
   });
   await symlink(archive,copy);
   await assert.rejects(publish());
   await unlink(copy);
   await writeFile(copy,original.subarray(0,100),{mode:0o600});
   await assert.rejects(publish());
   assert.equal((await stat(copy)).size,100);
   await unlink(copy);
   assert.deepEqual((await Promise.all([publish(),publish()])).sort(),['existing','replicated']);
   assert.equal(await publish(),'existing');
   console.log('PASS '+format+' replica publication and collisions locally; separate mount CLI requires writable tmpfs in CI');
  }
 }finally{if(shm)await rm(shm,{recursive:true,force:true})}
 assert.deepEqual((await readdir(replica)).sort(),['.blokoria-origin',name]);
 assert.equal((await stat(copy)).mode&0o777,0o600);
 assert.deepEqual(await readFile(copy),original);
 await unlink(archive);
 assert.equal((await tick('check',{BLOKORIA_BACKUP_DIR:replica})).snapshot,verified.snapshot);
 return copy;
}
