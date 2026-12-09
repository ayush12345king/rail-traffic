// Leaflet map helpers (Leaflet 1.9.4 bundled under vendor/leaflet, OpenStreetMap tiles).
// Positions are drawn exactly as the backend labels them: reported, estimated, at-station
// or last-station. Nothing here invents coordinates.
let loading = null;
export function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = 'vendor/leaflet/leaflet.css';
    document.head.appendChild(css);
    const s = document.createElement('script');
    s.src = 'vendor/leaflet/leaflet.js'; s.async = true;
    s.onload = () => resolve(window.L);
    s.onerror = () => { loading = null; reject(new Error('Map library failed to load')); };
    document.head.appendChild(s);
  });
  return loading;
}

const TILE = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

export async function createMap(el) {
  const L = await loadLeaflet();
  if (el._map) { el._map.remove(); }
  const map = L.map(el, { zoomControl: true, attributionControl: true, scrollWheelZoom: true });
  L.tileLayer(TILE, { maxZoom: 18, attribution: ATTR }).addTo(map);
  map.setView([22.5, 79], 5);
  el._map = map;
  return { L, map };
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Train marker as an arrow rotated to the bearing (if known). kind controls styling. */
export function trainIcon(L, { bearing = null, kind = 'reported', label = '' } = {}) {
  const rot = Number.isFinite(bearing) ? bearing : null;
  const arrow = rot === null ? '' : `<span class="tm-arrow" style="transform:rotate(${rot}deg)">▲</span>`;
  return L.divIcon({
    className: 'train-marker-wrap',
    html: `<div class="train-marker tm-${esc(kind)}">${arrow}<span class="tm-body">🚆</span>${label ? `<b class="tm-label">${esc(label)}</b>` : ''}</div>`,
    iconSize: [40, 40], iconAnchor: [20, 20],
  });
}

export function stationDot(L, latlng, { name = '', code = '', role = 'stop' } = {}) {
  const colors = { passed: '#64748b', current: '#22c55e', upcoming: '#93c5fd', target: '#f59e0b', stop: '#cbd5e1' };
  return L.circleMarker(latlng, { radius: role === 'target' ? 9 : 5, color: '#0b1430', weight: 2, fillColor: colors[role] || colors.stop, fillOpacity: 1 })
    .bindTooltip(`${esc(name)}${code ? ' (' + esc(code) + ')' : ''}`);
}

export function fit(map, points, padding = 40) {
  const pts = points.filter(p => p && Number.isFinite(p[0]) && Number.isFinite(p[1]));
  if (!pts.length) return;
  if (pts.length === 1) map.setView(pts[0], 11);
  else map.fitBounds(pts, { padding: [padding, padding], maxZoom: 12 });
}
