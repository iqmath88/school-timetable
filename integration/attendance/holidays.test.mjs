import test from 'node:test';
import assert from 'node:assert/strict';
import {holidayDates} from './holidays.mjs';
test('a holiday range skips Friday and Saturday',()=>{assert.deepEqual(holidayDates('2026-12-31','2027-01-04'),['2026-12-31','2027-01-03','2027-01-04']);assert.deepEqual(holidayDates('2027-01-06',''),['2027-01-06']);});
test('invalid or weekend-only ranges are refused',()=>{for(const [a,b] of [['',''],['2027-02-30',''],['2027-01-06','2027-01-05'],['2027-01-01','2027-01-02'],['2027-01-01','2027-12-01']])assert.throws(()=>holidayDates(a,b));});
