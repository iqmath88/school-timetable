const test=require("node:test"),assert=require("node:assert/strict");
globalThis.NippurStudentAffairs=require("./student-affairs-core.js");
require("./student-affairs-masar.js");
function fixture(role="admin"){const calls=[];const api=globalThis.NippurMasarAdapter.create(async(...args)=>{if(args[0].includes("academic_years?"))return {value:[{id:"y",name:"2026-2027"}]};calls.push(args);return {value:args[0].includes("sections?")?[{id:"section-a",name:"أ",grades:{name:"الخامس العلمي"},academic_years:{name:"2026-2027"}}]:[]};},()=>({role}));return {api,calls};}
test("canonical sections",async()=>{const {api}=fixture();assert.deepEqual(await api.listSections(),[{id:"section-a",label:"الخامس العلمي — أ"}]);});
test("roster uses original students table",async()=>{const {api,calls}=fixture();await api.addStudents([{name:"طالب",sectionId:"section-a"}]);assert.deepEqual(calls[1][2],[{full_name:"طالب",section_id:"section-a"}]);});
test("unknown section rejected",async()=>{const {api,calls}=fixture();await assert.rejects(api.addStudents([{name:"طالب",sectionId:"other"}]));assert.equal(calls.length,1);});
test("attendance matches deployed unique constraint",async()=>{const {api,calls}=fixture();await api.saveAttendance([{studentId:"s",date:"2026-12-20",period:null,status:"absent"}]);assert.equal(calls[0][0],"/rest/v1/rpc/nippur_save_attendance");assert.equal(calls[0][1],"POST");const row=calls[0][2].p_rows[0];assert.equal(row.period,0);assert.equal(row.status,"absent");assert.equal(row.student_id,"s");assert.equal("subject_snapshot" in row,false);assert.equal("school_id" in row,false);});
test("teacher denied",async()=>{const {api,calls}=fixture("teacher");await assert.rejects(api.listStudents());assert.equal(calls.length,0);});

test("cloud timetable is read-only, year-scoped and paginated",async()=>{const calls=[];const api=globalThis.NippurMasarAdapter.create(async(...args)=>{if(args[0].includes("academic_years?select=id"))return {value:[{id:"y",name:"2026-2027"}]};calls.push(args);return {value:args[0].endsWith("offset=0")?Array.from({length:500},(_,i)=>({id:String(i)})):[{id:"last"}]};},()=>({role:"admin"}));assert.equal((await api.cloudTimetable()).length,501);assert.equal(calls.length,2);for(const [path,method,data] of calls){assert.match(path,/academic_years.name=eq.2026-2027/);assert.match(path,/is_active=eq.true/);assert.ok(method===undefined||method==="GET");assert.equal(data,undefined);}assert.match(calls[1][0],/offset=500$/);});
test("cloud timetable denies non-admin without network",async()=>{const {api,calls}=fixture("teacher");await assert.rejects(api.cloudTimetable());assert.equal(calls.length,0);});
test("cloud timetable rejects malformed response",async()=>{const api=globalThis.NippurMasarAdapter.create(async()=>({value:{error:"bad"}}),()=>({role:"admin"}));await assert.rejects(api.cloudTimetable());});

const migrationPlan=require("./student-affairs-migration-plan.js");
const assignment={teacher_id:"t",subject_id:"s",section_id:"c",weekly_periods:5};
test("migration preserves matching cloud assignment",()=>{const p=migrationPlan.plan([assignment],[assignment]);assert.equal(p.rows[0].decision,"keep");assert.equal(p.writeAllowed,false);});
test("migration blocks every duplicate local assignment",()=>{assert.equal(migrationPlan.plan([assignment,assignment],[]).blocked,2);});
test("migration blocks conflicting cloud loads",()=>{assert.equal(migrationPlan.plan([assignment],[{...assignment,weekly_periods:4}]).blocked,1);});
test("migration candidate never enables writing",()=>{const p=migrationPlan.plan([assignment],[]);assert.equal(p.rows[0].decision,"candidate");assert.equal(p.writeAllowed,false);});
test("migration blocks invalid weekly periods",()=>{assert.equal(migrationPlan.plan([{...assignment,weekly_periods:13}],[]).blocked,1);});
test("migration blocks duplicate cloud assignments",()=>{assert.equal(migrationPlan.plan([assignment],[assignment,assignment]).blocked,1);});

