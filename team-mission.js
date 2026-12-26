'use strict';
// One shared expedition per room. Only accepted actions from the game server
// reach record(). The browser never supplies the counters, participants or prize.
const economy = require('./online-economy');
const GOALS = Object.freeze({ mined: 8, placed: 6, defeated: 1 });
const KEY = /^[a-f0-9]{64}$/;
const known = (key) => typeof key === 'string' && KEY.test(key);
// Each action that fills a slot can add one helper, or up to four on a kill.
// One extra action can supply a missing partner after all slots have filled.
const MAX_HELPERS = GOALS.mined + GOALS.placed + 4 * (GOALS.defeated + 1);

function decode(raw) {
  const mission = { mined: 0, placed: 0, defeated: 0, helpers: [] };
  if (!raw || typeof raw !== 'object') return mission;
  for (const [key, limit] of Object.entries(GOALS)) {
    if (Number.isSafeInteger(raw[key]) && raw[key] >= 0 && raw[key] <= limit) mission[key] = raw[key];
  }
  if (Array.isArray(raw.helpers))
    mission.helpers = [...new Set(raw.helpers.filter(known))].slice(0, MAX_HELPERS);
  return mission;
}
function ensure(room) {
  return (room.guardians ??= decode());
}
function complete(m) {
  return m.helpers.length >= 2 && Object.entries(GOALS).every(([k, n]) => m[k] === n);
}
function online(room) {
  return new Set([...room.members].map((p) => p.guestKey).filter(known)).size;
}
function grant(room, key, progress) {
  const m = ensure(room);
  return !!progress && complete(m) && m.helpers.includes(key) && economy.awardGuardians(progress);
}

// Send only counts and information about the recipient's own participation.
function sync(room, send, { finished = false, paid = new Set() } = {}) {
  const m = ensure(room);
  const shared = {
    type: 'mission_state',
    goals: GOALS,
    bonus: economy.GUARDIANS_BONUS,
    mined: m.mined,
    placed: m.placed,
    defeated: m.defeated,
    helpers: m.helpers.length,
    players: online(room),
    complete: complete(m),
    finished,
  };
  for (const p of room.members)
    send(p, {
      ...shared,
      identified: known(p.guestKey),
      helped: m.helpers.includes(p.guestKey),
      paidNow: paid.has(p),
    });
}

function record(room, kind, actors, send) {
  if (!Object.hasOwn(GOALS, kind) || online(room) < 2) return false;
  const m = ensure(room);
  if (complete(m)) return false;
  const keys = actors.filter((p) => room.members.has(p) && known(p.guestKey)).map((p) => p.guestKey);
  if (!keys.length) return false;
  const helpers = [...new Set([...m.helpers, ...keys])];
  // If one player filled all three objectives alone, another can still help
  // by performing a valid action. Never count that action twice.
  if (m[kind] < GOALS[kind]) m[kind]++;
  else if (m.helpers.length >= 2 || helpers.length === m.helpers.length) return false;
  m.helpers = helpers;
  const finished = complete(m),
    paid = new Set();
  if (finished)
    for (const member of room.members) {
      if (grant(room, member.guestKey, member.profile?.progress)) {
        paid.add(member);
        send(member, economy.state(member.profile));
      }
    }
  sync(room, send, { finished, paid });
  return true;
}
module.exports = { decode, grant, sync, record };
