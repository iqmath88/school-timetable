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

test('dropped: never present since the start and 45 absences',async()=>{
  const {droppedCandidates}=await import('./study.mjs');
  const days=Array.from({length:46},(_,i)=>new Date(Date.UTC(2026,9,4+i)).toISOString().slice(0,10));
  const who=id=>({id,name:id,section_id:'s',status:'active'});
  const students=[who('gone'),who('once'),who('few'),{...who('ext'),study_type:'external'}];
  const records=days.flatMap((attendance_date,i)=>['gone','once','few','ext'].filter(id=>!(id==='once'&&i===3)&&!(id==='few'&&i>=44))
    .map(student_id=>({student_id,attendance_date,period:0,status:i%9?'absent':'excused'})));
  assert.deepEqual(droppedCandidates(students,[],records).candidates.map(c=>[c.id,c.absent]),[['gone',46]]); // few was there at the end
  assert.deepEqual(droppedCandidates([who('few')],[],records.filter(r=>r.student_id==='few')).candidates,[]); // 44 days only
});

test('dropped: present unless named, even when the section has no absences that day',async()=>{
  const {droppedCandidates}=await import('./study.mjs');
  const who=(id,section_id)=>({id,name:id,section_id,status:'active'}),students=[who('a','s1'),who('b','s2')];
  const records=[['a','2026-10-04'],['a','2026-10-05'],['b','2026-10-06']].map(([student_id,attendance_date])=>({student_id,attendance_date,period:0,status:'absent'}));
  assert.deepEqual(droppedCandidates(students,[],records,2).candidates,[]); // a was there on the 6th
  assert.deepEqual(droppedCandidates(students,[],records.slice(0,2),2).candidates.map(c=>c.id),['a']);
});
