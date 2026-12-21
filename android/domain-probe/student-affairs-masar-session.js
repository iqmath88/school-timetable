/* Isolated synthetic Android demo. No fetch, credentials or remote persistence. */
(function(root){"use strict";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0"),now=()=>new Date().toISOString(),clone=x=>JSON.parse(JSON.stringify(x));
const year={id:id(1),name:"2026-2027",start_date:"2026-09-01",end_date:"2027-06-01"};
const sections=[{id:id(2),name:"أ",grades:{name:"الخامس العلمي",level:5},academic_years:year,academic_year_id:year.id,is_active:true},{id:id(3),name:"ب",grades:{name:"الخامس العلمي",level:5},academic_years:year,academic_year_id:year.id,is_active:true}];
let seq=1000;
const newId=()=>id(++seq);
const students=Array.from({length:6},(_,i)=>({id:id(10+i),full_name:"طالب تجريبي "+(i+1),name:"طالب تجريبي "+(i+1),student_code:"S"+String(i+1).padStart(6,"0"),section_id:sections[i%2].id,status:"active",updated_at:"2026-12-01T00:00:00Z"}));
const teachers=[{id:id(41),full_name:"مدرس تجريبي"}],subjects=[{id:id(42),name:"الرياضيات"}];
const assignments=sections.map((s,i)=>({id:id(45+i),teacher_id:teachers[0].id,subject_id:subjects[0].id,section_id:s.id,status:"active",start_date:"2026-09-01",end_date:null,academic_years:year,subjects:subjects[0],teachers:teachers[0]}));
const timetable=assignments.map((a,i)=>({id:id(50+i),assignment_id:a.id,day_of_week:1,period_number:i+1,is_active:true,teacher_assignments:a}));
const attendance=Array.from({length:6},(_,i)=>({id:id(60+i),student_id:students[0].id,attendance_date:"2026-12-"+String(i+1).padStart(2,"0"),period:0,status:"absent",note:"قيد تجريبي",updated_at:"2026-12-10T00:00:00Z",section_snapshot:"الخامس العلمي — أ"}));
const scores=students.map((s,i)=>({id:id(70+i),student_id:s.id,score:80+i,note:"ملاحظة تجريبية",exams:{name:"اختبار تجريبي",exam_date:"2026-12-10",exam_type:"شهري",max_score:100,teacher_assignments:{subjects:subjects[0]}}}));
const warnings=[],history=[],duty=[];
const tables={students,sections,academic_years:[year],teachers,subjects,teacher_assignments:assignments,timetable,nippur_attendance:attendance,scores,nippur_student_warnings:warnings,nippur_student_history:history,nippur_teacher_duty:duty,timetable_day_settings:Array.from({length:7},(_,i)=>({day_of_week:i+1,periods_count:i<5?7:0,is_working_day:i<5,academic_years:year})),assignment_timetable_rules:assignments.map(a=>({assignment_id:a.id,weekly_periods:1,teacher_assignments:a}))};
function candidates(){return students.filter(s=>s.status==="active").flatMap(s=>{const days=attendance.filter(a=>a.student_id===s.id&&a.status==="absent"&&a.period===0).length;if(days<5)return [];const w=warnings.find(w=>w.student_id===s.id&&w.status!=="cancelled");return [{student_id:s.id,full_name:s.name,student_code:s.student_code,section_id:s.section_id,total_absence_days:days,attendance_grade:Math.max(0,100-2*days),warning_level:1,warning_name:"الإنذار الأول (تجريبي)",warning_status:w?.status||"pending",followup_status:w?"صادر تجريبياً":"بانتظار المراجعة"}];});}
function field(row,path){return path.split(".").reduce((x,k)=>x?.[k],row);}
function filtered(rows,q){return rows.filter(row=>[...q].every(([k,v])=>{if(!/^(eq|gte|lte)\./.test(v))return true;const [op,...rest]=v.split("."),expected=rest.join("."),actual=field(row,k);if(actual===undefined)return false;return op==="eq"?String(actual)===expected:op==="gte"?String(actual)>=expected:String(actual)<=expected;}));}
function upsertAttendance(input){return input.map(a=>{if(!students.some(s=>s.id===a.student_id&&s.status==="active"))throw Error("طالب تجريبي غير موجود");const old=attendance.find(r=>r.student_id===a.student_id&&r.attendance_date===a.attendance_date&&r.period===a.period);const row={...a,id:old?.id||newId(),updated_at:now(),section_snapshot:"شعبة تجريبية"};if(a.period){row.subject_snapshot="رياضيات (تجريبي)";row.teacher_snapshot="مدرس تجريبي";}if(old)Object.assign(old,row);else attendance.push(row);return row;});}
async function request(path,method="GET",data){const url=new URL(path,"https://demo.invalid"),name=url.pathname.slice("/rest/v1/".length),q=url.searchParams;let result;
 if(name==="rpc/nippur_save_attendance"&&method==="POST")result=upsertAttendance(data.p_rows);
 else if(method==="GET"){const rows=name==="nippur_warning_followup_2026"?candidates():tables[name];if(!rows)throw Error("هذه الوظيفة غير متاحة في الاختبار المعزول");const start=Number(q.get("offset")||0),limit=Number(q.get("limit")||1000);result=filtered(rows,q).slice(start,start+limit);}
 else if(name==="students"&&method==="POST"){result=data.map(r=>{if(r.student_code&&students.some(s=>s.student_code===r.student_code))throw Error("رقم تعريفي مكرر");const row={...r,id:newId(),name:r.full_name,status:"active",student_code:r.student_code||"S"+String(seq).padStart(6,"0"),updated_at:now()};students.push(row);return row;});}
 else if(name==="nippur_attendance"&&method==="POST")result=upsertAttendance(data);
 else if(name==="nippur_teacher_duty"&&method==="POST"){const old=duty.find(x=>x.teacher_id===data.teacher_id&&x.duty_date===data.duty_date);const row={...data,id:old?.id||newId()};if(old)Object.assign(old,row);else duty.push(row);result=[row];}
 else if(name==="nippur_student_warnings"&&method==="POST"){const candidate=candidates().find(x=>x.student_id===data.student_id&&x.warning_level===data.warning_level&&x.warning_status==="pending");if(!candidate)throw Error("لا يوجد إنذار تجريبي مستحق");const row={...data,id:newId(),document_number:"TEST-"+data.document_number,issued_date:now().slice(0,10),updated_at:now(),status:"issued",absence_days:candidate.total_absence_days,attendance_grade:candidate.attendance_grade};warnings.push(row);result=[row];}
 else if(method==="PATCH"&&["students","nippur_attendance","nippur_student_warnings"].includes(name)){const rows=filtered(tables[name],q);if(rows.length!==1)throw Error("تغير السجل التجريبي");const r=rows[0];if(name==="students"){history.push({id:newId(),student_id:r.id,old_section_id:r.section_id,new_section_id:data.section_id,old_status:r.status,new_status:data.status,changed_at:now()});}Object.assign(r,data);if(name==="students")r.name=r.full_name;result=rows;}
 else throw Error("هذه العملية غير متاحة في الاختبار المعزول");
 return {value:clone(result)};
}
let current=null;
function get(){return current?.valid()?current:null;}
function open(){if(get())return current;let active=true;const api=root.NippurMasarAdapter.create(async(...args)=>{if(!active)throw Error("انتهت جلسة الاختبار");return request(...args);},()=>({role:active?"admin":null}));current={api,valid:()=>active,close:()=>{active=false;}};return current;}
root.NippurMasarSession=Object.freeze({get,open,async dashboardPreview(date){const api=root.NippurMasarAdapter.create(request,()=>({role:'admin'}));return api.dashboardStats(date);},logout(){current?.close();current=null;},connect(){throw Error("لا تُستخدم حسابات حقيقية في نسخة الاختبار");}});
})(globalThis);
