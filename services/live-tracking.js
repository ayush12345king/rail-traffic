// Live running features: live status, location/map data, route geometry,
// trains behind, and trains currently running between two stations.
import { request, ProviderError } from './railway-api.js';
import { normalize, stationDetails } from './railradar.js';
import { locationOf, envelope, num, point, station } from './normalize.js';
import { locationFacts, isFresh } from './accuracy.js';
import { discover } from './nearby.js';

const fail = m => { throw new ProviderError(m, 502, 'BAD_UPSTREAM'); };
const behindPending = new Map(), behindCache = new Map();
const betweenCache = new Map();
const PAGE = 6;

/** Initial compass bearing from a to b in degrees. */
export function bearing(a, b) {
  if (!a || !b) return null;
  const r = x => x * Math.PI / 180;
  const y = Math.sin(r(b.lng - a.lng)) * Math.cos(r(b.lat));
  const x = Math.cos(r(a.lat)) * Math.sin(r(b.lat)) - Math.sin(r(a.lat)) * Math.cos(r(b.lat)) * Math.cos(r(b.lng - a.lng));
  return Math.round((Math.atan2(y, x) * 180 / Math.PI + 360) % 360);
}

/**
 * Where is the train along its route? Uses only provider numbers:
 * currentLocation.distanceFromOriginKm, or the current station's route distance
 * plus currentLocation.distanceFromLastStationKm when the train has departed it.
 */
export function routeProgress(d) {
  const r = Array.isArray(d?.route) ? d.route : [];
  const loc = d?.currentLocation || {};
  const i = r.findIndex(s => s.stationCode === loc.stationCode);
  const here = r[i];
  let travelled = num(loc.distanceFromOriginKm);
  if (travelled === null && here && num(here.distance) !== null) {
    const extra = loc.status === 'departed' ? num(loc.distanceFromLastStationKm) : 0;
    if (extra !== null) travelled = here.distance + extra;
  }
  const total = num(r[r.length - 1]?.distance) ?? num(d?.train?.distance);
  if (travelled === null || total === null || total <= 0) return { travelledKm: travelled, totalKm: total, remainingKm: null, percent: null, index: i };
  const t = Math.min(Math.max(travelled, 0), total);
  return { travelledKm: Math.round(t * 10) / 10, totalKm: total, remainingKm: Math.round((total - t) * 10) / 10, percent: Math.round(t / total * 1000) / 10, index: i };
}

/**
 * Estimated position between two stations by linear interpolation of route distance.
 * Only produced when the train has departed a station, both station coordinates exist
 * and the provider gave distance-from-last-station. Always labelled "estimated".
 */
export function estimatePosition(d) {
  const r = Array.isArray(d?.route) ? d.route : [];
  const loc = d?.currentLocation || {};
  if (loc.status !== 'departed' || loc.isDiverted) return null;
  const i = r.findIndex(s => s.stationCode === loc.stationCode);
  if (i < 0 || i >= r.length - 1) return null;
  const a = point(r[i]), b = point(r[i + 1]);
  const seg = num(r[i + 1].distance) !== null && num(r[i].distance) !== null ? r[i + 1].distance - r[i].distance : null;
  const done = num(loc.distanceFromLastStationKm);
  if (!a || !b || !seg || seg <= 0 || done === null || done < 0) return null;
  const f = Math.min(1, done / seg);
  return { lat: Math.round((a.lat + (b.lat - a.lat) * f) * 1e5) / 1e5, lng: Math.round((a.lng + (b.lng - a.lng) * f) * 1e5) / 1e5, fraction: Math.round(f * 100) / 100 };
}

/** Best available map position with an explicit kind label. */
export function mapPosition(d) {
  const base = locationOf(d);
  if (base.position && base.positionKind === 'reported-coordinate') return { position: base.position, kind: 'reported' };
  const est = estimatePosition(d);
  if (est) return { position: { lat: est.lat, lng: est.lng }, kind: 'estimated', fraction: est.fraction };
  if (base.position) return { position: base.position, kind: 'at-station' };
  if (base.lastReportedPoint) return { position: base.lastReportedPoint, kind: 'last-station' };
  return { position: null, kind: 'unavailable' };
}

