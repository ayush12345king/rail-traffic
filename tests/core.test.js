import test from 'node:test';
import assert from 'node:assert/strict';
import { hhmm, haltMinutes, durationMinutes, journeyMinutes, validDate, todayIST } from '../services/time-utils.js';
import { routeProgress, estimatePosition, mapPosition, verifyBetween, bearing } from '../services/live-tracking.js';
import { nonStopEvidence, istClock, boardItem } from '../services/station-service.js';
import { normalizePnr, isPnr } from '../services/pnr-service.js';
import { request, _setFetch, ttlFor, usage } from '../services/railway-api.js';
import { liveRun, NOW } from './fixtures.js';

test('time helpers parse timetable values and never invent missing ones', () => {
  assert.equal(hhmm('07:05'), 425); assert.equal(hhmm('25:00'), null); assert.equal(hhmm(null), null);
  assert.equal(haltMinutes('10:00', '10:05'), 5);
  assert.equal(haltMinutes('23:58', '00:03'), 5);
  assert.equal(haltMinutes('23:58', '00:03', 1, 2), 5);
  assert.equal(haltMinutes(null, '10:00'), null);
  assert.equal(durationMinutes('7:30'), 450); assert.equal(durationMinutes(95), 95); assert.equal(durationMinutes('2h 5m'), 125); assert.equal(durationMinutes('soon'), null);
  assert.equal(journeyMinutes('22:00', 1, '06:00', 2), 480);
  assert.ok(validDate('2026-12-09')); assert.ok(!validDate('2026-02-30')); assert.ok(!validDate('09-12-2026'));
  assert.equal(todayIST(Date.parse('2026-12-09T20:00:00Z')), '2026-12-10');
});

test('route progress uses reported distance only', () => {
  const d = liveRun('90001', 70);
  const p = routeProgress(d);
  assert.equal(p.travelledKm, 70); assert.equal(p.totalKm, 135); assert.equal(p.remainingKm, 65); assert.equal(p.percent, 51.9);
  delete d.currentLocation.distanceFromOriginKm;
  assert.equal(routeProgress(d).travelledKm, 70, 'falls back to station distance + distance from last station');
  delete d.currentLocation.distanceFromLastStationKm;
  assert.equal(routeProgress(d).travelledKm, null, 'no guess without the provider distance');
});

test('estimated position is interpolated only with both station coordinates and is labelled', () => {
  const d = liveRun('90001', 70);
  const est = estimatePosition(d);
  assert.ok(est && est.fraction > 0.6 && est.fraction < 0.7);
  assert.equal(mapPosition(d).kind, 'estimated');
  d.route[5].lat = undefined;
  assert.equal(estimatePosition(d), null);
  assert.equal(mapPosition(d).kind, 'last-station', 'falls back to last reported station, not a guess');
  const reported = liveRun('90001', 70); Object.assign(reported.currentLocation, { lat: 25.9, lng: 79.2 });
  assert.equal(mapPosition(reported).kind, 'reported');
  const arrived = liveRun('90001', 60);
  assert.equal(estimatePosition(arrived), null);
});

test('bearing is computed between real points only', () => {
  assert.equal(bearing(null, { lat: 1, lng: 1 }), null);
  assert.equal(bearing({ lat: 0, lng: 0 }, { lat: 1, lng: 0 }), 0);
  assert.equal(bearing({ lat: 0, lng: 0 }, { lat: 0, lng: 1 }), 90);
});

test('non-stop evidence: requires confirmed non-stop, fresh report and route proximity', () => {
  const now = NOW;
  const ok = nonStopEvidence(liveRun('90002', 62, { isHaltAt: { FXF: false } }), 'FXF', now);
  assert.equal(ok.relation, 'approaching'); assert.equal(ok.distanceKm, 13); assert.equal(ok.distanceBasis, 'route-distance');
  assert.equal(nonStopEvidence(liveRun('90002', 75.5, { isHaltAt: { FXF: false } }), 'FXF', now).relation, 'passing');
  assert.equal(nonStopEvidence(liveRun('90002', 80, { isHaltAt: { FXF: false } }), 'FXF', now).relation, 'passed');
  assert.equal(nonStopEvidence(liveRun('90002', 130, { isHaltAt: { FXF: false } }), 'FXF', now), null, 'far past → excluded');
  assert.equal(nonStopEvidence(liveRun('90002', 20, { isHaltAt: { FXF: false } }), 'FXF', now), null, 'too far ahead → excluded');
  assert.equal(nonStopEvidence(liveRun('90002', 62), 'FXF', now), null, 'halting train is not non-stop');
  assert.equal(nonStopEvidence(liveRun('90002', 62, { isHaltAt: { FXF: false }, ageMin: 30 }), 'FXF', now), null, 'stale report excluded');
  const notLive = liveRun('90002', 62, { isHaltAt: { FXF: false } }); notLive.isLive = false;
  assert.equal(nonStopEvidence(notLive, 'FXF', now), null);
  const diverted = liveRun('90002', 62, { isHaltAt: { FXF: false } }); diverted.currentLocation.isDiverted = true;
  assert.equal(nonStopEvidence(diverted, 'FXF', now), null);
});

