// Request validation helpers. Each throws a 400 with a user-readable message.
import { validDate } from '../services/time-utils.js';

export class BadRequest extends Error { constructor(m) { super(m); this.status = 400; this.code = 'VALIDATION'; } }

export const stationCode = (v, label = 'station') => {
  const s = String(v ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9]{1,10}$/.test(s)) throw new BadRequest(`Select a valid ${label} (station code).`);
  return s;
};
export const trainNumber = v => {
  const s = String(v ?? '').trim();
  if (!/^\d{5}$/.test(s)) throw new BadRequest('Enter a valid 5-digit train number.');
  return s;
};
export const date = (v, { optional = false } = {}) => {
  if (optional && (v === undefined || v === '')) return null;
  const s = String(v ?? '');
  if (!validDate(s)) throw new BadRequest('Select a valid date (YYYY-MM-DD).');
  return s;
};
export const query = v => {
  const s = String(v ?? '').trim();
  if (s.length < 2 || s.length > 80) throw new BadRequest('Type at least 2 characters.');
  return s;
};
export const offset = v => {
  const n = Number(v ?? 0);
  if (!Number.isSafeInteger(n) || n < 0 || n > 500) throw new BadRequest('Invalid page offset.');
  return n;
};
export const radius = v => {
  const n = Number(v ?? 50);
  if (![50, 100].includes(n)) throw new BadRequest('Radius must be 50 or 100 km.');
  return n;
};
/** Wrap an async handler so errors reach the Express error middleware. */
export const handle = fn => (req, res, next) => Promise.resolve(fn(req, res)).then(data => { if (data !== undefined) res.json(data); }).catch(next);
