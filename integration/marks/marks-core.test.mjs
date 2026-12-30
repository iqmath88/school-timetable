import test from 'node:test';import assert from 'node:assert/strict';
import {mean,parseMark,averages,orderSubjects,subjectResult,studentResult,resultText,DEFAULTS} from './marks-core.mjs';
const base={m11:75,m12:80,mid:70,m21:65,m22:68};
test('every average is a whole number, half rounds up',()=>{
  assert.equal(mean(75,80),78);assert.equal(mean(65,68),67);assert.equal(mean(1,null),null);assert.equal(mean(0,0),0);
  assert.deepEqual(averages(base),{term1:78,term2:67,annual:72});
  assert.equal(subjectResult({...base,final_exam:55},{level:1}).final,64);
});
test('marks accept Arabic digits and refuse anything else',()=>{
  assert.equal(parseMark('٨٥'),85);assert.equal(parseMark(' 0 '),0);assert.equal(parseMark(''),null);
  for(const bad of ['101','-1','5.5','a','1e2'])assert.ok(Number.isNaN(parseMark(bad)),bad);
});
test('second round, then a third only when enabled',()=>{
  const weak={m11:40,m12:40,mid:40,m21:40,m22:40,final_exam:30};
  assert.equal(subjectResult(weak,{level:1}).state,'retake');
  assert.equal(subjectResult({...weak,second_round:60},{level:1}).final,50);
  assert.equal(subjectResult({...weak,second_round:40},{level:1}).state,'fail');
  const third={...DEFAULTS,third_round:true};
  assert.equal(subjectResult({...weak,second_round:40},{level:1,settings:third}).state,'retake');
  assert.equal(subjectResult({...weak,second_round:40,third_round:70},{level:1,settings:third}).state,'pass');
});
test('individual exemption only in non-final stages',()=>{
  const high={m11:90,m12:90,mid:90,m21:90,m22:90};
  for(const level of [1,2,4,5])assert.equal(subjectResult(high,{level}).exempt,true);
  for(const level of [3,6])assert.equal(subjectResult(high,{level}).state,'incomplete');
});
test('general exemption needs the average and every subject',()=>{
  const subjects=[{id:'a',name:'أ'},{id:'b',name:'ب'},{id:'x',name:'رياضة'}],settings={...DEFAULTS,excluded_subjects:['x']};
  const all=v=>({m11:v,m12:v,mid:v,m21:v,m22:v});
  let r=studentResult(subjects,{a:all(89),b:all(81)},{level:1,settings});
  assert.equal(r.general,true);assert.equal(r.rows.length,2);assert.equal(resultText(r),'ناجح — معفو إعفاءً عاماً');
  r=studentResult(subjects,{a:all(100),b:all(74)},{level:1,settings});assert.equal(r.general,false);assert.equal(r.state,'incomplete');
  assert.equal(studentResult(subjects,{a:all(89)},{level:1,settings}).general,false);
});
test('failing more subjects than the limit fails the year, with no later round',()=>{
  const weak={m11:40,m12:40,mid:40,m21:40,m22:40,final_exam:30,second_round:90},good={m11:70,m12:70,mid:70,m21:70,m22:70,final_exam:70};
  const subjects=['a','b','c','d','e'].map(id=>({id,name:id}));
  const marks=n=>Object.fromEntries(subjects.map((s,i)=>[s.id,i<n?weak:good]));
  let r=studentResult(subjects,marks(3),{level:1});assert.equal(r.barred,false);assert.equal(r.state,'pass');
  r=studentResult(subjects,marks(4),{level:1});assert.equal(r.barred,true);assert.equal(r.state,'fail');assert.deepEqual(r.failed,['a','b','c','d']);assert.equal(r.rows[0].final,35);
  assert.equal(studentResult(subjects,marks(4),{level:1,settings:{...DEFAULTS,retake_limit:4}}).state,'pass');
  // Already over the limit even while another subject is still unmarked.
  assert.equal(studentResult([...subjects,{id:'z',name:'z'}],marks(4),{level:1}).state,'fail');
});
test('subjects follow the usual order until the school arranges its own',()=>{
  const s=['الرياضه','الاحياء','اللغة العربية','التربية الاسلامية','الرياضيات'].map(name=>({id:name,name}));
  assert.deepEqual(orderSubjects(s).map(x=>x.name),['التربية الاسلامية','اللغة العربية','الرياضيات','الاحياء','الرياضه']);
  assert.deepEqual(orderSubjects(s,['الرياضه','الاحياء']).map(x=>x.name),['الرياضه','الاحياء','التربية الاسلامية','اللغة العربية','الرياضيات']);
  assert.deepEqual(studentResult(s,{},{level:1,settings:{...DEFAULTS,subject_order:['الرياضيات']}}).rows.map(r=>r.subject.name)[0],'الرياضيات');
});
