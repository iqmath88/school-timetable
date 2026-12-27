import test from 'node:test';
import assert from 'node:assert/strict';
import {schoolDates,chunks,index} from './matrix.mjs';
test('week and month contain school days only',()=>{
  assert.deepEqual(schoolDates('week','2026-10-07',[1,2,3,4,5]),['2026-10-04','2026-10-05','2026-10-06','2026-10-07','2026-10-08']);
  assert.equal(schoolDates('month','2026-10-15',[1,2,3,4,5]).length,21);
});
test('a month is saved in batches of at most 500',()=>assert.deepEqual(chunks(Array(924).fill(0)).map(c=>c.length),[500,424]));
test('lesson absences never become a full day',()=>{
  const r=index([{student_id:'s',attendance_date:'2026-10-04',period:2,status:'absent'}]);
  assert.deepEqual(r.daily,{});assert.equal(r.lessons['s|2026-10-04'],1);
});
