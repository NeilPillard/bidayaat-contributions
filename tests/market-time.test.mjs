import test from 'node:test';
import assert from 'node:assert/strict';
import {qatarTime,qatarDate,qatarTimestamp} from '../public/market-time.js';
test('Qatar display time is independent of the browser timezone and rolls the date correctly',()=>{
 const midnight=Date.UTC(2026,11,2,0,0,0);
 assert.equal(qatarTime(midnight),'03:00:00');
 assert.equal(qatarTime(Date.UTC(2026,11,2,22,15,5)),'01:15:05');
 assert.equal(qatarDate(Date.UTC(2026,11,2,22,15,5)),'3 Dec');
 assert.equal(qatarTimestamp(midnight),'2 Dec, 03:00:00 Qatar');
});
