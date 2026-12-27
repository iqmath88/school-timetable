import test from 'node:test';
import assert from 'node:assert/strict';
import {mapTimetable} from './publish-mapping.mjs';
const db={stages:[{id:'g',name:'السادس'}],sections:[{id:'s',stageId:'g',name:'أ'}],teachers:[{id:'t',name:'مدرس تجريبي'}],
  subjects:[{id:'m',name:'فيزياء'}],days:[{id:'d',order:4}],timetable:[{sectionId:'s',subjectId:'m',teacherId:'t',dayId:'d',period:'2',locked:true}]};
const cloud=teacher=>[{id:'u1',grade:'السادس العلمي',section:'ا',teacher,subject:'الفيزياء'}];
test('matches across spelling differences and keeps the lock',()=>{
  const r=mapTimetable(db,cloud('مدرس تجريبي'));
  assert.deepEqual(r.rows,[{assignment_id:'u1',day_of_week:4,period_number:2,is_locked:true}]);assert.equal(r.complete,true);
});
test('a longer teacher name is reported, not guessed',()=>{
  const r=mapTimetable(db,cloud('مدرس تجريبي كامل'));
  assert.equal(r.complete,false);assert.equal(r.rows.length,0);assert.equal(r.unmatched[0].candidates[0].id,'u1');
});
test('a confirmed choice is reused',()=>{
  assert.equal(mapTimetable(db,cloud('مدرس تجريبي كامل'),{'s|m|t':'u1'}).complete,true);
});
