import test from 'node:test';
import assert from 'node:assert/strict';
import {studyTag,attends,named} from './study.mjs';
import {registerTable,recordTable} from '../marks/register.mjs';
import {recordConfig} from '../marks/record.mjs';
const students=[{id:'a',full_name:'أ'},{id:'b',full_name:'ب',study_type:'external'},{id:'c',full_name:'ج',study_type:'dropped'}];
test('only a regular student attends, and the others carry their word',()=>{
  assert.deepEqual(students.map(attends),[true,false,false]);
  assert.deepEqual(students.map(studyTag),['','انتساب','تارك']);
  assert.equal(named('ب',students[1]),'ب (انتساب)');assert.equal(attends({study_type:'regular'}),true);
});
test('paper: no daily marks for an external student, nothing for a dropped one',()=>{
  const marks={a:{m11:80},b:{m11:70},c:{m11:60}},config=recordConfig('الرياضيات',null,5);
  const record=recordTable({students,marks,config});
  assert.deepEqual(record.rows.map(r=>r[1]),['أ','ب (انتساب)','ج (تارك)']);
  assert.deepEqual(record.rows[1].slice(2,7),['انتساب','انتساب','انتساب',70,70]); // d1, d2, their mean, the paper, the month
  assert.ok(record.rows[2].slice(2).every(v=>v===''));
  const register=registerTable({students,marks,level:5,settings:{}});
  assert.equal(register.rows[2][2],'');assert.equal(register.rows[2].at(-1),'تارك');assert.equal(register.rows[1][2],70);
});

test('left: never present, and more than 30 calendar days since the year began',async()=>{
  const {droppedCandidates}=await import('./study.mjs');
  const day=i=>new Date(Date.UTC(2026,9,4+i)).toISOString().slice(0,10),who=id=>({id,name:id,section_id:'s',status:'active'});
  const students=[who('gone'),who('once'),{...who('ext'),study_type:'external'}];
  const on=(i,ids)=>ids.map(student_id=>({student_id,attendance_date:day(i),period:0,status:i?'absent':'excused'}));
  const early=[...on(0,['gone','once','ext']),...on(1,['gone','ext']),...on(29,['gone','once','ext'])];
  assert.deepEqual(droppedCandidates(students,[],early,day(0)).candidates,[]); // the 30th day
  const found=droppedCandidates(students,[],[...early,...on(30,['gone','once','ext'])],day(0));
  assert.equal(found.span,31);assert.deepEqual(found.candidates.map(c=>[c.id,c.absent]),[['gone',4]]); // once was there on day 2
});

test('dropped: present unless named, even when the section has no absences that day',async()=>{
  const {droppedCandidates}=await import('./study.mjs');
  const who=(id,section_id)=>({id,name:id,section_id,status:'active'}),students=[who('a','s1'),who('b','s2')];
  const records=[['a','2026-10-04'],['a','2026-10-05'],['b','2026-10-06']].map(([student_id,attendance_date])=>({student_id,attendance_date,period:0,status:'absent'}));
  assert.deepEqual(droppedCandidates(students,[],records,'2026-10-04',1).candidates,[]); // a was there on the 6th
  assert.deepEqual(droppedCandidates(students,[],records.slice(0,2),'2026-10-04',1).candidates.map(c=>c.id),['a']);
});
