import test from 'node:test';import assert from 'node:assert/strict';
import {assignTeachers,conflicts,options,applyOption,movedLessons,overDaily} from './replace-plan.mjs';
import {applyLocal,localRules} from './replace-local.mjs';
const L=(id,assignment,teacher,section,day,period,locked=false)=>({id,assignment,teacher,subject:'s'+assignment,section,day,period,locked});
// "old" teaches sections A and B; "m" already teaches section C on Sunday, period 2.
const lessons=[L('a1','A','old','secA',1,1),L('b1','B','old','secB',1,2),L('b2','x','y','secB',1,3),L('b3','z','w','secB',2,1),L('c1','C','m','secC',1,2)];
const days=[{day:1,periods:3},{day:2,periods:2}];
const picked=assignTeachers(lessons,new Map([['A','m'],['B','m']]));
test('only the clashing lesson is reported',()=>{const c=conflicts(picked);assert.deepEqual(c.map(x=>x.lesson.id),['b1']);assert.equal(c[0].other.id,'c1');});
test('a chosen swap clears the clash and moves only the two lessons',()=>{
  const list=options(picked,'b1',new Map(),days);
  const swap=list.find(o=>o.with==='b2');assert.ok(swap);assert.ok(!list.some(o=>o.day===1&&o.period===2));
  const next=applyOption(picked,'b1',swap);assert.equal(conflicts(next).length,0);
  assert.deepEqual(movedLessons(picked,next).map(m=>m.lesson.id).sort(),['b1','b2']);
});
test('rules of both teachers limit the offered times',()=>{
  const rules=new Map([['m',{unavailable:new Map([[1,new Set([3])]]),maxDaily:2}],['y',{unavailable:new Map([[1,new Set([2])]]),maxDaily:0}]]);
  assert.ok(!options(picked,'b1',rules,days).some(o=>o.day===1&&o.period===3));
  assert.deepEqual(overDaily(picked,rules),[{teacher:'m',day:1,count:3,max:2}]);
});
test('a locked lesson is never moved',()=>{const locked=picked.map(l=>l.id==='b1'?{...l,locked:true}:l);assert.deepEqual(options(locked,'b1',new Map(),days),[]);});
const local={days:[{id:'d1',name:'الأحد'},{id:'d2',name:'الإثنين'}],teachers:[{id:'t1',name:'مدرس قديم'}],assignments:[{id:'as1',teacherId:'t1'}],fixedLessons:[],
  teacherRules:{t1:{unavailable:{d2:[1]},maxDaily:4}},timetable:[{id:'e1',assignmentId:'as1',teacherId:'t1',dayId:'d1',period:1}]};
test('this device is updated by teacher, day and period',()=>{
  const next=applyLocal(local,[{from:{teacher:'مدرس قديم',day:1,period:1},to:{teacher:'مدرس جديد',day:2,period:2}}],()=>'t2');
  assert.deepEqual(next.timetable[0],{id:'e1',assignmentId:'as1',teacherId:'t2',dayId:'d2',period:2});assert.equal(next.assignments[0].teacherId,'t2');assert.equal(local.timetable[0].teacherId,'t1');
});
test('a different local timetable is left alone',()=>{assert.equal(applyLocal(local,[{from:{teacher:'مدرس قديم',day:1,period:2},to:{teacher:'آخر',day:1,period:2}}],()=>'t2'),null);assert.equal(localRules(local,new Map([['k','مدرس قديم']])).get('k').maxDaily,4);});