function liveSummary(d, now = Date.now()) {
  const loc = d.currentLocation || {};
  const r = d.route || [];
  const i = r.findIndex(s => s.stationCode === loc.stationCode);
  const pos = mapPosition(d);
  const next = r[i + 1] ? point(r[i + 1]) : null;
  return {
    progress: routeProgress(d),
    map: pos,
    direction: { bearingDegrees: num(loc.bearingDegrees) ?? bearing(pos.position || point(r[i]), next), basis: num(loc.bearingDegrees) !== null ? 'reported' : 'toward-next-station' },
    previousHalt: d.previousHalt ? { code: d.previousHalt.stationCode, name: d.previousHalt.stationName || d.previousHalt.stationCode } : null,
    nextHalt: d.nextHalt ? { code: d.nextHalt.stationCode, name: d.nextHalt.stationName || d.nextHalt.stationCode, distance: num(d.nextHalt.distance) } : null,
    locationStatus: loc.status || null,
    distanceFromLastStationKm: num(loc.distanceFromLastStationKm),
    fresh: isFresh(d.lastUpdatedAt, now),
    trackingMode: d.trackingMode || null,
  };
}

export const liveTracking = {
  /** GET /v1/trains/{number}/live?date=&haltsOnly=false&includeCoordinates=true */
  async live(number, date) {
    const p = await request('/trains/' + number + '/live?date=' + date + '&haltsOnly=false&includeCoordinates=true');
    const d = p.data;
    if (!d || String(d.trainNumber) !== number) fail('Live response unavailable');
    if (d.isLive !== true) {
      // Not running (not started / completed / no tracking). Return timetable, clearly not live.
      return {
        ...envelope(p, {
          live: false,
          train: { number, name: d.trainName || d.train?.name || number, routeName: [d.train?.source?.name, d.train?.destination?.name].filter(Boolean).join(' → '), status: d.status || null, delayMinutes: null, runDays: d.train?.runDays || [] },
          journeyDate: d.startDate || date,
          stations: (d.route || []).map(stationDetails).map((s, i) => ({ ...s, distance: num(d.route[i]?.distance) })),
          message: 'Live running data is not available for this journey date. The train may not have started yet or may have completed its run.',
        }, 'schedule'),
      };
    }
    if (d.startDate !== date) throw new ProviderError('Live data for this journey date was not returned. Check the date the train started from its origin.', 404, 'NOT_FOUND');
    const n = normalize(p, number, date);
    n.live = true;
    n.location = { ...locationOf(d), ...locationFacts(d) };
    n.summary = liveSummary(d);
    n.journeyDate = d.startDate;
    n.train.status = d.status || null;
    n.train.runDays = d.train?.runDays || [];
    n.train.type = d.train?.type || null;
    const curCode = d.currentLocation?.stationCode;
    n.stations = n.stations.map((s, i) => ({
      ...s,
      distance: num(d.route[i]?.distance),
      delayArrival: num(d.route[i]?.delayArrival), delayDeparture: num(d.route[i]?.delayDeparture),
      provenance: d.route[i]?.provenance || null,
      isCurrent: s.code === curCode,
      rawStatus: d.route[i]?.status || null,
      currentStatus: s.code === curCode ? d.currentLocation?.status || null : null,
    }));
    n.exceptions = Array.isArray(d.exceptions) ? d.exceptions.length : 0;
    return envelope(p, n);
  },

  async location(number, date) {
    const live = await this.live(number, date);
    return { ...live, data: live.data.live ? { ...live.data.location, summary: live.data.summary } : { live: false } };
  },

  /** GET /v1/trains/{number}/route?format=geojson&stops=true */
  async geometry(number) {
    const p = await request('/trains/' + number + '/route?format=geojson&stops=true');
    if (String(p.data?.trainNumber) !== number) fail('Route geometry unavailable');
    const g = p.data.geojson?.geometry;
    const coords = g?.type === 'LineString' && Array.isArray(g.coordinates)
      ? g.coordinates.filter(c => Array.isArray(c) && c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]) && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90)
      : [];
    return envelope(p, { coordinates: coords, stations: (p.data.stops || []).map(station) }, 'schedule');
  },

  /** Trains behind: legacy live-map candidates, each verified with its own live run (nearby.js). */
  async behind(number, date, offset = 0, radius = 50) {
    const p = await request('/trains/' + number + '/live?date=' + date + '&haltsOnly=false&includeCoordinates=true');
    normalize(p, number, date);
    const id = number + date + p.data.lastUpdatedAt + ':' + offset + ':' + radius;
    const cached = behindCache.get(id);
    if (cached && Date.now() - cached.time < 60000) return cached.data;
    if (behindPending.has(id)) return behindPending.get(id);
    const job = discover(p.data, request, Date.now(), offset, radius).then(result => {
      const data = envelope(p, result);
      if (behindCache.size > 80) behindCache.clear();
      if (!data.data.failed) behindCache.set(id, { time: Date.now(), data });
      return data;
    }).finally(() => behindPending.delete(id));
    behindPending.set(id, job);
    return job;
  },

  /**
   * Trains currently running between two stations (either direction).
   * Candidates: timetable trains A→B and B→A that also appear in the live-map feed.
   * Each candidate is verified with its own live run: its reported station must lie
   * between A and B on its route, and the report must be fresh.
   */
  async runningBetween(from, to, offset = 0, now = Date.now()) {
    const key = from + ':' + to + ':' + offset;
    const c = betweenCache.get(key);
    if (c && now - c.time < 45000) return c.data;
    const [ab, ba, map] = await Promise.all([
      request('/trains/between/' + from + '/' + to),
      request('/trains/between/' + to + '/' + from).catch(() => null),
      request('/legacy/trains/live-map'),
    ]);
    if (!Array.isArray(map?.data)) fail('Live map feed unavailable');
    const running = new Set(map.data.map(r => String(r.train_number)));
    const cands = [], seen = new Set();
    for (const [p, dir] of [[ab, 'forward'], [ba, 'reverse']]) {
      for (const r of p?.data?.trains || []) {
        const n = String(r.train?.number || '');
        if (/^\d{5}$/.test(n) && running.has(n) && !seen.has(n)) { seen.add(n); cands.push({ number: n, name: r.train?.name || '', dir }); }
      }
    }
    const page = cands.slice(offset, offset + PAGE);
    const items = []; let failed = 0, rejected = 0, rateLimited = false, retryAfterSeconds = null;
    const results = await Promise.allSettled(page.map(c => request('/trains/' + c.number + '/live?haltsOnly=false&includeCoordinates=true')));
    results.forEach((res, k) => {
      const c = page[k];
      if (res.status === 'rejected') { failed++; if (res.reason?.status === 429) { rateLimited = true; retryAfterSeconds = res.reason.retryAfterSeconds || 30; } return; }
      const d = res.value?.data;
      const verdict = verifyBetween(d, c.dir === 'forward' ? from : to, c.dir === 'forward' ? to : from, now);
      if (!verdict) { rejected++; return; }
      items.push({ number: c.number, name: d.trainName || c.name, direction: c.dir, journeyDate: d.startDate, ...verdict });
    });
    const data = envelope(map, {
      from, to, items, checked: page.length, failed, rejected, rateLimited, retryAfterSeconds,
      totalCandidates: cands.length, nextOffset: offset + page.length < cands.length ? offset + page.length : null,
    });
    data.updatedAt = new Date(now).toISOString();
    if (!failed) { if (betweenCache.size > 60) betweenCache.clear(); betweenCache.set(key, { time: now, data }); }
    return data;
  },
};

