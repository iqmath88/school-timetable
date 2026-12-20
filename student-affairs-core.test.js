const assert = require("node:assert/strict");
const test = require("node:test");
const core = require("./student-affairs-core.js");
const base = {studentId:"s1",date:"2026-12-19",period:null,status:"absent"};
test("student fields normalized",()=>assert.deepEqual(core.student({id:" 1 ",name:" علي ",sectionId:" a "}),{id:"1",name:"علي",sectionId:"a"}));
test("invalid calendar dates rejected",()=>assert.throws(()=>core.attendance({...base,date:"2026-02-30"})));
test("invalid periods rejected",()=>assert.throws(()=>core.attendance({...base,period:0})));
test("correction replaces previous entry",()=>assert.deepEqual(core.upsert([base],{...base,status:"excused"}),[{...base,status:"excused"}]));
test("daily and lesson records distinct",()=>assert.notEqual(core.key(base),core.key({...base,period:2})));
test("summary separates daily and lesson counts",()=>assert.deepEqual(core.summary([base,{...base,period:2},{...base,period:3,status:"excused"}],"s1"),{absentDays:1,excusedDays:0,absentPeriods:1,excusedPeriods:1}));

test("student card with no recorded absences includes explicit empty state and zero counts",()=>{const r=core.cardHistory([],"2026-09-01","2026-12-20");assert.deepEqual(r.counts,[0,0,0,0]);assert.match(r.emptyMessage,/لا توجد سجلات/);});
test("student card distinguishes day zero as number or string, ignores other dates and present records",()=>{const r=core.cardHistory([{attendance_date:"2026-12-03",period:"0",status:"absent"},{attendance_date:"2026-12-04",period:0,status:"excused"},{attendance_date:"2026-12-05",period:2,status:"absent"},{attendance_date:"2026-12-06",period:3,status:"excused"},{attendance_date:"2026-08-31",period:0,status:"absent"},{attendance_date:"2026-12-07",period:0,status:"present"}],"2026-09-01","2026-12-20");assert.deepEqual(r.counts,[1,1,1,1]);assert.equal(r.rows.length,4);assert.equal(r.rows[0].period,0);assert.equal(r.emptyMessage,"");});
test("student card refuses invalid period and reversed date range",()=>{assert.throws(()=>core.cardHistory([{attendance_date:"2026-12-03",period:13,status:"absent"}],"2026-09-01","2026-12-20"));assert.throws(()=>core.cardHistory([],"2026-12-20","2026-09-01"));});
test("period summary converts four absent lessons, excludes overlap, retains notes on present and late",()=>{
const mk=(d,period,status="absent",note="")=>({attendance_date:"2026-12-"+d,period,status,note});
const r=core.cardHistory([mk("01",0),mk("01",1),mk("02",0,"excused"),mk("02",1),mk("03",1),mk("03",2),mk("03",3),mk("04",1),mk("05",1),mk("06",2,"excused"),mk("07",0,"present","note"),mk("08",0,"late","late")],"2026-09-01","2026-12-20");
assert.deepEqual(r.calculated,{convertedDays:1,remainingLessons:1,totalAbsenceDays:2,totalDailyRecords:2,excludedLessons:2,attendanceGrade:96});assert.equal(r.entries.length,12);assert.equal(r.rows.length,10);
});
