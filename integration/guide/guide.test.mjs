import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {TEACHER,ADMIN} from './content.mjs';
import {search} from './guide.mjs';

test('search forgives hamza, ta marbuta and the article',()=>{
  const questions=q=>search(TEACHER,q).flatMap(g=>g[1].map(t=>t[0]));
  assert.ok(questions('الاشعارات').length>=2);
  assert.ok(questions('طباعه').includes('كيف أطبع سجل درجاتي؟'));
  assert.equal(questions('زرافة').length,0);
});
test('every topic has a question and steps',()=>{
  for(const [,topics] of [...TEACHER,...ADMIN])for(const [q,steps] of topics)assert.ok(q&&steps.length,q);
});
// A renamed button must be renamed in the guide too.
test('button names in the guide exist on the screens',()=>{
  const root=new URL('../../',import.meta.url),files=['app.js','school-day.js','sw.js','login-gate.js','student-affairs-panel.js',
    ...['marks/marks.mjs','marks/record.mjs','accounts/accounts.mjs','attendance/holidays.mjs','accounts/password.mjs','attendance/lesson-entry.mjs','attendance/matrix.mjs','attendance/record-editor.mjs','backup/full-backup.mjs','messages/messages.mjs','teacher/teacher-home.mjs','timetable/replace-teacher.mjs','students/study-type.mjs'].map(f=>'integration/'+f)];
  const source=files.map(f=>fs.readFileSync(new URL(f,root),'utf8')).join('\n');
  const phone=['إضافة إلى الشاشة الرئيسية','تثبيت التطبيق','إضافة الكل','سماح','عدم الإزعاج','حُفظت',
    'طباعة سجل المدرس PDF','طباعة سجل الوسيط PDF']; // the last two are built from the register's name
  const missing=[];
  for(const [,topics] of [...TEACHER,...ADMIN])for(const topic of topics)for(const [,name] of JSON.stringify(topic).matchAll(/«([^»]+)»/g))
    if(!phone.includes(name)&&!source.includes(name))missing.push(name);
  assert.deepEqual([...new Set(missing)],[]);
});
