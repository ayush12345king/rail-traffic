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
const thumb = i => `assets/images/ui/thumb-${(i % 4) + 1}.jpg`;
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
    <img class="hero-img" src="assets/images/ui/hero-home.jpg" alt="" width="1152" height="366">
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

