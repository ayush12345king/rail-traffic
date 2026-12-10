# Rail Traffic India – Indian Rail Live · v10.2.0

Live Indian Railways tracking web app: Find Trains between stations, Live Train Status with route timeline and map, Live Station (next 4 hours) with **Non-Stop trains**, Trains Behind, Trains Running Between Stations, Trip Planner, Coach / Berth position, PNR status and search history. English / हिंदी, dark & light theme, installable PWA.

- **Frontend:** HTML5, CSS3, vanilla JS modules, Leaflet 1.9.4 (bundled) + OpenStreetMap tiles, service worker. Hosted on **GitHub Pages**.
- **Backend:** Node.js (≥20) + Express 5, ES modules, REST. Hosted on **Render** (Web Service).
- **Data:** RailRadar API only (`https://api.railradar.in/v1`). The key stays on the server. No RailKit, WIMT or unofficial NTES integration.
- **No fake data:** the app never generates trains, times or GPS points. Estimated positions are computed only from provider distances between two real station coordinates and are always labelled **ESTIMATED**.

---

## 1. Project structure

```
rail-traffic/
├── index.html            App shell (header, bottom navigation)
├── app.js                Router + all pages (home, search, live, station, map, coach, PNR, trip…)
├── api.js                Backend client (timeouts, Render wake-up notice, 429 cooldown)
├── i18n.js               English / Hindi strings
├── map.js                Leaflet helpers (markers, labelled positions)
├── config.js             Public frontend config: backend URL (NO secrets)
├── style.css             Premium navy / royal-blue theme, responsive
├── manifest.json         PWA manifest
├── service-worker.js     App-shell cache (never caches API data)
├── server.mjs            Express entry point (Render start command)
├── package.json / package-lock.json
├── .env.example          Environment template (no real secrets)
├── render.yaml           Optional Render blueprint
├── assets/  icons/ images/ fonts/
├── vendor/leaflet/       Leaflet JS/CSS + licence
├── routes/  stations.js  trains.js  live.js  pnr.js  validate.js
├── services/
│   ├── railway-api.js    RailRadar client: auth, timeout, cache, throttle, 429 cooldown
│   ├── station-service.js  station search, live board, NON-STOP evidence logic
│   ├── train-service.js    train search, details, between, trip planner, coaches
│   ├── live-tracking.js    live status, map position, behind, running-between
│   ├── pnr-service.js      PNR (never cached / logged)
│   ├── normalize.js, accuracy.js, railradar.js, nearby.js, station-window.js  (kept from v9.8)
│   ├── time-utils.js
│   └── maps.js, tiles.js   (optional Google static map / satellite tiles, kept for compatibility)
├── scripts/check-syntax.mjs
└── tests/                 automated tests + synthetic fixtures (test-only)
```

## 2. Environment variables (Render → your service → Environment)

| Variable | Required | Example | Notes |
|---|---|---|---|
| `RAILRADAR_API_KEY` | **yes** | `rr_live_…` | Your RailRadar key. Only on Render. Never in GitHub or `config.js`. |
| `ALLOWED_ORIGIN` | yes | `https://ayush12345king.github.io` | Origin only (no path, no trailing slash). Comma-separate several. |
| `RAILRADAR_RPM` | no | `20` | Upstream requests per minute (1–120). Keep within your RailRadar plan. |
| `RAILRADAR_DAILY_LIMIT` | no | none | Max upstream RailRadar calls per day (India date). When used up, the app says so until midnight IST; cached data is still served. Resets if Render restarts. `/health` shows `usage.callsToday`. |
| `NONSTOP_APPROACH_KM` / `NONSTOP_PASSED_KM` / `NONSTOP_MAX_AGE_MIN` | no | `40` / `10` / `10` | Non-stop detection window. |
| `STATION_RADIUS_KM` | no | `5` | "Near station" radius for the live location card. |
| `PORT` | no | — | Render sets it automatically. |

`.env.example` documents the same values. For local runs: copy to `.env` and export the variables (or run `RAILRADAR_API_KEY=… npm start`).

