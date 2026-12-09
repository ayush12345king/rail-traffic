import { Router } from 'express';
import { pnrService, isPnr, OFFICIAL_PNR_URL } from '../services/pnr-service.js';
import { handle, BadRequest } from './validate.js';

export const pnr = Router();
pnr.get('/pnr', handle(req => {
  const v = String(req.query.pnr ?? '').trim();
  if (!isPnr(v)) throw new BadRequest('Enter a valid 10-digit PNR number.');
  return pnrService.status(v);
}));
pnr.get('/pnr/official', (req, res) => res.json({ url: OFFICIAL_PNR_URL }));
