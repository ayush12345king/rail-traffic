// Rail Traffic – Indian Rail Live. Single-page app (hash routing), vanilla JS modules.
import { api, store, ApiError } from './api.js';
import { t, setLang, getLang } from './i18n.js';
import { createMap, stationDot, trainIcon, fit } from './map.js';

/* ───────────────────────── utilities ───────────────────────── */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const view = $('#view');
const IST = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
const IST_DATE = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
const fmtIso = iso => { const d = Date.parse(iso || ''); return Number.isFinite(d) ? IST.format(d) : null; };
const todayIST = () => IST_DATE.format(new Date());
const addDays = (date, n) => { const d = new Date(date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dur = m => Number.isFinite(m) ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : '—';
const km = v => Number.isFinite(v) ? `${Math.round(v * 10) / 10} ${t('km')}` : '—';
const DAY_ORDER = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
function daysChips(days) {
  const set = new Set((days || []).map(d => String(d).slice(0, 3).toLowerCase()));
  if (!set.size) return '';
  if (set.size === 7) return `<span class="chip on">${esc(t('daily'))}</span>`;
  const names = t('days');
  return DAY_ORDER.map(d => `<span class="chip ${set.has(d) ? 'on' : ''}">${esc(names[d])}</span>`).join('');
}
const pill = (color, text) => `<span class="pill s-${color}">${esc(text)}</span>`;
function delayPill(m) {
  if (!Number.isFinite(m)) return pill('grey', t('notAvailable'));
  if (m > 5) return pill('red', t('delayed', { m }));
  if (m < -5) return pill('green', t('early', { m: -m }));
  return pill('green', t('onTime'));
}
function ago(iso) {
  const d = Date.parse(iso || '');
  if (!Number.isFinite(d)) return '';
  const m = Math.max(0, Math.round((Date.now() - d) / 60000));
  return m < 1 ? t('justNow') : t('ago', { m });
}
function updatedLine(iso, { stale = false } = {}) {
  const tm = fmtIso(iso);
  if (!tm) return `<span>${esc(t('lastUpdated'))}: ${esc(t('notAvailable'))}</span>`;
  return `<span>${esc(t('lastUpdated'))}: <b>${tm}</b> (${esc(ago(iso))})</span>${stale ? pill('orange', t('staleWarn')) : ''}`;
}
const skeleton = (n = 3) => Array.from({ length: n }, () => '<div class="skeleton"></div>').join('');
function errorBox(e, retryId) {
  const msg = e instanceof ApiError || e?.message ? e.message : String(e);
  const extra = e?.code === 'RATE_LIMIT' && e.retryAfterSeconds ? ` ${t('rateLimited', { s: e.retryAfterSeconds })}` : '';
  return `<div class="error-box" role="alert"><p>${esc(msg)}${esc(extra)}</p>${retryId ? `<button class="btn btn-sm" id="${retryId}">${esc(t('retry'))}</button>` : ''}</div>`;
}
const icon = {
  train: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="3.5" width="12" height="13" rx="3"/><path d="M6 11h12M9 20l1.5-3.5M15 20l-1.5-3.5"/></svg>',
  station: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4 7.5h16zM4 9.5h16M6 9.5V19M10 9.5V19M14 9.5V19M18 9.5V19M3 20h18"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg>',
  pnr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16v3.5a2.5 2.5 0 0 0 0 5V18H4v-3.5a2.5 2.5 0 0 0 0-5z"/><path d="M9 10h6M9 14h4"/></svg>',
  coach: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="10" rx="2"/><path d="M7 10h2M11 10h2M15 10h2M7 19.5a1.5 1.5 0 0 0 3 0M14 19.5a1.5 1.5 0 0 0 3 0"/></svg>',
  route: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/></svg>',
  plan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16M8 14h3"/></svg>',
  live: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2.5"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/></svg>',
  swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M3 8l4-4 4 4M17 20V4M21 16l-4 4-4-4"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 22s-7-6.6-7-12a7 7 0 0 1 14 0c0 5.4-7 12-7 12zm0-9.2a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z" fill-rule="evenodd"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.5 3v4M15.5 3v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/></svg>',
  trainSide: '<svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 16h20.5a5.5 5.5 0 0 0 0-11H8L3 10z"/><path d="M8 5v5h21M12 10V5M17 10V5"/><path d="M5 20h24M1 12h3M0 15h3"/></svg>',
};

/* Two-tone illustrated icons for the home tiles (original artwork, drawn in SVG). */
const art = {
  liveTrain: '<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="var(--art1)" stroke-width="2"><rect x="11" y="10" width="22" height="25" rx="6"/><rect x="15" y="14" width="14" height="8" rx="2"/><path d="M11 26h22M16 35l-4 6M28 35l4 6M9 41h26"/></g><g fill="var(--art1)"><circle cx="17" cy="30" r="1.6"/><circle cx="27" cy="30" r="1.6"/></g><g stroke="var(--art2)" stroke-width="2.2"><path d="M36 9.5a6 6 0 0 1 3.5 3.5"/><path d="M37.5 4a11 11 0 0 1 7.5 7.5"/></g></svg>',
  board: '<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="var(--art1)" stroke-width="2"><rect x="7" y="6" width="34" height="13" rx="2.5"/><path d="M12 19v24M36 19v24M5 43h38M17 34h14M19 34v5M29 34v5"/></g><rect x="21" y="9.5" width="16" height="6" rx="1.2" stroke="var(--art2)" stroke-width="1.8"/><path d="M11 12.5h6" stroke="var(--art2)" stroke-width="1.8" stroke-linecap="round"/></svg>',
  pnr: '<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="var(--art1)" stroke-width="2"><path d="M6 15h36v6a3.5 3.5 0 0 0 0 7v6H6v-6a3.5 3.5 0 0 0 0-7z"/><path d="M33 16v17" stroke-dasharray="2 3"/></g><g stroke="var(--art2)" stroke-width="2"><path d="M12 21h14M12 26h10"/><path d="M13 9.5l20-4 1.6 7"/></g></svg>',
  schedule: '<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="var(--art1)" stroke-width="2"><rect x="5" y="9" width="28" height="27" rx="4"/><path d="M5 17h28M12 5v7M26 5v7"/></g><g fill="var(--art1)"><circle cx="12" cy="23" r="1.4"/><circle cx="19" cy="23" r="1.4"/><circle cx="26" cy="23" r="1.4"/><circle cx="12" cy="29" r="1.4"/><circle cx="19" cy="29" r="1.4"/></g><g stroke="var(--art2)" stroke-width="2.2"><circle cx="34" cy="34" r="9" fill="var(--tile-bg)"/><path d="M34 29.5V34l3 2"/></g></svg>',
  coach: '<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="var(--art1)" stroke-width="2"><rect x="4" y="12" width="40" height="22" rx="5"/><path d="M4 28h40M4 40h40"/><rect x="8" y="16" width="7" height="6" rx="1.2"/><rect x="18" y="16" width="7" height="6" rx="1.2"/><rect x="28" y="16" width="5" height="12" rx="1"/><rect x="36" y="16" width="5" height="6" rx="1.2"/></g><g stroke="var(--art2)" stroke-width="2"><circle cx="13" cy="37" r="2.6"/><circle cx="35" cy="37" r="2.6"/></g></svg>',
  trip: '<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M14 40c6 4 14-1 11-8s5-10 10-10" stroke="var(--art1)" stroke-width="2" stroke-dasharray="2.5 3.5"/><g stroke="var(--art1)" stroke-width="2"><path d="M13 40s-7.5-7.3-7.5-13a7.5 7.5 0 0 1 15 0c0 5.7-7.5 13-7.5 13z"/><circle cx="13" cy="27" r="2.6"/></g><g stroke="var(--art2)" stroke-width="2"><path d="M35 22s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="35" cy="11" r="2.2"/></g></svg>',
};

/* ───────────────────────── persistence: history & recent stations ───────────────────────── */
const HISTORY_KEY = 'rt-history', STATIONS_KEY = 'rt-recent-stations', MAX_HISTORY = 15;
const readJSON = (k, d) => { try { return JSON.parse(store.get(k, '')) ?? d; } catch { return d; } };
export function addHistory(entry) {
  const list = readJSON(HISTORY_KEY, []).filter(e => e.hash !== entry.hash);
  list.unshift({ ...entry, time: Date.now() });
  store.set(HISTORY_KEY, JSON.stringify(list.slice(0, MAX_HISTORY)));
}
const clearHistory = () => store.del(HISTORY_KEY);
function rememberStation(s) {
  if (!s?.code) return;
  const list = readJSON(STATIONS_KEY, []).filter(x => x.code !== s.code);
  list.unshift({ code: s.code, name: s.name || s.code, city: s.city || null });
  store.set(STATIONS_KEY, JSON.stringify(list.slice(0, 8)));
}
const stationLabel = s => s ? `${s.name || s.code} (${s.code})` : '';
const knownStation = code => readJSON(STATIONS_KEY, []).find(s => s.code === code) || (code ? { code, name: code } : null);

/* ───────────────────────── station autocomplete ───────────────────────── */
const acCache = new Map();
function stationPicker(input, { onPick } = {}) {
  const wrap = input.closest('.ac');
  const list = document.createElement('ul');
  list.className = 'ac-list'; list.setAttribute('role', 'listbox'); list.id = input.id + '-list'; list.hidden = true;
  wrap.appendChild(list);
  input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-controls', list.id); input.setAttribute('aria-expanded', 'false');
  input.autocomplete = 'off';
  let items = [], active = -1, ctl = null, timer = null;
  const set = s => { input._station = s; input.value = s ? stationLabel(s) : ''; };
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; };
  const render = (rows, header = '') => {
    items = rows; active = -1;
    if (!rows.length) { list.innerHTML = `<li class="hdr">${esc(t('noResults'))}</li>`; }
    else list.innerHTML = (header ? `<li class="hdr" role="presentation">${esc(header)}</li>` : '') + rows.map((s, i) =>
      `<li role="option" id="${list.id}-${i}" data-i="${i}" aria-selected="false"><span><b>${esc(s.name)}</b>${s.city && s.city !== s.name ? `<span class="sub">${esc(s.city)}</span>` : ''}</span><span class="code">${esc(s.code)}</span></li>`).join('');
    list.hidden = false; input.setAttribute('aria-expanded', 'true');
  };
  const highlight = i => {
    const opts = $$('li[role=option]', list);
    opts.forEach(o => o.setAttribute('aria-selected', 'false'));
    if (opts[i]) { opts[i].setAttribute('aria-selected', 'true'); opts[i].scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', opts[i].id); }
    active = i;
  };
  const pick = i => { const s = items[i]; if (!s) return; set(s); rememberStation(s); close(); onPick?.(s); };
  async function search(q) {
    if (acCache.has(q)) return render(acCache.get(q));
    ctl?.abort(); ctl = new AbortController();
    list.innerHTML = `<li class="hdr">${esc(t('loading'))}</li>`; list.hidden = false;
    try {
      const r = await api.stations(q, ctl.signal);
      const seen = new Set(), rows = r.data.filter(s => s.code && !seen.has(s.code) && seen.add(s.code));
      acCache.set(q, rows); if (document.activeElement === input) render(rows);
    } catch (e) { if (e.name !== 'AbortError') list.innerHTML = `<li class="hdr">${esc(e.message)}</li>`; }
  }
  input.addEventListener('input', () => {
    input._station = null;
    const q = input.value.trim();
    clearTimeout(timer);
    if (q.length < 2) { const recent = readJSON(STATIONS_KEY, []); recent.length ? render(recent, t('recentStations')) : close(); return; }
    timer = setTimeout(() => search(q), 250);
  });
  input.addEventListener('focus', () => { if (!input.value.trim()) { const recent = readJSON(STATIONS_KEY, []); if (recent.length) render(recent, t('recentStations')); } else if (!input._station) input.select(); });
  input.addEventListener('keydown', e => {
    if (list.hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); highlight(Math.min(items.length - 1, active + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(Math.max(0, active - 1)); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(active); }
    else if (e.key === 'Escape') close();
  });
  list.addEventListener('mousedown', e => e.preventDefault());
  list.addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (li) pick(Number(li.dataset.i)); });
  input.addEventListener('blur', () => setTimeout(close, 120));
  return { set, get: () => input._station || null };
}
/** Resolve a station input: picked value, or an exact code/name match from search. */
async function resolveStation(input) {
  if (input._station) return input._station;
  const q = input.value.trim();
  if (q.length < 2) return null;
  const rows = acCache.get(q) || (await api.stations(q)).data;
  const up = q.toUpperCase();
  const hit = rows.find(s => s.code === up) || rows.find(s => s.name?.toUpperCase() === up);
  if (hit) { input._station = hit; rememberStation(hit); }
  return hit || null;
}

/* ───────────────────────── page lifecycle ───────────────────────── */
let cleanup = [];
const onLeave = fn => cleanup.push(fn);
function leave() { for (const fn of cleanup) { try { fn(); } catch { /* ignore */ } } cleanup = []; }
function autoRefresh(fn, seconds = 60) {
  if (store.get('rt-auto', '1') !== '1') return;
  const id = setInterval(() => { if (document.visibilityState === 'visible') fn(); }, seconds * 1000);
  onLeave(() => clearInterval(id));
}
function parseHash() {
  const raw = decodeURIComponent(location.hash.slice(1) || 'home');
  const [path, qs = ''] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  return { page: parts[0] || 'home', parts, params: new URLSearchParams(qs) };
}
const go = hash => { if (location.hash === hash) route(); else location.hash = hash; };
const qs = obj => new URLSearchParams(Object.entries(obj).filter(([, v]) => v !== null && v !== undefined && v !== '')).toString();

/* Filled glyph icons in the style of the owner's mockup. */
const G = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
const S = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const g = {
  train: G('M12 2c-4 0-7 .6-7 4v9.5A2.5 2.5 0 0 0 7.5 18L6 19.5v.5h2.2l2-2h3.6l2 2H18v-.5L16.5 18a2.5 2.5 0 0 0 2.5-2.5V6c0-3.4-3-4-7-4zM7.5 16a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm9 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM18 10H6V6h12z'),
  station: G('M4 10v7h3v-7H4zm6 0v7h3v-7h-3zM2 22h19v-3H2v3zm14-12v7h3v-7h-3zm-4.5-9L2 6v2h19V6l-9.5-5z'),
  search: G('M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z'),
  ticket: G('M22 10V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v4c1.1 0 2 .9 2 2s-.9 2-2 2v4a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-4c-1.1 0-2-.9-2-2s.9-2 2-2zM6 8h12v2H6zm0 4h8v2H6z'),
  seat: G('M7.59 5.41c-.78-.78-.78-2.05 0-2.83.78-.78 2.05-.78 2.83 0 .78.78.78 2.05 0 2.83-.79.79-2.05.79-2.83 0zM6 16V7H4v9c0 2.76 2.24 5 5 5h6v-2H9c-1.66 0-3-1.34-3-3zm14 4.07L14.93 15H11.5v-3.68c1.4 1.15 3.6 2.16 5.5 2.16v-2.16c-1.66.02-3.61-.87-4.67-2.04l-1.4-1.55c-.19-.21-.43-.38-.69-.5-.29-.14-.62-.23-.96-.23h-.03C8.01 7 7 8.01 7 9.25V15c0 1.66 1.34 3 3 3h5.07l3.5 3.5L20 20.07z'),
  arrows: G('M6.99 11 3 15l3.99 4v-3H14v-2H6.99v-3zM21 9l-3.99-4v3H10v2h7.01v3L21 9z'),
  pin: G('M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z'),
  cal: G('M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10zM7 12h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zm-8 4h2v2H7zm4 0h2v2h-2z'),
  bell: G('M12 22c1.1 0 2-.9 2-2h-4a2 2 0 0 0 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z'),
  swap: G('M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46A7.93 7.93 0 0 0 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74A7.93 7.93 0 0 0 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z'),
  clock: G('M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z'),
  walk: G('M13.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM9.8 8.9 7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3C14.8 12 16.8 13 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7'),
  live: G('M7.76 16.24C6.67 15.16 6 13.66 6 12s.67-3.16 1.76-4.24l1.42 1.42C8.45 9.9 8 10.9 8 12c0 1.1.45 2.1 1.17 2.83l-1.41 1.41zm8.48 0C17.33 15.16 18 13.66 18 12s-.67-3.16-1.76-4.24l-1.42 1.42C15.55 9.9 16 10.9 16 12c0 1.1-.45 2.1-1.17 2.83l1.41 1.41zM12 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm8 2c0 2.21-.9 4.21-2.35 5.65l1.42 1.42C20.88 17.26 22 14.76 22 12s-1.12-5.26-2.93-7.07l-1.42 1.42A7.94 7.94 0 0 1 20 12zM6.35 6.35 4.93 4.93C3.12 6.74 2 9.24 2 12s1.12 5.26 2.93 7.07l1.42-1.42C4.9 16.21 4 14.21 4 12s.9-4.21 2.35-5.65z'),
  sparkle: G('M11 2l1.9 5.6 5.6 1.9-5.6 1.9L11 17l-1.9-5.6L3.5 9.5l5.6-1.9zM19 13l.9 2.6 2.6.9-2.6.9L19 20l-.9-2.6-2.6-.9 2.6-.9zM5.5 16l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z'),
  phone: G('M20.01 15.38c-1.23 0-2.42-.2-3.53-.56a.977.977 0 0 0-1.01.24l-1.57 1.97c-2.83-1.35-5.48-3.9-6.89-6.83l1.95-1.66c.27-.28.35-.67.24-1.02-.37-1.11-.56-2.3-.56-3.53 0-.54-.45-.99-.99-.99H4.19C3.65 3 3 3.24 3 3.99 3 13.28 10.73 21 20.01 21c.71 0 .99-.63.99-1.18v-3.45c0-.54-.45-.99-.99-.99z'),
  gear: G('M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6a.5.5 0 0 0 .1-.6l-2-3.5a.5.5 0 0 0-.6-.2l-2.5 1a7.3 7.3 0 0 0-1.7-1l-.4-2.6a.5.5 0 0 0-.5-.5h-4a.5.5 0 0 0-.5.4l-.4 2.7a7.3 7.3 0 0 0-1.7 1l-2.5-1a.5.5 0 0 0-.6.2l-2 3.5a.5.5 0 0 0 .1.6L4.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6a.5.5 0 0 0-.1.6l2 3.5c.1.2.4.3.6.2l2.5-1c.5.4 1.1.7 1.7 1l.4 2.6c0 .3.2.5.5.5h4c.3 0 .5-.2.5-.4l.4-2.7c.6-.3 1.2-.6 1.7-1l2.5 1c.2.1.5 0 .6-.2l2-3.5a.5.5 0 0 0-.1-.6zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z'),
  share: G('M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11A2.99 2.99 0 0 0 21 5a3 3 0 0 0-6 0c0 .24.04.47.09.7L8.04 9.81A2.99 2.99 0 0 0 3 12a3 3 0 0 0 5.04 2.19l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z'),
  star: G('M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z'),
  chat: G('M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.6 3.4 6.1L4.5 21l4.3-2.4c1 .3 2.1.4 3.2.4 5.5 0 10-3.6 10-8s-4.5-8-10-8zM7.5 12.3a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6zm4.5 0a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6zm4.5 0a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6z'),
  check: G('M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z'),
  x: S('M6 6l12 12M18 6 6 18'),
  arrowR: S('M4 12h15M13 6l6 6-6 6'),
  chev: S('M9 5l7 7-7 7'),
};
const thumb = i => `assets/images/ui/thumb-${(i % 4) + 1}-v2.jpg`;
const LOCALE = () => (getLang() === 'hi' ? 'hi-IN' : 'en-GB');
const fmtDay = (iso, opts) => new Intl.DateTimeFormat(LOCALE(), { timeZone: 'UTC', ...opts }).format(new Date(iso + 'T00:00:00Z'));
const longDate = iso => fmtDay(iso, { day: 'numeric', month: 'short', year: 'numeric' });
const wdayDate = iso => fmtDay(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const fmt12 = iso => { const d = Date.parse(iso || ''); return Number.isFinite(d) ? new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true }).format(d) : null; };
function daysRow(days) {
  const set = new Set((days || []).map(d => String(d).slice(0, 3).toLowerCase()));
  const names = t('days');
  return `<span class="days" aria-label="${esc(DAY_ORDER.filter(d => set.has(d)).map(d => names[d]).join(', '))}">${DAY_ORDER.map(d => `<span class="${set.has(d) || set.size === 0 ? '' : ''}${set.has(d) ? 'on' : ''}" aria-hidden="true">${esc(String(names[d]).slice(0, 1))}</span>`).join('')}</span>`;
}
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 2200); }
/** Header for sub-screens: centred title, optional action, transparent over a hero picture. */
function setHeader(titleKey, { hero = false, action = null } = {}) {
  $('#page-title').textContent = t(titleKey);
  document.title = `${t(titleKey)} – Rail Traffic`;
  $('#appbar').classList.toggle('on-hero', hero);
  document.body.classList.toggle('hero-page', hero);
  const a = $('#hdr-action');
  a.hidden = !action;
}

