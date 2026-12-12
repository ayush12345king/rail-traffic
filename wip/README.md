# WIP: exact-mockup redesign (v11) — paused 2026-12-12

Not ready to use. This branch is half-done; `main` (v10.2.0) is the working app.

Done here:
- `style.css` rewritten for the new mockup (all screens' classes)
- `index.html` new header (back / title / settings) and new bottom-nav icons
- `assets/images/ui/*` picture bands cut from the owner's mockup (home hero, train hero, live footer, trip footer, 4 train thumbnails)
- `wip/v11_core.js`: new icons, route()/setHeader(), new Home page — not yet spliced into app.js

Left to do:
1. Splice wip/v11_core.js into app.js (replace from `const pages = {};` to the TRAIN SEARCH marker) and remove the old `#menu-btn` / `#lang-btn` references
2. Trains Between (routebar, datebar + Change Date, thumbnail cards with day letters)
3. Train Details (hero, summary, Duration/Distance/Days, Route & Schedule, Live Running Status button) as the default train view
4. Live Train Tracking (train card, current location with 3-point line, Next Station / ETA, View Complete Route, Map/Coach/Behind links, footer picture)
5. Station Search list, PNR Status card, Trip Planner, More grid + Settings / About / Helpline (139, source PIB PRID=1703201) pages
6. New i18n keys (en + hi), service-worker cache v110 + new images, version 11.0.0, tests, side-by-side screenshots, merge to main
