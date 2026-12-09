import test from 'node:test';
import assert from 'node:assert/strict';
import {boardRow,locationOf} from '../services/normalize.js';
test('unknown halting status is not silently classified as non-stop',()=>{
 const row=boardRow({train:{number:'12345'},stop:{arrival:null},live:{type:'upcoming',actualArrivalTime:'2026-10-02T12:00:00+05:30'}},'CNB');
 assert.equal(row.isHalt,null);assert.equal(row.actualArrival,null);
});
test('actual arrivals require an observed arrival/departure state',()=>{
 const r=boardRow({train:{number:'12345'},live:{type:'at-station',actualArrivalTime:'2026-10-02T12:00:00+05:30',actualDepartureTime:'2026-10-02T12:10:00+05:30'}},'CNB',true);
 assert.ok(r.actualArrival);assert.equal(r.actualDeparture,null);
});
test('departed station is not promoted to exact current train coordinates',()=>{
 const l=locationOf({currentLocation:{stationCode:'A',status:'departed'},route:[{stationCode:'A',lat:26,lng:79},{stationCode:'B',lat:27,lng:80}]});
 assert.equal(l.position,null);assert.deepEqual(l.lastReportedPoint,{lat:26,lng:79});assert.equal(l.next.code,'B');
});
