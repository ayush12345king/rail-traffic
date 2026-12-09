// Small, pure helpers for timetable arithmetic. No values are invented:
// every function returns null when its inputs are missing or malformed.

/** "HH:MM" -> minutes since midnight, or null. */
export function hhmm(v) {
  if (typeof v !== 'string') return null;
  const m = v.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

/** Halt minutes between arrival and departure (day numbers optional, handles midnight wrap). */
export function haltMinutes(arrival, departure, arrivalDay = null, departureDay = null) {
  const a = hhmm(arrival), d = hhmm(departure);
  if (a === null || d === null) return null;
  if (Number.isInteger(arrivalDay) && Number.isInteger(departureDay)) {
    const diff = (departureDay - arrivalDay) * 1440 + d - a;
    return diff >= 0 && diff < 1440 ? diff : null;
  }
  const diff = d - a;
  return diff >= 0 ? diff : diff + 1440;
}

/** Provider duration (minutes number, "HH:MM" or "XhYm") -> minutes, or null. */
export function durationMinutes(v) {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return Math.round(v);
  if (typeof v !== 'string') return null;
  let m = v.trim().match(/^(\d{1,3}):(\d{2})$/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  m = v.trim().match(/^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?$/i);
  if (m && (m[1] || m[2])) return Number(m[1] || 0) * 60 + Number(m[2] || 0);
  return null;
}

/** Journey minutes from departure (day d1) to arrival (day d2). */
export function journeyMinutes(departure, depDay, arrival, arrDay) {
  const d = hhmm(departure), a = hhmm(arrival);
  if (d === null || a === null || !Number.isInteger(depDay) || !Number.isInteger(arrDay)) return null;
  const diff = (arrDay - depDay) * 1440 + a - d;
  return diff >= 0 ? diff : null;
}

/** Today's date in India (YYYY-MM-DD). */
export function todayIST(now = Date.now()) {
  return new Date(now + 330 * 60_000).toISOString().slice(0, 10);
}

export const validDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
