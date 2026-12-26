// An isolated CI-only encryption/export/import test. No production data.
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import pg from 'pg';
import {randomBytes} from 'node:crypto';
const {Client}=pg;
const SOURCE=process.env.BLOKORIA_TEST_POSTGRES_URL;
if(!SOURCE)throw Error('Missing disposable test database');
assert(['localhost','127.0.0.1'].includes(new URL(SOURCE).hostname)&&!new URL(SOURCE).search);
const adminUrl=new URL(SOURCE),destination=new URL(SOURCE);
const name='lab_roundtrip_'+randomBytes(8).toString('hex');
adminUrl.pathname='/postgres';destination.pathname='/'+name;
const PASSPHRASE='CI-only-unique-passphrase-2026-never-use-for-real-data';
const dir=await mkdtemp(join(tmpdir(),'blokoria-encrypted-backup-'));
const file=join(dir,'rooms-and-devices.enc');
async function cli(mode,url,{password=PASSPHRASE,expectFailure=false}={}){
 const env={...process.env,BLOKORIA_BACKUP_DATABASE_URL:String(url),BLOKORIA_CURRENT_DATABASE_URL:SOURCE,
  BLOKORIA_BACKUP_PASSPHRASE:password,BLOKORIA_RESTORE_CONFIRM:'RESTORE_TO_EMPTY_DATABASE'};
 const proc=spawn(process.execPath,['encrypted-backup.mjs',mode,file],{
  cwd:new URL('./',import.meta.url),env,stdio:['ignore','pipe','pipe']});
 let output='';
 for(const stream of [proc.stdout,proc.stderr])stream.on('data',part=>{output+=String(part)});
 const status=await new Promise(resolve=>proc.once('close',resolve));
 if(expectFailure){assert.notEqual(status,0,'Expected backup operation to be refused');return}
 if(status!==0)throw Error('Encrypted backup '+mode+' failed: '+output.slice(-3000));
 console.log(output.split('\n').filter(x=>x.startsWith('PASS')).join('\n'));
}
async function query(client,sql){return (await client.query(sql)).rows}
const src=new Client({connectionString:SOURCE}),target=new Client({connectionString:String(destination)});
let admin,created=false;
try{
 admin=new Client({connectionString:String(adminUrl)});
 await admin.connect();
 await admin.query('CREATE DATABASE '+name);
 created=true;
 await src.connect();await target.connect();
 const playerSql='SELECT principal_key,progress,revision,legacy FROM blokoria_player_progress ORDER BY principal_key';
 const playersBefore=await query(src,playerSql);
 assert.ok(playersBefore.some(p=>p.progress.gear?.blade===2&&p.progress.gear.armor===1&&p.progress.coins===45),'Backup includes gear and remaining coins');
 assert.ok(playersBefore.some(p=>p.progress.expedition?.packs===1&&p.progress.expedition.left===35),'Backup includes energy purchases');
 assert.equal(playersBefore.filter(p=>p.progress.guardiansClaimed).length,3,'Backup includes the three Guardians awards');
 assert.ok(playersBefore.some(p=>p.progress.rewards&&Object.keys(p.progress.rewards.mined).length),'Backup includes daily claims');
 assert.ok(playersBefore.some(p=>p.revision>0),'Backup includes earned balances');
 assert.ok(playersBefore.some(p=>Object.keys(p.legacy).length===2),'Backup includes original balances');
 const roomsBefore=await query(src,'SELECT code,encode(world,\'hex\') AS world,guest_profiles,room_security FROM blokoria_room_saves ORDER BY code');
 assert.ok(roomsBefore.some(r=>Object.values(r.guest_profiles).some(p=>p.hp===3&&p.mobWounds===1)),'Backup includes partially healed wounds');
 assert.ok(roomsBefore.some(r=>r.room_security.guardians?.helpers.length===3&&r.room_security.guardians.defeated===1),'Backup includes completed room mission');
 const linkedBefore=await query(src,'SELECT device_key,principal_key FROM blokoria_device_bindings ORDER BY device_key');
 assert.ok(roomsBefore.length>0,'An actual disposable saved room exists');
 assert.ok(linkedBefore.length>0,'One-time pairing produced a durable device identity');
 assert.equal((await query(src,'SELECT COUNT(*)::int AS n FROM blokoria_recovery_keys'))[0].n,1);
 await cli('export',SOURCE);
 const encrypted=await readFile(file);
 assert.ok(encrypted.length>50&&(((await stat(file)).mode&0o777)===0o600),'Owner-only encrypted backup file');
 assert.equal(encrypted.includes(Buffer.from(roomsBefore[0].world.slice(0,40))),false,'Raw room data is not included in encrypted backup');
 await cli('restore',destination,{password:'wrong-passphrase-for-this-test-is-over-24-chars',expectFailure:true});
 await cli('restore',destination);
 await cli('verify',destination);
 await cli('activate',destination);
 const roomsAfter=await query(target,'SELECT code,encode(world,\'hex\') AS world,guest_profiles,room_security FROM blokoria_room_saves ORDER BY code');
 const linkedAfter=await query(target,'SELECT device_key,principal_key FROM blokoria_device_bindings ORDER BY device_key');
 assert.deepEqual(await query(target,playerSql),playersBefore,'Backup restored shared progress and legacy archive exactly');
 assert.deepEqual(roomsAfter,roomsBefore,'Backup restored exact world, profiles and land rights');
 assert.deepEqual(linkedAfter,linkedBefore,'Backup restored linked device identities');
 assert.equal((await query(target,'SELECT COUNT(*)::int AS n FROM blokoria_link_codes'))[0].n,0,'One-time link codes are never restored');
 assert.equal((await query(target,'SELECT COUNT(*)::int AS n FROM blokoria_recovery_keys'))[0].n,0,'Recovery keys are never resurrected');
 await cli('restore',destination,{expectFailure:true});
 assert.deepEqual(await query(target,'SELECT code,encode(world,\'hex\') AS world,guest_profiles,room_security FROM blokoria_room_saves ORDER BY code'),roomsBefore);
 console.log('PASS encrypted backup roundtrip, wrong-key rejection and refusal to overwrite saved players');
}finally{
 await Promise.allSettled([src.end(),target.end()]);
 try{if(created)await admin.query('DROP DATABASE '+name)}finally{await admin?.end()}
 await rm(dir,{recursive:true,force:true});
}
