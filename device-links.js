'use strict';
// A device-to-device identity hand-off for BLOKORIA 2.0 LAB.
// NOT a recoverable cloud account: original device must be available to issue a code.
// Codes are 80 random bits, valid for 10 minutes, used once, stored only by SHA-256.
const {randomBytes,createHash}=require('node:crypto');
const KEY=/^[a-f0-9]{64}$/,RAW=/^[A-F0-9]{20}$/,TTL=10*60*1000;
const validKey=value=>typeof value==='string'&&KEY.test(value);
function makeCode(){
 const raw=randomBytes(10).toString('hex').toUpperCase();
 return raw.match(/.{4}/g).join('-');
}
function parseCode(value){
 if(typeof value!=='string'||value.length>40)return null;
 const raw=value.toUpperCase().replace(/[\s-]/g,'');
 return RAW.test(raw)?raw:null;
}
function codeHash(raw){return createHash('sha256').update('blokoria-device-link-v1:'+raw).digest('hex')}
// Used ONLY for standalone/local tests. Production uses PostgreSQL transactions.
function createMemoryDeviceLinks(){
 const aliases=new Map(),codes=new Map();
 return {
  async resolveDeviceKey(deviceKey){return aliases.get(deviceKey)||deviceKey},
  async issueDeviceLink(principalKey){
   if(!validKey(principalKey))return null;
   const code=makeCode(),now=Date.now();
   for(const [hash,item] of codes)if(item.principalKey===principalKey||item.expiresAt<=now)codes.delete(hash);
   codes.set(codeHash(parseCode(code)),{principalKey,expiresAt:now+TTL});
   return {code,expiresAt:now+TTL};
  },
  async redeemDeviceLink(code,deviceKey){
   const raw=parseCode(code);
   if(!raw||!validKey(deviceKey))return {ok:false,reason:'invalid'};
   const hash=codeHash(raw),entry=codes.get(hash);
   if(!entry||entry.expiresAt<=Date.now())return {ok:false,reason:'expired'};
   if(entry.principalKey===deviceKey)return {ok:false,reason:'same'};
   if(aliases.has(deviceKey)&&aliases.get(deviceKey)!==entry.principalKey)return {ok:false,reason:'already-linked'};
   aliases.set(deviceKey,entry.principalKey);codes.delete(hash);
   return {ok:true};
  }
 };
}
module.exports={validKey,makeCode,parseCode,codeHash,createMemoryDeviceLinks,TTL};