## 3. Upload to GitHub (repository `ayush12345king/rail-traffic`)

Create a new **public** repository named `rail-traffic` on your account (GitHub Pages is free only for public repositories). Leave "Add a README" unticked.

1. Unzip `rail-traffic-v10.2.0.zip`. Open the `rail-traffic` folder.
2. In the new repository, click **uploading an existing file** (or **Add file → Upload files**). Select **everything inside** the `rail-traffic` folder, files *and* folders, and drag it in. Commit to `main`.
3. Check that `index.html`, `server.mjs` and `package.json` sit at the top of the repository, not inside a `rail-traffic/` sub-folder.
4. **GitHub Pages:** Settings → Pages → Source *Deploy from a branch* → branch `main`, folder `/ (root)`. The site is `https://ayush12345king.github.io/rail-traffic/`.
5. Render gives your service its own address (for example `https://rail-traffic-xxxx.onrender.com` if the name `rail-traffic` is taken). If it is not `https://rail-traffic.onrender.com`, edit `apiBase` in `config.js` on GitHub (users can also change it in **More → Settings → Server address**).

## 4. Deploy the backend on Render

Existing service: open it → **Settings**:
- **Build Command:** `npm install` ← *required now* (Express is a dependency; v9.x needed no install).
- **Start Command:** `npm start`
- **Health Check Path:** `/health`
- Environment: `RAILRADAR_API_KEY`, `ALLOWED_ORIGIN=https://ayush12345king.github.io` (and Node 20+; set `NODE_VERSION=22` if needed).
- **Manual Deploy → Deploy latest commit.**

New service: Render → New → Web Service → connect the GitHub repo → Runtime Node → the same commands (or use the included `render.yaml` Blueprint).

Check: open `https://<your-service>.onrender.com/health` → `{"ok":true,"version":"10.2.0","railradarConfigured":true}`. If `railradarConfigured` is `false`, the key is missing.

**Free-instance spin-down:** a sleeping Render instance takes up to ~1 minute to wake. The app calls `/health` on load, shows "Waking the server…" while waiting and uses 75–90 s timeouts, so the first request succeeds after wake-up.

## 5. API configuration guide

Backend REST endpoints (all `GET`, JSON, `Cache-Control: no-store`):

| Endpoint | Purpose | RailRadar endpoint(s) used (verified in railradar.in/docs) |
|---|---|---|
| `/health` | Health check | — |
| `/api/config` | Feature flags (no secrets) | — |
| `/api/stations?q=` | Station autocomplete (name / code / city) | `GET /v1/lookup/search/stations` |
| `/api/trains?q=` | Train search | `GET /v1/lookup/search/trains` |
| `/api/schedule?train=` | Train details, route, halts, distances | `GET /v1/trains/{number}?haltsOnly=false` |
| `/api/between?from=&to=&date=` | Find trains (timetable) | `GET /v1/trains/between/{from}/{to}?date=` |
| `/api/trip?from=&to=&date=` | Trip planner (direct + 1 change) | `/trains/between` + `POST /v1/journeys/plan` |
| `/api/status?train=&date=` | Live train status | `GET /v1/trains/{number}/live?date=&includeCoordinates=true` |
| `/api/location`, `/api/geometry?train=` | Map data / route line | `/live`, `GET /v1/trains/{number}/route?format=geojson&stops=true` |
| `/api/station?station=` | Live Station arrivals/departures, next 4 h | `GET /v1/stations/{code}/live?hours=4&includeIntermediate=true` |
| `/api/station/nonstop?station=&offset=` | Non-stop trains near the station | station board + each candidate's `/trains/{n}/live` |
| `/api/nearby?train=&date=&radius=50\|100` | Trains behind | `GET /v1/legacy/trains/live-map` + candidates' `/live` |
| `/api/running-between?from=&to=` | Trains running between two stations now | `/trains/between` (both directions) + `/legacy/trains/live-map` + `/live` |
| `/api/coaches?train=&station=` | Coach order + berth blueprints | `GET /v1/trains/{n}/coaches/{station}` (+ `/coaches`) |
| `/api/pnr?pnr=` | PNR status (not cached, names stripped) | `GET /v1/pnr/{pnr}` |

