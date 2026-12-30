// Lesson absences chosen inside the register, touch multi-selection, and one atomic save.
const {chromium,webkit}=require("playwright");const assert=require("node:assert/strict");
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
const p=await browser.newPage({viewport:{width:820,height:1180},hasTouch:true});const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.accept());
await p.goto("http://127.0.0.1:8765/privacy.html");
await p.evaluate(async()=>{
  localStorage.clear();document.body.innerHTML="";
  const {mountMatrix}=await import("/integration/attendance/matrix.mjs");
  const db=[{id:"r1",student_id:"s2",attendance_date:"2026-12-01",period:1,status:"absent",period_estimated:false,subject_snapshot:"فيزياء",teacher_snapshot:"مدرس أ"}];
  window.saved=[];const host=document.createElement("div");document.body.append(host);host.dataset.mode="week";
  const students=[1,2,3].map(i=>({id:"s"+i,name:"طالب "+i,section_id:"A",status:"active"}));
  window.matrixApi={identity:async()=>({userId:"u",school:"t",year:"2026-2027"}),cloudWorkingDays:async()=>[1,2,3,4,5].map(d=>({day_of_week:d,is_working_day:true,periods_count:7})),
    timetableSince:async()=>"2026-11-26",lessonsForDate:async()=>[{period_number:1,teacher_assignments:{subjects:{name:"فيزياء"},teachers:{full_name:"مدرس أ"}}},{period_number:2,teacher_assignments:{subjects:{name:"رياضيات"},teachers:{full_name:"مدرس ب"}}}],
    managedStudents:async()=>students,sectionChanges:async()=>[],listSections:async()=>[{id:"A",label:"شعبة تجريبية"}],holidays:async()=>[],
    attendanceRange:async()=>db.map(r=>({...r})),
    saveRegister:async rows=>{window.saved.push(rows);for(const r of rows){const at=db.find(x=>x.student_id===r.student_id&&x.attendance_date===r.attendance_date&&x.period===r.period);if(at)at.status=r.status;else db.push({id:"n"+db.length,...r});}return {saved:rows.length,unchanged:0,conflicts:[]};}};
  mountMatrix(host,window.matrixApi,new Date("2026-12-03T09:00:00Z"));
});
const cell=(n,d)=>p.getByRole("button",{name:new RegExp("^طالب "+n+" "+d)});
await cell(1,"2026-12-01").waitFor();
assert.equal(await cell(2,"2026-12-01").textContent(),"غ د (1)");
await p.getByRole("button",{name:"غ د غياب حصة"}).tap();await cell(1,"2026-12-01").tap();
const dialog=p.getByRole("dialog",{name:"غياب الحصص"});
await dialog.getByLabel("الحصة 1",{exact:true}).selectOption("absent");await dialog.getByLabel("الحصة 2",{exact:true}).selectOption("excused");
await dialog.getByLabel("عدد الحصص غير المحددة").fill("1");await dialog.getByRole("button",{name:"إضافة إلى المسودة"}).tap();
assert.equal(await cell(1,"2026-12-01").textContent(),"غ د (3)");
// Multi-selection with taps only: a two-tap rectangle, then one state for all of it.
await p.getByRole("button",{name:"غ غائب",exact:true}).tap();await p.getByLabel("تحديد نطاق").check();
await cell(2,"2026-12-02").tap();await cell(3,"2026-12-03").tap();
await p.getByRole("button",{name:"إلغاء التحديد (4)"}).waitFor();await p.getByRole("button",{name:"غ غائب",exact:true}).tap();
assert.equal(await cell(3,"2026-12-02").textContent(),"غ");
await p.getByRole("button",{name:"تراجع"}).tap();assert.equal(await cell(3,"2026-12-02").textContent(),"—");
await p.getByRole("button",{name:"حفظ التعديلات (3)"}).tap();await p.getByText("تم حفظ 3 سجلاً").waitFor();
const [rows]=await p.evaluate(()=>window.saved);
assert.deepEqual(rows.map(r=>[r.period,r.status,r.period_estimated]).sort((a,b)=>a[0]-b[0]),[[1,"absent",false],[2,"excused",false],[12,"absent",true]]);
assert.equal(await cell(1,"2026-12-01").textContent(),"غ د (3)");
// With the absent brush, a cell that holds lessons shows them and changes nothing by itself.
await p.getByLabel("تحديد متعدد").uncheck();
await cell(1,"2026-12-01").tap();await dialog.waitFor();
assert.equal(await cell(1,"2026-12-01").textContent(),"غ د (3)");
await dialog.getByRole("button",{name:"تسجيل غياب اليوم كاملاً"}).tap();
assert.equal(await cell(1,"2026-12-01").textContent(),"غ +3");
await cell(1,"2026-12-01").tap();await dialog.getByRole("button",{name:"إلغاء تعديلات هذا اليوم غير المحفوظة"}).tap();
assert.equal(await cell(1,"2026-12-01").textContent(),"غ د (3)");
// A second tap takes an unsaved mark back.
await cell(1,"2026-12-02").tap();assert.equal(await cell(1,"2026-12-02").textContent(),"غ");
await cell(1,"2026-12-02").tap();assert.equal(await cell(1,"2026-12-02").textContent(),"—");
assert.deepEqual(errors,[]);console.log(engine.name()+" lesson absences and touch selection passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