const pages = {};
const TITLES = { search: 'trainSearch', between: 'trainsBetween', live: 'fLive', station: 'fStation', stations: 'stationSearchTitle', running: 'fRunning', trip: 'tripTitle', pnr: 'pnrTitle', more: 'more', coach: 'fCoach', settings: 'settings', about: 'aboutIR', helpline: 'helpline' };
function route() {
  leave();
  const r = parseHash();
  const nav = { home: 'home', search: 'search', between: 'search', trip: 'search', live: 'live', train: 'live', running: 'live', station: 'station', stations: 'station', more: 'more', pnr: 'more', coach: 'live', settings: 'more', about: 'more', helpline: 'more' }[r.page] || 'home';
  $$('.bottom-nav a').forEach(a => a.dataset.nav === nav ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const page = pages[r.page] ? r.page : 'home';
  document.body.classList.toggle('home', page === 'home');
  setHeader(TITLES[page] || 'appName', { action: page === 'more' ? 'settings' : null });
  $('#back-btn').hidden = page === 'more';
  pages[page](r);
  window.scrollTo({ top: 0 });
}

/* ───────────────────────── HOME ───────────────────────── */
pages.home = () => {
  document.title = 'Rail Traffic – Indian Rail Live';
  let date = store.get('rt-date') && store.get('rt-date') >= todayIST() ? store.get('rt-date') : todayIST();
  const tiles = [
    ['#live', g.train, 'fLive'], ['#station', g.station, 'fStation'], ['#stations', g.search, 'fStationSearch'], ['#pnr', g.ticket, 'fPnr'],
    ['#coach', g.seat, 'fCoachPos', 1], ['#running', g.arrows, 'fRunning', 1], ['#trip', g.pin, 'fTrip', 1],
  ];
  const half = (id, lbl, withPin) => `
    <div class="st-half" id="${id}-half">
      <div class="st-lbl">${withPin ? g.pin : ''}<span>${esc(t(lbl))}</span></div>
      <div class="st-val" id="${id}-val"></div>
      <div class="st-state" id="${id}-state"></div>
      <div class="ac"><input class="jinput" id="${id}" aria-label="${esc(t(lbl))}" placeholder="${esc(t('stationPh'))}"></div>
    </div>`;
  view.innerHTML = `
  <section class="home-hero">
    <svg class="logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2c-4 0-7 .6-7 4v9.5A2.5 2.5 0 0 0 7.5 18L6 19.5v.5h2.2l2-2h3.6l2 2H18v-.5L16.5 18a2.5 2.5 0 0 0 2.5-2.5V6c0-3.4-3-4-7-4zM7.5 16a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm9 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM18 10H6V6h12z"/></svg>
    <h1>Rail Traffic</h1>
    <div class="sub">Indian Rail Live</div>
    <button class="bell" id="bell" type="button" aria-label="${esc(t('notifications'))}">${g.bell}</button>
    <img class="hero-img" src="assets/images/ui/hero-home-v2.jpg" alt="" width="1400" height="480">
  </section>
  <div class="home-body">
    <form id="find-form" novalidate>
      <div class="stcard">${half('from', 'from', true)}<button type="button" class="swap-round" id="swap" aria-label="${esc(t('swap'))}">${g.swap}</button>${half('to', 'to', false)}</div>
      <label class="field-row" for="train-q">${g.train}<span class="grow"><span class="fr-lbl">${esc(t('trainNumName'))}</span><input class="fr-in" id="train-q" placeholder="${esc(t('enterTrainPh'))}" autocomplete="off" inputmode="search"></span></label>
      <div class="field-row">${g.cal}<span class="grow"><span class="fr-lbl">${esc(t('boardingDate'))}</span><b class="fr-val" id="date-text"></b></span><span class="fr-end">${g.cal}</span><input type="date" class="overlay" id="date" min="${todayIST()}" value="${date}" aria-label="${esc(t('boardingDate'))}"></div>
      <p class="small error-box" id="find-err" hidden style="padding:0 0 8px"></p>
      <button class="btn-find">${g.search}<span>${esc(t('findTrains'))}</span></button>
    </form>
    <nav class="ftiles" aria-label="${esc(t('otherFeatures'))}">${tiles.map(([h, ic, k, wide]) => `<a class="ftile${wide ? ' wide' : ''}" href="${h}">${ic}<span>${esc(t(k))}</span></a>`).join('')}</nav>
  </div>`;
  const fromIn = $('#from'), toIn = $('#to');
  const show = (input, id, withPin) => {
    const s = input._station;
    $(`#${id}-val`).innerHTML = s ? `${withPin ? g.pin : ''}<span>${esc(s.name || s.code)}</span>${s.code && s.code !== s.name ? ` <small>(${esc(s.code)})</small>` : ''}` : `<span class="ph">${esc(t('selectStation'))}</span>`;
    $(`#${id}-state`).textContent = s?.city && s.city !== s.name ? s.city : '';
  };
  const sync = () => { show(fromIn, 'from', true); show(toIn, 'to', false); };
  const from = stationPicker(fromIn, { onPick: () => { sync(); fromIn.blur(); } }), to = stationPicker(toIn, { onPick: () => { sync(); toIn.blur(); } });
  for (const [input, id] of [[fromIn, 'from'], [toIn, 'to']]) {
    $(`#${id}-half`).addEventListener('click', e => { if (e.target !== input && !e.target.closest('.ac-list')) input.focus(); });
    input.addEventListener('blur', () => setTimeout(() => { if (!input._station) input.value = ''; sync(); }, 160));
  }
  const last = readJSON('rt-last-route', null);
  if (last) { if (last.from) from.set(last.from); if (last.to) to.set(last.to); }
  sync();
  $('#swap').onclick = () => { const a = from.get(), b = to.get(); from.set(b); to.set(a); sync(); };
  const dateIn = $('#date');
  const showDate = () => { $('#date-text').textContent = longDate(date); dateIn.value = date; };
  dateIn.onchange = () => { if (dateIn.value) { date = dateIn.value < todayIST() ? todayIST() : dateIn.value; store.set('rt-date', date); } showDate(); };
  dateIn.closest('.field-row').addEventListener('click', e => { if (e.target !== dateIn) { try { dateIn.showPicker(); } catch { dateIn.focus(); } } });
  showDate();
  $('#bell').onclick = () => toast(t('noNotifications'));
  $('#find-form').onsubmit = async e => {
    e.preventDefault();
    const err = $('#find-err'); err.hidden = true;
    const q = $('#train-q').value.trim();
    if (q) {
      if (/^\d{5}$/.test(q)) go(`#train/${q}?` + qs({ date }));
      else if (q.length >= 2) go('#search?' + qs({ q }));
      else { err.textContent = t('enterTrain'); err.hidden = false; }
      return;
    }
    try {
      const [a, b] = await Promise.all([resolveStation(fromIn), resolveStation(toIn)]);
      if (!a || !b) throw new Error(t('pickFromList'));
      if (a.code === b.code) throw new Error(t('sameStations'));
      store.set('rt-date', date); store.set('rt-last-route', JSON.stringify({ from: a, to: b }));
      go('#between?' + qs({ from: a.code, to: b.code, date }));
    } catch (x) { err.textContent = x.message; err.hidden = false; }
  };
};
function renderHistory(el) {
  const list = readJSON(HISTORY_KEY, []);
  el.innerHTML = list.length ? list.map(h => `<a class="hist-item" href="${esc(h.hash)}"><span class="tag">${esc(h.type)}</span><span class="grow">${esc(h.label)}</span><span class="tiny muted">${new Date(h.time).toLocaleDateString()}</span></a>`).join('')
    : `<p class="muted small">${esc(t('noHistory'))}</p>`;
}

/* ───────────────────────── TRAIN SEARCH ───────────────────────── */
pages.search = async ({ params }) => {
  const q = params.get('q') || '';
  view.innerHTML = `
  <form class="card" id="sf"><div class="row"><input class="input grow" id="sq" value="${esc(q)}" placeholder="${esc(t('trainPh'))}" aria-label="${esc(t('trainPh'))}" autocomplete="off"><button class="btn btn-primary" style="min-height:50px">${icon.search}<span>${esc(t('searchBtn'))}</span></button></div></form>
  <div id="sr"></div>`;
  $('#sf').onsubmit = e => { e.preventDefault(); const v = $('#sq').value.trim(); if (/^\d{5}$/.test(v)) go('#train/' + v); else if (v.length >= 2) go('#search?' + qs({ q: v })); };
  if (q.length < 2) { $('#sq').focus(); return; }
  const out = $('#sr');
  out.innerHTML = skeleton(4);
  try {
    const r = await api.trains(q);
    addHistory({ type: 'train', label: q, hash: '#search?' + qs({ q }) });
    out.innerHTML = r.data.length ? `<div class="list">${r.data.map(tr => `
      <a class="item" href="#train/${esc(tr.number)}">
        <div class="row between"><span><span class="tnum">${esc(tr.number)}</span> <span class="tname">${esc(tr.name)}</span></span>${tr.type ? `<span class="chip">${esc(tr.type)}</span>` : ''}</div>
        <div class="small muted" style="margin-top:4px">${esc(tr.from || tr.fromCode || '—')} → ${esc(tr.to || tr.toCode || '—')}</div>
        <div class="chips">${daysChips(tr.runDays)}</div>
      </a>`).join('')}</div>` : `<div class="empty">${esc(t('noResults'))}</div>`;
  } catch (e) { out.innerHTML = errorBox(e, 'sr-retry'); $('#sr-retry').onclick = () => route(); }
};

/* ───────────────────────── TRAINS BETWEEN (Find Trains) ───────────────────────── */
function trainRow(tr, date, i = 0) {
  // Journey start date = boarding date − (boarding day − 1)
  const start = date && Number.isInteger(tr.boarding.day) && tr.boarding.day > 1 ? addDays(date, -(tr.boarding.day - 1)) : date;
  return `<a class="tcard" href="#train/${esc(tr.number)}?${qs({ date: start, board: tr.boarding.code })}">
    <img src="${thumb(i)}" alt="" width="72" height="80" loading="lazy">
    <div class="tc-body">
      <div class="tc-name">${esc(tr.number)} - ${esc(tr.name)}</div>
      <div class="tc-line">${esc(tr.boarding.code)} → ${esc(tr.alighting.code)}</div>
      <div class="tc-line">${esc(tr.boarding.departure || '—')} → ${esc(tr.alighting.arrival || '—')}<span class="sep">|</span>${esc(dur(tr.durationMinutes))}</div>
      ${daysRow(tr.runDays)}
    </div>${g.chev}</a>`;
}
pages.between = async ({ params }) => {
  const from = params.get('from'), to = params.get('to'), date = params.get('date') || todayIST();
  const fs = knownStation(from), ts = knownStation(to);
  view.innerHTML = `
  <div class="routebar"><span id="bfrom">${esc(stationLabel(fs))}</span>${g.arrowR}<span id="bto">${esc(stationLabel(ts))}</span></div>
  <div class="datebar">${g.cal}<span>${esc(wdayDate(date))}</span><label class="chg">${esc(t('changeDate'))}<input type="date" id="bdate" value="${esc(date)}" min="${todayIST()}" aria-label="${esc(t('changeDate'))}"></label></div>
  <div id="br">${skeleton(4)}</div>`;
  $('#bdate').onchange = () => { const d = $('#bdate').value; if (d) { store.set('rt-date', d); go('#between?' + qs({ from, to, date: d })); } };
  try {
    const r = await api.between(from, to, date);
    for (const [id, st] of [['#bfrom', r.data.from], ['#bto', r.data.to]]) if (st?.name) { rememberStation(st); $(id).textContent = stationLabel(st); }
    addHistory({ type: 'route', label: `${r.data.from?.name || from} → ${r.data.to?.name || to} · ${date}`, hash: location.hash });
    const rows = r.data.trains;
    $('#br').innerHTML = (rows.length ? `<div class="list">${rows.map((x, i) => trainRow(x, date, i)).join('')}</div>` : `<div class="empty">${esc(t('notRunningOnDate'))}</div>`)
      + `<div class="morelinks" style="margin-top:14px"><a href="#running?${qs({ from, to })}">${esc(t('findRunning'))}</a></div>`;
  } catch (e) { $('#br').innerHTML = errorBox(e, 'br-retry'); $('#br-retry').onclick = () => route(); }
};

/* ───────────────────────── LIVE (entry) ───────────────────────── */
pages.live = ({ params } = {}) => {
  const ltab = params?.get('tab') === 'route' ? 'route' : 'live';
  setHeader(ltab === 'route' ? 'fSchedule' : 'fLive');
  view.innerHTML = `
  <form class="card form-grid" id="lf">
    <div><label class="lbl" for="lq">${esc(t('trainPh'))}</label><input class="input" id="lq" placeholder="${esc(t('trainPh'))}" autocomplete="off"></div>
    <div><label class="lbl" for="ld">${esc(t('journeyDate'))}</label><input class="input" type="date" id="ld" value="${todayIST()}" max="${addDays(todayIST(), 1)}"><p class="tiny muted">${esc(t('journeyDateHint'))}</p></div>
    <button class="btn btn-green btn-block">${icon.live}<span>${esc(t('fLive'))}</span></button>
    <div id="lr"></div>
  </form>`;
  let timer;
  const lq = $('#lq');
  lq.addEventListener('input', () => {
    clearTimeout(timer);
    const q = lq.value.trim();
    if (q.length < 3 || /^\d{5}$/.test(q)) { $('#lr').innerHTML = ''; return; }
    timer = setTimeout(async () => {
      try {
        const r = await api.trains(q);
        $('#lr').innerHTML = `<div class="list">${r.data.slice(0, 6).map(x => `<button type="button" class="item" data-n="${esc(x.number)}" style="text-align:left"><span class="tnum">${esc(x.number)}</span> ${esc(x.name)}<div class="tiny muted">${esc(x.from || '')} → ${esc(x.to || '')}</div></button>`).join('')}</div>`;
        $$('#lr [data-n]').forEach(b => b.onclick = () => { lq.value = b.dataset.n; $('#lr').innerHTML = ''; });
      } catch (e) { $('#lr').innerHTML = errorBox(e); }
    }, 350);
  });
  $('#lf').onsubmit = e => {
    e.preventDefault();
    const q = lq.value.trim(), d = $('#ld').value || todayIST();
    if (/^\d{5}$/.test(q)) go(`#train/${q}?` + qs({ date: d, tab: ltab }));
    else if (q.length >= 2) go('#search?' + qs({ q }));
    else $('#lr').innerHTML = `<p class="error-box small">${esc(t('enterTrain'))}</p>`;
  };
};

/* ───────────────────────── TRAIN DETAILS + LIVE ───────────────────────── */
pages.train = async ({ parts, params }) => {
  const number = parts[1];
  if (!/^\d{5}$/.test(number || '')) { go('#live'); return; }
  let date = params.get('date') || todayIST();
  const tab = params.get('tab') || 'details';
  const board = params.get('board');
  view.innerHTML = `<div id="panel"></div>`;
  const state = { live: null, sched: null, geometry: null };
  let current = tab;
  const TAB_TITLE = { details: 'trainDetails', live: 'liveTracking', route: 'routeSchedule', map: 'tabMap', coach: 'tabCoach', behind: 'tabBehind' };
  const setTab = k => {
    const p = new URLSearchParams({ ...Object.fromEntries(params), tab: k, date });
    history.pushState(null, '', `#train/${number}?${p}`);
    renderTab(k);
  };

  async function loadSched() {
    if (state.sched) return state.sched;
    state.sched = (await api.schedule(number)).data;
    const tr = state.sched.train;
    addHistory({ type: 'train', label: `${number} ${tr.name || ''}`, hash: `#train/${number}` });
    return state.sched;
  }
  async function loadLive(force = false) {
    if (state.live && !force) return state.live;
    state.live = await api.status(number, date);
    return state.live;
  }

  async function renderTab(k) {
    leave();
    current = k;
    setHeader(TAB_TITLE[k] || 'trainDetails', { hero: k === 'details' });
    window.scrollTo({ top: 0 });
    const panel = $('#panel');
    panel.innerHTML = skeleton(3);
    try {
      if (k === 'live') await renderLive(panel);
      else if (k === 'route') await renderRoute(panel);
      else if (k === 'map') await renderMap(panel);
      else if (k === 'coach') await renderCoach(panel);
      else if (k === 'behind') renderBehind(panel);
      else await renderDetails(panel);
    } catch (e) { panel.innerHTML = errorBox(e, 'p-retry'); $('#p-retry')?.addEventListener('click', () => { state.live = null; renderTab(k); }); }
  }
  const moreLinks = () => `<div class="morelinks">${['map', 'coach', 'behind'].map(k => `<a href="#" data-go="${k}">${esc(t('tab' + k[0].toUpperCase() + k.slice(1)))}</a>`).join('')}</div>`;
  const wireLinks = root => $$('[data-go]', root).forEach(a => a.onclick = e => { e.preventDefault(); setTab(a.dataset.go); });

  /* Train Details: picture, summary, duration/distance/days, halts, Live Running Status. */
  async function renderDetails(panel) {
    const sc = await loadSched();
    const tr = sc.train;
    const halts = sc.route.filter(s => s.isHalt !== false);
    const first = halts[0] || sc.route[0], last = halts[halts.length - 1] || sc.route[sc.route.length - 1];
    let live = null;
    try { live = (await loadLive()).data; } catch { /* status stays unknown */ }
    const delay = live?.train?.delayMinutes;
    const status = live?.live
      ? (Number.isFinite(delay) && delay > 5 ? `<span class="gpill red">${esc(t('runningLate', { m: delay }))}</span>` : `<span class="gpill">${esc(t('runningOnTime'))}</span>`)
      : `<span class="gpill grey">${esc(t('notRunningNow'))}</span>`;
    const curCode = live?.live ? (live.stations || []).find(s => s.isCurrent)?.code : null;
    const set = new Set((tr.runDays || []).map(d => String(d).slice(0, 3).toLowerCase()));
    const names = t('days');
    const letters = DAY_ORDER.map(d => `<span style="${set.size && !set.has(d) ? 'opacity:.35' : ''}">${esc(String(names[d]).slice(0, 1))}</span>`).join('');
    const rsRow = (s, i, n) => {
      const parts = i === 0 ? [[t('dep'), s.departure], [t('platform'), s.platform]] : i === n - 1 ? [[t('arr'), s.arrival], [t('platform'), s.platform]] : [[t('arr'), s.arrival], [t('dep'), s.departure]];
      const meta = parts.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => `${esc(k)}: <b>${esc(v)}</b>`).join('&nbsp; | &nbsp;');
      return `<li class="${s.code === curCode ? 'cur' : ''}"><span class="rdot"></span><div><div class="rn">${esc(s.name)} (${esc(s.code)})</div>${meta ? `<div class="rm">${meta}</div>` : ''}</div></li>`;
    };
    panel.innerHTML = `
      <div class="thero"><img class="hero-img" src="assets/images/ui/hero-train-v2.jpg" alt="" width="1200" height="480"></div>
      <section class="tsum"><h2>${esc(number)} - ${esc(tr.name || '')}</h2><div class="codes">${esc(first?.code || '')} → ${esc(last?.code || '')}</div>${status}</section>
      <div class="tstats">
        <div><b>${g.clock}${esc(dur(tr.durationMinutes))}</b><small>${esc(t('duration'))}</small></div>
        <div><b>${g.walk}${Number.isFinite(tr.distanceKm) ? Math.round(tr.distanceKm) + ' km' : '—'}</b><small>${esc(t('distance'))}</small></div>
        <div><b class="daysw">${g.cal}${letters}</b><small>${esc(t('daysLbl'))}</small></div>
      </div>
      <section class="card rs"><h2>${esc(t('routeSchedule'))}</h2><ol>${halts.map((s, i) => rsRow(s, i, halts.length)).join('')}</ol></section>
      <button class="cta" id="go-live" type="button">${g.live}<span>${esc(t('liveRunning'))}</span></button>
      ${moreLinks()}`;
    $('#go-live').onclick = () => setTab('live');
    wireLinks(panel);
  }

  /* Live Train Tracking: train card, current location, 3-point line, next station + ETA. */
  async function renderLive(panel, force = false) {
    const r = await loadLive(force);
    const d = r.data;
    const sc = await loadSched().catch(() => null);
    const name = d.train?.name || sc?.train?.name || '';
    const delay = d.train?.delayMinutes;
    const s = d.summary || {}, loc = d.location || {};
    const pillHtml = d.live ? `<span class="gpill">${esc(d.train.status && d.train.status !== 'running' ? d.train.status : t('running'))}</span>` : `<span class="gpill grey">${esc(t('notRunningNow'))}</span>`;
    const dateBar = `<div class="datebar">${g.cal}<span>${esc(wdayDate(date))}</span><label class="chg">${esc(t('changeDate'))}<input type="date" id="jd" value="${esc(date)}" aria-label="${esc(t('changeDate'))}"></label></div>`;
    let html = `<div class="ltrain">${g.train}<div class="grow"><b>${esc(number)}</b><span class="n">${esc(name)}</span></div>${pillHtml}</div>`;
    if (!d.live) {
      html += `<div class="lloc"><p class="kicker">${esc(t('currentLocation'))}</p><div class="where">${esc(t('notAvailable'))}</div><div class="upd muted">${esc(t('notLive'))}</div><div class="upd muted tiny">${esc(t('journeyDateHint'))}</div></div>${dateBar}
        <button class="cta" id="view-route" type="button">${esc(t('viewRoute'))}</button>${moreLinks()}`;
      panel.innerHTML = html;
    } else {
      const st = d.stations || [];
      const curI = st.findIndex(x => x.isCurrent);
      const lastI = curI >= 0 ? curI : st.reduce((m, x, i) => ['departed', 'arrived', 'skipped'].includes(x.rawStatus) ? i : m, -1);
      const nh = s.nextHalt ? st.find(x => x.code === s.nextHalt.code) || s.nextHalt : null;
      const mid = lastI > 0 ? st[lastI] : null;
      const nodes = [[st[0], t('departedLbl')], [mid, curI >= 0 && loc.near?.proximity === 'at' ? t('atLbl') : t('passedLbl')], [nh, t('nextLbl2')]]
        .filter(([x], i, a) => x?.code && a.findIndex(([y]) => y?.code === x.code) === i);
      const where = loc.near?.stationName || mid?.name || loc.lastReportedStation || st[0]?.name || t('notAvailable');
      const nhArr = nh?.arrival?.actual || nh?.arrival?.expected || nh?.arrival?.scheduled || null;
      const nhDelay = Number.isFinite(nh?.delayArrival) ? nh.delayArrival : delay;
      const pad = nodes.length === 3 ? '16.6%' : '25%';
      html += `
        <div class="lloc">
          <p class="kicker">${esc(t('currentLocation'))}</p>
          <div class="where">${g.pin}<span>${esc(where)}</span></div>
          <div class="upd">${esc(t('lastUpdatedAgo', { t: ago(r.updatedAt) || '—' }))}</div>
          ${s.map?.kind === 'estimated' ? `<div class="est-note">${esc(t('mapEstimated'))}</div>` : ''}
          ${!s.fresh ? `<div class="est-note">${esc(t('staleWarn'))}</div>` : ''}
          ${nodes.length > 1 ? `<div class="track3" style="grid-template-columns:repeat(${nodes.length},1fr);--pad:${pad}">${nodes.map(([x, lbl]) => `<div><i></i><b>${esc(x.code)}</b><small>(${esc(lbl)})</small></div>`).join('')}</div>` : ''}
        </div>
        <div class="lpair">
          <div><small>${esc(t('nextStation'))}</small><b>${nh ? `${esc(nh.name)} (${esc(nh.code)})` : '—'}</b></div>
          <div><small>${esc(t('eta'))}</small><b>${esc(fmt12(nhArr) || '—')}</b>${Number.isFinite(nhDelay) ? (nhDelay > 5 ? `<span class="late">${esc(t('lateParen', { m: nhDelay }))}</span>` : `<span class="ok">${esc(t('onTimeParen'))}</span>`) : ''}</div>
        </div>
        <button class="cta" id="view-route" type="button">${esc(t('viewRoute'))}</button>
        ${dateBar}${moreLinks()}`;
      panel.innerHTML = html;
      autoRefresh(async () => { try { state.live = null; await renderLive(panel, true); } catch { /* keep last data */ } });
    }
    panel.insertAdjacentHTML('beforeend', `<div class="lfoot"><img class="hero-img" src="assets/images/ui/hero-live-v2.jpg" alt="" width="1200" height="480"></div>`);
    $('#view-route').onclick = () => setTab('route');
    $('#jd').onchange = () => { date = $('#jd').value || todayIST(); state.live = null; const p = new URLSearchParams({ ...Object.fromEntries(params), tab: 'live', date }); history.replaceState(null, '', `#train/${number}?${p}`); renderTab('live'); };
    wireLinks(panel);
  }

  async function renderRoute(panel) {
    const sc = await loadSched();
    let haltsOnly = true;
    const draw = () => {
      const rows = sc.route.filter(s => !haltsOnly || s.isHalt !== false);
      const lv = state.live?.data;
      const liveTl = lv?.live && lv.stations?.length ? `<section class="card"><div class="legend"><span><i style="background:#22c55e"></i>${esc(t('legendPassed'))}</span><span><i style="background:#fbbf24"></i>${esc(t('legendNext'))}</span><span><i style="background:#5aa2ff"></i>${esc(t('legendUpcoming'))}</span><span class="act">${esc(t('act'))}</span><span class="est">${esc(t('exp'))}</span></div>${timelineHTML(lv.stations, lv.summary?.nextHalt?.code, board, true)}</section>` : '';
      panel.innerHTML = liveTl + `<section class="card">
        <div class="row between wrap"><h2 style="margin:0">${esc(t('tabRoute'))}</h2><div class="filters" style="margin:0"><button aria-pressed="${haltsOnly}" data-h="1">${esc(t('haltsOnly'))}</button><button aria-pressed="${!haltsOnly}" data-h="0">${esc(t('allStations'))}</button></div></div>
        <div class="table-wrap" style="margin-top:10px"><table class="sched"><thead><tr><th>#</th><th>${esc(t('station'))}</th><th>${esc(t('arr'))}</th><th>${esc(t('dep'))}</th><th>${esc(t('halt'))}</th><th>${esc(t('day'))}</th><th>${esc(t('km'))}</th><th>${esc(t('platform'))}</th></tr></thead><tbody>
        ${rows.map((s, i) => `<tr class="${s.isHalt === false ? 'pass' : ''}"><td>${s.sequence ?? i + 1}</td><td><b>${esc(s.name)}</b> <span class="tiny muted">${esc(s.code)}</span>${s.segmentKm ? `<div class="tiny muted">+${esc(s.segmentKm)} ${esc(t('km'))}</div>` : ''}</td>
          <td>${esc(s.arrival || (i === 0 ? t('source') : '—'))}</td><td>${esc(s.departure || (i === rows.length - 1 ? t('destination') : '—'))}</td>
          <td>${s.isHalt === false ? esc(t('noStop')) : Number.isFinite(s.haltMinutes) ? s.haltMinutes + 'm' : '—'}</td><td>${esc(s.departureDay ?? s.arrivalDay ?? '')}</td><td>${Number.isFinite(s.distance) ? Math.round(s.distance) : '—'}</td><td>${esc(s.platform ?? '—')}</td></tr>`).join('')}
        </tbody></table></div><p class="tiny muted">${esc(t('scheduled'))} · RailRadar</p></section>`;
      $$('[data-h]', panel).forEach(b => b.onclick = () => { haltsOnly = b.dataset.h === '1'; draw(); });
    };
    draw();
  }

  async function renderMap(panel) {
    panel.innerHTML = `<section class="card"><div class="map" id="map"></div><div id="map-note"></div><div class="updated" id="map-upd"></div></section>`;
    const [liveR, geo] = await Promise.all([loadLive().catch(e => ({ error: e })), state.geometry ? Promise.resolve(state.geometry) : api.geometry(number).then(g => (state.geometry = g)).catch(() => null)]);
    const { L, map } = await createMap($('#map'));
    onLeave(() => map.remove());
    const pts = [];
    if (geo?.data?.coordinates?.length) {
      const line = geo.data.coordinates.map(c => [c[1], c[0]]);
      L.polyline(line, { color: '#3b7bff', weight: 4, opacity: .85 }).addTo(map);
      pts.push(...line);
    }
    const d = liveR?.data;
    const stations = d?.stations?.length ? d.stations : (geo?.data?.stations || []);
    const curIdx = d?.stations?.findIndex(s => s.isCurrent) ?? -1;
    stations.forEach((s, i) => {
      if (!Number.isFinite(s.lat) || !Number.isFinite(s.lng)) return;
      if (s.isHalt === false) return;
      const role = curIdx < 0 ? 'stop' : i < curIdx ? 'passed' : i === curIdx ? 'current' : 'upcoming';
      stationDot(L, [s.lat, s.lng], { name: s.name, code: s.code, role }).addTo(map);
      if (!geo?.data?.coordinates?.length) pts.push([s.lat, s.lng]);
    });
    const sm = d?.summary?.map;
    let note = '';
    if (liveR?.error) note = `<div class="map-note">${esc(liveR.error.message)}</div>`;
    else if (!d?.live) note = `<div class="map-note">${esc(t('notLive'))}</div>`;
    else if (sm?.position) {
      const p = [sm.position.lat, sm.position.lng];
      L.marker(p, { icon: trainIcon(L, { bearing: d.summary.direction?.bearingDegrees, kind: sm.kind, label: number }), zIndexOffset: 1000 }).addTo(map)
        .bindPopup(`<b>${esc(number)} ${esc(d.train.name)}</b><br>${esc({ reported: t('mapReported'), estimated: t('mapEstimated'), 'at-station': t('mapAtStation'), 'last-station': t('mapLastStation') }[sm.kind])}<br>${esc(t('lastUpdated'))}: ${esc(fmtIso(liveR.updatedAt) || '—')}`);
      map.setView(p, 10);
      note = `<div class="map-note ${sm.kind === 'estimated' ? 'estimated' : ''}">🚆 ${esc({ reported: t('mapReported'), estimated: t('mapEstimated'), 'at-station': t('mapAtStation'), 'last-station': t('mapLastStation') }[sm.kind])}${d.summary.direction?.bearingDegrees != null ? ` · ${esc(t('direction'))}: ${d.summary.direction.bearingDegrees}°` : ''}</div>`;
    } else note = `<div class="map-note">${esc(t('mapUnavailable'))}</div>`;
    if (!sm?.position) fit(map, pts);
    $('#map-note').innerHTML = note;
    if (liveR?.updatedAt) $('#map-upd').innerHTML = updatedLine(liveR.updatedAt, { stale: !d?.summary?.fresh });
    autoRefresh(async () => { state.live = null; try { await renderMap(panel); } catch { /* keep */ } });
  }

  async function renderCoach(panel) {
    const sc = await loadSched().catch(() => null);
    const halts = sc ? sc.route.filter(s => s.isHalt !== false) : [];
    const sel = board || params.get('station') || halts[0]?.code || '';
    panel.innerHTML = `<section class="card"><h2>${esc(t('coachTitle'))}</h2>
      <form class="row wrap" id="cf"><select class="input grow" id="cs" aria-label="${esc(t('coachStation'))}">${halts.map(s => `<option value="${esc(s.code)}" ${s.code === sel ? 'selected' : ''}>${esc(s.name)} (${esc(s.code)})</option>`).join('')}</select><button class="btn btn-primary">${esc(t('viewCoaches'))}</button></form>
      <div id="cr" style="margin-top:12px"></div></section>`;
    $('#cf').onsubmit = e => { e.preventDefault(); loadCoaches(number, $('#cs').value, $('#cr')); };
    if (sel) loadCoaches(number, sel, $('#cr'));
  }

  function renderBehind(panel) {
    panel.innerHTML = `<section class="card"><h2>${esc(t('behindTitle'))}</h2><p class="notice">${esc(t('behindNote'))}</p>
      <div class="row wrap"><label class="lbl" for="rad" style="margin:0">${esc(t('radius'))}</label><select class="input" id="rad" style="max-width:120px;min-height:42px"><option value="50">50 km</option><option value="100">100 km</option></select>
      <button class="btn btn-green" id="find-behind" type="button">${esc(t('findBehind'))}</button></div>
      <div id="bh" style="margin-top:12px"></div></section>`;
    let items = [], next = null;
    const load = async (offset = 0) => {
      const out = $('#bh');
      if (!offset) { items = []; out.innerHTML = skeleton(2); }
      try {
        const r = await api.behind(number, date, $('#rad').value, offset);
        const d = r.data;
        if (d.state === 'unavailable') { out.innerHTML = `<div class="empty">${esc(t('behindUnavailable'))}</div>`; return; }
        items = items.concat(d.items).filter((x, i, a) => a.findIndex(y => y.number === x.number) === i).slice(0, 10);
        next = d.nextOffset;
        out.innerHTML = (items.length ? `<div class="list">${items.map(b => `
          <a class="item" href="#train/${esc(b.number)}?${qs({ date: b.journeyDate, tab: 'live' })}">
            <div class="row between wrap"><span><span class="tnum">${esc(b.number)}</span> ${esc(b.name)}</span>${pill('blue', t('kmBehind', { a: b.distanceMinKm, b: b.distanceMaxKm }))}</div>
            <div class="small" style="margin-top:6px">${esc(b.station)} → ${esc(b.nextStation)}</div>
            <div class="chips">${delayPill(b.delayMinutes)}${Number.isFinite(b.speedKmh) ? `<span class="chip">${b.speedKmh} km/h</span>` : ''}${b.nextHalt ? `<span class="chip">${esc(t('nextHalt'))}: ${esc(b.nextHalt.name)} ${esc(fmtIso(b.nextHalt.expectedArrival) || fmtIso(b.nextHalt.scheduledArrival) || '')}</span>` : ''}</div>
            <div class="tiny muted" style="margin-top:4px">${esc(t('lastUpdated'))}: ${esc(fmtIso(b.updatedAt) || '—')}</div>
          </a>`).join('')}</div>` : `<div class="empty">${esc(t('behindEmpty'))}</div>`)
          + `<p class="tiny muted">${esc(t('checked', { c: Math.min(d.totalCandidates, (offset + d.checked)), t: d.totalCandidates }))}</p>`
          + (d.rateLimited ? `<p class="small est">${esc(t('rateLimited', { s: d.retryAfterSeconds || 30 }))}</p>` : '')
          + (next !== null && items.length < 10 ? `<button class="btn btn-sm" id="bh-more" type="button">${esc(t('loadMore'))}</button>` : '');
        $('#bh-more')?.addEventListener('click', () => load(next));
      } catch (e) { out.innerHTML = errorBox(e, 'bh-retry'); $('#bh-retry').onclick = () => load(offset); }
    };
    $('#find-behind').onclick = () => load(0);
  }

  renderTab(tab);
};

