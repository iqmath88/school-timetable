(function(root){"use strict";
function create(authed,getContext){
 function school(){const c=getContext();if(!c?.school||!["owner","admin"].includes(c.role))throw Error("صلاحية الإدارة مطلوبة");return c.school;}
 const path=(table,id)=>"/rest/v1/"+table+"?school_id=eq."+encodeURIComponent(id);
 async function listStudents(){const id=school();return (await authed(path("nippur_students",id)+"&select=id,name,section_id&order=name,id&limit=1000")).value;}
 async function addStudents(rows){const id=school();if(!Array.isArray(rows)||!rows.length||rows.length>500)throw Error("قائمة غير صالحة");const data=rows.map(s=>{const a=root.NippurStudentAffairs.student({...s,id:s.id||"new"});return {school_id:id,name:a.name,section_id:a.sectionId};});return (await authed("/rest/v1/nippur_students","POST",data,{Prefer:"return=representation"})).value;}
 async function saveAttendance(rows){const id=school();if(!Array.isArray(rows)||!rows.length||rows.length>500)throw Error("دفعة غير صالحة");const data=rows.map(r=>{const a=root.NippurStudentAffairs.attendance(r);return {school_id:id,student_id:a.studentId,attendance_date:a.date,period:a.period??0,status:a.status,updated_at:new Date().toISOString()};});return (await authed("/rest/v1/nippur_attendance?on_conflict=school_id,student_id,attendance_date,period","POST",data,{Prefer:"resolution=merge-duplicates,return=representation"})).value;}
 async function listAttendance(date){const id=school();return (await authed(path("nippur_attendance",id)+"&attendance_date=eq."+encodeURIComponent(date)+"&select=student_id,attendance_date,period,status&limit=1000")).value;}
 return Object.freeze({listStudents,addStudents,saveAttendance,listAttendance});
}
root.NippurStudentREST={create};
})(globalThis);