'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');

const manifest=JSON.parse(fs.readFileSync('manifest.webmanifest','utf8'));
assert.equal(manifest.id,'./','Stable installed identity');
assert.equal(manifest.start_url,'./','Launch within PWA scope');
assert.equal(manifest.scope,'./','Scoped web app');
assert.equal(manifest.display,'standalone');
assert.ok(manifest.name.includes('BLOKORIA'));
assert.ok(manifest.categories.includes('games'));
const declared=new Map(manifest.icons.map(icon=>[icon.sizes,icon]));
for(const dimension of [192,512]){
 const icon=declared.get(dimension+'x'+dimension);
 assert.ok(icon,'Missing icon '+dimension);
 assert.equal(icon.type,'image/png');
 const filename=path.resolve(icon.src.replace(/^\.\//,''));
 const bytes=fs.readFileSync(filename);
 assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a','Invalid PNG '+filename);
 assert.equal(bytes.readUInt32BE(16),dimension,'Width '+filename);
 assert.equal(bytes.readUInt32BE(20),dimension,'Height '+filename);
}
const serviceWorker=fs.readFileSync('service-worker.js','utf8');
assert.ok(serviceWorker.includes('self.addEventListener(\'install\''),'Offline caching enabled');
assert.ok(serviceWorker.includes('self.addEventListener(\'fetch\''),'PWA fetch handler');
const html=fs.readFileSync('index.html','utf8');
assert.ok(html.includes('rel="manifest" href="./manifest.webmanifest"'),'PWA manifest linked');
assert.ok(html.includes('name="application-name" content="BLOKORIA"'),'Native identity linked');
console.log('PASS BLOKORIA Windows PWA source, game identity, manifest, icons, offline cache');
