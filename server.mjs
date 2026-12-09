// Rail Traffic India – backend entry point (Render Web Service).
// Serves the REST API under /api and, optionally, the static frontend.
import express from 'express';
import { stations } from './routes/stations.js';
import { trains } from './routes/trains.js';
import { live } from './routes/live.js';
import { pnr } from './routes/pnr.js';
import { handle, trainNumber, date } from './routes/validate.js';
import { googleMap } from './services/maps.js';
import { satelliteTile, imageryConfig } from './services/tiles.js';
import { usage } from './services/railway-api.js';

export const VERSION = '10.1.0';
const ROOT = new URL('.', import.meta.url).pathname;

export function allowedOrigins() {
  return (process.env.ALLOWED_ORIGIN || 'https://ayush12345king.github.io')
    .split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean);
}

// Public frontend files only. Source code of the backend, .env and tests are never served.
export const PUBLIC_FILES = ['index.html', 'app.js', 'api.js', 'i18n.js', 'map.js', 'style.css', 'manifest.json', 'service-worker.js', 'config.js'];

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    const origin = req.headers.origin;
    if (origin) {
      const self = [`http://${req.headers.host}`, `https://${req.headers.host}`];
      const ok = allowedOrigins().includes(origin) || self.includes(origin);
      if (!ok) return res.status(403).json({ error: 'Origin not allowed', code: 'CORS' });
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') return res.status(204).end();
    next();
  });

  app.get('/health', (req, res) => res.json({ ok: true, version: VERSION, railradarConfigured: !!process.env.RAILRADAR_API_KEY, usage: usage(), uptimeSeconds: Math.round(process.uptime()) }));

  const api = express.Router();
  api.use((req, res, next) => { res.setHeader('Cache-Control', 'no-store'); if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' }); next(); });
  api.get('/config', (req, res) => res.json({ version: VERSION, liveConnected: !!process.env.RAILRADAR_API_KEY, mapConnected: !!process.env.GOOGLE_MAPS_API_KEY, refreshSeconds: 60, satellite: imageryConfig() }));
  api.use(stations, trains, live, pnr);
  api.get('/map', handle(async (req, res) => {
    const zoom = Number(req.query.zoom || 10);
    if (!Number.isInteger(zoom) || zoom < 5 || zoom > 16) throw Object.assign(new Error('Invalid map zoom'), { status: 400 });
    const bytes = await googleMap(trainNumber(req.query.train), date(req.query.date), zoom);
    res.type('png').send(bytes);
  }));
  api.get('/satellite-tile', handle(async (req, res) => {
    const t = await satelliteTile(Number(req.query.z), Number(req.query.x), Number(req.query.y));
    res.type(t.type).send(t.bytes);
  }));
  api.use((req, res) => res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' }));
  app.use('/api', api);

  // Static frontend (same files GitHub Pages serves).
  const staticOpts = { dotfiles: 'deny', index: false, maxAge: '1h' };
  app.use('/assets', express.static(ROOT + 'assets', staticOpts));
  app.use('/vendor', express.static(ROOT + 'vendor', staticOpts));
  app.get('/', (req, res) => res.sendFile(ROOT + 'index.html'));
  for (const f of PUBLIC_FILES) app.get('/' + f, (req, res) => res.sendFile(ROOT + f, { headers: f === 'service-worker.js' ? { 'Cache-Control': 'no-cache' } : {} }));
  app.use((req, res) => res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' }));

  // Errors: meaningful JSON, no secrets, no stack traces.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600 ? err.status : 502;
    if (status >= 500 && !err.code) console.error('[api]', req.path, err.message);
    const body = { error: err.status ? err.message : 'Live data temporarily unavailable. Please try again.', code: err.code || (status === 429 ? 'RATE_LIMIT' : 'DATA_UNAVAILABLE') };
    if (status === 429) { body.retryAfterSeconds = err.retryAfterSeconds || 30; res.setHeader('Retry-After', String(body.retryAfterSeconds)); }
    res.status(status).json(body);
  });
  return app;
}

export const app = createApp();

if (process.env.NODE_ENV !== 'test') {
  const port = Number(process.env.PORT) || 8080;
  app.listen(port, () => {
    console.log(`Rail Traffic India API ${VERSION} on port ${port}; RailRadar key ${process.env.RAILRADAR_API_KEY ? 'configured' : 'MISSING'}; allowed origins: ${allowedOrigins().join(', ')}`);
  });
}
