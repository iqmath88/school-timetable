import test from 'node:test';
import assert from 'node:assert/strict';
import {rosterFor} from './membership.mjs';
const dates=['2026-10-04','2026-10-05','2026-10-06'];
const change=(extra)=>({student_id:'s',old_section_id:'A',new_section_id:'B',old_status:'active',new_status:'active',changed_at:'2026-10-05T08:00:00Z',...extra});
const days=(students,changes,section)=>rosterFor(students,changes,section,dates).map(s=>[...s.member]);
test('a transferred student stays in the old register up to the day of the change',()=>{
  const s=[{id:'s',section_id:'B',status:'active'}];
  assert.deepEqual(days(s,[change()],'A'),[['2026-10-04']]);
  assert.deepEqual(days(s,[change()],'B'),[['2026-10-05','2026-10-06']]);
});
test('the change day is taken in Baghdad time',()=>{
  const s=[{id:'s',section_id:'B',status:'active'}];
  assert.deepEqual(days(s,[change({changed_at:'2026-10-04T22:30:00Z'})],'A'),[['2026-10-04']]);
});
test('several moves are replayed in order whatever order they arrive in',()=>{
  const s=[{id:'s',section_id:'C',status:'active'}];
  const moves=[change({old_section_id:'B',new_section_id:'C',changed_at:'2026-10-06T08:00:00Z'}),change()];
  assert.deepEqual(['A','B','C'].map(x=>days(s,moves,x)),[[['2026-10-04']],[['2026-10-05']],[['2026-10-06']]]);
});
test('a student who left remains in earlier registers only',()=>{
  const s=[{id:'s',section_id:'A',status:'transferred'}];
  const gone=change({new_section_id:'A',new_status:'transferred'});
  assert.deepEqual(days(s,[gone],'A'),[['2026-10-04']]);
  assert.deepEqual(days(s,[],'A'),[]);
});
