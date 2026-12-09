// RailRadar provider client (the only upstream data source).
// Docs: https://railradar.in/docs  — base https://api.railradar.in/v1, Bearer key.
// The key is read from process.env on every call and never leaves this process.
const BASE = 'https://api.railradar.in';
const TIMEOUT_MS = 12000;
const COOLDOWN_SECONDS = 30;
const MAX_CACHE = 300;

const cache = new Map();
const pending = new Map();
let calls = [];
let blockedUntil = 0;
// Optional daily budget (RAILRADAR_DAILY_LIMIT) so a test group cannot burn the monthly quota in a day.
// Counted per India date (IST); held in memory, so it restarts at 0 if the server restarts.
let day = { date: '', count: 0 };
let fetcher = (...args) => fetch(...args);

/** Test hook: replace the network function and reset all state. */
export function _setFetch(fn) { fetcher = fn || ((...a) => fetch(...a)); _reset(); }
export function _reset() { cache.clear(); pending.clear(); calls = []; blockedUntil = 0; day = { date: '', count: 0 }; }

export class ProviderError extends Error {
  constructor(message, status, code, retryAfterSeconds = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const istDate = (t = Date.now()) => new Date(t + 5.5 * 3600_000).toISOString().slice(0, 10);
const dailyLimit = () => { const n = Math.floor(Number(process.env.RAILRADAR_DAILY_LIMIT)); return n > 0 ? n : 0; };
/** Upstream calls made today (IST) and the configured daily limit (0 = no limit). */
export function usage() {
  const today = istDate();
  return { date: today, callsToday: day.date === today ? day.count : 0, dailyLimit: dailyLimit() };
}

const rpm = () => Math.max(1, Math.min(120, Number(process.env.RAILRADAR_RPM) || 20));

/** Cache lifetime per resource type. Live data is short-lived; timetables are long-lived. */
export function ttlFor(path, method = 'GET') {
  if (method !== 'GET') return 5 * 60_000;
  if (path.startsWith('/pnr/')) return 0; // never cache passenger data
  if (path.includes('live-map')) return 60_000;
  if (path.includes('/live')) return 45_000;
  if (path.startsWith('/lookup/')) return 6 * 3600_000;
  return 15 * 60_000;
}

function canonical(path) {
  const u = new URL(path, BASE);
  u.searchParams.sort();
  return u.pathname + u.search;
}

const statusMessages = {
  400: ['The railway data service rejected the request.', 'BAD_REQUEST', 400],
  401: ['The RailRadar API key on the server is invalid.', 'AUTH_FAILED', 503],
  403: ['The RailRadar plan does not allow this data.', 'NOT_PERMITTED', 503],
  404: ['No data found for this train, station or date.', 'NOT_FOUND', 404],
};

/**
 * Request a RailRadar /v1 path. `path` is relative to /v1, e.g. "/trains/12301/live?date=2026-12-09".
 * Options: {method:'POST', body:{...}, noCache:true}
 */
export async function request(path, { method = 'GET', body = null, noCache = false } = {}) {
  const key = process.env.RAILRADAR_API_KEY;
  if (!key) throw new ProviderError('RAILRADAR_API_KEY is not configured on the server.', 503, 'NOT_CONFIGURED');
  const p = canonical(path);
  const id = method + ' ' + p + (body ? ' ' + JSON.stringify(body) : '');
  const ttl = noCache ? 0 : ttlFor(p, method);
  const now = Date.now();
  const hit = cache.get(id);
  if (hit && hit.until > now) return hit.data;
  if (pending.has(id)) return pending.get(id);
  if (now < blockedUntil) {
    throw new ProviderError('Railway data request limit reached. Please retry shortly.', 429, 'RATE_LIMIT', Math.ceil((blockedUntil - now) / 1000));
  }
  calls = calls.filter(t => now - t < 60_000);
  if (calls.length >= rpm()) {
    blockedUntil = now + COOLDOWN_SECONDS * 1000;
    throw new ProviderError('Railway data request limit reached. Please retry shortly.', 429, 'RATE_LIMIT', COOLDOWN_SECONDS);
  }
  const today = istDate(now);
  if (day.date !== today) day = { date: today, count: 0 };
  if (dailyLimit() && day.count >= dailyLimit()) {
    const nextIstMidnight = Date.parse(today + 'T00:00:00+05:30') + 86400_000;
    throw new ProviderError("Today's live data limit for this test server is used up. Please try again tomorrow.", 429, 'DAILY_LIMIT', Math.ceil((nextIstMidnight - now) / 1000));
  }
  calls.push(now);
  day.count++;

  const work = (async () => {
    let r;
    try {
      r = await fetcher(BASE + '/v1' + p, {
        method,
        headers: { Authorization: 'Bearer ' + key, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      const timeout = e?.name === 'TimeoutError' || e?.name === 'AbortError';
      console.warn('[railradar] network', p.split('?')[0].replace(/\/pnr\/\d+/, '/pnr/…'), timeout ? 'timeout' : e?.name || 'error');
      throw new ProviderError(timeout ? 'Railway data service timed out.' : 'Railway data service is unreachable.', 504, timeout ? 'TIMEOUT' : 'UPSTREAM_UNREACHABLE');
    }
    if (r.status === 429) {
      const h = Number(r.headers?.get?.('retry-after'));
      const seconds = Math.min(COOLDOWN_SECONDS, Number.isFinite(h) && h > 0 ? h : COOLDOWN_SECONDS);
      blockedUntil = Date.now() + seconds * 1000;
      throw new ProviderError('Railway data request limit reached. Please retry shortly.', 429, 'RATE_LIMIT', seconds);
    }
    if (!r.ok) {
      const [message, code, status] = statusMessages[r.status] || ['Railway data service is temporarily unavailable.', 'UPSTREAM_ERROR', 502];
      console.warn('[railradar] http', r.status, p.split('?')[0].replace(/\/pnr\/\d+/, '/pnr/…'));
      throw new ProviderError(message, status, code);
    }
    let data;
    try { data = await r.json(); } catch { throw new ProviderError('Railway data service returned invalid JSON.', 502, 'BAD_UPSTREAM'); }
    if (data?.success !== true) throw new ProviderError(data?.error?.message || 'Railway data service returned an unsuccessful response.', 502, data?.error?.code || 'BAD_UPSTREAM');
    if (ttl > 0) {
      if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
      cache.set(id, { data, until: Date.now() + ttl });
    }
    return data;
  })();
  pending.set(id, work);
  try { return await work; } finally { pending.delete(id); }
}