test("migration preparation refuses blocked rows",()=>assert.throws(()=>migrationPlan.prepare([assignment,assignment],[])));
test("migration revalidation rejects changed cloud baseline",()=>{const p=migrationPlan.prepare([assignment],[]);assert.throws(()=>migrationPlan.revalidate(p,[assignment],[assignment]));});
test("migration revalidation rejects changed source",()=>{const p=migrationPlan.prepare([assignment],[]);assert.throws(()=>migrationPlan.revalidate(p,[{...assignment,weekly_periods:6}],[]));});
test("migration revalidation rejects tampered candidates",()=>{const p=migrationPlan.prepare([assignment],[]);p.candidates[0].weekly_periods=8;assert.throws(()=>migrationPlan.revalidate(p,[assignment],[]));});
test("migration revalidation remains read-only",()=>{const p=migrationPlan.prepare([assignment],[]);assert.equal(migrationPlan.revalidate(p,[assignment],[]).writeAllowed,false);});

const scheduleAssignments=[{id:"a",teacher_id:"t",section_id:"c"},{id:"b",teacher_id:"t",section_id:"d"},{id:"e",teacher_id:"u",section_id:"c"}];
const scheduleDays=[{day_of_week:1,is_working_day:true,periods_count:7}];
const lesson={assignment_id:"a",day_of_week:1,period_number:2};
const schedulePlan=(l,r)=>migrationPlan.timetablePlan(l,r,scheduleAssignments,scheduleDays);
test("schedule keeps exact existing lesson",()=>assert.equal(schedulePlan([lesson],[lesson]).rows[0].decision,"keep"));
test("schedule rejects teacher conflict",()=>assert.equal(schedulePlan([lesson],[{...lesson,assignment_id:"b"}]).blocked,1));
test("schedule rejects section conflict",()=>assert.equal(schedulePlan([lesson],[{...lesson,assignment_id:"e"}]).blocked,1));
test("schedule rejects all local collisions",()=>assert.equal(schedulePlan([lesson,{...lesson,assignment_id:"b"}],[]).blocked,2));
test("schedule rejects invalid day or period",()=>assert.equal(schedulePlan([{...lesson,period_number:8},{...lesson,day_of_week:2}],[]).blocked,2));
test("schedule candidate remains read only",()=>{const p=schedulePlan([lesson],[]);assert.equal(p.rows[0].decision,"candidate");assert.equal(p.writeAllowed,false);});

test("duplicate attendance batch rejected before network",async()=>{const {api,calls}=fixture();const row={studentId:"s",date:"2026-12-19",period:1,status:"absent"};await assert.rejects(api.saveAttendance([row,row]));assert.equal(calls.length,0);});
test("attendance write denies teacher",async()=>{const {api,calls}=fixture("teacher");await assert.rejects(api.saveAttendance([{studentId:"s",date:"2026-12-19",period:1,status:"absent"}]));assert.equal(calls.length,0);});
test("lesson date resolves Thursday to day five",async()=>{const {api,calls}=fixture();await api.lessonsForDate("11111111-1111-1111-1111-111111111111","2026-12-17");assert.equal(calls[0][0],"/rest/v1/rpc/nippur_lessons_on");assert.equal(calls[0][1],"POST");assert.deepEqual(calls[0][2],{p_section:"11111111-1111-1111-1111-111111111111",p_date:"2026-12-17"});});
test("invalid lesson date rejected before network",async()=>{const {api,calls}=fixture();await assert.rejects(api.lessonsForDate("11111111-1111-1111-1111-111111111111","2026-02-30"));assert.equal(calls.length,0);});

