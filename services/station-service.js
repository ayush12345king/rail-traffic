// Station features: station search, Live Station board (next 4 hours) and
// evidence-based Non-Stop (passing) train detection.
import { request, ProviderError } from './railway-api.js';
import { station, envelope, num, iso, train, point } from './normalize.js';
import { isFresh } from './accuracy.js';
import { hhmm } from './time-utils.js';
import { routeProgress, mapPosition, bearing } from './live-tracking.js';

const fail = m => { throw new ProviderError(m, 502, 'BAD_UPSTREAM'); };
const WINDOW_MS = 4 * 3600_000;
export const NONSTOP = {
  approachKm: Number(process.env.NONSTOP_APPROACH_KM) || 40, // ahead of the station, along the route
  passedKm: Number(process.env.NONSTOP_PASSED_KM) || 10,     // just after the station
  maxAgeMs: (Number(process.env.NONSTOP_MAX_AGE_MIN) || 10) * 60_000,
  page: 6,
};
const nonstopCache = new Map();

/** "HH:MM" IST -> ISO instant nearest to `now` (handles windows that wrap midnight). */
export function istClock(v, now = Date.now()) {
  const m = hhmm(v);
  if (m === null) return null;
  const ist = new Date(now + 330 * 60_000);
  const base = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - 330 * 60_000 + m * 60_000;
  let best = base;
  for (const k of [-1, 1]) { const t = base + k * 86_400_000; if (Math.abs(t - now) < Math.abs(best - now)) best = t; }
  return new Date(best).toISOString();
}

export function boardItem(row, code, now = Date.now()) {
  const l = row.live || {}, s = row.stop || {};
  const t = train(row.train);
  const expectedArrival = iso(l.expectedArrivalTime);
  const expectedDeparture = iso(l.expectedDepartureTime);
  const scheduledArrival = s.arrival || null, scheduledDeparture = s.departure || null;
  const when = expectedArrival || expectedDeparture || istClock(scheduledArrival, now) || istClock(scheduledDeparture, now);
  return {
    ...t, stationCode: code,
    isHalt: typeof s.isHalt === 'boolean' ? s.isHalt : null,
    status: l.type || 'scheduled',
    journeyDate: l.startDate || null,
    scheduledArrival, scheduledDeparture, expectedArrival, expectedDeparture,
    timeBasis: expectedArrival || expectedDeparture ? 'expected' : when ? 'scheduled' : null,
    sortTime: when,
    delayMinutes: num(l.delayMinutes),
    platform: s.platform ?? null,
    day: num(s.day),
  };
}

