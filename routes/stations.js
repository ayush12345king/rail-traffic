import { Router } from 'express';
import { stationService } from '../services/station-service.js';
import { handle, query, stationCode, offset } from './validate.js';

export const stations = Router();
// Station autocomplete (name, code or city)
stations.get('/stations', handle(req => stationService.search(query(req.query.q))));
// Live Station: arrivals / departures in the next 4 hours
stations.get('/station', handle(req => stationService.live(stationCode(req.query.station))));
// Live Station: non-stop trains with live evidence near the station
stations.get('/station/nonstop', handle(req => stationService.nonStop(stationCode(req.query.station), offset(req.query.offset))));