test("active roster paginates beyond 1000 students",async()=>{const calls=[];const api=globalThis.NippurMasarAdapter.create(async(path)=>{calls.push(path);const offset=Number(path.split("offset=")[1]);return {value:Array.from({length:offset<1000?500:1},(_,i)=>({id:String(offset+i)}))};},()=>({role:"admin"}));assert.equal((await api.listStudents()).length,1001);assert.equal(calls.length,3);assert.match(calls[2],/offset=1000$/);});

const warningId="11111111-1111-1111-1111-111111111111";
const oldWarning={id:warningId,academic_year:"2026-2027",status:"issued",updated_at:"2026-12-19T00:00:00Z",issued_date:"2026-12-19",notes:"ملاحظة أصلية"};
function warningFixture(role="admin",rows=[{id:warningId}]){const calls=[];const api=globalThis.NippurMasarAdapter.create(async(...args)=>{if(args[0].includes("academic_years?select=id"))return {value:[{id:"y",name:"2026-2027"}]};calls.push(args);return {value:rows};},()=>({role}));return {api,calls};}
test("warning issue writes only the warning table; server computes absence snapshot",async()=>{const {api,calls}=warningFixture();await api.issueWarning({student_id:warningId,warning_level:1}," 17 ");assert.equal(calls[0][0],"/rest/v1/nippur_student_warnings");assert.equal(calls[0][1],"POST");assert.equal(calls[0][2].document_number,"17");});
test("warning notification validates date and uses optimistic lock",async()=>{const {api,calls}=warningFixture();await assert.rejects(api.notifyWarning(oldWarning,"2026-02-30","phone"));assert.equal(calls.length,0);await api.notifyWarning(oldWarning,"2026-12-19","written");assert.match(calls[0][0],/academic_year=eq.2026-2027&status=eq.issued&updated_at=eq./);assert.deepEqual(calls[0][2],{status:"notified",notified_date:"2026-12-19",notification_method:"written"});});
test("warning cancellation preserves notes, requires reason and writes status only",async()=>{const {api,calls}=warningFixture();await assert.rejects(api.cancelWarning(oldWarning," "));await assert.rejects(api.cancelWarning({...oldWarning,status:"cancelled"},"سبب"));assert.equal(calls.length,0);await api.cancelWarning({...oldWarning,status:"notified"},"تصحيح");assert.match(calls[0][0],/status=eq.notified&updated_at=eq./);assert.equal(calls[0][1],"PATCH");assert.deepEqual(calls[0][2],{status:"cancelled",notes:"ملاحظة أصلية\nسبب الإلغاء: تصحيح"});});
test("warning stale update and non-admin writes are rejected",async()=>{const {api}=warningFixture("admin",[]);await assert.rejects(api.cancelWarning(oldWarning,"سبب"));const denied=warningFixture("teacher");await assert.rejects(denied.api.issueWarning({student_id:warningId,warning_level:1},"1"));await assert.rejects(denied.api.notifyWarning(oldWarning,"2026-12-19","phone"));await assert.rejects(denied.api.cancelWarning(oldWarning,"سبب"));assert.equal(denied.calls.length,0);});

test("student scores read selected UUID only and period; non-admin denied",async()=>{
const id="12345678-1234-1234-1234-123456789abc";const {api,calls}=fixture();await api.studentScores(id,"2026-09-01","2026-12-20");assert.equal(calls.length,1);assert.match(calls[0][0],new RegExp("student_id=eq."+id));assert.match(calls[0][0],/exams.exam_date=gte.2026-09-01&exams.exam_date=lte.2026-12-20/);assert.equal(calls[0][1],undefined);await assert.rejects(api.studentScores("x","2026-09-01","2026-12-20"));assert.equal(calls.length,1);const denied=fixture("teacher");await assert.rejects(denied.api.studentScores(id,"2026-09-01","2026-12-20"));assert.equal(denied.calls.length,0);
});

