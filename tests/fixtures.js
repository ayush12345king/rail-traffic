// TEST FIXTURES ONLY — synthetic data shaped like documented RailRadar responses.
// Station codes (FXA…FXJ), trains (90001…) and coordinates are invented for tests and are
// never imported by the application at runtime.
export const NOW = Date.parse('2026-12-09T12:00:00+05:30');
const iso = (minFromNow, now = NOW) => new Date(now + minFromNow * 60000).toISOString();

export const STATIONS = 'ABCDEFGHIJ'.split('').map((c, i) => ({
  code: 'FX' + c, name: 'Fixture ' + c + (i % 3 === 0 ? ' Junction' : ''), city: 'Fixture City ' + c,
  lat: Math.round((25 + i * 0.2) * 1e4) / 1e4, lng: Math.round((78 + i * 0.25) * 1e4) / 1e4, distance: i * 15,
}));

/** A live run positioned `km` along the FXA→FXJ route. */
export function liveRun(number, km, { now = NOW, delay = 12, speed = 90, isHaltAt = {}, startDate = '2026-12-09', reverse = false, ageMin = 1 } = {}) {
  const route = (reverse ? [...STATIONS].reverse().map((s, i) => ({ ...s, distance: i * 15 })) : STATIONS).map((s, i) => ({
    sequence: i + 1, stationCode: s.code, stationName: s.name, lat: s.lat, lng: s.lng, distance: s.distance,
    isHalt: isHaltAt[s.code] ?? true,
    scheduledArrival: iso(-120 + i * 40, now), scheduledDeparture: iso(-118 + i * 40, now),
    delayArrival: delay, delayDeparture: delay, platform: String(1 + (i % 3)),
    status: s.distance + 0.01 < km ? 'departed' : 'upcoming',
  }));
  const idx = Math.max(0, route.findLastIndex(s => s.distance <= km));
  const at = route[idx];
  const departed = km > at.distance;
  route[idx].status = departed ? 'departed' : 'arrived';
  return {
    trainNumber: number, trainName: 'Fixture Express ' + number, startDate, isLive: true, status: 'running',
    lastUpdatedAt: iso(-ageMin, now), delayMinutes: delay,
    train: { number, name: 'Fixture Express ' + number, type: 'Superfast', runDays: ['mon', 'wed', 'fri'], distance: 135, source: { code: route[0].stationCode, name: route[0].stationName }, destination: { code: route[9].stationCode, name: route[9].stationName } },
    currentLocation: { stationCode: at.stationCode, stationName: at.stationName, status: departed ? 'departed' : 'arrived', distanceFromOriginKm: km, distanceFromLastStationKm: departed ? km - at.distance : 0, speedKmh: speed },
    previousHalt: { stationCode: route[Math.max(0, idx - 1)].stationCode, stationName: route[Math.max(0, idx - 1)].stationName },
    nextHalt: { stationCode: route[Math.min(9, idx + 1)].stationCode, stationName: route[Math.min(9, idx + 1)].stationName, distance: route[Math.min(9, idx + 1)].distance },
    route, exceptions: [],
  };
}

