// Timetable-side train features: search, details, between stations, trip planner, coaches.
import { request, ProviderError } from './railway-api.js';
import { train, station, envelope, num } from './normalize.js';
import { normalizeCoaches } from './railradar.js';
import { normalizeBlueprint } from './accuracy.js';
import { haltMinutes, durationMinutes, journeyMinutes } from './time-utils.js';

const fail = m => { throw new ProviderError(m, 502, 'BAD_UPSTREAM'); };

export const trainService = {
  /** GET /v1/lookup/search/trains */
  async search(q) {
    const p = await request('/lookup/search/trains?q=' + encodeURIComponent(q) + '&limit=10');
    if (!Array.isArray(p.data)) fail('Train search response unavailable');
    const seen = new Set();
    const rows = p.data.map(train).filter(t => t.number && !seen.has(t.number) && seen.add(t.number));
    return envelope(p, rows, 'schedule');
  },

  /** GET /v1/trains/{number}?haltsOnly=false — full route with derived halt & segment distances. */
  async details(number) {
    const p = await request('/trains/' + number + '?haltsOnly=false');
    if (String(p.data?.train?.number) !== number || !Array.isArray(p.data.route)) fail('Schedule response unavailable');
    const t = p.data.train;
    let prevDistance = null;
    const route = p.data.route.map((s, i) => {
      const distance = num(s.distance);
      const row = {
        sequence: num(s.sequence) ?? i + 1,
        ...station(s.station),
        isHalt: typeof s.isHalt === 'boolean' ? s.isHalt : null,
        arrival: s.arrival || null, departure: s.departure || null,
        arrivalDay: num(s.arrivalDay), departureDay: num(s.departureDay),
        haltMinutes: s.isHalt === false ? 0 : haltMinutes(s.arrival, s.departure, num(s.arrivalDay), num(s.departureDay)),
        platform: s.platform ?? null,
        distance,
        segmentKm: distance !== null && prevDistance !== null ? Math.round((distance - prevDistance) * 10) / 10 : null,
        isReversal: s.isReversal === true,
      };
      if (distance !== null) prevDistance = distance;
      return row;
    });
    return envelope(p, {
      train: { ...train(t), category: t.category || null, distanceKm: num(t.distance), durationMinutes: durationMinutes(t.duration), totalHalts: num(t.totalHalts), classes: Array.isArray(t.classes) ? t.classes : [], hasReversal: t.hasReversal === true },
      route,
    }, 'schedule');
  },

  /** GET /v1/trains/between/{from}/{to}?date= — timetable trains for a date. */
  async between(from, to, date) {
    const p = await request('/trains/between/' + from + '/' + to + (date ? '?date=' + date : ''));
    if (!Array.isArray(p.data?.trains)) fail('Route search response unavailable');
    const seen = new Set();
    const rows = p.data.trains.filter(r => {
      const n = String(r.train?.number || '');
      return n && !seen.has(n) && seen.add(n);
    }).map(r => ({
      ...train(r.train),
      boarding: { code: r.from?.code || from, name: r.from?.name || p.data.from?.name || from, city: r.from?.city || null, departure: r.from?.departure || null, day: num(r.from?.day) },
      alighting: { code: r.to?.code || to, name: r.to?.name || p.data.to?.name || to, city: r.to?.city || null, arrival: r.to?.arrival || null, day: num(r.to?.day) },
      distanceKm: num(r.distance),
      durationMinutes: durationMinutes(r.duration) ?? journeyMinutes(r.from?.departure, num(r.from?.day), r.to?.arrival, num(r.to?.day)),
      haltsBetween: num(r.totalHaltsBetween),
    }));
    rows.sort((a, b) => (a.boarding.departure || '99').localeCompare(b.boarding.departure || '99'));
    return envelope(p, { from: station(p.data.from || { code: from }), to: station(p.data.to || { code: to }), date: date || null, trains: rows }, 'schedule');
  },

  /**
   * Trip planner: direct trains from /trains/between, plus one-change itineraries from
   * POST /v1/journeys/plan when the plan endpoint is available on the account.
   */
  async trip(from, to, date) {
    const direct = await this.between(from, to, date);
    let connections = null, connectionsError = null;
    try {
      const p = await request('/journeys/plan', { method: 'POST', body: { stops: [from, to], date, maxTransfers: 1, minTransfers: 1, maxItineraries: 8 } });
      const plan = p.data?.segments?.[0]?.plan;
      const its = Array.isArray(plan?.itineraries) ? plan.itineraries : [];
      connections = its.filter(it => Array.isArray(it.legs) && it.legs.length > 1).map(it => ({
        totalDurationMinutes: num(it.totalDurationMinutes), totalDistanceKm: num(it.totalDistanceKm), recommended: it.recommended === true,
        legs: it.legs.map(l => ({
          train: train(l.train || {}),
          from: { code: l.from?.code || l.from?.stationCode || null, name: l.from?.name || l.from?.stationName || null, time: l.from?.departure || l.from?.time || null },
          to: { code: l.to?.code || l.to?.stationCode || null, name: l.to?.name || l.to?.stationName || null, time: l.to?.arrival || l.to?.time || null },
          durationMinutes: num(l.durationMinutes), distanceKm: num(l.distanceKm),
        })),
        transfers: (it.transfers || []).map(x => ({ station: typeof x.station === 'object' ? x.station?.name || x.station?.code : x.station || null, waitMinutes: num(x.waitMinutes) })),
      }));
    } catch (e) {
      connectionsError = e.code === 'RATE_LIMIT' ? 'rate-limited' : 'unavailable';
    }
    return { ...direct, data: { ...direct.data, connections, connectionsError } };
  },

  /** GET /v1/trains/{number}/coaches/{station} (+ /coaches for blueprints) */
  async coaches(number, stationCode) {
    const p = await request('/trains/' + number + '/coaches/' + stationCode);
    const n = normalizeCoaches(p, number, stationCode);
    const details = Array.isArray(p.data.rake) ? p.data.rake : [];
    let blueprints = p.data.blueprints;
    if (!blueprints) { try { blueprints = (await request('/trains/' + number + '/coaches')).data?.blueprints; } catch { /* optional */ } }
    n.coaches = n.coaches.map(c => {
      const d = details.find(r => r.position === c.position && r.code === c.code) || {};
      return { ...c, classType: d.classType || null, className: d.className || null, category: d.category || null, totalBerths: num(d.totalBerths), isExtra: d.isExtra === true, blueprint: normalizeBlueprint(blueprints?.[d.classType]), hasSeats: d.hasSeats ?? null };
    });
    const first = n.coaches[0]?.code || '', last = n.coaches[n.coaches.length - 1]?.code || '';
    n.engine = /^(ENG|LOCO|L)$/i.test(first) ? 'first' : /^(ENG|LOCO|L)$/i.test(last) ? 'last' : null;
    n.reversal = p.data.reversal === true;
    n.totalCoaches = num(p.data.totalCoaches) ?? n.coaches.length;
    return envelope(p, n, 'schedule');
  },
};