test("individual student creation validates optional code and personal profile",async()=>{const {api,calls}=fixture();await api.addStudents([{name:"طالب جديد",sectionId:"section-a",code:"S000002",profile:{gender:"male",birth_date:"2010-01-01",parent_name:"ولي تجريبي",parent_phone:"000000",address:"عنوان"}}]);assert.equal(calls[1][1],"POST");assert.deepEqual(calls[1][2],[{full_name:"طالب جديد",section_id:"section-a",student_code:"S000002",gender:"male",birth_date:"2010-01-01",parent_name:"ولي تجريبي",parent_phone:"000000",address:"عنوان"}]);});
test("invalid identity or birth date prevents creation",async()=>{for(const row of [{code:"wrong"},{profile:{birth_date:"2010-02-30"}}]){const {api,calls}=fixture();await assert.rejects(api.addStudents([{name:"طالب",sectionId:"section-a",...row}]));assert.equal(calls.length,1);}});
test("non-admin cannot add or update students",async()=>{const {api,calls}=fixture("teacher");await assert.rejects(api.addStudents([{name:"طالب",sectionId:"section-a"}]));await assert.rejects(api.updateStudent({},{}));assert.equal(calls.length,0);});

test("student edit patches only the selected current record and preserves its ID",async()=>{const calls=[];const id="12345678-1234-1234-1234-123456789abc";const api=globalThis.NippurMasarAdapter.create(async(...args)=>{if(args[0].includes("academic_years?"))return {value:[{id:"y",name:"2026-2027"}]};calls.push(args);return {value:args[0].includes("sections?")?[{id:"section-a",name:"أ",grades:{name:"الخامس العلمي"},academic_years:{name:"2026-2027"}}]:[{id}]};},()=>({role:"admin"}));const old={id,updated_at:"2026-12-20T10:00:00Z"};await api.updateStudent(old,{name:"طالب معدل",sectionId:"section-a",status:"active"});assert.equal(calls[1][1],"PATCH");assert.ok(calls[1][0].includes("students?id=eq."+id+"&updated_at=eq."));assert.equal("id" in calls[1][2],false);assert.equal("student_code" in calls[1][2],false);assert.equal(calls.length,2);});

test("the active year of the database scopes every query",async()=>{const calls=[];const api=globalThis.NippurMasarAdapter.create(async path=>{calls.push(path);return {value:path.includes("academic_years?")?[{id:"y2",name:"2027-2028"}]:[]};},()=>({role:"admin"}));
 await api.listSections();await api.cloudWorkingDays();assert.ok(calls.slice(1).every(p=>p.includes("2027-2028")&&!p.includes("2026-2027")));assert.equal(calls.filter(p=>p.includes("academic_years?select=id")).length,1);
 await assert.rejects(api.warningFollowup(),/تحديث قاعدة البيانات/);});
test("no or two active years stop instead of guessing, and the lookup is retried",async()=>{let rows=[];const api=globalThis.NippurMasarAdapter.create(async()=>({value:rows}),()=>({role:"admin"}));
 await assert.rejects(api.academicYear());rows=[{name:"2026-2027"},{name:"2027-2028"}];await assert.rejects(api.academicYear());rows=[{name:"2026-2027"}];assert.equal((await api.academicYear()).name,"2026-2027");});

test("save sends the value the user saw and explains a server conflict",async()=>{const {api,calls}=fixture();await api.saveAttendance([{studentId:"s",date:"2026-12-20",period:null,status:"absent",expected:""},{studentId:"t",date:"2026-12-20",period:null,status:"absent"}]);const sent=calls[0][2].p_rows;assert.equal(sent[0].expected,"");assert.equal("expected" in sent[1],false);
 const failing=globalThis.NippurMasarAdapter.create(async()=>{throw Error("ATTENDANCE_CONFLICT");},()=>({role:"admin"}));await assert.rejects(failing.saveAttendance([{studentId:"s",date:"2026-12-20",period:null,status:"absent",expected:""}]),/جهاز آخر/);});