/** Pure check used by runningBetween — exported for tests. */
export function verifyBetween(d, a, b, now = Date.now()) {
  if (d?.isLive !== true || d.status !== 'running' || !isFresh(d.lastUpdatedAt, now)) return null;
  const r = Array.isArray(d.route) ? d.route : [];
  const ia = r.findIndex(s => s.stationCode === a), ib = r.findIndex(s => s.stationCode === b);
  const loc = d.currentLocation || {};
  const ic = r.findIndex(s => s.stationCode === loc.stationCode);
  if (ia < 0 || ib < 0 || ic < 0 || ia >= ib) return null;
  // Between A (inclusive, once departed or at it) and B (exclusive).
  if (ic < ia || ic >= ib) return null;
  if (ic === ia && !['arrived', 'departed'].includes(loc.status)) return null;
  const next = r[ic + 1];
  const pos = mapPosition(d);
  return {
    currentStation: r[ic].stationName || r[ic].stationCode,
    locationStatus: loc.status || null,
    nextStation: next ? next.stationName || next.stationCode : null,
    delayMinutes: num(d.delayMinutes),
    speedKmh: num(loc.speedKmh),
    remainingToDestinationKm: num(r[ib].distance) !== null && routeProgress(d).travelledKm !== null ? Math.max(0, Math.round((r[ib].distance - routeProgress(d).travelledKm) * 10) / 10) : null,
    position: pos.position, positionKind: pos.kind,
    updatedAt: d.lastUpdatedAt,
  };
}

