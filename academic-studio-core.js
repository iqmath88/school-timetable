(function(root){"use strict";
function workload(assignments,rules,slots){
 if(![assignments,rules,slots].every(Array.isArray))throw Error("Invalid workload");
 const byId=new Map(),teachers=new Map(),loads=new Map(),seen=new Set();
 for(const a of assignments){if(!a.id||!a.teacher_id||byId.has(a.id))throw Error("Invalid assignment");byId.set(a.id,a);if(!teachers.has(a.teacher_id))teachers.set(a.teacher_id,{teacherId:a.teacher_id,required:0,scheduled:0,missingRules:0,conflicts:0});}
 for(const r of rules){if(!byId.has(r.assignment_id)||loads.has(r.assignment_id)||!Number.isInteger(r.weekly_periods)||r.weekly_periods<1||r.weekly_periods>12)throw Error("Invalid weekly rule");loads.set(r.assignment_id,r.weekly_periods);}
 for(const a of assignments){const t=teachers.get(a.teacher_id);if(loads.has(a.id))t.required+=loads.get(a.id);else t.missingRules++;}
 for(const s of slots){const a=byId.get(s.assignment_id);if(!a||!Number.isInteger(s.day_of_week)||s.day_of_week<1||s.day_of_week>7||!Number.isInteger(s.period_number)||s.period_number<1||s.period_number>12)throw Error("Invalid timetable slot");const t=teachers.get(a.teacher_id),key=[a.teacher_id,s.day_of_week,s.period_number].join("|");t.scheduled++;if(seen.has(key))t.conflicts++;seen.add(key);}
 return [...teachers.values()].map(t=>({...t,difference:t.required-t.scheduled}));
}
function score(value,max){if(typeof max!=="number"||!Number.isFinite(max)||max<=0)throw Error("Invalid maximum");if(value===null||value==="")return {status:"missing",value:null};if(typeof value!=="number"||!Number.isFinite(value)||value<0||value>max)throw Error("Invalid score");return {status:"recorded",value};}
function gradePreview(entries){if(!Array.isArray(entries)||!entries.length)throw Error("Missing assessments");const ids=new Set();let total=0,max=0,missing=0;for(const e of entries){if(!e.id||ids.has(e.id))throw Error("Duplicate assessment");ids.add(e.id);const s=score(e.value,e.max);max+=e.max;if(s.status==="missing")missing++;else total+=s.value;}return {total,max,missing,percentage:missing?null:100*total/max,official:false};}
const api={workload,score,gradePreview};if(typeof module==="object"&&module.exports)module.exports=api;else root.NippurAcademic=api;
})(typeof globalThis!=="undefined"?globalThis:this);
