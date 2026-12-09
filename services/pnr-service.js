// PNR status via RailRadar GET /v1/pnr/{pnr}. Never cached, never logged.
// RailRadar states this data is aggregated from third-party sources and should be
// confirmed on official Indian Railways / IRCTC channels.
import { request, ProviderError } from './railway-api.js';

export const OFFICIAL_PNR_URL = 'https://www.indianrail.gov.in/enquiry/PNR/PnrEnquiry.html?locale=en';
export const isPnr = v => typeof v === 'string' && /^\d{10}$/.test(v);

const stn = s => (s && (s.code || s.name) ? { code: s.code || null, name: s.name || s.code || null } : null);

export function normalizePnr(d) {
  if (!d || typeof d !== 'object') throw new ProviderError('PNR response unavailable', 502, 'BAD_UPSTREAM');
  const t = d.train || {}, j = d.journey || {}, c = d.charting || {};
  return {
    train: { number: t.number ? String(t.number) : null, name: t.name || null, source: stn(t.source), destination: stn(t.destination), boardingPoint: stn(t.boardingPoint), reservationUpto: stn(t.reservationUpto) },
    journey: { date: j.date || null, class: j.class || null, quota: j.quota || null },
    charting: { isPrepared: c.isPrepared === true, status: c.status || null },
    // Only status fields are passed through — no names or other personal data.
    passengers: (Array.isArray(d.passengers) ? d.passengers : []).map((p, i) => ({
      number: Number.isInteger(p.passengerNumber) ? p.passengerNumber : i + 1,
      bookingStatus: p.bookingStatus || null, currentStatus: p.currentStatus || null,
      coach: p.coach || null, berth: p.berthNumber ?? null, berthCode: p.berthCode || null,
      confirmed: p.isConfirmed === true, rac: p.isRAC === true, waitlisted: p.isWaitlisted === true, cancelled: p.isCancelled === true,
    })),
  };
}

export const pnrService = {
  async status(pnr) {
    if (!isPnr(pnr)) throw new ProviderError('Enter a valid 10-digit PNR.', 400, 'VALIDATION');
    const p = await request('/pnr/' + pnr, { noCache: true });
    return { mode: 'live', source: 'RailRadar (third-party aggregated; confirm on official site)', updatedAt: null, receivedAt: new Date().toISOString(), officialUrl: OFFICIAL_PNR_URL, data: normalizePnr(p.data) };
  },
};
