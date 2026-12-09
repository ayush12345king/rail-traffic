# Testing Report — Rail Traffic India v10.0.0

Date: 2026-12-10 · Node v22.23 · Express 5.x

## Summary

| Check | Result |
|---|---|
| Automated tests (`npm test`) | **63 total · 63 passed · 0 failed** |
| Syntax check of every JS file (`npm run check`) | **38/38 passed** |
| Browser check (headless Chrome, 390×844 mobile + 1280×900 desktop, 17 screens, English + Hindi) | **0 JavaScript errors**. All pages render and navigation works. |
| Tested against the **live RailRadar API** | **No.** No API key was available during development. |

### What "tested" means here
- Backend routes ran on the real Express app, with RailRadar's network calls replaced by **synthetic fixtures** (`tests/fixtures.js`: stations FXA–FXJ, trains 90001–90006). The fixtures follow the response fields documented at railradar.in/docs, but they are not real API responses.
- So the logic, validation, error handling, CORS, caching and UI are tested. **Whether RailRadar's real responses match its documentation is not yet verified.** Each feature counts as working only after the live checks below pass with your key.
- In the sandbox, map tiles from tile.openstreetmap.org were blocked by the network. Markers, the route line and the labels rendered; the tile background did not. On a normal network the tiles load.

## Feature checklist

| Feature | Fixture/unit tested | Browser checked | Live API verified |
|---|---|---|---|
| App starts, frontend loads, `/health` | ✅ | ✅ | ⏳ after deploy |
| CORS (GitHub Pages allowed, others 403, preflight 204) | ✅ | — | ⏳ |
| API key server-only, never in responses or frontend | ✅ | — | — |
| Station search (name / code / city, de-dupe, keyboard) | ✅ | ✅ | ⏳ |
| Train search | ✅ | ✅ | ⏳ |
| Find Trains between stations (date) | ✅ | ✅ | ⏳ |
| Train details (halts, distances, running days) | ✅ | ✅ | ⏳ |
| Live train status + timeline + auto refresh | ✅ | ✅ | ⏳ |
| Train click opens correct live status | ✅ (links carry train + journey date) | ✅ | ⏳ |
| Live map (route, markers, ESTIMATED label) | ✅ | ✅ (no tiles in sandbox) | ⏳ |
| Live Station arrivals/departures + filters | ✅ | ✅ | ⏳ |
| Non-Stop logic (evidence rules) | ✅ 9 cases | ✅ | ⏳ |
| Trains behind (50/100 km) | ✅ | ✅ | ⏳ |
| Trains running between stations | ✅ | ✅ | ⏳ |
| Trip planner | ✅ | ✅ | ⏳ (`journeys/plan` shape is only partly documented) |
| Coach position + berth layout | ✅ | ✅ | ⏳ |
| PNR (validation, no cache, names stripped, official link) | ✅ | ✅ | ⏳ |
| Search history (15 entries, de-dupe, clear) | — | ✅ | — |
| Mobile layout (no overlap, bottom nav) | — | ✅ | — |
| Rate limit / timeout / missing-key handling | ✅ | — | — |

## Live checks to do after deploying (with your key)
Each line costs one or a few RailRadar requests. The free plan allows 100 per month.
1. `https://<render>/health` → `railradarConfigured: true`
2. Home → From `ULD` → To `ETW` → Find Trains. Trains are listed.
3. Open a train → Live Status shows the current station and delay. Open the Map tab.
4. Station → `CNB` → Arrivals / Departures lists trains. The Non-Stop tab loads (it may correctly be empty).
5. PNR → a valid PNR shows the status. Compare it with the official site.
If any of these fail, the error message and `code` in the response say why (for example `AUTH_FAILED`, `RATE_LIMIT` or `NOT_PERMITTED`).

## Individual test results
- PASS  health and config work and never expose the key
- PASS  CORS: GitHub Pages origin allowed, preflight ok, other origins blocked
- PASS  station search by name, code and city, deduplicated
- PASS  train search and train details (halt, segment distance, run days)
- PASS  trains between stations for a date, sorted, with duration
- PASS  live train status: position, progress, next halt, estimated label
- PASS  live station: next four hours, halting trains only, scheduled/expected basis
- PASS  non-stop trains: only live-verified proximity is shown
- PASS  trains behind: same route & direction, within radius
- PASS  trains running between stations, both directions, verified
- PASS  trip planner: direct trains plus one-change itineraries
- PASS  coach position: order, engine end, blueprint
- PASS  PNR: validation, no caching, no personal names
- PASS  static frontend served; backend source and secrets are not
- PASS  upstream 429 surfaces as RATE_LIMIT with Retry-After; missing key is 503
- PASS  time helpers parse timetable values and never invent missing ones
- PASS  route progress uses reported distance only
- PASS  estimated position is interpolated only with both station coordinates and is labelled
- PASS  bearing is computed between real points only
- PASS  non-stop evidence: requires confirmed non-stop, fresh report and route proximity
- PASS  running-between verification respects direction and segment
- PASS  station board item keeps scheduled vs expected basis explicit
- PASS  PNR normalisation passes status only and validates format
- PASS  provider client: bearer key, caching, coalescing, PNR never cached, 429 cooldown, timeout mapping
- PASS  every translation key used in app.js exists in English and Hindi
- PASS  index.html, manifest and service worker reference files that exist
- PASS  frontend contains no API keys and no direct RailRadar calls
- PASS  no demo / random / fallback train data in shipped code
- PASS  every bottom-nav and feature link points to a page the router implements
- PASS  station requires fresh actual proximity, not board membership or same route
- PASS  nonstop requires explicit route pass-through and proximity
- PASS  candidate verification uses bounded pages (the UI caps combined results at ten)
- PASS  blueprints use only supplied seats, flag incomplete data, reject duplicates
- PASS  50km boundary is strict, and partial quota failures retain retry cursor
- PASS  100 KM includes verified trains outside 50 KM, excludes farther trains and validates radius
- PASS  future actual fields are estimates; station delays are used without inventing times
- PASS  arrived status does not mark departure as observed
- PASS  missing and skipped times have no predictions
- PASS  complete formation preserves coaches omitted from detailed sample list
- PASS  live station object and rake schema works and rejects a different station
- PASS  ahead and behind use disjoint segment intervals, not foreign origin distances
- PASS  same/adjacent overlapping segments never assert train order
- PASS  reject stale, future and temporally mismatched snapshots
- PASS  opposite direction and diverging route rejected
- PASS  ambiguous loops, diversion, predicted location and completed runs rejected
- PASS  candidate discovery deduplicates and excludes self and reverse
- PASS  different journey dates allowed only when snapshots are fresh
- PASS  map alone never becomes a live neighbour; failures remain partial
- PASS  stale base prevents further provider requests
- PASS  HTTP endpoints keep normal status working and protect cross-origin access
- PASS  an explicit caller page size selects nearest candidates; ahead cannot consume slots
- PASS  next halt skips passing stations and preserves overnight dates and estimates
- PASS  normalize real schema without inventing neighbours
- PASS  reject non-live, wrong train and wrong journey
- PASS  correct endpoint, date and private bearer header
- PASS  quota failure surfaces honestly
- PASS  unknown halting status is not silently classified as non-stop
- PASS  actual arrivals require an observed arrival/departure state
- PASS  departed station is not promoted to exact current train coordinates
- PASS  station includes future halt and non-stop within four hours without claiming proximity
- PASS  station window rejects stale, passed, diverted and unrelated routes
- PASS  scheduled fallback is labelled and currently passing train is retained
- PASS  satellite source is optional, validates indices, and keeps credentials server-side
