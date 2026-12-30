import test from 'node:test';import assert from 'node:assert/strict';
import {arrange,excusedDays,printable,levelSummary} from './warning-report.mjs';
const labels=new Map([['t','الثالث المتوسط — أ'],['s','الثاني المتوسط — ب'],['f','الرابع العلمي — أ']]);
const c=(id,section_id,days,name='الإنذار الأول')=>({student_id:id,section_id,full_name:'طالب '+id,total_absence_days:days,attendance_grade:100-days*2,warning_name:name,warning_status:'pending'});
const rows=[c('1','f',5),c('2','t',6),c('3','s',7),c('4','s',30,'مراجعة مؤشر الرسوب')];
test('sections follow school order and the most absent come first',()=>{assert.deepEqual(arrange(rows,labels).map(r=>r.student_id),['4','3','2','1']);});
test('each section gets one heading and numbering continues',()=>{const p=printable(arrange(rows,labels),labels,excusedDays([{student_id:'3',status:'excused',period:0},{student_id:'3',status:'excused',period:2}]));assert.deepEqual(p.headings,[0,3,5]);assert.deepEqual(p.rows.filter((_,i)=>!p.headings.includes(i)).map(r=>r[0]),[1,2,3,4]);assert.equal(p.rows[2][3],1);assert.equal(p.rows[1][5],'مؤشر رسوب');assert.equal(p.rows[1][6],'');});
test('summary counts every level',()=>{assert.equal(levelSummary(rows),'الإنذار الأول: 3  |  مؤشر رسوب: 1  |  المجموع: 4');});
