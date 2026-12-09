import { Router } from 'express';
import { trainService } from '../services/train-service.js';
import { handle, query, stationCode, trainNumber, date } from './validate.js';

export const trains = Router();
trains.get('/trains', handle(req => trainService.search(query(req.query.q))));
trains.get('/schedule', handle(req => trainService.details(trainNumber(req.query.train))));
trains.get('/between', handle(req => {
  const from = stationCode(req.query.from, 'From station'), to = stationCode(req.query.to, 'To station');
  if (from === to) throw Object.assign(new Error('From and To stations must be different.'), { status: 400 });
  return trainService.between(from, to, date(req.query.date, { optional: true }));
}));
trains.get('/trip', handle(req => {
  const from = stationCode(req.query.from, 'source station'), to = stationCode(req.query.to, 'destination station');
  if (from === to) throw Object.assign(new Error('Source and destination must be different.'), { status: 400 });
  return trainService.trip(from, to, date(req.query.date));
}));
trains.get('/coaches', handle(req => trainService.coaches(trainNumber(req.query.train), stationCode(req.query.station))));
