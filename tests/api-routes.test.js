// Backend route tests: the real Express app with RailRadar replaced by synthetic fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fixtureResponder } from './fixtures.js';
import { _setFetch, _reset } from '../services/railway-api.js';

process.env.NODE_ENV = 'test';
process.env.ALLOWED_ORIGIN = 'https://ayush12345king.github.io';
process.env.RAILRADAR_RPM = '120';
const { app } = await import('../server.mjs');
const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
let base, server, upstream = [];

test.before(async () => {
  process.env.RAILRADAR_API_KEY = 'fixture-key-not-real';
  const respond = fixtureResponder({ now: Date.now() });
  _setFetch(async (url, opts) => { upstream.push(String(url)); return respond(url, opts); });
  server = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(async () => { _setFetch(null); server.closeAllConnections(); await new Promise(r => server.close(r)); });
const get = async (path, headers = {}) => { const r = await fetch(base + path, { headers }); const ct = r.headers.get('content-type') || ''; return { status: r.status, headers: r.headers, body: ct.includes('json') ? await r.json() : await r.text() }; };

test('health and config work and never expose the key', async () => {
  const h = await get('/health'); assert.equal(h.status, 200); assert.equal(h.body.ok, true); assert.equal(h.body.railradarConfigured, true);
  const c = await get('/api/config'); assert.equal(c.status, 200); assert.ok(!JSON.stringify(c.body).includes('fixture-key'));
  assert.equal(c.headers.get('cache-control'), 'no-store');
});

test('CORS: GitHub Pages origin allowed, preflight ok, other origins blocked', async () => {
  const ok = await get('/health', { Origin: 'https://ayush12345king.github.io' });
  assert.equal(ok.headers.get('access-control-allow-origin'), 'https://ayush12345king.github.io');
  const pre = await fetch(base + '/api/stations?q=fx', { method: 'OPTIONS', headers: { Origin: 'https://ayush12345king.github.io', 'Access-Control-Request-Method': 'GET' } });
  assert.equal(pre.status, 204); assert.equal(pre.headers.get('access-control-allow-methods'), 'GET, OPTIONS');
  const bad = await get('/api/stations?q=fx', { Origin: 'https://evil.example' }); assert.equal(bad.status, 403);
});

test('station search by name, code and city, deduplicated', async () => {
  const a = await get('/api/stations?q=FXF'); assert.equal(a.body.data[0].code, 'FXF');
  const b = await get('/api/stations?q=Fixture%20City%20C'); assert.equal(b.body.data[0].code, 'FXC'); assert.equal(b.body.data[0].city, 'Fixture City C');
  const all = await get('/api/stations?q=fixture'); assert.equal(new Set(all.body.data.map(s => s.code)).size, all.body.data.length);
  assert.equal((await get('/api/stations?q=a')).status, 400);
});

test('train search and train details (halt, segment distance, run days)', async () => {
  const s = await get('/api/trains?q=90001'); assert.equal(s.body.data[0].number, '90001'); assert.equal(s.body.data[0].from, 'Fixture A Junction'); assert.deepEqual(s.body.data[0].runDays, ['mon', 'wed', 'fri']);
  const d = await get('/api/schedule?train=90001'); assert.equal(d.status, 200);
  const r = d.body.data.route; assert.equal(r[1].haltMinutes, 5); assert.equal(r[1].segmentKm, 15); assert.equal(d.body.data.train.durationMinutes, 450);
  assert.equal((await get('/api/schedule?train=123')).status, 400);
});

test('trains between stations for a date, sorted, with duration', async () => {
  const r = await get(`/api/between?from=FXA&to=FXJ&date=${today}`);
  assert.equal(r.status, 200); assert.ok(r.body.data.trains.length >= 1);
  const t = r.body.data.trains[0]; assert.equal(t.boarding.departure, '08:05'); assert.equal(t.durationMinutes, 235);
  assert.ok(upstream.some(u => u.includes('/trains/between/FXA/FXJ?date=' + today)));
  assert.equal((await get('/api/between?from=FXA&to=FXA')).status, 400);
  assert.equal((await get('/api/between?from=FXA&to=FXJ&date=2026-13-01')).status, 400);
});

test('live train status: position, progress, next halt, estimated label', async () => {
  const r = await get(`/api/status?train=90001&date=2026-12-09`);
  assert.equal(r.status, 200); const d = r.body.data;
  assert.equal(d.live, true); assert.equal(d.train.delayMinutes, 12);
  assert.equal(d.summary.progress.travelledKm, 70); assert.equal(d.summary.progress.remainingKm, 65);
  assert.equal(d.summary.map.kind, 'estimated'); assert.equal(d.summary.nextHalt.code, 'FXF');
  assert.equal(d.stations.find(s => s.isCurrent).code, 'FXE');
  assert.ok(upstream.some(u => u.includes('/trains/90001/live') && u.includes('includeCoordinates=true')));
  const wrong = await get('/api/status?train=90001&date=2026-12-01'); assert.equal(wrong.status, 404);
});

test('live station: next four hours, halting trains only, scheduled/expected basis', async () => {
  const r = await get('/api/station?station=FXF'); assert.equal(r.status, 200);
  const rows = r.body.data.rows;
  assert.ok(rows.every(x => x.isHalt !== false), 'non-stop trains are not on the arrivals board');
  const t = rows.find(x => x.number === '90001'); assert.equal(t.timeBasis, 'expected'); assert.equal(t.platform, '2'); assert.equal(t.journeyDate, '2026-12-09');
  assert.equal((await get('/api/station?station=bad code')).status, 400);
});

test('non-stop trains: only live-verified proximity is shown', async () => {
  const r = await get('/api/station/nonstop?station=FXF'); assert.equal(r.status, 200);
  const d = r.body.data;
  assert.deepEqual(d.items.map(x => x.number), ['90002'], '90004 (non-stop but 55 km past) is excluded');
  assert.equal(d.items[0].relation, 'approaching'); assert.equal(d.items[0].distanceKm, 13); assert.equal(d.items[0].positionKind, 'estimated');
  assert.equal(d.checked, 2); assert.equal(d.rejected, 1);
});

test('trains behind: same route & direction, within radius', async () => {
  const r = await get('/api/nearby?train=90001&date=2026-12-09&radius=50');
  assert.equal(r.status, 200); assert.deepEqual(r.body.data.items.map(x => x.number), ['90003']);
  assert.equal(r.body.data.items[0].relation, 'behind'); assert.ok(r.body.data.items[0].distanceMaxKm <= 50);
  assert.equal((await get('/api/nearby?train=90001&date=2026-12-09&radius=70')).status, 400);
});

test('trains running between stations, both directions, verified', async () => {
  const r = await get('/api/running-between?from=FXC&to=FXH'); assert.equal(r.status, 200);
  const nums = r.body.data.items.map(x => x.number).sort();
  assert.deepEqual(nums, ['90001', '90002', '90003', '90005']);
  assert.equal(r.body.data.items.find(x => x.number === '90005').direction, 'reverse');
});

test('trip planner: direct trains plus one-change itineraries', async () => {
  const r = await get(`/api/trip?from=FXA&to=FXJ&date=${today}`); assert.equal(r.status, 200);
  assert.ok(r.body.data.trains.length >= 1); assert.equal(r.body.data.connections[0].legs.length, 2); assert.equal(r.body.data.connections[0].transfers[0].waitMinutes, 45);
});

test('coach position: order, engine end, blueprint', async () => {
  const r = await get('/api/coaches?train=90001&station=FXA'); assert.equal(r.status, 200);
  const d = r.body.data; assert.deepEqual(d.coaches.map(c => c.code), ['ENG', 'SLR', 'GEN', 'S1', 'B1', 'A1']);
  assert.equal(d.engine, 'first'); assert.equal(d.coaches[3].blueprint.cabins[0].main.length, 6); assert.equal(d.coaches[4].blueprint, null);
});

test('PNR: validation, no caching, no personal names', async () => {
  assert.equal((await get('/api/pnr?pnr=12345')).status, 400);
  const before = upstream.length;
  const r = await get('/api/pnr?pnr=1234567890'); assert.equal(r.status, 200);
  await get('/api/pnr?pnr=1234567890');
  assert.equal(upstream.length - before, 2, 'each PNR check goes upstream (not cached)');
  assert.ok(!JSON.stringify(r.body).includes('SHOULD NOT LEAK')); assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.match(r.body.officialUrl, /^https:\/\/www\.indianrail\.gov\.in\//);
});

test('static frontend served; backend source and secrets are not', async () => {
  const i = await get('/'); assert.equal(i.status, 200); assert.match(i.body, /Rail Traffic/);
  for (const f of ['/app.js', '/style.css', '/manifest.json', '/vendor/leaflet/leaflet.js', '/assets/icons/icon-192.png']) assert.equal((await fetch(base + f)).status, 200, f);
  for (const f of ['/server.mjs', '/services/railway-api.js', '/routes/live.js', '/.env', '/package.json', '/tests/fixtures.js', '/assets/../server.mjs']) assert.equal((await fetch(base + f)).status, 404, f);
  assert.equal((await get('/api/unknown')).status, 404);
});

test('upstream 429 surfaces as RATE_LIMIT with Retry-After; missing key is 503', async () => {
  _reset();
  _setFetch(async () => new Response('{}', { status: 429, headers: { 'Retry-After': '9' } }));
  const r = await get('/api/stations?q=zzzz'); assert.equal(r.status, 429); assert.equal(r.body.code, 'RATE_LIMIT'); assert.equal(r.headers.get('retry-after'), '9');
  _reset(); delete process.env.RAILRADAR_API_KEY;
  const m = await get('/api/stations?q=yyyy'); assert.equal(m.status, 503); assert.equal(m.body.code, 'NOT_CONFIGURED');
});