export function fixtureResponder({ now = NOW } = {}) {
  const runs = {
    90001: liveRun('90001', 70, { now }),                                    // main train, between FXE (60) and FXF (75)
    90002: liveRun('90002', 62, { now, isHaltAt: { FXF: false } }),         // non-stop at FXF, 13 km before it
    90003: liveRun('90003', 40, { now, delay: 3 }),                          // 15–45 km behind 90001
    90004: liveRun('90004', 130, { now, isHaltAt: { FXF: false } }),        // non-stop at FXF but 55 km past → excluded
    90005: liveRun('90005', 50, { now, reverse: true }),                     // running FXJ→FXA
  };
  return (url, opts = {}) => {
    const u = new URL(url);
    const p = u.pathname.replace(/^\/v1/, '');
    let data;
    const q = (u.searchParams.get('q') || '').toLowerCase();
    if (p === '/lookup/search/stations') data = STATIONS.filter(s => s.code.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || s.city.toLowerCase().includes(q)).map(({ distance, ...s }) => s);
    else if (p === '/lookup/search/trains') data = Object.values(runs).filter(r => r.trainNumber.includes(q) || r.trainName.toLowerCase().includes(q)).map(r => ({ number: r.trainNumber, name: r.trainName, source: r.route[0].stationCode, sourceName: r.route[0].stationName, dest: r.route[9].stationCode, destName: r.route[9].stationName, type: 'Superfast', runDays: r.train.runDays }));
    else if (/^\/trains\/\d{5}\/live$/.test(p)) { const n = p.split('/')[2]; data = runs[n]; if (!data) return new Response('{}', { status: 404 }); }
    else if (/^\/trains\/\d{5}$/.test(p)) {
      const n = p.split('/')[2]; const r = runs[n]; if (!r) return new Response('{}', { status: 404 });
      data = { train: { ...r.train, duration: '7:30', totalHalts: 5 }, route: r.route.map((s, i) => ({ sequence: i + 1, station: { code: s.stationCode, name: s.stationName, lat: s.lat, lng: s.lng }, isHalt: s.isHalt, arrival: i ? `${String(6 + i).padStart(2, '0')}:00` : undefined, departure: i < 9 ? `${String(6 + i).padStart(2, '0')}:0${s.isHalt ? 5 : 0}` : undefined, arrivalDay: 1, departureDay: 1, distance: s.distance, platform: s.platform })) };
    }
    else if (/^\/trains\/\d{5}\/route$/.test(p)) { const n = p.split('/')[2]; data = { trainNumber: n, format: 'geojson', stops: STATIONS.map((s, i) => ({ sequence: i + 1, code: s.code, name: s.name, lat: s.lat, lng: s.lng })), geojson: { type: 'Feature', properties: { trainNumber: n }, geometry: { type: 'LineString', coordinates: STATIONS.map(s => [s.lng, s.lat]) } } }; }
    else if (/^\/trains\/between\/\w+\/\w+$/.test(p)) {
      const [, , , a, b] = p.split('/');
      const ia = STATIONS.findIndex(s => s.code === a), ib = STATIONS.findIndex(s => s.code === b);
      const list = Object.values(runs).filter(r => { const ra = r.route.findIndex(s => s.stationCode === a), rb = r.route.findIndex(s => s.stationCode === b); return ra >= 0 && rb > ra; });
      data = { from: { code: a, name: STATIONS[ia]?.name }, to: { code: b, name: STATIONS[ib]?.name }, count: list.length, trains: list.map(r => ({ train: { number: r.trainNumber, name: r.trainName, type: 'superfast', runDays: r.train.runDays }, from: { code: a, name: STATIONS[ia]?.name, departure: '08:05', day: 1 }, to: { code: b, name: STATIONS[ib]?.name, arrival: '12:00', day: 1 }, distance: Math.abs(ib - ia) * 15, duration: 235, totalHaltsBetween: 2 })) };
    }
    else if (p === '/legacy/trains/live-map') data = Object.values(runs).map(r => { const i = r.route.findIndex(s => s.stationCode === r.currentLocation.stationCode); return { train_number: r.trainNumber, train_name: r.trainName, type: 'SF', current_station: r.route[i].stationCode, next_station: r.route[i + 1]?.stationCode, curr_distance: r.route[i].distance, next_distance: r.route[i + 1]?.distance }; });
    else if (/^\/stations\/\w+\/live$/.test(p)) {
      const code = p.split('/')[2]; const st = STATIONS.find(s => s.code === code);
      if (!st) return new Response('{}', { status: 404 });
      data = { station: { code, name: st.name, city: st.city, lat: st.lat, lng: st.lng }, window: { from: '12:00', to: '16:00' }, count: 4, trains: [
        { train: { number: '90001', name: runs[90001].trainName, source: { code: 'FXA', name: 'Fixture A Junction' }, destination: { code: 'FXJ', name: 'Fixture J' } }, stop: { arrival: '12:40', departure: '12:45', isHalt: true, platform: '2', day: 1 }, live: { type: 'upcoming', startDate: '2026-12-09', expectedArrivalTime: iso(52, now), expectedDepartureTime: iso(57, now), delayMinutes: 12 } },
        { train: { number: '90002', name: runs[90002].trainName }, stop: { arrival: '12:10', departure: '12:10', isHalt: false }, live: { type: 'upcoming', startDate: '2026-12-09', expectedArrivalTime: iso(12, now), delayMinutes: 2 } },
        { train: { number: '90004', name: runs[90004].trainName }, stop: { arrival: '11:00', departure: '11:00', isHalt: false }, live: { type: 'upcoming', startDate: '2026-12-09', delayMinutes: 0 } },
        { train: { number: '90006', name: 'Fixture Passenger 90006' }, stop: { arrival: '13:30', departure: '13:35', isHalt: true, platform: '1' }, live: { type: 'scheduled' } },
      ] };
    }
    else if (/^\/trains\/\d{5}\/coaches\/\w+$/.test(p)) {
      const [, , n, , st] = p.split('/');
      data = { trainNumber: n, trainName: 'Fixture', station: { code: st, name: 'Fixture ' + st, platform: '2' }, reversal: false, totalCoaches: 6, formation: 'ENG-SLR-GEN-S1-B1-A1',
        rake: [{ position: 1, code: 'ENG' }, { position: 2, code: 'SLR', classType: 'SLR' }, { position: 3, code: 'GEN', classType: 'GEN' }, { position: 4, code: 'S1', classType: 'SL', totalBerths: 8 }, { position: 5, code: 'B1', classType: '3A' }, { position: 6, code: 'A1', classType: '2A' }],
        blueprints: { SL: { classCode: 'SL', totalBerths: 8, cabins: [{ cabinNumber: 1, main: [1, 2, 3, 4, 5, 6].map(n => ({ number: n, type: ['LB', 'MB', 'UB'][(n - 1) % 3] })), side: [{ number: 7, type: 'SL' }, { number: 8, type: 'SU' }] }] } } };
    }
    else if (/^\/pnr\/\d{10}$/.test(p)) data = { pnrNumber: p.split('/')[2], train: { number: '90001', name: 'Fixture Express 90001', boardingPoint: { code: 'FXA', name: 'Fixture A Junction' }, reservationUpto: { code: 'FXJ', name: 'Fixture J' } }, journey: { date: '2026-12-09', class: 'SL', quota: 'GN' }, charting: { isPrepared: false }, passengers: [{ passengerNumber: 1, bookingStatus: 'WL 5', currentStatus: 'CNF', coach: 'S1', berthNumber: 3, berthCode: 'UB', isConfirmed: true, name: 'SHOULD NOT LEAK' }] };
    else if (p === '/journeys/plan' && opts.method === 'POST') data = { segments: [{ from: 'FXA', to: 'FXJ', plan: { itineraries: [{ legs: [{ train: { number: '90001', name: 'Fixture Express 90001' }, from: { code: 'FXA', name: 'Fixture A Junction' }, to: { code: 'FXE', name: 'Fixture E' } }, { train: { number: '90003', name: 'Fixture Express 90003' }, from: { code: 'FXE', name: 'Fixture E' }, to: { code: 'FXJ', name: 'Fixture J' } }], transfers: [{ station: 'FXE', waitMinutes: 45 }], totalDurationMinutes: 480, totalDistanceKm: 135 }] } }], count: 1 };
    else return new Response(JSON.stringify({ success: false, error: { code: 'NOT_FOUND', message: 'fixture: ' + p } }), { status: 404 });
    return new Response(JSON.stringify({ success: true, data, meta: { source: 'fixture' } }), { headers: { 'content-type': 'application/json' } });
  };
}
