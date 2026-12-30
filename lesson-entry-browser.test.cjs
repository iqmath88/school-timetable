const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
// The mock behaves like the database: the subject is fixed when the record is first inserted.
const mock=`window.table={2:'رياضيات',3:'فيزياء'};window.records=[];window.batches=0;
const api={holidays:async()=>JSON.parse(sessionStorage.holidays||'[]'),timetableSince:async()=>'2026-11-26',academicYear:async()=>({id:'y',name:'2026-2027'}),listStudents:async()=>[{id:'s1',name:'علي',section_id:'A'}],managedStudents:async()=>[{id:'s1',name:'علي',section_id:'A',status:'active'}],sectionChanges:async()=>[],listSections:async()=>[{id:'A',label:'شعبة تجريبية'}],
 cloudWorkingDays:async()=>[1,2,3,4,5].map(d=>({day_of_week:d,is_working_day:true,periods_count:7})),attendanceRange:async()=>window.records,identity:()=>({userId:'u',school:'t',year:'2026-2027'}),
 lessonsForDate:async()=>Object.entries(window.table).map(([p,name])=>({period_number:Number(p),teacher_assignments:{subjects:{name},teachers:{full_name:'مدرس '+name}}})),
 studentHistory:async()=>window.records,
 saveAttendance:async rows=>{window.batches++;for(const r of rows){const old=window.records.find(x=>x.attendance_date===r.date&&x.period===r.period);if(old)old.status=r.status;else window.records.push({student_id:r.studentId,attendance_date:r.date,period:r.period,status:r.status,subject_snapshot:window.table[r.period],teacher_snapshot:'مدرس '+window.table[r.period]});}}};
window.NippurMasarSession={get:()=>null,logout:()=>{},connect:async()=>({api})};`;
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
 const p=await (await browser.newContext({serviceWorkers:"block",viewport:{width:820,height:1180}})).newPage();const errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.route("**/student-affairs-masar-session.js*",r=>r.fulfill({contentType:"application/javascript",body:mock}));
 await p.goto(base+"student-affairs.html?tab=absences");await p.locator("[data-student-cloud]").click();
 await p.getByPlaceholder("اسم المستخدم أو البريد").fill("test@example.test");await p.locator('input[type="password"]').fill("test-only");await p.locator('input[type="password"]').press("Enter");
 await p.locator(".student-tabs button",{hasText:"الغياب"}).click();
 await p.getByText("تسجيل غياب درس لطالب",{exact:true}).click();
 const press=name=>p.getByRole("button",{name,exact:true}).click();
 await p.getByLabel("طالب غياب الدرس").selectOption("s1");
 await p.getByLabel("تاريخ غياب الدرس").fill("2026-12-07");
 await p.getByLabel("أرقام الحصص").fill("٢");await press("عرض المادة");
 await p.getByText("الحصة 2: رياضيات — مدرس رياضيات",{exact:true}).waitFor();
 assert.equal(await p.evaluate(()=>window.batches),0,"preview wrote");
 await press("حفظ غياب الدرس");await p.getByText("تم الحفظ",{exact:true}).waitFor();
 // The timetable changes afterwards: the stored record still says mathematics.
 await p.evaluate(()=>window.table={2:'كيمياء'});
 await p.getByLabel("حالة غياب الدرس").selectOption("excused");await press("عرض المادة");
 await p.getByText(/مسجلة سابقاً — الحصة 2: غائب — رياضيات/).waitFor();
 await press("حفظ غياب الدرس");await p.getByText("الحصة 2: مجاز — رياضيات — مدرس رياضيات",{exact:true}).waitFor();
 // A lesson that does not exist stops the whole entry.
 await p.getByLabel("أرقام الحصص").fill("7");await press("عرض المادة");await p.getByText(/لا توجد حصة رقم 7/).waitFor();
 assert.ok(await p.getByRole("button",{name:"حفظ غياب الدرس",exact:true}).isDisabled());
 // Before the timetable record starts, no subject is shown or guessed.
 await p.getByLabel("تاريخ غياب الدرس").fill("2026-10-05");await p.waitForTimeout(300);await p.getByLabel("أرقام الحصص").fill("2");await press("عرض المادة");
 await p.getByText("الحصة 2: المادة غير موثقة",{exact:true}).waitFor();await p.getByText(/سيُحفظ الغياب دون مادة/).waitFor();
 assert.deepEqual(errors,[]);console.log(engine.name()+" single lesson entry passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