Errors are JSON: `{ "error": "message", "code": "VALIDATION|NOT_FOUND|RATE_LIMIT|NOT_CONFIGURED|AUTH_FAILED|TIMEOUT|…" }` with HTTP 400/404/429/503/504/502. 429 responses include `Retry-After`.

Protection: 12 s upstream timeout, per-resource caching (live 45 s, live-map 60 s, timetable 15 min, lookups 6 h, PNR never), identical in-flight requests coalesced, `RAILRADAR_RPM` throttle and a cooldown after an upstream 429.

### How Non-Stop detection works
1. The station's 4-hour board (with `includeIntermediate=true`) lists trains with `stop.isHalt === false` → *candidates only*.
2. Each candidate's **own live run** is fetched (pages of 6). The train is shown only if: the run is live and `running`; the report is ≤ 10 min old; not diverted / no exceptions; the station is confirmed `isHalt: false` on that run; and its reported route position is within 40 km **before** or 10 km **after** the station (route distance, not straight line).
3. It is labelled *Approaching*, *Passing now* (±1 km) or *Just passed*, with distance, next station, speed (if reported), direction and last update. Map marker = reported GPS if supplied, otherwise an **ESTIMATED** point interpolated between the two real station coordinates, otherwise the last reported station.
A scheduled passing time alone is never treated as proof that a train is near.

## 6. Run & test locally

```bash
npm install
npm test                 # 63 automated tests (backend routes, core logic, frontend checks)
npm run check            # syntax check of every JS file
RAILRADAR_API_KEY=... ALLOWED_ORIGIN=http://localhost:8080 npm start   # http://localhost:8080
node tests/dev-fixture-server.mjs   # UI preview with SYNTHETIC test data (never deploy)
```

## 7. Known API limitations

- **Not yet verified against the live RailRadar API.** Development had no API key; every feature was tested against fixtures shaped exactly like the documented responses. After deploying, check each feature once with your key (see `TESTING_REPORT.md`, "Live checks to do").
- **Request budget:** the free RailRadar plan is 100 requests/month. Non-Stop (1 board + up to 6 live calls per page), Trains Behind and Running-Between each make several calls. Use a paid plan for regular use, and set `RAILRADAR_RPM` to your plan's limit. For a test group, set `RAILRADAR_DAILY_LIMIT` (monthly quota ÷ 30) so one busy day cannot use up the month. See `TESTERS.md` for the guide to send testers.
- `GET /stations/{code}/live`: the documented `live` object has only `type`, `startDate`, `expectedArrivalTime`, `expectedDepartureTime`, `delayMinutes`. Platform comes from the timetable `stop.platform`; "last updated" on the board is the time we fetched it.
- `GET /trains/between?live=true` has an undocumented `live` object, so it is not used. Live status is fetched per train.
- `POST /journeys/plan` documents the itinerary fields only through an example. Connections are parsed defensively. If the call fails, the Trip Planner still shows direct trains.
- **Coach position:** RailRadar gives coach order (`formation`, `rake`) and a `reversal` flag. It has **no engine-direction or platform-side field**, so the app only says whether the engine is listed first or last. The composition is timetable data, not a guarantee for that day.
- Speed and bearing appear only when the provider reports them. Otherwise the direction shown is the bearing toward the next station.
- Estimated map positions are straight-line interpolation between two station coordinates, labelled as estimates.
- PNR data from RailRadar is aggregated from third-party sources and is not authoritative. The app always links to the official Indian Railways PNR page and never stores PNRs.
- Map tiles come from the OpenStreetMap public tile server, under its fair-use policy. For heavy traffic, switch `TILE` in `map.js` to a commercial tile provider.

## 8. Version & changelog

See `CHANGELOG.md`. Current: **10.2.0** (backend health reports `10.2.0`).

*Not an official Indian Railways app. Data: RailRadar. Map data © OpenStreetMap contributors. Leaflet © its authors (BSD-2). Noto Sans Devanagari (OFL).*