function timeCell(ev, align = '') {
  if (!ev) return `<div class="when ${align}"></div>`;
  const a = fmtIso(ev.actual), e = fmtIso(ev.expected), s = fmtIso(ev.scheduled);
  return `<div class="when ${align}">${a ? `<div class="act">${a}</div>` : e ? `<div class="est">${e}</div>` : ''}${s ? `<div class="tiny muted">${s}</div>` : ''}</div>`;
}
function timelineHTML(stations, nextHaltCode, boardCode, full) {
  const cur = stations.findIndex(s => s.isCurrent);
  const passedIdx = cur >= 0 ? cur : stations.reduce((m, s, i) => ['departed', 'arrived', 'skipped'].includes(s.rawStatus) ? i : m, -1);
  const start = full || passedIdx < 0 ? 0 : Math.max(0, passedIdx - 1);
  return `<ol class="timeline">${stations.slice(start).map((s, k) => {
    const i = start + k;
    const cls = [i < passedIdx || (i === passedIdx && cur < 0) ? 'passed' : '', i === cur ? 'current' : '', s.code === nextHaltCode ? 'next' : '', s.isHalt === false ? 'nostop' : ''].join(' ');
    const delay = Number.isFinite(s.delayArrival) ? s.delayArrival : Number.isFinite(s.delayDeparture) ? s.delayDeparture : null;
    return `<li class="tl ${cls}">${timeCell(s.arrival)}<div class="rail"><span class="dot">${i === cur ? '🚆' : ''}</span></div>
      <div><div class="name">${esc(s.name)} <span class="tiny muted">${esc(s.code)}</span>${s.code === boardCode ? ' ' + pill('blue', t('boardingDate')) : ''}</div>
      <div class="meta">${s.platform ? `${esc(t('platform'))} ${esc(s.platform)} · ` : ''}${Number.isFinite(s.distance) ? Math.round(s.distance) + ' ' + esc(t('km')) : ''}${s.isHalt === false ? ' · ' + esc(t('noStop')) : ''}${delay !== null && s.isHalt !== false ? ' · ' + (delay > 5 ? `<span style="color:#f87171">+${delay}m</span>` : `<span class="act">${esc(t('onTime'))}</span>`) : ''}${s.provenance === 'predicted' ? ' · <span class="est">' + esc(t('expected')) + '</span>' : ''}</div></div>
      ${timeCell(s.departure, 'r')}</li>`;
  }).join('')}</ol>`;
}

