(function(root){"use strict";
function create(request,context){
 function guard(){if(context()?.role!=="admin")throw Error("صلاحية الإدارة مطلوبة");}
 async function call(path,method,data,headers){guard();return (await request("/rest/v1/"+path,method,data,headers)).value;}
 async function listSections(){const rows=await call("sections?select=id,name,grades(name,level),academic_years!inner(name)&is_active=eq.true&academic_years.name=eq.2026-2027");return rows.filter(s=>s.academic_years?.name==="2026-2027").map(s=>({id:s.id,label:s.grades.name+" — "+s.name}));}
 async function listStudents(){return call("students?select=id,name:full_name,section_id&status=eq.active&order=full_name,id&limit=1000");}
 async function addStudents(rows){guard();if(!Array.isArray(rows)||!rows.length||rows.length>500)throw Error("قائمة غير صالحة");const allowed=new Set((await listSections()).map(s=>s.id));const data=rows.map(s=>{const a=root.NippurStudentAffairs.student({...s,id:"new"});if(!allowed.has(a.sectionId))throw Error("الشعبة غير معتمدة");return {full_name:a.name,section_id:a.sectionId};});return call("students","POST",data,{Prefer:"return=representation"});}
 async function saveAttendance(rows){guard();if(!Array.isArray(rows)||!rows.length||rows.length>500)throw Error("دفعة غير صالحة");const data=rows.map(r=>{const a=root.NippurStudentAffairs.attendance(r);return {student_id:a.studentId,attendance_date:a.date,period:a.period??0,status:a.status,updated_at:new Date().toISOString()};});return call("nippur_attendance?on_conflict=student_id,attendance_date,period","POST",data,{Prefer:"resolution=merge-duplicates,return=representation"});}
 async function listAttendance(date){return call("nippur_attendance?attendance_date=eq."+encodeURIComponent(date)+"&select=student_id,attendance_date,period,status&limit=1000");}
 async function importRoster(rows){guard();if(!Array.isArray(rows)||!rows.length||rows.length>1000)throw Error("ملف غير صالح");const allowed=new Set((await listSections()).map(s=>s.id));const codes=new Set();const data=rows.map(r=>{const a=root.NippurStudentAffairs.student({...r,id:"new"});if(!allowed.has(a.sectionId)||!/^S[0-9]{6}$/.test(r.code)||codes.has(r.code))throw Error("معرف مكرر أو شعبة غير صالحة");codes.add(r.code);return {student_code:r.code,full_name:a.name,section_id:a.sectionId};});return call("students?on_conflict=student_code","POST",data,{Prefer:"resolution=ignore-duplicates,return=representation"});}
 return Object.freeze({listSections,listStudents,addStudents,saveAttendance,listAttendance,importRoster});
}
root.NippurMasarAdapter={create};
})(globalThis);
