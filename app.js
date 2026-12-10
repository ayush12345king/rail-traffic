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

const pages = {};
function route() {
  leave();
  const r = parseHash();
  const nav = { home: 'home', search: 'search', between: 'search', trip: 'search', live: 'live', train: 'live', running: 'live', station: 'station', stations: 'station', more: 'more', pnr: 'more', coach: 'live' }[r.page] || 'home';
  $$('.bottom-nav a').forEach(a => a.dataset.nav === nav ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#back-btn').hidden = r.page === 'home';
  $('#menu-btn').hidden = r.page !== 'home';
  (pages[r.page] || pages.home)(r);
  window.scrollTo({ top: 0 });
}

/* ───────────────────────── HOME ───────────────────────── */
pages.home = () => {
  let date = store.get('rt-date') && store.get('rt-date') >= todayIST() ? store.get('rt-date') : todayIST();
  const tiles = [
    ['#live', art.liveTrain, 'fLiveStatus'], ['#station', art.board, 'fBoard'], ['#pnr', art.pnr, 'fPnr'],
    ['#live?tab=route', art.schedule, 'fSchedule'], ['#coach', art.coach, 'fCoach'], ['#trip', art.trip, 'fTrip'],
  ];
  view.innerHTML = `
  <div class="home-grid">
    <div>
      <form id="find-form" class="glass journey" novalidate>
        <div class="jfields">
          <div class="jfield ac"><span class="pin pin-from" aria-hidden="true">${icon.pin}</span><div class="grow"><label class="jlbl" for="from">${esc(t('from'))}</label><input class="jinput" id="from" placeholder="${esc(t('stationPh'))}"></div><span class="jtag" id="from-tag" hidden></span></div>
          <div class="jfield ac"><span class="pin pin-to" aria-hidden="true">${icon.pin}</span><div class="grow"><label class="jlbl" for="to">${esc(t('to'))}</label><input class="jinput" id="to" placeholder="${esc(t('stationPh'))}"></div><span class="jtag" id="to-tag" hidden></span></div>
          <span class="jline" aria-hidden="true"></span>
          <button type="button" class="swap-btn" id="swap" aria-label="${esc(t('swap'))}" title="${esc(t('swap'))}">${icon.swap}</button>
        </div>
        <div class="jdate">
          <span class="jcal" aria-hidden="true">${icon.calendar}</span>
          <div class="grow"><span class="jlbl">${esc(t('boardingDate'))}</span><b id="date-text"></b></div>
          <div class="dchips" role="group" aria-label="${esc(t('boardingDate'))}">
            <button type="button" class="dchip" data-d="0">${esc(t('today'))}</button>
            <button type="button" class="dchip" data-d="1">${esc(t('tomorrow'))}</button>
            <label class="dchip dpick" id="dpick"><span id="dpick-text"></span><input type="date" id="date" min="${todayIST()}" value="${date}" aria-label="${esc(t('pickDate'))}"></label>
          </div>
        </div>
        <p class="small error-box" id="find-err" hidden style="padding:8px 0 0"></p>
        <button class="btn btn-find btn-block">${icon.trainSide}<span>${esc(t('findTrains'))}</span></button>
      </form>
    </div>
    <div>
      <nav class="tiles" aria-label="${esc(t('otherFeatures'))}">${tiles.map(([h, ic, k], i) => `<a class="tile${i === 0 ? ' tile-hot' : ''}" href="${h}"><span class="tile-art">${ic}</span><span>${esc(t(k))}</span></a>`).join('')}</nav>
      <div class="row between sec-title"><h2 style="margin:0">${esc(t('tracked'))}</h2><span class="tiny muted" id="tracked-upd"></span></div>
      <div id="tracked"></div>
      <div class="row between sec-title"><h2 style="margin:0">${esc(t('recent'))}</h2><button class="link-btn" id="clear-hist" type="button">${esc(t('clear'))}</button></div>
      <div class="rchips" id="hist"></div>
    </div>
  </div>`;
  const tag = (input, el) => { const s = input._station; const txt = s?.city && s.city !== s.name ? s.city : ''; el.textContent = txt; el.hidden = !txt; };
  const fromIn = $('#from'), toIn = $('#to'), fromTag = $('#from-tag'), toTag = $('#to-tag');
  const sync = () => { tag(fromIn, fromTag); tag(toIn, toTag); };
  const from = stationPicker(fromIn, { onPick: sync }), to = stationPicker(toIn, { onPick: sync });
  [fromIn, toIn].forEach(i => i.addEventListener('input', () => setTimeout(sync)));
  const last = readJSON('rt-last-route', null);
  if (last) { from.set(last.from); to.set(last.to); }
  sync();
  $('#swap').onclick = () => { const a = from.get(), b = to.get(), av = fromIn.value, bv = toIn.value; if (b) from.set(b); else { from.set(null); fromIn.value = bv; } if (a) to.set(a); else { to.set(null); toIn.value = av; } sync(); };
  const dateIn = $('#date');
  const loc = () => (getLang() === 'hi' ? 'hi-IN' : 'en-GB');
  const showDate = () => {
    const t0 = todayIST(), off = date === t0 ? 0 : date === addDays(t0, 1) ? 1 : -1;
    const d = new Date(date + 'T00:00:00Z');
    const short = new Intl.DateTimeFormat(loc(), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d);
    const wday = new Intl.DateTimeFormat(loc(), { weekday: 'short', timeZone: 'UTC' }).format(d);
    $('#date-text').textContent = `${off === 0 ? t('today') : off === 1 ? t('tomorrow') : wday}, ${short}`;
    $('#date-text').title = new Intl.DateTimeFormat(loc(), { dateStyle: 'full', timeZone: 'UTC' }).format(d);
    $('#dpick-text').innerHTML = off === -1 ? esc(short) : `${icon.calendar}<span class="sr">${esc(t('pickDate'))}</span>`;
    $$('.dchip').forEach(c => c.setAttribute('aria-pressed', c.dataset.d ? String(Number(c.dataset.d) === off) : String(off === -1)));
    dateIn.value = date;
  };
  $$('.dchip[data-d]').forEach(c => c.onclick = () => { date = addDays(todayIST(), Number(c.dataset.d)); store.set('rt-date', date); showDate(); });
  dateIn.onchange = () => { if (dateIn.value) { date = dateIn.value < todayIST() ? todayIST() : dateIn.value; store.set('rt-date', date); } showDate(); };
  $('#dpick').onclick = e => { if (e.target !== dateIn) { e.preventDefault(); try { dateIn.showPicker(); } catch { dateIn.focus(); } } };
  showDate();
  $('#find-form').onsubmit = async e => {
    e.preventDefault();
    const err = $('#find-err'); err.hidden = true;
    try {
      const [a, b] = await Promise.all([resolveStation(fromIn), resolveStation(toIn)]);
      if (!a || !b) throw new Error(t('pickFromList'));
      if (a.code === b.code) throw new Error(t('sameStations'));
      store.set('rt-date', date); store.set('rt-last-route', JSON.stringify({ from: a, to: b }));
      go('#between?' + qs({ from: a.code, to: b.code, date }));
    } catch (x) { err.textContent = x.message; err.hidden = false; }
  };
  renderTracked();
  renderRecentChips($('#hist'));
  $('#clear-hist').onclick = () => { clearHistory(); renderRecentChips($('#hist')); };
};

/* Last live status the user opened. Saved on this device when it was fetched from the server; never invented. */
const TRACKED_KEY = 'rt-tracked';
function saveTracked(x) { store.set(TRACKED_KEY, JSON.stringify(x)); }
function renderTracked() {
  const el = $('#tracked'), x = readJSON(TRACKED_KEY, null);
  if (!x?.number) {
    el.innerHTML = `<a class="glass tracked tracked-empty" href="#live"><span class="tr-art">${art.liveTrain}</span><div class="grow"><b>${esc(t('trackNow'))}</b><div class="small muted">${esc(t('trackedEmpty'))}</div></div></a>`;
    return;
  }
  const pct = Number.isFinite(x.percent) ? Math.max(0, Math.min(100, x.percent)) : null;
  $('#tracked-upd').textContent = x.updatedAt ? `${t('lastUpdated')}: ${ago(x.updatedAt)}` : '';
  el.innerHTML = `<a class="glass tracked" href="#train/${esc(x.number)}?${qs({ date: x.date || todayIST(), tab: 'live' })}">
    <span class="tr-art">${art.liveTrain}</span>
    <div class="grow">
      <div class="tr-top"><b class="tr-name"><span class="tnum">${esc(x.number)}</span> ${esc(x.name || '')}</b>${delayPill(x.delay)}</div>
      <div class="small muted tr-route">${esc(x.route || '')}</div>
      ${pct === null ? '' : `<div class="tr-prog" role="img" aria-label="${esc(t('progress'))} ${pct}%"><span style="width:${pct}%"></span><i style="left:${pct}%"></i></div>`}
      <div class="row between tiny"><span class="muted">${x.nextHalt ? esc(t('nextLabel', { s: x.nextHalt })) + (x.eta ? ` · <b class="est">${esc(fmtIso(x.eta) || '')}</b>` : '') : ''}</span><span class="muted">${pct === null ? '' : pct + '%'}</span></div>
    </div></a>`;
}
function chipLabel(h) {
  const p = new URLSearchParams(String(h.hash || '').split('?')[1] || '');
  if (p.get('from') && p.get('to')) return `${p.get('from')} → ${p.get('to')}`;
  return h.label;
}
function renderRecentChips(el) {
  const list = readJSON(HISTORY_KEY, []).slice(0, 8);
  el.innerHTML = list.length ? list.map(h => `<a class="rchip" href="${esc(h.hash)}" title="${esc(h.label)}">${esc(chipLabel(h))}</a>`).join('')
    : `<p class="muted small" style="margin:0">${esc(t('noHistory'))}</p>`;
}
function renderHistory(el) {
  const list = readJSON(HISTORY_KEY, []);
  el.innerHTML = list.length ? list.map(h => `<a class="hist-item" href="${esc(h.hash)}"><span class="tag">${esc(h.type)}</span><span class="grow">${esc(h.label)}</span><span class="tiny muted">${new Date(h.time).toLocaleDateString()}</span></a>`).join('')
    : `<p class="muted small">${esc(t('noHistory'))}</p>`;
}

/* ───────────────────────── TRAIN SEARCH ───────────────────────── */
pages.search = async ({ params }) => {
  const q = params.get('q') || '';
  view.innerHTML = `<h1>${esc(t('trainSearch'))}</h1>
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
function trainRow(tr, date) {
  // Journey start date = boarding date − (boarding day − 1)
  const start = date && Number.isInteger(tr.boarding.day) && tr.boarding.day > 1 ? addDays(date, -(tr.boarding.day - 1)) : date;
  return `<a class="item" href="#train/${esc(tr.number)}?${qs({ date: start, board: tr.boarding.code })}">
    <div class="row between wrap"><span><span class="tnum">${esc(tr.number)}</span> <span class="tname">${esc(tr.name)}</span></span>${tr.type ? `<span class="chip">${esc(tr.type)}</span>` : ''}</div>
    <div class="times">
      <div><div class="t">${esc(tr.boarding.departure || '—')}</div><div class="small muted">${esc(tr.boarding.name)} (${esc(tr.boarding.code)})</div></div>
      <div class="mid">${esc(dur(tr.durationMinutes))}<span class="line"></span>${tr.distanceKm ? esc(km(tr.distanceKm)) : ''}${Number.isFinite(tr.haltsBetween) ? ` · ${tr.haltsBetween} ${esc(t('halts'))}` : ''}</div>
      <div class="right"><div class="t">${esc(tr.alighting.arrival || '—')}</div><div class="small muted">${esc(tr.alighting.name)} (${esc(tr.alighting.code)})</div></div>
    </div>
    <div class="chips">${daysChips(tr.runDays)}</div>
  </a>`;
}
pages.between = async ({ params }) => {
  const from = params.get('from'), to = params.get('to'), date = params.get('date') || todayIST();
  const fs = knownStation(from), ts = knownStation(to);
  view.innerHTML = `<h1>${esc(t('trainsBetween'))}</h1>
  <div class="card hero"><div class="row between wrap"><div><b id="bfrom">${esc(stationLabel(fs))}</b> → <b id="bto">${esc(stationLabel(ts))}</b><div class="small muted">${esc(t('boardingDate'))}: ${esc(date)}</div></div>
  <a class="btn btn-sm" href="#running?${qs({ from, to })}">${esc(t('findRunning'))}</a></div></div><div id="br">${skeleton(4)}</div>`;
  try {
    const r = await api.between(from, to, date);
    for (const [id, st] of [['#bfrom', r.data.from], ['#bto', r.data.to]]) if (st?.name) { rememberStation(st); $(id).textContent = stationLabel(st); }
    addHistory({ type: 'route', label: `${r.data.from?.name || from} → ${r.data.to?.name || to} · ${date}`, hash: location.hash });
    const rows = r.data.trains;
    $('#br').innerHTML = rows.length ? `<p class="small muted">${esc(t('trainsFound', { n: rows.length }))}</p><div class="list">${rows.map(x => trainRow(x, date)).join('')}</div>` : `<div class="empty">${esc(t('notRunningOnDate'))}</div>`;
  } catch (e) { $('#br').innerHTML = errorBox(e, 'br-retry'); $('#br-retry').onclick = () => route(); }
};

/* ───────────────────────── LIVE (entry) ───────────────────────── */
pages.live = ({ params } = {}) => {
  const ltab = params?.get('tab') === 'route' ? 'route' : 'live';
  view.innerHTML = `<h1>${esc(t(ltab === 'route' ? 'fSchedule' : 'fLive'))}</h1>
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
  const tab = params.get('tab') || 'live';
  const board = params.get('board');
  view.innerHTML = `
  <section class="card hero" id="hero"><p class="kicker">${esc(t('fLive'))}</p><h1 class="row wrap" style="gap:8px"><span class="tnum">${esc(number)}</span> <span id="tn"></span></h1><div class="small muted" id="troute"></div><div class="chips" id="tdays"></div>
    <div class="row wrap" style="margin-top:12px;gap:8px">
      <label class="lbl" for="jd" style="margin:0">${esc(t('journeyDate'))}</label>
      <input class="input" type="date" id="jd" value="${esc(date)}" style="max-width:170px;min-height:40px;padding:6px 10px">
      <button class="btn btn-sm" id="jd-today" type="button">${esc(t('today'))}</button>
      <button class="btn btn-sm btn-primary" id="refresh" type="button">${icon.refresh}<span>${esc(t('refresh'))}</span></button>
    </div>
  </section>
  <div class="tabs" role="tablist">${['live', 'route', 'map', 'coach', 'behind'].map(k => `<button role="tab" data-tab="${k}" aria-selected="${k === tab}">${esc(t('tab' + k[0].toUpperCase() + k.slice(1)))}</button>`).join('')}</div>
  <div id="panel"></div>`;
  const state = { live: null, sched: null, geometry: null };
  const setTab = k => { const p = new URLSearchParams({ ...Object.fromEntries(params), tab: k, date }); history.replaceState(null, '', `#train/${number}?${p}`); renderTab(k); };
  $$('.tabs [data-tab]').forEach(b => b.onclick = () => { $$('.tabs [data-tab]').forEach(x => x.setAttribute('aria-selected', x === b)); setTab(b.dataset.tab); });
  $('#jd').onchange = () => { date = $('#jd').value || todayIST(); state.live = null; renderTab(currentTab()); };
  $('#jd-today').onclick = () => { $('#jd').value = todayIST(); $('#jd').onchange(); };
  $('#refresh').onclick = () => { state.live = null; renderTab(currentTab()); };
  const currentTab = () => $('.tabs [aria-selected=true]')?.dataset.tab || 'live';

  async function loadSched() {
    if (state.sched) return state.sched;
    state.sched = (await api.schedule(number)).data;
    const tr = state.sched.train;
    $('#tn').textContent = tr.name || '';
    $('#troute').textContent = `${tr.from || '—'} → ${tr.to || '—'}${tr.distanceKm ? ' · ' + km(tr.distanceKm) : ''}${tr.durationMinutes ? ' · ' + dur(tr.durationMinutes) : ''}`;
    $('#tdays').innerHTML = daysChips(tr.runDays);
    addHistory({ type: 'train', label: `${number} ${tr.name || ''}`, hash: `#train/${number}` });
    return state.sched;
  }
  async function loadLive(force = false) {
    if (state.live && !force) return state.live;
    state.live = await api.status(number, date);
    const d = state.live.data;
    if (!$('#tn').textContent && d.train?.name) { $('#tn').textContent = d.train.name; $('#troute').textContent = d.train.routeName || ''; $('#tdays').innerHTML = daysChips(d.train.runDays); }
    return state.live;
  }
  loadSched().catch(() => {});

  async function renderTab(k) {
    leave();
    const panel = $('#panel');
    panel.innerHTML = skeleton(3);
    try {
      if (k === 'live') await renderLive(panel);
      else if (k === 'route') await renderRoute(panel);
      else if (k === 'map') await renderMap(panel);
      else if (k === 'coach') await renderCoach(panel);
      else if (k === 'behind') renderBehind(panel);
    } catch (e) { panel.innerHTML = errorBox(e, 'p-retry'); $('#p-retry')?.addEventListener('click', () => { state.live = null; renderTab(k); }); }
  }

  async function renderLive(panel, force = false) {
    const r = await loadLive(force);
    const d = r.data;
    if (!d.live) {
      panel.innerHTML = `<div class="card"><p>${pill('grey', t('notAvailable'))}</p><p class="notice">${esc(t('notLive'))}</p><p class="small muted">${esc(t('journeyDateHint'))}</p></div>${d.stations?.length ? `<div class="card">${timelineHTML(d.stations, null, null, true)}</div>` : ''}`;
      return;
    }
    const s = d.summary || {}, loc = d.location || {}, prog = s.progress || {};
    const nextHalt = s.nextHalt ? d.stations.find(x => x.code === s.nextHalt.code) : null;
    const nhArr = nextHalt?.arrival?.actual || nextHalt?.arrival?.expected || nextHalt?.arrival?.scheduled;
    const nhDep = nextHalt?.departure?.actual || nextHalt?.departure?.expected || nextHalt?.departure?.scheduled;
    const nhArrKind = nextHalt?.arrival?.expected ? 'est' : '';
    const kindText = { reported: t('mapReported'), estimated: t('mapEstimated'), 'at-station': t('mapAtStation'), 'last-station': t('mapLastStation'), unavailable: t('mapUnavailable') }[s.map?.kind || 'unavailable'];
    const nm = x => typeof x === 'string' ? x : x?.name || null;
    const locText = loc.near ? (loc.near.proximity === 'at' ? `${t('atStation')}: ${loc.near.stationName}` : `${loc.near.stationName}${loc.near.distanceKm ? ' · ' + km(loc.near.distanceKm) : ''}`)
      : s.locationStatus === 'departed' && loc.lastReportedStation ? t('departedFrom', { a: loc.lastReportedStation, d: Number.isFinite(s.distanceFromLastStationKm) ? Math.round(s.distanceFromLastStationKm * 10) / 10 : '?', b: nm(loc.next) || '—' })
      : loc.lastReportedStation || t('notAvailable');
    saveTracked({ number, name: d.train?.name || state.sched?.train?.name || '', route: d.train?.routeName || (state.sched ? `${state.sched.train.from || ''} → ${state.sched.train.to || ''}` : ''),
      percent: Number.isFinite(prog.percent) ? prog.percent : null, delay: d.train?.delayMinutes, nextHalt: s.nextHalt?.name || null, eta: nhArr || null, updatedAt: r.updatedAt || null, date });
    panel.innerHTML = `
      <div class="updated">${updatedLine(r.updatedAt, { stale: !s.fresh })}${pill('blue', d.train.status === 'running' ? t('running') : d.train.status || t('running'))}${delayPill(d.train.delayMinutes)}</div>
      <section class="card loc-card">
        <p class="kicker" style="margin:0">${esc(t('currentLocation'))}</p>
        <div class="big">${esc(locText)}</div>
        <div class="small ${s.map?.kind === 'estimated' ? 'est' : 'muted'}">${esc(kindText)}</div>
        <div class="progress" aria-label="${esc(t('progress'))}"><span style="width:${Number.isFinite(prog.percent) ? prog.percent : 0}%"></span></div>
        <div class="row between small muted"><span>${esc(t('travelled'))}: <b>${esc(km(prog.travelledKm))}</b></span><span>${Number.isFinite(prog.percent) ? prog.percent + '%' : ''}</span><span>${esc(t('remaining'))}: <b>${esc(km(prog.remainingKm))}</b></span></div>
        <div class="stats">
          <div class="stat"><small>${esc(t('prevStation'))}</small><b>${esc(nm(loc.previous) || '—')}</b></div>
          <div class="stat"><small>${esc(t('nextStation'))}</small><b>${esc(nm(loc.next) || '—')}</b></div>
          <div class="stat"><small>${esc(t('nextHalt'))}</small><b>${esc(s.nextHalt?.name || '—')}</b></div>
          <div class="stat"><small>${esc(t('expArrival'))}</small><b class="${nhArrKind}">${esc(fmtIso(nhArr) || '—')}</b></div>
          <div class="stat"><small>${esc(t('expDeparture'))}</small><b class="${nextHalt?.departure?.expected ? 'est' : ''}">${esc(fmtIso(nhDep) || '—')}</b></div>
          <div class="stat"><small>${esc(t('delay'))}</small><b>${Number.isFinite(d.train.delayMinutes) ? d.train.delayMinutes + ' ' + esc(t('min')) : '—'}</b></div>
          <div class="stat"><small>${esc(t('speed'))}</small><b>${Number.isFinite(loc.speedKmh) ? loc.speedKmh + ' km/h' : esc(t('notAvailable'))}</b></div>
          <div class="stat"><small>${esc(t('lastStation'))}</small><b>${esc(loc.lastReportedStation || '—')}</b></div>
        </div>
      </section>
      <section class="card">
        <div class="legend"><span><i style="background:#64748b"></i>${esc(t('legendPassed'))}</span><span><i style="background:#22c55e"></i>${esc(t('legendCurrent'))}</span><span><i style="background:#f59e0b"></i>${esc(t('legendNext'))}</span><span><i style="background:#93c5fd"></i>${esc(t('legendUpcoming'))}</span><span class="act">${esc(t('act'))}</span><span class="est">${esc(t('exp'))}</span></div>
        <button class="btn btn-sm" id="toggle-passed" type="button">${esc(t('showFullRoute'))}</button>
        <div id="tl" style="margin-top:8px">${timelineHTML(d.stations, s.nextHalt?.code, board, false)}</div>
      </section>`;
    let full = false;
    $('#toggle-passed').onclick = () => { full = !full; $('#toggle-passed').textContent = full ? t('hidePassed') : t('showFullRoute'); $('#tl').innerHTML = timelineHTML(d.stations, s.nextHalt?.code, board, full); };
    autoRefresh(async () => { try { state.live = null; await renderLive(panel, true); } catch { /* keep last data */ } });
  }

  async function renderRoute(panel) {
    const sc = await loadSched();
    let haltsOnly = true;
    const draw = () => {
      const rows = sc.route.filter(s => !haltsOnly || s.isHalt !== false);
      panel.innerHTML = `<section class="card">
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
  view.innerHTML = `<h1>${esc(t('fCoach'))}</h1><form class="card form-grid" id="cf">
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
  view.innerHTML = `<h1>${esc(t('stationTitle'))}</h1>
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
pages.stations = () => {
  view.innerHTML = `<h1>${esc(t('stationSearchTitle'))}</h1>
    <div class="card"><div class="ac"><label class="lbl" for="ss">${esc(t('stationPh'))}</label><input class="input" id="ss" placeholder="Achalda, ULD, Etawah, CNB…"></div></div><div id="ssr"></div>`;
  const show = s => {
    $('#ssr').innerHTML = `<section class="card"><h2>${esc(s.name)} <span class="tnum">(${esc(s.code)})</span></h2>${s.city ? `<p class="muted small">${esc(s.city)}</p>` : ''}
      <div class="row wrap"><a class="btn btn-green" href="#station?${qs({ code: s.code })}">${esc(t('openBoard'))}</a><a class="btn" href="#station?${qs({ code: s.code, tab: 'nonstop' })}">${esc(t('tabNonStop'))}</a>
      <button class="btn" id="as-from" type="button">${esc(t('setFrom'))}</button><button class="btn" id="as-to" type="button">${esc(t('setTo'))}</button></div></section>`;
    const setRoute = which => { const lr = readJSON('rt-last-route', {}) || {}; lr[which] = s; store.set('rt-last-route', JSON.stringify(lr)); go('#home'); };
    $('#as-from').onclick = () => setRoute('from'); $('#as-to').onclick = () => setRoute('to');
  };
  stationPicker($('#ss'), { onPick: show });
  $('#ss').focus();
};

/* ───────────────────────── RUNNING BETWEEN STATIONS ───────────────────────── */
pages.running = ({ params }) => {
  view.innerHTML = `<h1>${esc(t('runningTitle'))}</h1>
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
  view.innerHTML = `<h1>${esc(t('tripTitle'))}</h1>
    <form class="card form-grid" id="tf">
      <div class="route-grid"><div class="ac"><label class="lbl" for="tfrom">${esc(t('from'))}</label><input class="input" id="tfrom" placeholder="${esc(t('stationPh'))}"></div>
      <button type="button" class="swap-btn" id="tswap" aria-label="${esc(t('swap'))}">${icon.swap}</button>
      <div class="ac"><label class="lbl" for="tto">${esc(t('to'))}</label><input class="input" id="tto" placeholder="${esc(t('stationPh'))}"></div></div>
      <div><label class="lbl" for="tdate">${esc(t('boardingDate'))}</label><input class="input" type="date" id="tdate" min="${todayIST()}" value="${esc(params.get('date') || todayIST())}"></div>
      <button class="btn btn-green btn-block">${esc(t('planTrip'))}</button></form><div id="tr"></div>`;
  const a = stationPicker($('#tfrom')), b = stationPicker($('#tto'));
  if (params.get('from')) a.set(knownStation(params.get('from'))); if (params.get('to')) b.set(knownStation(params.get('to')));
  $('#tswap').onclick = () => { const x = a.get(), y = b.get(); a.set(y); b.set(x); };
  $('#tf').onsubmit = async e => {
    e.preventDefault();
    const out = $('#tr');
    const [x, y] = await Promise.all([resolveStation($('#tfrom')), resolveStation($('#tto'))]).catch(() => [null, null]);
    if (!x || !y) { out.innerHTML = `<p class="error-box small">${esc(t('pickFromList'))}</p>`; return; }
    if (x.code === y.code) { out.innerHTML = `<p class="error-box small">${esc(t('sameStations'))}</p>`; return; }
    const date = $('#tdate').value || todayIST();
    history.replaceState(null, '', '#trip?' + qs({ from: x.code, to: y.code, date }));
    addHistory({ type: 'trip', label: `${x.name} → ${y.name} · ${date}`, hash: '#trip?' + qs({ from: x.code, to: y.code, date }) });
    out.innerHTML = skeleton(4);
    try {
      const r = await api.trip(x.code, y.code, date);
      const d = r.data;
      out.innerHTML = `<h2>${esc(t('directTrains'))} (${d.trains.length})</h2>${d.trains.length ? `<div class="list">${d.trains.map(z => trainRow(z, date)).join('')}</div>` : `<div class="empty">${esc(t('notRunningOnDate'))}</div>`}
        <h2 style="margin-top:18px">${esc(t('connections'))}</h2>${d.connections?.length ? `<div class="list">${d.connections.map(c => `<div class="item">
          <div class="row between"><b>${esc(dur(c.totalDurationMinutes))}</b><span class="small muted">${esc(km(c.totalDistanceKm))}</span></div>
          ${c.legs.map((l, i) => `<div style="margin-top:8px"><a href="#train/${esc(l.train.number)}" class="tnum">${esc(l.train.number)}</a> · ${esc(l.train.name)}<div class="small muted">${esc(l.from.name || l.from.code || '')} ${esc(l.from.time || '')} → ${esc(l.to.name || l.to.code || '')} ${esc(l.to.time || '')}</div></div>${c.transfers[i] ? `<div class="small est">↳ ${esc(t('changeAt'))} ${esc(c.transfers[i].station || '')}${Number.isFinite(c.transfers[i].waitMinutes) ? ` · ${esc(t('wait'))} ${dur(c.transfers[i].waitMinutes)}` : ''}</div>` : ''}`).join('')}</div>`).join('')}</div>` : `<div class="empty">${esc(t('noConnections'))}</div>`}`;
    } catch (err) { out.innerHTML = errorBox(err); }
  };
  if (params.get('from') && params.get('to')) $('#tf').requestSubmit();
};

/* ───────────────────────── PNR ───────────────────────── */
const OFFICIAL_PNR = 'https://www.indianrail.gov.in/enquiry/PNR/PnrEnquiry.html?locale=en';
pages.pnr = () => {
  view.innerHTML = `<h1>${esc(t('pnrTitle'))}</h1>
    <form class="card form-grid" id="pf" autocomplete="off">
      <div><label class="lbl" for="pn">${esc(t('pnrPh'))}</label><input class="input" id="pn" inputmode="numeric" maxlength="10" pattern="\\d{10}" placeholder="1234567890" autocomplete="off"></div>
      <button class="btn btn-green btn-block">${esc(t('checkPnr'))}</button>
      <a class="btn btn-block" href="${OFFICIAL_PNR}" target="_blank" rel="noopener noreferrer">${esc(t('pnrOfficial'))} ↗</a>
      <p class="notice" style="margin:0">${esc(t('pnrNote'))}</p></form><div id="pr"></div>`;
  $('#pn').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10); });
  $('#pf').onsubmit = async e => {
    e.preventDefault();
    const v = $('#pn').value, out = $('#pr');
    if (!/^\d{10}$/.test(v)) { out.innerHTML = `<p class="error-box small">${esc(t('pnrInvalid'))}</p>`; return; }
    out.innerHTML = skeleton(2);
    try {
      const d = (await api.pnr(v)).data;
      out.innerHTML = `<section class="card"><h2>${d.train.number ? `<span class="tnum">${esc(d.train.number)}</span> · ` : ''}${esc(d.train.name || '')}</h2>
        <dl class="kv"><dt>${esc(t('boardingDate'))}</dt><dd>${esc(d.journey.date || '—')}</dd><dt>Class</dt><dd>${esc(d.journey.class || '—')}</dd><dt>Quota</dt><dd>${esc(d.journey.quota || '—')}</dd>
        <dt>${esc(t('from'))}</dt><dd>${esc(d.train.boardingPoint?.name || d.train.source?.name || '—')}</dd><dt>${esc(t('to'))}</dt><dd>${esc(d.train.reservationUpto?.name || d.train.destination?.name || '—')}</dd>
        <dt>${esc(t('chart'))}</dt><dd>${esc(d.charting.isPrepared ? t('prepared') : t('notPrepared'))}</dd></dl>
        <div class="list" style="margin-top:12px">${d.passengers.map(p => `<div class="item" style="cursor:default"><div class="row between"><b>${esc(t('passenger'))} ${p.number}</b>${p.confirmed ? pill('green', 'CNF') : p.rac ? pill('orange', 'RAC') : p.waitlisted ? pill('red', 'WL') : p.cancelled ? pill('grey', 'CAN') : ''}</div>
          <div class="small">${esc(t('booking'))}: ${esc(p.bookingStatus || '—')} · ${esc(t('current'))}: <b>${esc(p.currentStatus || '—')}</b>${p.coach ? ` · ${esc(p.coach)}/${esc(p.berth ?? '')} ${esc(p.berthCode || '')}` : ''}</div></div>`).join('')}</div>
        <p class="notice">${esc(t('pnrNote'))}</p></section>`;
    } catch (err) { out.innerHTML = errorBox(err) + `<p style="text-align:center"><a class="btn" href="${OFFICIAL_PNR}" target="_blank" rel="noopener noreferrer">${esc(t('pnrOfficial'))} ↗</a></p>`; }
  };
};