test('running-between verification respects direction and segment', () => {
  const now = NOW;
  assert.ok(verifyBetween(liveRun('90001', 70), 'FXC', 'FXH', now));
  assert.equal(verifyBetween(liveRun('90001', 70), 'FXH', 'FXC', now), null, 'opposite direction for this run');
  assert.equal(verifyBetween(liveRun('90001', 10), 'FXC', 'FXH', now), null, 'not yet reached A');
  assert.equal(verifyBetween(liveRun('90001', 110), 'FXC', 'FXH', now), null, 'already past B');
  assert.ok(verifyBetween(liveRun('90005', 50, { reverse: true }), 'FXH', 'FXC', now));
  assert.equal(verifyBetween(liveRun('90001', 70, { ageMin: 20 }), 'FXC', 'FXH', now), null, 'stale');
});

test('station board item keeps scheduled vs expected basis explicit', () => {
  const now = Date.parse('2026-12-09T23:50:00+05:30');
  assert.equal(new Date(istClock('00:10', now)).toISOString(), '2026-12-09T18:40:00.000Z', 'wraps past midnight to the nearest instant');
  const a = boardItem({ train: { number: '90006', name: 'X' }, stop: { arrival: '00:10', isHalt: true }, live: { type: 'scheduled' } }, 'FXF', now);
  assert.equal(a.timeBasis, 'scheduled'); assert.equal(a.expectedArrival, null);
  const b = boardItem({ train: { number: '90001' }, stop: { arrival: '00:10' }, live: { type: 'upcoming', expectedArrivalTime: '2026-12-10T00:20:00+05:30', delayMinutes: 10 } }, 'FXF', now);
  assert.equal(b.timeBasis, 'expected'); assert.equal(b.delayMinutes, 10); assert.equal(b.isHalt, null);
});

test('PNR normalisation passes status only and validates format', () => {
  assert.ok(isPnr('1234567890')); assert.ok(!isPnr('123456789')); assert.ok(!isPnr('12345678901')); assert.ok(!isPnr('12345abcde'));
  const n = normalizePnr({ train: { number: 12345 }, passengers: [{ passengerNumber: 1, currentStatus: 'CNF', name: 'Secret Name', age: 40, isConfirmed: true }] });
  assert.equal(n.passengers[0].currentStatus, 'CNF'); assert.equal(n.passengers[0].confirmed, true);
  assert.ok(!JSON.stringify(n).includes('Secret Name')); assert.ok(!JSON.stringify(n).includes('40'));
});

test('provider client: bearer key, caching, coalescing, PNR never cached, 429 cooldown, timeout mapping', async () => {
  process.env.RAILRADAR_API_KEY = 'unit-test-key';
  let calls = 0, lastHeaders;
  _setFetch(async (url, opts) => {
    calls++; lastHeaders = opts.headers;
    const p = new URL(url).pathname;
    if (p.includes('/blocked')) return new Response('{}', { status: 429, headers: { 'Retry-After': '7' } });
    if (p.includes('/bad')) return new Response('{}', { status: 401 });
    if (p.includes('/slow')) { const e = new Error('t'); e.name = 'TimeoutError'; throw e; }
    return new Response(JSON.stringify({ success: true, data: { calls } }));
  });
  try {
    await Promise.all([request('/trains/12345?a=1&b=2'), request('/trains/12345?b=2&a=1')]);
    assert.equal(calls, 1, 'equivalent queries coalesce'); assert.equal(lastHeaders.Authorization, 'Bearer unit-test-key');
    await request('/trains/12345?a=1&b=2'); assert.equal(calls, 1, 'cached');
    await request('/pnr/1234567890'); await request('/pnr/1234567890'); assert.equal(calls, 3, 'PNR is never cached');
    assert.equal(ttlFor('/pnr/1'), 0);
    await assert.rejects(request('/bad'), e => e.status === 503 && e.code === 'AUTH_FAILED');
    await assert.rejects(request('/slow'), e => e.status === 504 && e.code === 'TIMEOUT');
    await assert.rejects(request('/blocked'), e => e.status === 429 && e.retryAfterSeconds === 7);
    const before = calls;
    await assert.rejects(request('/other'), e => e.status === 429);
    assert.equal(calls, before, 'cooldown blocks further upstream calls');
    assert.equal((await request('/trains/12345?a=1&b=2')).success, true, 'cached data still served during cooldown');
    _setFetch(async () => new Response(JSON.stringify({ success: true, data: {} })));
    delete process.env.RAILRADAR_API_KEY;
    await assert.rejects(request('/x'), e => e.status === 503 && e.code === 'NOT_CONFIGURED');
  } finally { _setFetch(null); delete process.env.RAILRADAR_API_KEY; }
});

test('RAILRADAR_DAILY_LIMIT stops upstream calls once the day budget is used, cache still served', async () => {
  let n = 0;
  process.env.RAILRADAR_API_KEY = 'test-key';
  process.env.RAILRADAR_DAILY_LIMIT = '2';
  try {
    _setFetch(async () => { n++; return new Response(JSON.stringify({ success: true, data: { n } })); });
    await request('/trains/1');
    await request('/trains/2');
    assert.deepEqual([usage().callsToday, usage().dailyLimit], [2, 2]);
    await assert.rejects(request('/trains/3'), e => e.status === 429 && e.code === 'DAILY_LIMIT' && e.retryAfterSeconds > 0);
    assert.equal(n, 2, 'no upstream call after the limit');
    assert.equal((await request('/trains/1')).success, true, 'cached data still served');
    delete process.env.RAILRADAR_DAILY_LIMIT;
    assert.equal(usage().dailyLimit, 0);
  } finally { _setFetch(null); delete process.env.RAILRADAR_API_KEY; delete process.env.RAILRADAR_DAILY_LIMIT; }
});
