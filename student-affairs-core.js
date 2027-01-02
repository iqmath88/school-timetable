/* Pure domain helpers; no storage or cloud side effects. */
(function(root){
"use strict";
const statuses = Object.freeze(["present","absent","excused"]);
function required(value,label){
 if(typeof value!=="string" || !value.trim()) throw new Error(label+" is required");
 return value.trim();
}
function date(value){
 const s=required(value,"date");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error("Invalid date");
 const d=new Date(s+"T00:00:00Z");
 if(!Number.isFinite(d.getTime()) || d.toISOString().slice(0,10)!==s) throw new Error("Invalid date");
 return s;
}
function student(input){
 return {id:required(input.id,"id"),name:required(input.name,"name"),sectionId:required(input.sectionId,"sectionId")};
}
function attendance(input){
 const period=input.period==null?null:input.period;
 if(period!==null && (!Number.isInteger(period)||period<1||period>12)) throw new Error("Invalid period");
 if(!statuses.includes(input.status)) throw new Error("Invalid status");
 return {studentId:required(input.studentId,"studentId"),date:date(input.date),period,status:input.status};
}
function key(input){
 const a=attendance(input);
 return JSON.stringify([a.studentId,a.date,a.period]);
}
function upsert(records,input){
 const a=attendance(input), k=key(a);
 return [...records.filter(r=>key(r)!==k),a];
}
function summary(records,studentId){
 const result={absentDays:0,excusedDays:0,absentPeriods:0,excusedPeriods:0};
 const unique=new Map();
 for(const raw of records){const a=attendance(raw);if(a.studentId===studentId)unique.set(key(a),a);}
 for(const a of unique.values()){
 if(a.status==="absent")result[a.period===null?"absentDays":"absentPeriods"]++;
 if(a.status==="excused")result[a.period===null?"excusedDays":"excusedPeriods"]++;
 }
 return result;
}
// Report-only projection of stored history; never writes or infers missing attendance.
function cardHistory(records,from,to){
 from=date(from);to=date(to);if(from>to||!Array.isArray(records))throw Error("فترة أو سجل غير صالح");
 const rows=[],entries=[],counts=[0,0,0,0];
 for(const a of records){if(!a||!["present","absent","excused","late"].includes(a.status)||a.attendance_date<from||a.attendance_date>to)continue;
  const day=date(a.attendance_date),period=a.period===null||a.period===undefined?0:Number(a.period);
  if(!Number.isInteger(period)||period<0||period>12)throw Error("رقم حصة غير صالح في سجل الطالب");
  const entry={...a,attendance_date:day,period};entries.push(entry);if(["absent","excused"].includes(a.status)){rows.push(entry);counts[(period>0?2:0)+(a.status==="excused"?1:0)]++;}
 }
 rows.sort((a,b)=>a.attendance_date.localeCompare(b.attendance_date)||a.period-b.period);
 entries.sort((a,b)=>a.attendance_date.localeCompare(b.attendance_date)||a.period-b.period);
 const wholeDays=new Set(rows.filter(a=>a.period===0).map(a=>a.attendance_date));
 const eligible=rows.filter(a=>a.period>0&&!wholeDays.has(a.attendance_date)).length;
 const convertedDays=Math.floor(eligible/4),remainingLessons=eligible%4,totalAbsenceDays=counts[0]+counts[1]+convertedDays; // an excuse changes nothing here
 const calculated={convertedDays,remainingLessons,totalAbsenceDays,totalDailyRecords:counts[0]+counts[1],excludedLessons:counts[2]+counts[3]-eligible,attendanceGrade:Math.max(0,100-2*totalAbsenceDays)};
 return {rows,entries,counts,calculated,emptyMessage:rows.length?"":"لا توجد سجلات غياب أو إجازة خلال الفترة المحددة"};
}
const api=Object.freeze({student,attendance,key,upsert,summary,statuses,cardHistory});
if(typeof module!=="undefined"&&module.exports)module.exports=api;
else root.NippurStudentAffairs=api;
})(typeof globalThis!=="undefined"?globalThis:this);
