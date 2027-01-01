import test from 'node:test';
import assert from 'node:assert/strict';
import {FIELDS,usesFixedRecord,monthMark,layoutProblem} from './marks-core.mjs';
import {recordConfig,recordColumns,readRow,recordValue,decidedByRecord} from './record.mjs';

test('the fixed record covers exactly the six named subjects',()=>{
  for(const name of ['الرياضيات','الكيمياء','الفيزياء','الاجتماعيات','جرائم','الأحياء','الاحياء'])assert.ok(usesFixedRecord(name),name);
  for(const name of ['الرياضه','التربية الاسلامية','اللغة العربية','اللغة الانكليزية','الفنية','الحاسوب','الأخلاقية'])assert.ok(!usesFixedRecord(name),name);
});
test('month mark: mean of the daily mean and the exam',()=>{
  const cfg=recordConfig('الرياضيات');
  assert.equal(monthMark({d1:90,d2:91,exam:80},cfg),86);
  assert.equal(monthMark({d1:90,exam:80},cfg),85);
  assert.equal(monthMark({exam:80},cfg),80);
  assert.equal(monthMark({d1:90},cfg),null);
});
test('custom columns: sum or mean, and a partly filled month is left alone',()=>{
  const sum={fixed:false,method:'sum',parts:[{id:'p1',label:'شفهي',max:40},{id:'p2',label:'تحريري',max:60}]};
  assert.equal(monthMark({p1:30,p2:55},sum),85);
  assert.equal(monthMark({p1:30},sum),undefined);
  assert.equal(layoutProblem(sum),'');
  assert.ok(layoutProblem({method:'sum',parts:[{id:'p1',label:'أ',max:90}]}));
  assert.ok(layoutProblem({method:'mean',parts:[{id:'p1',label:'أ',max:90}]}));
});
test('a saved mark is the exam until daily marks are added',()=>{
  const cfg=recordConfig('الفيزياء'),columns=recordColumns(cfg),stored={m11:80};
  const exam=columns.find(c=>c.col==='m11.exam');
  assert.equal(recordValue(exam,stored),80);
  assert.deepEqual(readRow(columns,{'m11.d1':'','m11.d2':'','m11.exam':'80'},stored,cfg,FIELDS).detail,{});
  const typed=readRow(columns,{'m11.d1':'٩٠','m11.d2':'91','m11.exam':'80'},stored,cfg,FIELDS);
  assert.equal(typed.values.m11,86);assert.deepEqual(typed.detail.m11,{d1:90,d2:91,exam:80});
  assert.equal(decidedByRecord({detail:typed.detail},'m11',cfg),true);
  assert.equal(decidedByRecord(stored,'m11',cfg),false);
  assert.ok(readRow(columns,{'m11.d1':'101'},stored,cfg,FIELDS).invalid);
});
test('a subject with no columns of its own types the month directly',()=>{
  const cfg=recordConfig('اللغة العربية'),columns=recordColumns(cfg);
  assert.equal(columns.find(c=>c.col==='m11').kind,'field');
  assert.equal(readRow(columns,{m11:'77'},{},cfg,FIELDS).values.m11,77);
});

// Every path the register asks for must be let through by both doors to the database.
import fs from 'node:fs';
import {createMarksData} from './marks-data.mjs';
test('both sign-in routes allow every request of the mark register',async()=>{
  const asked=[],data=createMarksData(async path=>{asked.push(path);if(path.includes('academic_years'))return [{id:'y',name:'n'}];return [];});
  await data.context();await data.students('s');await data.marks('y',['a'],'s');await data.save('s','j',[]);await data.saveSettings(1,{});
  await data.saveRule('s','j',1,'two');await data.saveLayout('s','j','sum',[]);await data.identity();
  for(const file of ['../../cloud.js','../../student-affairs-masar.js']){
    const source=fs.readFileSync(new URL(file,import.meta.url),'utf8'),found=source.match(/!\/(\^\\\/rest\\\/v1\\\/\(academic_years.*?)\/\.test\(path\)/);
    assert.ok(found,file+': path check not found');const allowed=new RegExp(found[1]);
    for(const path of asked)assert.ok(allowed.test(path),file+' refuses '+path);
  }
});
