'use strict';

// One immutable public snapshot per room update. Private inventory, plot
// permissions and transaction replies never enter this cache.
const encoded = new WeakMap();
function adventurePacket(ws, state, now = Date.now()) {
  let packet = encoded.get(state);
  if (!packet) {
    // Absolute send time is for the roar countdown, never a gameplay change.
    const { worldClock, profiles, sentAt, ...rest } = state;
    // The local countdown already runs between updates. Compare the actual
    // deadline so extensions and early cancellation are still sent at once.
    const deadlines = Array.from(ws.room.members, p => p.profile.shieldUntil);
    packet = {
      full: JSON.stringify(state),
      clock: JSON.stringify({ type: 'adv_clock', worldClock }),
      key: JSON.stringify([rest, profiles.map(({ shieldMs, ...p }) => p), deadlines]),
    };
    encoded.set(state, packet);
  }
  if (!ws.compact) return packet.full;
  if (ws.lastStateKey === packet.key && now - ws.lastFullAt < 6000) return packet.clock;
  ws.lastStateKey = packet.key;
  ws.lastFullAt = now;
  return packet.full;
}

function motionPacket(p) {
  return { type: 'move', pos: [p.id, p.x, p.y, p.z, p.yaw] };
}

function samePosition(a, b) {
  return a.x === b.x && a.y === b.y && a.z === b.z && a.yaw === b.yaw;
}

module.exports = { adventurePacket, motionPacket, samePosition };
