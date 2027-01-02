import test from 'node:test';
import assert from 'node:assert/strict';
import {studyTag,attends,named} from './study.mjs';
import {registerTable,recordTable} from '../marks/register.mjs';
import {recordConfig} from '../marks/record.mjs';
const students=[{id:'a',full_name:'أ'},{id:'b',full_name:'ب',study_type:'external'},{id:'c',full_name:'ج',study_type:'dropped'}];
test('only a regular student attends, and the others carry their word',()=>{
  assert.deepEqual(students.map(attends),[true,false,false]);
  assert.deepEqual(students.map(studyTag),['','انتساب','منقطع']);
  assert.equal(named('ب',students[1]),'ب (انتساب)');assert.equal(attends({study_type:'regular'}),true);
});
test('paper: no daily marks for an external student, nothing for a dropped one',()=>{
  const marks={a:{m11:80},b:{m11:70},c:{m11:60}},config=recordConfig('الرياضيات',null,5);
  const record=recordTable({students,marks,config});
  assert.deepEqual(record.rows.map(r=>r[1]),['أ','ب (انتساب)','ج (منقطع)']);
  assert.deepEqual(record.rows[1].slice(2,7),['انتساب','انتساب','انتساب',70,70]); // d1, d2, their mean, the paper, the month
  assert.ok(record.rows[2].slice(2).every(v=>v===''));
  const register=registerTable({students,marks,level:5,settings:{}});
  assert.equal(register.rows[2][2],'');assert.equal(register.rows[2].at(-1),'منقطع');assert.equal(register.rows[1][2],70);
});
