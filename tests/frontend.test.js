// Static checks on the frontend: translations, referenced files, no secrets, no fake data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = { documentElement: {} };
const { _dicts } = await import('../i18n.js');
const root = new URL('../', import.meta.url).pathname;
const read = f => readFileSync(root + f, 'utf8');

test('every translation key used in app.js exists in English and Hindi', () => {
  const src = read('app.js');
  const keys = new Set([...src.matchAll(/\bt\('([a-zA-Z0-9]+)'\s*[,)]/g)].map(m => m[1]));
  for (const m of src.matchAll(/\['#\w+', icon\.\w+, '(\w+)'(?:, '(\w+)')?\]/g)) { keys.add(m[1]); if (m[2]) keys.add(m[2]); }
  for (const m of src.matchAll(/'(f[A-Z]\w+|tab[A-Z]\w+)'/g)) keys.add(m[1]);
  const missing = [...keys].filter(k => !(k in _dicts.en) || !(k in _dicts.hi));
  assert.deepEqual(missing, []);
  assert.deepEqual(Object.keys(_dicts.en).sort(), Object.keys(_dicts.hi).sort(), 'Hindi and English have the same keys');
});

test('index.html, manifest and service worker reference files that exist', () => {
  const html = read('index.html');
  for (const m of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) assert.ok(existsSync(root + m[1]), 'missing ' + m[1]);
  for (const i of JSON.parse(read('manifest.json')).icons) assert.ok(existsSync(root + i.src), i.src);
  const sw = read('service-worker.js');
  const shell = JSON.parse(sw.match(/const SHELL = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));
  for (const f of shell) if (f !== './') assert.ok(existsSync(root + f), 'sw shell missing ' + f);
  assert.match(sw, /\/api\//, 'service worker skips API requests');
});

test('frontend contains no API keys and no direct RailRadar calls', () => {
  for (const f of ['app.js', 'api.js', 'config.js', 'map.js', 'i18n.js', 'index.html']) {
    const s = read(f);
    assert.ok(!/rr_live_|RAILRADAR_API_KEY|api\.railradar\.in|Bearer /.test(s), f);
  }
});

test('no demo / random / fallback train data in shipped code', () => {
  for (const f of ['app.js', 'api.js', 'server.mjs', 'services/live-tracking.js', 'services/station-service.js', 'services/train-service.js']) {
    const s = read(f);
    assert.ok(!/Math\.random|demoData|fakeTrain|sampleTrains/.test(s), f);
  }
});

test('every bottom-nav and feature link points to a page the router implements', () => {
  const html = read('index.html'), app = read('app.js');
  const pages = new Set([...app.matchAll(/pages\.(\w+) = /g)].map(m => m[1]));
  const links = [...html.matchAll(/href="#(\w+)"/g), ...app.matchAll(/\['#(\w+)', icon/g), ...app.matchAll(/href="#(\w+)[?/"]/g)].map(m => m[1]).filter(x => x !== 'view');
  for (const l of links) assert.ok(pages.has(l), 'no page for #' + l);
});