export const stationService = {
  /** GET /v1/lookup/search/stations — deduplicated by code. */
  async search(q) {
    const p = await request('/lookup/search/stations?q=' + encodeURIComponent(q) + '&limit=12');
    if (!Array.isArray(p.data)) fail('Station search response unavailable');
    const seen = new Set();
    const rows = p.data.map(station).filter(s => s.code && !seen.has(s.code) && seen.add(s.code));
    return envelope(p, rows, 'schedule');
  },

  /** GET /v1/stations/{code}/live?hours=4&includeIntermediate=true (cached 45 s in railway-api). */
  async board(code) {
    const p = await request('/stations/' + code + '/live?hours=4&includeIntermediate=true');
    if (String(p.data?.station?.code || '').toUpperCase() !== code || !Array.isArray(p.data.trains)) fail('Live station response unavailable');
    return p;
  },

  /** Arrivals / Departures tab: halting trains in the next four hours. */
  async live(code, now = Date.now()) {
    const p = await this.board(code);
    const seen = new Set(), rows = [];
    for (const r of p.data.trains) {
      const n = String(r.train?.number || '');
      if (!/^\d{4,5}$/.test(n) || seen.has(n)) continue;
      const item = boardItem(r, code, now);
      if (item.isHalt === false) continue;            // passing trains belong to the Non-Stop tab
      if (item.status === 'departed') continue;       // already gone
      const t = Date.parse(item.sortTime || '');
      if (item.status !== 'at-station' && Number.isFinite(t) && (t < now - 10 * 60_000 || t > now + WINDOW_MS)) continue;
      seen.add(n); rows.push(item);
    }
    rows.sort((a, b) => (a.status === 'at-station' ? -1 : 0) - (b.status === 'at-station' ? -1 : 0) || Date.parse(a.sortTime || 'z') - Date.parse(b.sortTime || 'z'));
    const env = envelope(p, { station: station(p.data.station), window: p.data.window || null, windowHours: 4, rows, nonStopCandidates: p.data.trains.filter(r => r.stop?.isHalt === false).length });
    env.updatedAt = new Date(now).toISOString();
    return env;
  },

  /**
   * Non-Stop tab. Candidate = board train with stop.isHalt === false (no scheduled halt).
   * Evidence = that train's own fresh live run places it within NONSTOP.approachKm before
   * the station or NONSTOP.passedKm after it, measured along its route distance.
   * Scheduled passing alone is never treated as proof of proximity.
   */
  async nonStop(code, offset = 0, now = Date.now()) {
    const key = code + ':' + offset, c = nonstopCache.get(key);
    if (c && now - c.time < 45000) return c.data;
    const p = await this.board(code);
    const st = station(p.data.station);
    const seen = new Set();
    const cands = p.data.trains.filter(r => {
      const n = String(r.train?.number || '');
      if (r.stop?.isHalt !== false || !/^\d{5}$/.test(n) || seen.has(n)) return false;
      if (['cancelled', 'not-started', 'departed'].includes(r.live?.type)) return false;
      seen.add(n); return true;
    }).map(r => boardItem(r, code, now))
      .sort((a, b) => Math.abs(Date.parse(a.sortTime || 0) - now) - Math.abs(Date.parse(b.sortTime || 0) - now));
    const page = cands.slice(offset, offset + NONSTOP.page);
    const results = await Promise.allSettled(page.map(cn => request('/trains/' + cn.number + '/live?haltsOnly=false&includeCoordinates=true' + (cn.journeyDate ? '&date=' + cn.journeyDate : ''))));
    const items = []; let failed = 0, rejected = 0, rateLimited = false, retryAfterSeconds = null;
    results.forEach((res, k) => {
      if (res.status === 'rejected') { failed++; if (res.reason?.status === 429) { rateLimited = true; retryAfterSeconds = res.reason.retryAfterSeconds || 30; } return; }
      const ev = nonStopEvidence(res.value?.data, code, now);
      if (!ev) { rejected++; return; }
      items.push({ ...page[k], ...ev });
    });
    items.sort((a, b) => a.distanceKm - b.distanceKm);
    const env = envelope(p, {
      station: st, items, checked: page.length, failed, rejected, rateLimited, retryAfterSeconds,
      totalCandidates: cands.length, nextOffset: offset + page.length < cands.length ? offset + page.length : null,
      rules: { approachKm: NONSTOP.approachKm, passedKm: NONSTOP.passedKm, maxAgeMinutes: NONSTOP.maxAgeMs / 60000 },
    });
    env.updatedAt = new Date(now).toISOString();
    if (!failed) { if (nonstopCache.size > 80) nonstopCache.clear(); nonstopCache.set(key, { time: now, data: env }); }
    return env;
  },
};

/** Pure evidence check for one live run — exported for tests. Returns null when not proven. */
export function nonStopEvidence(d, code, now = Date.now()) {
  if (d?.isLive !== true || d.status !== 'running') return null;
  const t = Date.parse(d.lastUpdatedAt);
  if (!Number.isFinite(t) || now - t > NONSTOP.maxAgeMs || t - now > 60_000) return null;
  const loc = d.currentLocation || {};
  if (loc.isDiverted || (d.exceptions || []).length) return null;
  const r = Array.isArray(d.route) ? d.route : [];
  const si = r.findIndex(s => s.stationCode === code);
  const stop = r[si];
  if (!stop || stop.isHalt !== false) return null;               // must be confirmed non-stop on this run
  const stationKm = num(stop.distance);
  const prog = routeProgress(d);
  if (stationKm === null || prog.travelledKm === null || prog.index < 0) return null;
  const delta = Math.round((stationKm - prog.travelledKm) * 10) / 10; // >0 ahead, <0 passed
  if (delta > NONSTOP.approachKm || -delta > NONSTOP.passedKm) return null;
  const relation = Math.abs(delta) <= 1 ? 'passing' : delta > 0 ? 'approaching' : 'passed';
  const pos = mapPosition(d);
  const cur = r[prog.index], next = r[prog.index + 1];
  return {
    relation,
    distanceKm: Math.abs(delta),
    distanceBasis: 'route-distance',
    currentStation: cur?.stationName || cur?.stationCode || null,
    locationStatus: loc.status || null,
    nextStation: next ? next.stationName || next.stationCode : null,
    previousStation: r[prog.index - 1]?.stationName || null,
    speedKmh: num(loc.speedKmh),
    delayMinutes: num(d.delayMinutes),
    bearingDegrees: num(loc.bearingDegrees) ?? bearing(pos.position || point(cur), point(next)),
    position: pos.position, positionKind: pos.kind,
    stationPoint: point(stop),
    updatedAt: d.lastUpdatedAt,
    fresh: isFresh(d.lastUpdatedAt, now),
  };
}
