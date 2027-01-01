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

test('the English sheet: four parts make the month, with their own headings',async()=>{
  const {recordConfig,recordColumns,recordValue,readRow}=await import('./record.mjs');
  const {FIELDS}=await import('./marks-core.mjs');
  const cfg=recordConfig('اللغة الإنكليزية',null,5),columns=recordColumns(cfg,{});
  const sixth=recordConfig('اللغة الانكليزية',null,6),own=recordColumns(sixth,{});
  assert.deepEqual(own.slice(0,6).map(c=>c.label),['Reading 5','Speaking 5','Listening 10','Total 20','M.Exam 80','Total 100']);
  assert.equal(readRow(own,{'m11.p1':'5','m11.p2':'4','m11.p3':'9','m11.p4':'72'},{},sixth,FIELDS).values.m11,90);
  assert.equal(readRow(own,{'m11.p1':'6'},{},sixth,FIELDS).invalid,true);
  assert.deepEqual(columns.slice(0,6).map(c=>c.label),['Reading 10','Speaking 10','Listening 10','Total 30','M.Exam 70','Total 100']);
  assert.equal(columns.length,28);assert.equal(columns.at(-1).label,'Total 300/3');assert.equal(columns[12].label,'Total 200/2');
  const typed={'m11.p1':'8','m11.p2':'9','m11.p3':'7','m11.p4':'60'},full=readRow(columns,typed,{},cfg,FIELDS);
  assert.equal(full.values.m11,84);assert.equal(recordValue(columns[3],{...full.values,detail:full.detail}),24);
  // A mark entered before the parts stays until all four are there.
  assert.equal(readRow(columns,{'m11.p1':'8'},{m11:75},cfg,FIELDS).values.m11,75);
  assert.equal(recordValue(columns[5],{m11:75}),75);assert.equal(recordValue(columns[4],{m11:75}),'');
  assert.equal(readRow(columns,{'m11.p1':'11'},{},cfg,FIELDS).invalid,true);
});

test('the Arabic sheet of the fourth and fifth years: four branches make the month',async()=>{
  const {recordConfig,recordColumns,readRow}=await import('./record.mjs');
  const {FIELDS}=await import('./marks-core.mjs');
  for(const level of [4,5])assert.equal(recordConfig('اللغة العربية',null,level).sheet,'arabic');
  for(const level of [1,3,6])assert.equal(recordConfig('اللغة العربية',null,level).sheet,undefined);
  const cfg=recordConfig('اللغة العربية',null,5),columns=recordColumns(cfg,{});
  assert.deepEqual(columns.slice(0,5).map(c=>c.label),['القواعد 35','الأدب 30','الإنشاء 25','المطالعة 10','درجة الشهر الأول']);
  assert.equal(columns.length,24);
  assert.equal(readRow(columns,{'m11.p1':'23','m11.p2':'27','m11.p3':'24','m11.p4':'10'},{},cfg,FIELDS).values.m11,84);
  assert.equal(readRow(columns,{'m11.p1':'16','m11.p2':'35'},{},cfg,FIELDS).invalid,true);
  assert.equal(readRow(columns,{'m11.p1':'16'},{m11:71},cfg,FIELDS).values.m11,71);
});

test('the Islamic education sheet: two oral kinds, month total and month mean',async()=>{
  const {recordConfig,recordColumns,recordValue,readRow}=await import('./record.mjs');
  const {FIELDS}=await import('./marks-core.mjs');
  const cfg=recordConfig('التربية الاسلامية',null,1),columns=recordColumns(cfg,{});
  assert.deepEqual(columns.slice(0,7).map(c=>c.label),['شفهي القرآن 50','شفهي الإسلامية 50','مجموع الشفهي 100','درجة التحريري 90','درجة الشفهي 10','مجموع الشهر 100','معدل الشهر الأول']);
  assert.equal(columns.length,32);
  const row=readRow(columns,{'m11.p1':'45','m11.p2':'50','m11.p3':'70','m11.p4':'8'},{},cfg,FIELDS),saved={...row.values,detail:row.detail};
  assert.deepEqual([2,4,5,6].map(i=>recordValue(columns[i],saved)),[95,8,78,87]); // (95+78)/2 = 86.5
  assert.equal(readRow(columns,{'m11.p4':'11'},{},cfg,FIELDS).invalid,true);
  assert.equal(readRow(columns,{'m11.p1':'45'},{m11:77},cfg,FIELDS).values.m11,77);
  assert.equal(readRow(columns,{'m11.p3':'91'},{},cfg,FIELDS).invalid,true);
});
