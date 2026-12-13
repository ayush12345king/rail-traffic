# Changelog

## 11.0.2 — 2026-12-13
- Fix: phones kept showing the old train pictures. Image files renamed (*-v2.jpg) so no cached copy can be reused, and the service worker now revalidates every file with the server (cache: no-cache / reload) instead of trusting the browser cache. Cache rail-traffic-v112.

## 11.0.1 — 2026-12-13
- Train pictures replaced with the owner's four high-resolution photos (home banner, Train Details banner, Live Tracking footer, Trip Planner banner, train-list thumbnails). Service worker cache rail-traffic-v111.

## 11.0.0 — 2026-12-13
Every screen rebuilt to match the owner's 8-screen mockup (Home, Trains Between Stations, Train Details, Live Train Tracking, Station Search, PNR Status, Trip Planner, More). Same RailRadar data, no new API calls.
- New header (back arrow, centred title) and bottom nav (Home, Search, Live, Station, More). Language moved to Settings.
- Home: hero image, From/To card with round swap, train number field, boarding date, Find Trains, 4 + 3 tiles.
- Trains Between: route bar, date bar with Change Date, train cards with thumbnail, times, duration and running days.
- Train Details: hero image, status pill, duration / distance / days, Route & Schedule timeline, Live Running Status button. Map, Coach and Trains Behind kept as links.
- Live Tracking: train card, current location with last-updated time, 3-station track, Next Station and ETA, View Complete Route. Estimated or stale positions are still labelled.
- Station Search as a live list; PNR result card; Trip Planner; More tiles (About Indian Railways, Helpline 139, Settings, Share, Rate Us, Feedback).
- Images are cut from the owner's mockup. Manrope and JetBrains Mono fonts removed (system font, Noto Devanagari for Hindi).
- Service worker cache rail-traffic-v110.

## 10.2.0 — 2026-12-10
Home screen rebuilt to match the owner's mockup; same data, no new API calls.
- Navy glass look: translucent cards over a navy-to-indigo backdrop, glowing active tile, glass header and bottom nav with a lit active tab.
- Header: menu button, round logo badge, "Rail Traffic India / Indian Rail Live".
- Journey card: From / To fields with pins and city tags, swap button, boarding date with Today / Tomorrow / calendar chips, big FIND TRAINS button.
- Six illustrated tiles: Live Train Status, Live Station Board, PNR Status, Train Schedule (opens the train's Route tab), Coach / Berth, Trip Planner. Station Search and Trains Between stay in More.
- "Live Tracked Trains" shows the last live status you opened on this device, with its update time. It is never invented and makes no extra API call.
- Recent searches as chips. The train-number search bar moved off the home screen; it is still on the Search and Live tabs.
- Service worker cache rail-traffic-v102.

## 10.1.0 — 2026-12-10
Visual redesign only (no API or data changes).
- New look designed in Figma: flat navy surfaces, royal blue header, green actions, amber for expected times.
- Manrope text font and JetBrains Mono chips for train and station codes (both self-hosted, OFL licensed). Hindi keeps Noto Devanagari.
- Home screen: one journey card (From / swap / To / date), train search bar, simple tool list, recent searches list.
- Line icons, underline tabs, outline filters, quieter cards and status pills.
- Service worker cache bumped to rail-traffic-v101 (includes the new fonts).
- New optional `RAILRADAR_DAILY_LIMIT` daily budget for test groups; `/health` now reports today's upstream call count. Added `TESTERS.md`.

## 10.0.0 — 2026-12-10
**Architecture**
- Backend moved from a single `node:http` handler to **Express 5** with separate routers (`routes/stations.js`, `trains.js`, `live.js`, `pnr.js`) and services (`services/railway-api.js`, `station-service.js`, `train-service.js`, `live-tracking.js`, `pnr-service.js`). *Consequence:* Render now needs `npm install` as its build command.
- RailRadar stays the only data source, with the same `RAILRADAR_API_KEY` and `ALLOWED_ORIGIN` configuration. The v9.8 accuracy logic (`accuracy`, `nearby`, `normalize`, `railradar`, `station-window`) is kept unchanged under `services/`, and its 34 original tests still pass.
- Removed the unused `railkit.mjs` and `railkit-data.mjs` (never imported; RailKit is not allowed) and the unused `demo.js`.
- Frontend rewritten as one SPA (`app.js`) with hash routes. Static assets moved to `assets/` and `vendor/`.

**New features**
- Premium navy / royal-blue home screen with a centred "Rail Traffic" title, From → To with swap, Train Search, Boarding Date and a large green Find Trains button. Feature grid: Live Train, Live Station, Station Search, PNR, Coach/Berth, Train Between Stations, Trip Planner. Bottom navigation: Home, Search, Live, Station, More.
- Station autocomplete by name, code or city, with keyboard navigation, recent stations and de-duplication.
- Find Trains results show times, duration, distance and halts, plus running days. The journey start date is derived from the boarding day.
- Train details: full route with arrival/departure, halt minutes, day, distance, segment km and platform.
- Live Train Status: current / last reported location, previous / next station, next halt with expected times, delay, speed, travelled / remaining distance, a progress bar and a timeline (passed / current / next halt / upcoming). Actual and estimated times are marked separately. Auto refresh every 60 s, plus a manual refresh.
- **Live Train Map** (Leaflet + OSM): route line, station markers, a train marker with a direction arrow, and labelled positions (reported / ESTIMATED / last station).
- **Live Station** tabs: *Arrivals / Departures* (filters Arriving, Departing, Delayed, On time) and **Non-Stop Trains**, which shows only trains confirmed by their own live position, with a map.
- **Train Between Stations (running now)**, in both directions, verified per train.
- **Trip Planner**: direct trains plus one-change itineraries from `POST /journeys/plan`.
- **PNR Status** via RailRadar `/pnr/{pnr}`. It is never cached, passenger names are stripped, and an official-site button is included.
- Trains Behind: default radius changed to 50 km (100 km is still available).
- Search history keeps 15 entries, de-duplicated, with Clear. Recent stations are remembered.
- A "Waking the server…" banner covers Render spin-down. A banner also appears when the API key is missing.
- Theme and language settings, a server address setting and links to the official sites.

**Quality**
- 63 automated tests. `npm run check` syntax-checks every JS file.

## 9.8.0 and earlier
See the previous repository history (home redesign, Live Station v9.8, behind-train accuracy rules).
