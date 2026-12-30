import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePeriods} from './lesson-entry.mjs';
test('typed lesson numbers accept Arabic digits and separators, once each',()=>{
  assert.deepEqual(parsePeriods('٣، 2 3'),[2,3]);
  assert.deepEqual(parsePeriods('2'),[2]);
});
test('anything that is not a lesson number is rejected, never guessed',()=>{
  for(const bad of ['','0','13','2-4','الثانية','2.5'])assert.throws(()=>parsePeriods(bad),bad);
});
