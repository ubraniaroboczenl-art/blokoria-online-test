import assert from 'node:assert/strict';
import wardrobe from './wardrobe.js';
import economy from './online-economy.js';
import storage from './room-storage.js';
import adventure from './adventure.js';
import energy from './expedition-energy.js';
const p=economy.freshProgress(),room={members:new Set()};
const ws={pid:'hero',nick:'Hero',profile:{progress:p}};
for(let i=0;i<4;i++){
 const member=i?{pid:'other'+i,profile:{progress:economy.freshProgress()}}:ws;
 wardrobe.initialize(member.profile.progress,room);
 assert.equal(member.profile.progress.wardrobe.look.suit,i);
 room.members.add(member);
}
const look={body:1,cut:3,hair:5,tone:2,suit:4};
const buy={revision:0,look,price:20,balance:25,buy:true};
for(const patch of [{buy:false},{balance:100},{price:0},{price:-1},{revision:1},{look:null},...['suit','body','hair','cut','tone'].flatMap(k=>[-1,99,1.5,'1',null].map(x=>({look:{...look,[k]:x}})))]){
 const before=structuredClone(p);
 assert.ok(wardrobe.change(p,{...buy,...patch}));
 assert.deepEqual(before,p);
}
energy.spend(p,10);p.expedition.loot=23;
assert.equal(wardrobe.change(p,buy),null);
assert.equal(p.coins,5);assert.equal(p.expedition.loot,3);
assert.equal(wardrobe.change(p,buy),'stale');
assert.equal(wardrobe.change(p,{...buy,revision:1,price:60,balance:5,look:{...look,suit:5}}),'funds');
assert.equal(wardrobe.change(p,{revision:1,price:0,look:{...look,suit:2}}),null);
assert.equal(wardrobe.change(p,{revision:2,price:0,look}),null);
assert.equal(p.coins,5);
assert.deepEqual(economy.sanitizeProgress(p),p);
assert.equal(storage.sanitizeProfile(ws.profile).progress.wardrobe,undefined);
assert.equal(wardrobe.sanitize({look,owned:[6,6,12]}).look.suit,0);
const publicView=adventure.snapshot(room).profiles[0];
assert.deepEqual(publicView.look,look);
for(const key of ['owned','coins','wardrobe','revision'])assert.equal(publicView[key],undefined);
console.log('PASS distinct defaults, valid options, stale/invalid offers, coins, permanent unlocks, private ownership');

// Exercise the actual remote-player mesh, including yaw and equipped gear.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const model={};
runInNewContext(html.match(/const FACES=.*\n/)[0]+html.slice(html.indexOf('function drawCube('),html.indexOf('/* end avatar89 */')),model);
function mesh(appearance,gear={},yaw=0){
 const vertices=[];
 model.drawPlayer89(vertices,{x:20,y:5.62,z:20,yaw},{...gear,look:appearance});
 assert.ok(vertices.length>0&&vertices.length%216===0&&vertices.every(Number.isFinite));
 return vertices;
}
const baseline=mesh(look);
for(const field of Object.keys(look))assert.notDeepEqual(mesh({...look,[field]:0}),baseline);
for(let suit=0;suit<7;suit++)for(let cut=0;cut<6;cut++){
 mesh({...look,suit,cut,body:cut%3},{blade:2,armor:1,team:'red'},cut*Math.PI/4);
}
console.log('PASS remote avatar geometry for all outfits and hairstyles with armour and blade');
