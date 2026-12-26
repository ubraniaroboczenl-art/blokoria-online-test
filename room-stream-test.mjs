import assert from 'node:assert/strict';
import stream from './room-stream.js';
import adventure from './adventure.js';

const room = { members: new Set() };
const peer = { room, pid:'peer', nick:'Test', compact:true, profile:{shieldUntil:Date.now()+10000, hp:5, maxHp:5, team:'none', pet:'none', mobKills:0, pvpKills:0, score:0, stars:5} };
room.members.add(peer);
const legacy = { room };
const packet = (p, state, now=0) => JSON.parse(stream.adventurePacket(p,state,now));
const snapshot = () => adventure.snapshot(room);
const initial = snapshot();
assert.equal(packet(peer,initial).type, 'adv_state');
assert.equal(packet(legacy,initial).type,'adv_state');
const later = snapshot();
later.worldClock = 1;
later.profiles[0].shieldMs -= 500;
assert.deepEqual(packet(peer,later,500),{type:'adv_clock',worldClock:1});
assert.deepEqual(packet(legacy,later,500),later);
assert.equal(packet({room,compact:true},later,500).type,'adv_state');
assert.equal(packet(peer,later,6000).type,'adv_state');
for (const change of [
  () => peer.profile.shieldUntil+=5000,
  () => peer.profile.hp--,
  () => peer.profile.pet='fox',
  () => room.adventure.monsters[0].x+=0.1,
  () => room.adventure.monsters[0].hits.set('peer',Date.now()),
  () => room.adventure.weather='rain',
]) {
  change();
  assert.equal(packet(peer,snapshot(),6200).type,'adv_state');
  assert.equal(packet(peer,snapshot(),6400).type,'adv_clock');
}
assert.deepEqual(stream.motionPacket({id:'p',nick:'Ada',x:1,y:2,z:3,yaw:4}),{type:'move',pos:['p',1,2,3,4]});
console.log('PASS compact clocks, shields, damage, pets, monster changes, assist, weather and legacy clients');