/* ───────────────────────── COACHES ───────────────────────── */
function coachClass(c) {
  const code = (c.code || '').toUpperCase(), ct = (c.classType || '').toUpperCase();
  if (/^(ENG|LOCO|L)$/.test(code)) return 'c-eng';
  if (/^(1A|2A|3A|3E|CC|EC|EA|EV|FC)$/.test(ct) || /^(H|A|B|M|C|E|HA)\d/.test(code)) return 'c-ac';
  if (ct === 'SL' || /^S\d/.test(code)) return 'c-sl';
  if (/^(GEN|GS|UR|2S)$/.test(ct) || /^(GEN|GS|UR|D)/.test(code)) return 'c-gen';
  return 'c-lug';
}
async function loadCoaches(number, stationCode, out) {
  out.innerHTML = skeleton(1);
  try {
    const r = await api.coaches(number, stationCode);
    const d = r.data;
    if (!d.coaches.length) { out.innerHTML = `<div class="empty">${esc(t('coachUnavailable'))}</div>`; return; }
    out.innerHTML = `<div class="small muted">${esc(d.station)}${d.platform ? ` · ${esc(t('platform'))} ${esc(d.platform)}` : ''} · ${d.totalCoaches} coaches</div>
      ${d.engine ? `<p class="small">🚂 ${esc(d.engine === 'first' ? t('engineFirst') : t('engineLast'))}</p>` : ''}${d.reversal ? `<p class="small est">${esc(t('reversal'))}</p>` : ''}
      <div class="rake" role="list">${d.coaches.map((c, i) => `<button type="button" role="listitem" class="coach ${coachClass(c)}" data-i="${i}" aria-pressed="false"><span class="pos">${c.position}</span><b>${esc(c.code)}</b><small>${esc(c.classType || '')}</small></button>`).join('')}</div>
      <div id="berth"></div><p class="notice">${esc(t('coachNote'))}</p>`;
    $$('.coach', out).forEach(b => b.onclick = () => {
      $$('.coach', out).forEach(x => x.setAttribute('aria-pressed', x === b));
      const c = d.coaches[Number(b.dataset.i)];
      const bp = c.blueprint;
      $('#berth', out).innerHTML = `<h3>${esc(c.code)} · ${esc(c.className || c.classType || '')} — ${esc(t('berthLayout'))}</h3>` + (!bp ? `<p class="muted small">${esc(t('noLayout'))}</p>` :
        `${bp.complete ? '' : `<p class="small est">${esc(t('partialLayout'))}</p>`}<div class="berths">${bp.cabins.map(cb => `<div class="bay"><div class="seats">${cb.main.map(s => `<span class="seat">${s.number}<small>${esc(s.type)}</small></span>`).join('')}</div><span></span><div class="seats">${cb.side.map(s => `<span class="seat">${s.number}<small>${esc(s.type)}</small></span>`).join('')}</div></div>`).join('')}</div>`);
    });
  } catch (e) { out.innerHTML = e.status === 404 ? `<div class="empty">${esc(t('coachUnavailable'))}</div>` : errorBox(e); }
}
pages.coach = ({ params }) => {
  view.innerHTML = `<form class="card form-grid" id="cf">
    <div><label class="lbl" for="ct">${esc(t('trainPh'))}</label><input class="input" id="ct" inputmode="numeric" maxlength="5" placeholder="12301" value="${esc(params.get('train') || '')}"></div>
    <div class="ac"><label class="lbl" for="cst">${esc(t('coachStation'))}</label><input class="input" id="cst" placeholder="${esc(t('stationPh'))}"></div>
    <button class="btn btn-green btn-block">${esc(t('viewCoaches'))}</button><div id="cr"></div></form>`;
  const sp = stationPicker($('#cst'));
  if (params.get('station')) sp.set(knownStation(params.get('station')));
  $('#cf').onsubmit = async e => {
    e.preventDefault();
    const n = $('#ct').value.trim();
    if (!/^\d{5}$/.test(n)) { $('#cr').innerHTML = `<p class="error-box small">${esc(t('enterTrain'))}</p>`; return; }
    const s = await resolveStation($('#cst')).catch(() => null);
    if (!s) { $('#cr').innerHTML = `<p class="error-box small">${esc(t('pickFromList'))}</p>`; return; }
    history.replaceState(null, '', '#coach?' + qs({ train: n, station: s.code }));
    loadCoaches(n, s.code, $('#cr'));
  };
  if (params.get('train') && params.get('station')) $('#cf').requestSubmit();
};

