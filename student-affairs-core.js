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
const api=Object.freeze({student,attendance,key,upsert,summary,statuses});
if(typeof module!=="undefined"&&module.exports)module.exports=api;
else root.NippurStudentAffairs=api;
})(typeof globalThis!=="undefined"?globalThis:this);
