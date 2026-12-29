'use strict';

// Private operational signals only. This is the current database's footprint,
// not the size or free space of the provider's volume (WAL, logs, other DBs).
const HOUR = 3600000;
const DAY = 24 * HOUR;
const REFERENCE = 1000000000; // LAB reference in decimal bytes, not a discovery of the plan.
function size(value) {
  const n = Number(value);
  if (!/^[1-9][0-9]*$/.test(String(value)) || !Number.isSafeInteger(n))
    throw new Error('Invalid byte count');
  return n;
}
function createCapacityMonitor(store, {
  reference = process.env.BLOKORIA_DB_REFERENCE_BYTES,
  now = Date.now, schedule = setTimeout, cancel = clearTimeout,
  log = console.log, warn = console.warn,
} = {}) {
  let limit, invalid = false;
  try { limit = size(reference ?? REFERENCE); }
  catch { limit = REFERENCE; invalid = true; }
  let timer, stopped = false, running = false, status, failures = 0, lastLog = 0;
  let history = [];
  function record(bytes, at) {
    // Drop an old trend after a clock change, prolonged downtime or a stale sample.
    if (history.length && (at <= history.at(-1).at || at - history.at(-1).at > 2 * HOUR))
      history = [];
    history = history.filter(p => at - p.at <= 25 * HOUR);
    history.push({bytes, at});
    const base = history.find(p => at - p.at >= DAY);
    const projected = base && bytes + Math.max(0, bytes - base.bytes) * 14 * DAY / (at - base.at);
    const fraction = bytes / limit;
    const level = fraction >= .85 || (status === 'CRITICAL' && fraction >= .83) ? 'CRITICAL'
      : fraction >= .70 || (['WARNING','CRITICAL'].includes(status) && fraction >= .68) ? 'WARNING'
      : projected >= limit * .85 ? 'TREND_14D' : 'BELOW_THRESHOLD';
    const recovery = failures >= 2;
    failures = 0;
    if (level !== status || recovery || at < lastLog || at - lastLog >= DAY) {
      const event = recovery ? 'MEASUREMENT_RESUMED ' : status && status !== level ? 'CHANGE ' : '';
      const point = 'bytes=' + bytes + ' reference_bytes=' + limit;
      const trend = projected == null ? '' : ' projection_14d_bytes=' + Math.round(projected);
      const emit = level === 'BELOW_THRESHOLD' ? log : warn;
      emit('[lab-capacity] ' + event + level + ' ' + point + trend);
      lastLog = at;
    }
    status = level;
  }
  async function check() {
    if (stopped || running || !store.databaseBytes) return;
    running = true;
    try {
      const bytes = size(await store.databaseBytes());
      if (!stopped) record(bytes, now());
    } catch {
      // A permissions or measurement error is not a full disk or a save outage.
      if (!stopped && ++failures === 2) warn('[lab-capacity] MEASUREMENT_UNAVAILABLE');
    } finally {
      running = false;
      if (!stopped) {
        timer = schedule(check, failures === 1 ? 60000 : HOUR / 2);
        timer.unref?.();
      }
    }
  }
  function start() {
    if (stopped || timer != null || running || !store.databaseBytes) return;
    if (invalid) warn('[lab-capacity] INVALID_REFERENCE using_default_bytes=' + REFERENCE);
    return check();
  }
  function stop() { stopped = true; cancel(timer); }
  return {start, stop};
}
module.exports = { createCapacityMonitor };
