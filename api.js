// Backend client. Talks only to our own backend; RailRadar keys stay on the server.
const store = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};
export { store };

const cfg = window.RAIL_CONFIG || {};
const sameOrigin = ['localhost', '127.0.0.1'].includes(location.hostname) || location.hostname.endsWith('.onrender.com');

export class ApiError extends Error {
  constructor(message, status = 0, code = 'NETWORK', retryAfterSeconds = null) { super(message); this.status = status; this.code = code; this.retryAfterSeconds = retryAfterSeconds; }
}

class Api {
  constructor() {
    this.base = store.get('rt-server') || (sameOrigin ? location.origin : cfg.apiBase || location.origin);
    this.cooldownUntil = 0;
    this.listeners = new Set();
    this.slow = 0;
    this.inflight = new Map();
  }
  onStatus(fn) { this.listeners.add(fn); }
  emit(state) { for (const fn of this.listeners) fn(state); }
  setBase(url) {
    const u = new URL(url);
    if (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname)) throw new ApiError('Use an HTTPS server address.', 400, 'VALIDATION');
    if (u.username || u.password || u.search) throw new ApiError('Enter only the server address. Never put an API key here.', 400, 'VALIDATION');
    this.base = u.origin; store.set('rt-server', this.base);
  }
  resetBase() { store.del('rt-server'); this.base = sameOrigin ? location.origin : cfg.apiBase || location.origin; }

  async get(path, params = {}, { signal, timeout = 75000 } = {}) {
    if (Date.now() < this.cooldownUntil) {
      throw new ApiError('Too many requests. Please wait a moment.', 429, 'RATE_LIMIT', Math.ceil((this.cooldownUntil - Date.now()) / 1000));
    }
    const u = new URL(path, this.base);
    for (const [k, v] of Object.entries(params)) if (v !== null && v !== undefined && v !== '') u.searchParams.set(k, String(v));
    const key = u.toString();
    if (!signal && this.inflight.has(key)) return this.inflight.get(key);
    // Render free instances sleep; show a wake-up notice if the server is slow.
    const slowTimer = setTimeout(() => { this.slow++; this.emit('waking'); }, 3500);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(new DOMException('timeout', 'TimeoutError')), timeout);
    if (signal) signal.addEventListener('abort', () => ctl.abort(signal.reason), { once: true });
    const job = (async () => {
      let r;
      try { r = await fetch(u, { signal: ctl.signal, headers: { Accept: 'application/json' } }); }
      catch (e) {
        if (signal?.aborted) throw e;
        this.emit('offline');
        throw new ApiError(e?.name === 'TimeoutError' || ctl.signal.reason?.name === 'TimeoutError' ? 'The server took too long to respond. Please retry.' : 'Cannot reach the server. Check your connection.', 0, 'NETWORK');
      } finally { clearTimeout(slowTimer); clearTimeout(timer); }
      let data;
      try { data = await r.json(); } catch { throw new ApiError('Unexpected server response. Check the server address in Settings.', r.status, 'BAD_RESPONSE'); }
      this.emit('online');
      if (!r.ok) {
        if (r.status === 429) this.cooldownUntil = Date.now() + Math.min(120, data.retryAfterSeconds || 30) * 1000;
        throw new ApiError(data.error || 'Request failed', r.status, data.code || 'ERROR', data.retryAfterSeconds || null);
      }
      return data;
    })();
    if (!signal) { this.inflight.set(key, job); job.finally(() => this.inflight.delete(key)).catch(() => {}); }
    return job;
  }

  health() { return this.get('/health', {}, { timeout: 90000 }); }
  config() { return this.get('/api/config'); }
  stations(q, signal) { return this.get('/api/stations', { q }, { signal }); }
  trains(q, signal) { return this.get('/api/trains', { q }, { signal }); }
  schedule(train) { return this.get('/api/schedule', { train }); }
  between(from, to, date) { return this.get('/api/between', { from, to, date }); }
  trip(from, to, date) { return this.get('/api/trip', { from, to, date }); }
  status(train, date) { return this.get('/api/status', { train, date }); }
  geometry(train) { return this.get('/api/geometry', { train }); }
  behind(train, date, radius, offset = 0) { return this.get('/api/nearby', { train, date, radius, offset }); }
  station(station) { return this.get('/api/station', { station }); }
  nonstop(station, offset = 0) { return this.get('/api/station/nonstop', { station, offset }); }
  running(from, to, offset = 0) { return this.get('/api/running-between', { from, to, offset }); }
  coaches(train, station) { return this.get('/api/coaches', { train, station }); }
  pnr(pnr) { return this.get('/api/pnr', { pnr }); }
}
export const api = new Api();