/* ───────────────────────── LIVE STATION ───────────────────────── */
function boardStatus(r) {
  return { 'at-station': pill('green', t('atStation')), upcoming: pill('blue', t('upcoming')), cancelled: pill('red', t('cancelled')), 'not-started': pill('grey', t('notStarted')), scheduled: pill('grey', t('scheduledOnly')) }[r.status] || pill('grey', r.status);
}
pages.station = ({ params }) => {
  const code = (params.get('code') || '').toUpperCase();
  const tab = params.get('tab') === 'nonstop' ? 'nonstop' : 'arr';
  view.innerHTML = `
    <form class="card" id="stf"><div class="row"><div class="ac grow"><input class="input" id="st" placeholder="${esc(t('stationPh'))}" aria-label="${esc(t('station'))}"></div><button class="btn btn-primary" style="min-height:50px">${icon.search}</button></div></form>
    <div id="sb"></div>`;
  const sp = stationPicker($('#st'), { onPick: s => go('#station?' + qs({ code: s.code, tab })) });
  $('#stf').onsubmit = async e => { e.preventDefault(); const s = await resolveStation($('#st')).catch(() => null); if (s) go('#station?' + qs({ code: s.code, tab })); else $('#sb').innerHTML = `<p class="error-box small">${esc(t('pickFromList'))}</p>`; };
  if (!code) { $('#st').focus(); return; }
  const known = knownStation(code); sp.set(known);
  $('#sb').innerHTML = `<div class="tabs" role="tablist"><button role="tab" data-t="arr" aria-selected="${tab === 'arr'}">${esc(t('tabArrDep'))}</button><button role="tab" data-t="nonstop" aria-selected="${tab === 'nonstop'}">${esc(t('tabNonStop'))}</button></div><div id="sp"></div>`;
  $$('#sb [data-t]').forEach(b => b.onclick = () => { history.replaceState(null, '', '#station?' + qs({ code, tab: b.dataset.t })); $$('#sb [data-t]').forEach(x => x.setAttribute('aria-selected', x === b)); leave(); b.dataset.t === 'arr' ? arrDep() : nonStop(); });
  addHistory({ type: 'station', label: stationLabel(known), hash: '#station?' + qs({ code }) });
  let filter = 'all';
  async function arrDep(silent = false) {
    const out = $('#sp');
    if (!silent) out.innerHTML = skeleton(4);
    try {
      const r = await api.station(code);
      const d = r.data;
      if (d.station?.name) { rememberStation(d.station); sp.set(d.station); }
      const match = x => filter === 'all' ? true : filter === 'arriving' ? x.status !== 'at-station' && (x.expectedArrival || x.scheduledArrival)
        : filter === 'departing' ? !!(x.expectedDeparture || x.scheduledDeparture) : filter === 'delayed' ? x.delayMinutes > 5 : filter === 'ontime' ? Number.isFinite(x.delayMinutes) && x.delayMinutes <= 5 : true;
      const rows = d.rows.filter(match);
      out.innerHTML = `<div class="row between wrap"><div class="updated">${updatedLine(r.updatedAt)}</div><button class="btn btn-sm" id="s-ref" type="button">${icon.refresh}<span>${esc(t('refresh'))}</span></button></div>
        <p class="kicker">${esc(d.station?.name || code)} (${esc(code)}) · ${esc(t('next4h'))}</p>
        <div class="filters">${[['all', 'fAll'], ['arriving', 'fArriving'], ['departing', 'fDeparting'], ['delayed', 'fDelayed'], ['ontime', 'fOnTime']].map(([k, l]) => `<button type="button" data-f="${k}" aria-pressed="${filter === k}">${esc(t(l))}</button>`).join('')}</div>
        ${rows.length ? `<div class="list">${rows.map(x => `
          <a class="item" href="#train/${esc(x.number)}?${qs({ date: x.journeyDate || todayIST(), tab: 'live', board: code })}">
            <div class="row between wrap"><span><span class="tnum">${esc(x.number)}</span> <span class="tname">${esc(x.name)}</span></span>${boardStatus(x)}</div>
            <div class="small muted" style="margin-top:3px">${esc(x.from || '—')} → ${esc(x.to || '—')}</div>
            <div class="times"><div><div class="tiny muted">${esc(t('arr'))}</div><div class="t ${x.expectedArrival ? 'est' : ''}">${esc(fmtIso(x.expectedArrival) || x.scheduledArrival || '—')}</div><div class="tiny muted">${esc(t('sch'))} ${esc(x.scheduledArrival || '—')}</div></div>
              <div class="mid">${x.platform ? `<b>${esc(t('platform'))} ${esc(x.platform)}</b>` : ''}</div>
              <div class="right"><div class="tiny muted">${esc(t('dep'))}</div><div class="t ${x.expectedDeparture ? 'est' : ''}">${esc(fmtIso(x.expectedDeparture) || x.scheduledDeparture || '—')}</div><div class="tiny muted">${esc(t('sch'))} ${esc(x.scheduledDeparture || '—')}</div></div></div>
            <div class="chips">${delayPill(x.delayMinutes)}${x.timeBasis === 'scheduled' ? pill('grey', t('scheduled')) : x.timeBasis === 'expected' ? pill('orange', t('expected')) : ''}</div>
          </a>`).join('')}</div>` : `<div class="empty">${esc(t('noTrains4h'))}</div>`}`;
      $$('[data-f]', out).forEach(b => b.onclick = () => { filter = b.dataset.f; arrDep(true); });
      $('#s-ref').onclick = () => arrDep();
    } catch (e) { out.innerHTML = errorBox(e, 's-retry'); $('#s-retry').onclick = () => arrDep(); }
  }
  async function nonStop() {
    const out = $('#sp');
    out.innerHTML = skeleton(3);
    let items = [], next = null;
    const load = async (offset = 0) => {
      try {
        const r = await api.nonstop(code, offset);
        const d = r.data;
        if (d.station?.name) { rememberStation(d.station); sp.set(d.station); }
        items = offset ? items.concat(d.items) : d.items;
        next = d.nextOffset;
        out.innerHTML = `<div class="row between wrap"><div class="updated">${updatedLine(r.updatedAt)}</div><button class="btn btn-sm" id="n-ref" type="button">${icon.refresh}<span>${esc(t('refresh'))}</span></button></div>
          <p class="notice">${esc(t('nonStopNote', { a: d.rules.approachKm, b: d.rules.passedKm }))}</p>
          <div class="map" id="nmap" style="height:300px"></div><div id="nnote"></div>
          ${items.length ? `<div class="list" style="margin-top:12px">${items.map(x => `
            <a class="item" href="#train/${esc(x.number)}?${qs({ date: x.journeyDate || todayIST(), tab: 'live' })}">
              <div class="row between wrap"><span><span class="tnum">${esc(x.number)}</span> <span class="tname">${esc(x.name)}</span></span>${pill(x.relation === 'passed' ? 'grey' : x.relation === 'passing' ? 'green' : 'blue', t(x.relation))}</div>
              <div class="small" style="margin-top:6px"><b>${esc(t('awayKm', { d: x.distanceKm }))}</b> · ${esc(x.currentStation || '—')} → ${esc(x.nextStation || '—')}</div>
              <div class="chips">${delayPill(x.delayMinutes)}${Number.isFinite(x.speedKmh) ? `<span class="chip">${x.speedKmh} km/h</span>` : ''}${x.bearingDegrees != null ? `<span class="chip">${esc(t('direction'))} ${x.bearingDegrees}°</span>` : ''}${x.positionKind === 'estimated' ? pill('orange', t('expected')) : ''}</div>
              <div class="tiny muted" style="margin-top:4px">${esc(t('lastUpdated'))}: ${esc(fmtIso(x.updatedAt) || '—')} (${esc(ago(x.updatedAt))})</div>
            </a>`).join('')}</div>` : `<div class="empty">${esc(t('nonStopEmpty'))}</div>`}
          <p class="tiny muted">${esc(t('checked', { c: Math.min(d.totalCandidates, offset + d.checked), t: d.totalCandidates }))}</p>
          ${d.rateLimited ? `<p class="small est">${esc(t('rateLimited', { s: d.retryAfterSeconds || 30 }))}</p>` : ''}
          ${next !== null ? `<button class="btn btn-sm" id="n-more" type="button">${esc(t('loadMore'))}</button>` : ''}`;
        $('#n-ref').onclick = () => { out.innerHTML = skeleton(3); load(0); };
        $('#n-more')?.addEventListener('click', () => load(next));
        drawNonStopMap(d.station, items);
      } catch (e) { out.innerHTML = errorBox(e, 'n-retry'); $('#n-retry').onclick = () => load(offset); }
    };
    await load(0);
  }
  async function drawNonStopMap(st, items) {
    const el = $('#nmap'); if (!el) return;
    try {
      const { L, map } = await createMap(el);
      onLeave(() => map.remove());
      const pts = [];
      if (Number.isFinite(st.lat) && Number.isFinite(st.lng)) { stationDot(L, [st.lat, st.lng], { name: st.name, code: st.code, role: 'target' }).addTo(map); pts.push([st.lat, st.lng]); }
      for (const x of items) {
        if (!x.position) continue;
        const p = [x.position.lat, x.position.lng];
        L.marker(p, { icon: trainIcon(L, { bearing: x.bearingDegrees, kind: x.positionKind, label: x.number }) }).addTo(map)
          .bindPopup(`<b>${esc(x.number)} ${esc(x.name)}</b><br>${esc(t(x.relation))} · ${esc(t('awayKm', { d: x.distanceKm }))}<br>${esc({ reported: t('mapReported'), estimated: t('mapEstimated'), 'at-station': t('mapAtStation'), 'last-station': t('mapLastStation') }[x.positionKind] || '')}<br>${esc(t('lastUpdated'))}: ${esc(fmtIso(x.updatedAt) || '—')}`);
        pts.push(p);
      }
      fit(map, pts);
      const anyEst = items.some(x => x.positionKind === 'estimated'), anyLast = items.some(x => ['last-station', 'at-station'].includes(x.positionKind));
      $('#nnote').innerHTML = (anyEst ? `<div class="map-note estimated">${esc(t('mapEstimated'))}</div>` : '') + (anyLast ? `<div class="map-note">${esc(t('mapLastStation'))}</div>` : '') + (!pts.length ? `<div class="map-note">${esc(t('mapUnavailable'))}</div>` : '');
    } catch (e) { el.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  }
  if (tab === 'arr') { arrDep(); autoRefresh(() => arrDep(true)); } else nonStop();
};

/* ───────────────────────── STATION SEARCH ───────────────────────── */
pages.stations = ({ params } = {}) => {
  view.innerHTML = `<div class="sbar">${g.search}<input id="ss" placeholder="${esc(t('stationPh'))}" aria-label="${esc(t('stationPh'))}" autocomplete="off" value="${esc(params?.get('q') || '')}"><button type="button" id="ssx" aria-label="${esc(t('clear'))}">${g.x}</button></div><div class="slist" id="ssr"></div>`;
  const input = $('#ss'), out = $('#ssr');
  let timer, ctl, rows = [];
  const draw = (list, header = '') => {
    rows = list;
    out.innerHTML = (header ? `<p class="tiny muted" style="margin:2px 4px">${esc(header)}</p>` : '') + (list.length ? list.map((s, i) => `
      <div><button class="srow" type="button" data-i="${i}">${g.pin}<span class="grow"><b>${esc(s.name)}<br>(${esc(s.code)})</b>${s.city && s.city !== s.name ? `<small>${esc(s.city)}</small>` : ''}</span></button><div class="sacts" id="sa-${i}" hidden></div></div>`).join('') : `<div class="empty">${esc(t('noResults'))}</div>`);
    $$('.srow', out).forEach(b => b.onclick = () => {
      const i = Number(b.dataset.i), s = rows[i], box = $('#sa-' + i);
      rememberStation(s);
      if (!box.hidden) { box.hidden = true; return; }
      $$('.sacts', out).forEach(x => { x.hidden = true; });
      box.innerHTML = `<a class="btn btn-sm btn-green" href="#station?${qs({ code: s.code })}">${esc(t('openBoard'))}</a><a class="btn btn-sm" href="#station?${qs({ code: s.code, tab: 'nonstop' })}">${esc(t('tabNonStop'))}</a><button class="btn btn-sm" type="button" data-set="from">${esc(t('setFrom'))}</button><button class="btn btn-sm" type="button" data-set="to">${esc(t('setTo'))}</button>`;
      box.hidden = false;
      $$('[data-set]', box).forEach(x => x.onclick = () => { const lr = readJSON('rt-last-route', {}) || {}; lr[x.dataset.set] = s; store.set('rt-last-route', JSON.stringify(lr)); go('#home'); });
    });
  };
  const run = () => {
    clearTimeout(timer);
    const q = input.value.trim();
    $('#ssx').hidden = !q;
    if (q.length < 2) { const recent = readJSON(STATIONS_KEY, []); recent.length ? draw(recent, t('recentStations')) : (out.innerHTML = ''); return; }
    timer = setTimeout(async () => {
      ctl?.abort(); ctl = new AbortController();
      out.innerHTML = skeleton(3);
      try {
        const r = await api.stations(q, ctl.signal);
        const seen = new Set();
        draw(r.data.filter(s => s.code && !seen.has(s.code) && seen.add(s.code)).slice(0, 20));
      } catch (e) { if (e?.name !== 'AbortError') out.innerHTML = errorBox(e); }
    }, 300);
  };
  input.addEventListener('input', run);
  $('#ssx').onclick = () => { input.value = ''; run(); input.focus(); };
  run();
  input.focus();
};

/* ───────────────────────── RUNNING BETWEEN STATIONS ───────────────────────── */
pages.running = ({ params }) => {
  view.innerHTML = `
    <form class="card form-grid" id="rf"><p class="notice" style="margin:0">${esc(t('runningNote'))}</p>
    <div class="route-grid"><div class="ac"><label class="lbl" for="rfrom">${esc(t('from'))}</label><input class="input" id="rfrom" placeholder="${esc(t('stationPh'))}"></div>
    <button type="button" class="swap-btn" id="rswap" aria-label="${esc(t('swap'))}">${icon.swap}</button>
    <div class="ac"><label class="lbl" for="rto">${esc(t('to'))}</label><input class="input" id="rto" placeholder="${esc(t('stationPh'))}"></div></div>
    <button class="btn btn-green btn-block">${esc(t('findRunning'))}</button></form><div id="rr"></div>`;
  const a = stationPicker($('#rfrom')), b = stationPicker($('#rto'));
  const f = params.get('from'), to = params.get('to');
  if (f) a.set(knownStation(f)); if (to) b.set(knownStation(to));
  $('#rswap').onclick = () => { const x = a.get(), y = b.get(); a.set(y); b.set(x); };
  let items = [];
  const load = async (from, dest, offset = 0) => {
    const out = $('#rr');
    if (!offset) { items = []; out.innerHTML = skeleton(3); }
    try {
      const r = await api.running(from, dest, offset);
      const d = r.data;
      items = items.concat(d.items);
      out.innerHTML = `<div class="updated">${updatedLine(r.updatedAt)}</div>` + (items.length ? `<div class="list">${items.map(x => `
        <a class="item" href="#train/${esc(x.number)}?${qs({ date: x.journeyDate, tab: 'live' })}">
          <div class="row between wrap"><span><span class="tnum">${esc(x.number)}</span> <span class="tname">${esc(x.name)}</span></span>${pill('blue', x.direction === 'forward' ? `${from} → ${dest}` : `${dest} → ${from}`)}</div>
          <div class="small" style="margin-top:6px">${esc(x.currentStation)} → ${esc(x.nextStation || '—')}</div>
          <div class="chips">${delayPill(x.delayMinutes)}${Number.isFinite(x.speedKmh) ? `<span class="chip">${x.speedKmh} km/h</span>` : `<span class="chip">${esc(t('speed'))}: ${esc(t('notAvailable'))}</span>`}</div>
          <div class="tiny muted" style="margin-top:4px">${esc(t('lastUpdated'))}: ${esc(fmtIso(x.updatedAt) || '—')}</div></a>`).join('')}</div>` : `<div class="empty">${esc(t('runningEmpty'))}</div>`)
        + `<p class="tiny muted">${esc(t('checked', { c: Math.min(d.totalCandidates, offset + d.checked), t: d.totalCandidates }))}</p>`
        + (d.rateLimited ? `<p class="small est">${esc(t('rateLimited', { s: d.retryAfterSeconds || 30 }))}</p>` : '')
        + (d.nextOffset !== null ? `<button class="btn btn-sm" id="r-more" type="button">${esc(t('loadMore'))}</button>` : '');
      $('#r-more')?.addEventListener('click', () => load(from, dest, d.nextOffset));
    } catch (e) { out.innerHTML = errorBox(e, 'r-retry'); $('#r-retry').onclick = () => load(from, dest, offset); }
  };
  $('#rf').onsubmit = async e => {
    e.preventDefault();
    const [x, y] = await Promise.all([resolveStation($('#rfrom')), resolveStation($('#rto'))]).catch(() => [null, null]);
    if (!x || !y) { $('#rr').innerHTML = `<p class="error-box small">${esc(t('pickFromList'))}</p>`; return; }
    if (x.code === y.code) { $('#rr').innerHTML = `<p class="error-box small">${esc(t('sameStations'))}</p>`; return; }
    history.replaceState(null, '', '#running?' + qs({ from: x.code, to: y.code }));
    addHistory({ type: 'running', label: `${x.name} ⇄ ${y.name}`, hash: '#running?' + qs({ from: x.code, to: y.code }) });
    load(x.code, y.code);
  };
  if (f && to) $('#rf').requestSubmit();
};

/* ───────────────────────── TRIP PLANNER ───────────────────────── */
pages.trip = ({ params }) => {
  let date = params.get('date') || store.get('rt-date') || todayIST();
  if (date < todayIST()) date = todayIST();
  view.innerHTML = `
    <form id="tf" novalidate>
      <div class="tripbox"><div class="tb">
        <div class="tb-row ac">${g.pin}<span class="grow"><small>${esc(t('fromShort'))}</small><input id="tfrom" placeholder="${esc(t('stationPh'))}" aria-label="${esc(t('from'))}"></span></div>
        <div class="tb-row ac">${g.pin}<span class="grow"><small>${esc(t('toShort'))}</small><input id="tto" placeholder="${esc(t('stationPh'))}" aria-label="${esc(t('to'))}"></span></div>
      </div><button type="button" class="swap-round" id="tswap" aria-label="${esc(t('swap'))}">${g.swap}</button></div>
      <div class="jdrow"><span>${g.pin}${esc(t('journeyDateLbl'))}</span><span>${g.cal}<b id="tdate-text"></b></span><input type="date" id="tdate" min="${todayIST()}" value="${esc(date)}" aria-label="${esc(t('journeyDateLbl'))}"></div>
      <button class="cta">${g.sparkle}<span>${esc(t('planMyTrip'))}</span></button>
    </form>
    <div id="tr"></div>
    <div class="tripfoot"><img class="hero-img" src="assets/images/ui/hero-trip-v2.jpg" alt="" width="1200" height="320"></div>`;
  const a = stationPicker($('#tfrom')), b = stationPicker($('#tto'));
  const last = readJSON('rt-last-route', null);
  if (params.get('from')) a.set(knownStation(params.get('from'))); else if (last?.from) a.set(last.from);
  if (params.get('to')) b.set(knownStation(params.get('to'))); else if (last?.to) b.set(last.to);
  $('#tswap').onclick = () => { const x = a.get(), y = b.get(); a.set(y); b.set(x); };
  const showDate = () => { $('#tdate-text').textContent = longDate(date); };
  $('#tdate').onchange = () => { if ($('#tdate').value) date = $('#tdate').value; showDate(); };
  $('#tdate').closest('.jdrow').addEventListener('click', e => { if (e.target.id !== 'tdate') { try { $('#tdate').showPicker(); } catch { $('#tdate').focus(); } } });
  showDate();
  $('#tf').onsubmit = async e => {
    e.preventDefault();
    const out = $('#tr');
    const [x, y] = await Promise.all([resolveStation($('#tfrom')), resolveStation($('#tto'))]).catch(() => [null, null]);
    if (!x || !y) { out.innerHTML = `<p class="error-box small">${esc(t('pickFromList'))}</p>`; return; }
    if (x.code === y.code) { out.innerHTML = `<p class="error-box small">${esc(t('sameStations'))}</p>`; return; }
    history.replaceState(null, '', '#trip?' + qs({ from: x.code, to: y.code, date }));
    addHistory({ type: 'trip', label: `${x.name} → ${y.name} · ${date}`, hash: '#trip?' + qs({ from: x.code, to: y.code, date }) });
    out.innerHTML = skeleton(4);
    try {
      const d = (await api.trip(x.code, y.code, date)).data;
      out.innerHTML = `<h2 class="sec-title">${esc(t('directTrains'))} (${d.trains.length})</h2>${d.trains.length ? `<div class="list">${d.trains.map((z, i) => trainRow(z, date, i)).join('')}</div>` : `<div class="empty">${esc(t('notRunningOnDate'))}</div>`}
        <h2 class="sec-title">${esc(t('connections'))}</h2>${d.connections?.length ? `<div class="list">${d.connections.map(c => `<div class="item">
          <div class="row between"><b>${esc(dur(c.totalDurationMinutes))}</b><span class="small muted">${esc(km(c.totalDistanceKm))}</span></div>
          ${c.legs.map((l, i) => `<div style="margin-top:8px"><a href="#train/${esc(l.train.number)}" class="tnum">${esc(l.train.number)}</a> - ${esc(l.train.name)}<div class="small muted">${esc(l.from.name || l.from.code || '')} ${esc(l.from.time || '')} → ${esc(l.to.name || l.to.code || '')} ${esc(l.to.time || '')}</div></div>${c.transfers[i] ? `<div class="small est">↳ ${esc(t('changeAt'))} ${esc(c.transfers[i].station || '')}${Number.isFinite(c.transfers[i].waitMinutes) ? ` · ${esc(t('wait'))} ${dur(c.transfers[i].waitMinutes)}` : ''}</div>` : ''}`).join('')}</div>`).join('')}</div>` : `<div class="empty">${esc(t('noConnections'))}</div>`}`;
    } catch (err) { out.innerHTML = errorBox(err); }
  };
  if (params.get('from') && params.get('to')) $('#tf').requestSubmit();
};

/* ───────────────────────── PNR ───────────────────────── */
const OFFICIAL_PNR = 'https://www.indianrail.gov.in/enquiry/PNR/PnrEnquiry.html?locale=en';
pages.pnr = () => {
  view.innerHTML = `
    <form id="pf" autocomplete="off" novalidate>
      <div class="pnr-in"><label for="pn">${esc(t('pnrEnter'))}</label><input id="pn" inputmode="numeric" maxlength="10" pattern="\\d{10}" placeholder="${esc(t('pnrExample'))}" autocomplete="off"></div>
      <button class="cta">${esc(t('checkStatus'))}</button>
    </form>
    <div id="pr"></div>
    <p class="tiny muted" style="text-align:center">${esc(t('pnrNote'))} <a href="${OFFICIAL_PNR}" target="_blank" rel="noopener noreferrer">${esc(t('pnrOfficial'))} ↗</a></p>`;
  $('#pn').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10); });
  $('#pf').onsubmit = async e => {
    e.preventDefault();
    const v = $('#pn').value, out = $('#pr');
    if (!/^\d{10}$/.test(v)) { out.innerHTML = `<p class="error-box small">${esc(t('pnrInvalid'))}</p>`; return; }
    out.innerHTML = skeleton(2);
    try {
      const d = (await api.pnr(v)).data;
      const ps = d.passengers || [];
      const [cls, label] = ps.length && ps.every(p => p.confirmed) ? ['', t('confirmed')] : ps.some(p => p.waitlisted) ? ['wl', t('waitlisted')] : ps.some(p => p.rac) ? ['rac', 'RAC'] : ps.length && ps.every(p => p.cancelled) ? ['mix', t('cancelledLbl')] : ['mix', ps[0]?.currentStatus || '—'];
      const jd = /^\d{4}-\d{2}-\d{2}$/.test(d.journey.date || '') ? longDate(d.journey.date) : (d.journey.date || '—');
      out.innerHTML = `<section class="pnr-res">
        <div class="pn"><span>${esc(d.pnrNumber || v)}</span><span class="stt ${cls}">${esc(label)}</span></div>
        <div class="ln"><b>${esc(t('trainLbl'))}:</b> ${esc(d.train.number || '')}${d.train.name ? ' - ' + esc(d.train.name) : ''}</div>
        <div class="ln"><b>${esc(t('dateLbl'))}:</b> ${esc(jd)}</div>
        <div class="cs">${esc(t('currentStatus'))}</div>
        <div class="chart ${d.charting.isPrepared ? '' : 'no'}">${d.charting.isPrepared ? g.check : g.clock}<span>${esc(d.charting.isPrepared ? t('chartPrepared') : t('chartNotPrepared'))}</span></div>
      </section>
      <div class="list">${ps.map(p => `<div class="item" style="cursor:default"><div class="row between"><b>${esc(t('passenger'))} ${p.number}</b>${p.confirmed ? pill('green', 'CNF') : p.rac ? pill('orange', 'RAC') : p.waitlisted ? pill('red', 'WL') : p.cancelled ? pill('grey', 'CAN') : ''}</div>
        <div class="small" style="margin-top:4px">${esc(t('booking'))}: ${esc(p.bookingStatus || '—')} · ${esc(t('current'))}: <b>${esc(p.currentStatus || '—')}</b>${p.coach ? ` · ${esc(p.coach)}/${esc(p.berth ?? '')} ${esc(p.berthCode || '')}` : ''}</div></div>`).join('')}</div>
      <dl class="kv card" style="margin-top:12px"><dt>Class</dt><dd>${esc(d.journey.class || '—')}</dd><dt>Quota</dt><dd>${esc(d.journey.quota || '—')}</dd>
        <dt>${esc(t('from'))}</dt><dd>${esc(d.train.boardingPoint?.name || d.train.source?.name || '—')}</dd><dt>${esc(t('to'))}</dt><dd>${esc(d.train.reservationUpto?.name || d.train.destination?.name || '—')}</dd></dl>`;
    } catch (err) { out.innerHTML = errorBox(err) + `<p style="text-align:center"><a class="btn" href="${OFFICIAL_PNR}" target="_blank" rel="noopener noreferrer">${esc(t('pnrOfficial'))} ↗</a></p>`; }
  };
};

