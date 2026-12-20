const test=require("node:test"),assert=require("node:assert/strict");
globalThis.NippurStudentAffairs=require("./student-affairs-core.js");
require("./student-affairs-masar.js");
function fixture(role="admin"){const calls=[];const api=globalThis.NippurMasarAdapter.create(async(...args)=>{calls.push(args);return {value:args[0].includes("sections?")?[{id:"section-a",name:"أ",grades:{name:"الخامس العلمي"},academic_years:{name:"2026-2027"}}]:[]};},()=>({role}));return {api,calls};}
test("canonical sections",async()=>{const {api}=fixture();assert.deepEqual(await api.listSections(),[{id:"section-a",label:"الخامس العلمي — أ"}]);});
test("roster uses original students table",async()=>{const {api,calls}=fixture();await api.addStudents([{name:"طالب",sectionId:"section-a"}]);assert.deepEqual(calls[1][2],[{full_name:"طالب",section_id:"section-a"}]);});
test("unknown section rejected",async()=>{const {api,calls}=fixture();await assert.rejects(api.addStudents([{name:"طالب",sectionId:"other"}]));assert.equal(calls.length,1);});
test("attendance matches deployed unique constraint",async()=>{const {api,calls}=fixture();await api.saveAttendance([{studentId:"s",date:"2026-12-19",period:null,status:"absent"}]);assert.equal(calls[0][0],"/rest/v1/rpc/nippur_save_attendance");assert.equal(calls[0][1],"POST");const row=calls[0][2].p_rows[0];assert.equal(row.period,0);assert.equal(row.status,"absent");assert.equal(row.student_id,"s");assert.equal("subject_snapshot" in row,false);assert.equal("school_id" in row,false);});
test("teacher denied",async()=>{const {api,calls}=fixture("teacher");await assert.rejects(api.listStudents());assert.equal(calls.length,0);});

test("cloud timetable is read-only, year-scoped and paginated",async()=>{const calls=[];const api=globalThis.NippurMasarAdapter.create(async(...args)=>{calls.push(args);return {value:args[0].endsWith("offset=0")?Array.from({length:500},(_,i)=>({id:String(i)})):[{id:"last"}]};},()=>({role:"admin"}));assert.equal((await api.cloudTimetable()).length,501);assert.equal(calls.length,2);for(const [path,method,data] of calls){assert.match(path,/academic_years.name=eq.2026-2027/);assert.match(path,/is_active=eq.true/);assert.ok(method===undefined||method==="GET");assert.equal(data,undefined);}assert.match(calls[1][0],/offset=500$/);});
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
test("lesson date resolves Thursday to day five",async()=>{const {api,calls}=fixture();await api.lessonsForDate("11111111-1111-1111-1111-111111111111","2026-12-17");assert.match(calls[0][0],/day_of_week=eq\.5&/);assert.match(calls[0][0],/start_date=lte\.2026-12-17/);});
test("invalid lesson date rejected before network",async()=>{const {api,calls}=fixture();await assert.rejects(api.lessonsForDate("11111111-1111-1111-1111-111111111111","2026-02-30"));assert.equal(calls.length,0);});

test("active roster paginates beyond 1000 students",async()=>{const calls=[];const api=globalThis.NippurMasarAdapter.create(async(path)=>{calls.push(path);const offset=Number(path.split("offset=")[1]);return {value:Array.from({length:offset<1000?500:1},(_,i)=>({id:String(offset+i)}))};},()=>({role:"admin"}));assert.equal((await api.listStudents()).length,1001);assert.equal(calls.length,3);assert.match(calls[2],/offset=1000$/);});
