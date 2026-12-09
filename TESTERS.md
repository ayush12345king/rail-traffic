# Rail Traffic – Indian Rail Live · Tester guide (v10.1.0)

Thank you for testing! This is a test version, so some things may be slow or break. That is what we want to find.

## 1. Open and install the app

**Link:** https://ayush12345king.github.io/rail-traffic/

- **Android (Chrome):** open the link, tap **⋮ → Install app** (or **Add to Home screen**).
- **iPhone (Safari):** open the link, tap **Share → Add to Home Screen**.
- **Computer:** any modern browser works. Chrome or Edge can also install it from the address bar.

**The first search can take up to 1 minute.** The test server sleeps when nobody uses it. If you see "Waking the server…", wait for it to finish. After that, searches are fast.

Tap **अ/A** at the top to switch between Hindi and English.

## 2. What to try

Please try a few of these with real trains and stations you know:

1. **Live train:** type a train number (for example one you travel on), open **Live Status**, then the **Route** and **Map** tabs.
2. **Find trains:** pick From and To stations and a date on the home screen, then tap **Find Trains**.
3. **Live station:** open a station. Check **Arrivals / Departures** and **Non-Stop Trains**.
4. **Coach / Berth:** look up the coach order of a train at a station.
5. **PNR status:** check one of your own PNRs if you have one. Passenger names are never stored or shown.
6. **Trains behind** and **Trains between stations**, from the train screen and the home tools.
7. Switch to **Hindi** and back. Try it on your phone and, if possible, on a computer.

## 3. How to report a problem

Send these to the person who shared this link:

- A **screenshot** of the problem
- The **train number or station** and the **date** you searched
- **What you expected** and **what happened**
- Your phone or computer, and its browser (for example "Redmi Note 12, Chrome")

Also tell us what felt confusing or slow, even if nothing broke.

## 4. Known limits in this test

- **Limited live data:** the test server can only fetch a limited amount of live data per day. If you see "Today's live data limit for this test server is used up", please try again tomorrow. Results already loaded still show.
- **"ESTIMATED position"** means the train's position is calculated between two stations from its reported distance. It is not exact GPS.
- All data comes from RailRadar. If RailRadar has no data for a train or date, the app says so. It never makes data up.