/* ───────────────────────── MORE / SETTINGS / ABOUT / HELPLINE ───────────────────────── */
pages.more = () => {
  const cfg = window.RAIL_CONFIG || {};
  view.innerHTML = `<div class="mtiles">
    <a class="mtile" href="#about">${g.train}<span>${esc(t('aboutIR'))}</span></a>
    <a class="mtile" href="#helpline">${g.phone}<span>${esc(t('helpline'))}</span></a>
    <a class="mtile" href="#settings">${g.gear}<span>${esc(t('settings'))}</span></a>
    <button class="mtile" type="button" id="share">${g.share}<span>${esc(t('shareApp'))}</span></button>
    <a class="mtile" href="${esc(cfg.rateUrl || 'https://github.com/ayush12345king/rail-traffic')}" target="_blank" rel="noopener noreferrer">${g.star}<span>${esc(t('rateUs'))}</span></a>
    <a class="mtile" href="${esc(cfg.feedbackUrl || 'https://github.com/ayush12345king/rail-traffic/issues/new')}" target="_blank" rel="noopener noreferrer">${g.chat}<span>${esc(t('feedback'))}</span></a>
  </div>`;
  $('#share').onclick = async () => {
    const url = location.href.split('#')[0];
    try {
      if (navigator.share) await navigator.share({ title: 'Rail Traffic – Indian Rail Live', url });
      else { await navigator.clipboard.writeText(url); toast(t('linkCopied')); }
    } catch { /* share sheet closed */ }
  };
};
pages.settings = () => {
  const cfg = window.RAIL_CONFIG || {};
  view.innerHTML = `
    <section class="card">
      <label class="switch-row"><span>${esc(t('language'))}</span><select class="input" id="lang" style="max-width:150px;min-height:40px"><option value="en">English</option><option value="hi">हिंदी</option></select></label>
      <label class="switch-row"><span>${esc(t('theme'))}</span><input type="checkbox" id="theme"></label>
      <label class="switch-row"><span>${esc(t('autoRefresh'))}</span><input type="checkbox" id="auto"></label>
      <form id="srv" style="margin-top:12px"><label class="lbl" for="srv-url">${esc(t('server'))}</label><div class="row"><input class="input grow" id="srv-url" type="url" value="${esc(api.base)}"><button class="btn btn-primary">${esc(t('saveServer'))}</button></div>
      <p class="tiny muted">${esc(t('serverHint'))}</p><button class="link-btn" type="button" id="srv-reset">${esc(t('resetServer'))}</button><p id="srv-msg" class="small" role="status"></p></form>
    </section>
    <section class="card"><div class="row between"><h2 style="margin:0">${esc(t('history'))}</h2><button class="link-btn" id="clear-hist" type="button">${esc(t('clear'))}</button></div><div class="history" id="hist" style="margin-top:8px"></div></section>
    <section class="card"><h2>${esc(t('about'))}</h2><p class="small">${esc(t('version'))} ${esc(cfg.version || '')}</p><p class="small muted">${esc(t('disclaimer'))}</p></section>`;
  $('#lang').value = getLang();
  $('#lang').onchange = () => { setLang($('#lang').value); applyStatic(); route(); };
  $('#theme').checked = document.documentElement.dataset.theme !== 'light';
  $('#theme').onchange = () => { const th = $('#theme').checked ? 'dark' : 'light'; store.set('rt-theme', th); applyTheme(); };
  $('#auto').checked = store.get('rt-auto', '1') === '1';
  $('#auto').onchange = () => store.set('rt-auto', $('#auto').checked ? '1' : '0');
  $('#srv').onsubmit = async e => {
    e.preventDefault(); const msg = $('#srv-msg');
    try { api.setBase($('#srv-url').value.trim()); msg.textContent = t('loading'); const h = await api.health(); msg.textContent = `${t('serverOk')} v${h.version}${h.railradarConfigured ? '' : ' — ' + t('notConfigured')}`; }
    catch (x) { msg.textContent = x.message; }
  };
  $('#srv-reset').onclick = () => { api.resetBase(); $('#srv-url').value = api.base; };
  renderHistory($('#hist'));
  $('#clear-hist').onclick = () => { clearHistory(); renderHistory($('#hist')); };
};
pages.about = () => {
  const links = [['https://indianrailways.gov.in/', 'Indian Railways'], ['https://enquiry.indianrail.gov.in/mntes/', 'NTES'], [OFFICIAL_PNR, 'PNR Enquiry'], ['https://www.irctc.co.in/', 'IRCTC'], ['https://railmadad.indianrailways.gov.in/', 'Rail Madad']];
  view.innerHTML = `<section class="card"><h2>${esc(t('officialSites'))}</h2><div class="slist">${links.map(([u, n]) => `<a class="srow" href="${u}" target="_blank" rel="noopener noreferrer">${g.train}<span class="grow"><b>${esc(n)}</b><small>${esc(new URL(u).host)}</small></span>${g.chev}</a>`).join('')}</div></section>
    <p class="small muted" style="padding:0 4px">${esc(t('disclaimer'))}</p>`;
};
pages.helpline = () => {
  view.innerHTML = `<section class="card"><div class="helpline"><a class="num" href="tel:139">139</a><div><b>Rail Madad</b><div class="small muted">${esc(t('helpline139'))}</div></div></div>
      <ul class="small" style="margin:12px 0 0;padding-left:18px;line-height:1.7">${['help1', 'help2', 'help4', 'help5', 'help6', 'help7', 'help9', 'helpStar'].map(k => `<li>${esc(t(k))}</li>`).join('')}</ul>
      <a class="cta" href="tel:139" style="margin-top:14px">${g.phone}<span>${esc(t('call139'))}</span></a>
      <p class="tiny muted">${esc(t('helplineSource'))} <a href="https://pib.gov.in/PressReleasePage.aspx?PRID=1703201" target="_blank" rel="noopener noreferrer">PIB ↗</a></p></section>`;
};

/* ───────────────────────── boot ───────────────────────── */
function applyTheme() { document.documentElement.dataset.theme = store.get('rt-theme', 'dark') === 'light' ? 'light' : 'dark'; }
function applyStatic() { $$('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); }); $$('[data-t-label]').forEach(el => el.setAttribute('aria-label', t(el.dataset.tLabel))); document.documentElement.lang = getLang(); }
const banner = $('#banner');
api.onStatus(state => {
  if (state === 'waking') { banner.className = 'banner'; banner.textContent = '⏳ ' + t('waking'); banner.hidden = false; }
  else if (state === 'offline') { banner.className = 'banner err'; banner.textContent = t('offline'); banner.hidden = false; }
  else banner.hidden = true;
});
$('#back-btn').onclick = () => (history.length > 1 ? history.back() : go('#home'));
applyTheme(); setLang(getLang()); applyStatic();
window.addEventListener('hashchange', route);
route();
// Wake the Render backend early and report a missing key.
api.health().then(h => { if (!h.railradarConfigured) { banner.className = 'banner err'; banner.textContent = t('notConfigured'); banner.hidden = false; } }).catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('service-worker.js').catch(() => {});
