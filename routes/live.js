import { Router } from 'express';
import { liveTracking } from '../services/live-tracking.js';
import { handle, stationCode, trainNumber, date, offset, radius } from './validate.js';

export const live = Router();
live.get('/status', handle(req => liveTracking.live(trainNumber(req.query.train), date(req.query.date))));
live.get('/location', handle(req => liveTracking.location(trainNumber(req.query.train), date(req.query.date))));
live.get('/geometry', handle(req => liveTracking.geometry(trainNumber(req.query.train))));
live.get('/nearby', handle(req => liveTracking.behind(trainNumber(req.query.train), date(req.query.date), offset(req.query.offset), radius(req.query.radius))));
live.get('/running-between', handle(req => {
  const from = stationCode(req.query.from, 'From station'), to = stationCode(req.query.to, 'To station');
  if (from === to) throw Object.assign(new Error('From and To stations must be different.'), { status: 400 });
  return liveTracking.runningBetween(from, to, offset(req.query.offset));
}));