/* ───────────────────────── MORE / SETTINGS ───────────────────────── */
pages.more = () => {
  const cfg = window.RAIL_CONFIG || {};
  view.innerHTML = `<h1>${esc(t('more'))}</h1>
    <section class="card"><div class="features">
      ${[['#pnr', icon.pnr, 'fPnr'], ['#coach', icon.coach, 'fCoach'], ['#trip', icon.plan, 'fTrip'], ['#running', icon.route, 'fRunning'], ['#stations', icon.search, 'fStationSearch']].map(([h, ic, k]) => `<a class="feature" href="${h}"><span class="ico">${ic}</span><span><b>${esc(t(k))}</b></span></a>`).join('')}
    </div></section>
    <section class="card"><h2>${esc(t('settings'))}</h2>
      <label class="switch-row"><span>${esc(t('language'))}</span><select class="input" id="lang" style="max-width:150px;min-height:40px"><option value="en">English</option><option value="hi">हिंदी</option></select></label>
      <label class="switch-row"><span>${esc(t('theme'))}</span><input type="checkbox" id="theme"></label>
      <label class="switch-row"><span>${esc(t('autoRefresh'))}</span><input type="checkbox" id="auto"></label>
      <form id="srv" style="margin-top:12px"><label class="lbl" for="srv-url">${esc(t('server'))}</label><div class="row"><input class="input grow" id="srv-url" type="url" value="${esc(api.base)}"><button class="btn btn-primary">${esc(t('saveServer'))}</button></div>
      <p class="tiny muted">${esc(t('serverHint'))}</p><button class="link-btn" type="button" id="srv-reset">${esc(t('resetServer'))}</button><p id="srv-msg" class="small" role="status"></p></form>
    </section>
    <section class="card"><div class="row between"><h2 style="margin:0">${esc(t('history'))}</h2><button class="link-btn" id="clear-hist" type="button">${esc(t('clear'))}</button></div><div class="history" id="hist" style="margin-top:8px"></div></section>
    <section class="card"><h2>${esc(t('officialSites'))}</h2><div class="row wrap"><a class="btn btn-sm" href="${OFFICIAL_PNR}" target="_blank" rel="noopener noreferrer">Indian Railways PNR ↗</a><a class="btn btn-sm" href="https://enquiry.indianrail.gov.in/mntes/" target="_blank" rel="noopener noreferrer">NTES ↗</a><a class="btn btn-sm" href="https://www.irctc.co.in/" target="_blank" rel="noopener noreferrer">IRCTC ↗</a></div></section>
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
$('#lang-btn').onclick = () => { setLang(getLang() === 'en' ? 'hi' : 'en'); applyStatic(); route(); };
applyTheme(); setLang(getLang()); applyStatic();
window.addEventListener('hashchange', route);
route();
// Wake the Render backend early and report a missing key.
api.health().then(h => { if (!h.railradarConfigured) { banner.className = 'banner err'; banner.textContent = t('notConfigured'); banner.hidden = false; } }).catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('service-worker.js').catch(() => {});
