// Regular, external and dropped students: the administration's choice, the attendance register and the marks.
const {chromium,webkit}=require("playwright");const assert=require("node:assert/strict");
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
const p=await browser.newPage({viewport:{width:1180,height:820},serviceWorkers:"block"});const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.accept());
await p.goto("http://127.0.0.1:8765/privacy.html");
await p.evaluate(async()=>{
  document.body.innerHTML="";document.documentElement.dir="rtl";
  const {mountStudyType}=await import("/integration/students/study-type.mjs"),{mountMatrix}=await import("/integration/attendance/matrix.mjs"),
    {mountMarks}=await import("/integration/marks/marks.mjs"),{createMarksData}=await import("/integration/marks/marks-data.mjs");
  const people=window.people=[["a","أحمد منتظم","regular"],["b","باسم منتسب","external"],["c","جاسم تارك","dropped"]].map(([id,name,study_type])=>({id,name,study_type,section_id:"c5",status:"active"}));
  const api={listSections:async()=>[{id:"c5",label:"الخامس العلمي — أ"}],managedStudents:async()=>people.map(x=>({...x})),
    setStudyType:async(id,type)=>{people.find(x=>x.id===id).study_type=type;return {study_type:type};},
    identity:async()=>({userId:"u1",school:"t",year:"2026-2027"}),cloudWorkingDays:async()=>[1,2,3,4,5].map(day_of_week=>({day_of_week,is_working_day:true,periods_count:7})),
    academicYear:async()=>({name:"2026-2027",start_date:"2026-10-04"}),timetableSince:async()=>"2026-10-04",sectionChanges:async()=>[],attendanceRange:async()=>[],holidays:async()=>[]};
  const box=(id,tag="div")=>{const n=document.createElement(tag);n.id=id;document.body.append(n);return n;};
  mountStudyType(box("types","details"),api);
  const matrix=box("matrix");matrix.dataset.mode="week";mountMatrix(matrix,api);
  window.saved=[];
  const request=async(path,method="GET",data)=>{
    if(path.includes("rpc/nippur_save_marks")){window.saved.push(data);return {saved:data.p_rows.length};}
    if(/nippur_record_layouts|nippur_term_rules|nippur_marks_settings|nippur_identity/.test(path))return [];
    if(path.includes("academic_years"))return [{id:"y",name:"2026-2027"}];
    if(path.includes("sections"))return [{id:"c5",name:"أ",academic_year_id:"y",grades:{name:"الخامس العلمي",level:5}}];
    if(path.includes("teacher_assignments"))return [{section_id:"c5",subject_id:"m",teachers:{full_name:"مدرس تجريبي"}}];
    if(path.includes("subjects"))return [{id:"m",name:"الرياضيات"}];
    if(path.includes("students"))return people.map(x=>({id:x.id,full_name:x.name,study_type:x.study_type}));
    return [];
  };
  await mountMarks(box("marks"),createMarksData(request),{admin:false});
});
// The attendance register lists all three; only the regular one has cells to mark.
const grid=p.locator("#matrix tbody tr");await grid.nth(2).waitFor({timeout:8000}).catch(async e=>{console.log((await p.locator("#matrix").textContent()).slice(0,600),errors);throw e;});
assert.ok(await grid.nth(0).locator("td button").count()>0);
for(const [i,word] of [[1,"انتساب"],[2,"تارك"]]){assert.equal(await grid.nth(i).locator("td button").count(),0);assert.ok((await grid.nth(i).textContent()).includes(word+" — غير مطالب بالحضور"));}
// Marks: the external student has the paper only, the dropped one nothing.
const marks=p.locator("#marks");await marks.getByLabel("السجل",{exact:true}).selectOption("record");
const rows=marks.locator("tbody tr");await rows.nth(1).locator('[data-field="m11.exam"]').waitFor();
assert.equal(await rows.nth(0).locator('[data-field="m11.d1"]').count(),1);
assert.equal(await rows.nth(1).locator('[data-field="m11.d1"],[data-field="m11.d2"]').count(),0);
assert.equal(await rows.nth(1).locator('[data-calc="m11.daily"]').textContent(),"انتساب");
assert.ok((await rows.nth(1).locator("td.name").textContent()).endsWith("(انتساب)"));
assert.equal(await rows.nth(2).locator("input").count(),0);
await rows.nth(1).locator('[data-field="m11.exam"]').fill("77");assert.equal(await rows.nth(1).locator('[data-calc="m11"]').textContent(),"77");
await marks.getByRole("button",{name:"حفظ الدرجات"}).click();await p.waitForFunction(()=>window.saved.length>0);
assert.deepEqual(await p.evaluate(()=>window.saved[0].p_rows.map(r=>[r.student_id,r.m11])),[["b",77]]);
await marks.getByLabel("السجل",{exact:true}).selectOption("register");
await marks.locator('tbody tr:nth-child(3) [data-calc="state"]').getByText("تارك").waitFor();
// The administration changes a type beside the name and it is saved at once.
await p.locator("#types summary").click();await p.getByText("منتظم: 1 — انتساب: 1 — تارك: 1").waitFor();
await p.getByLabel("نوع دراسة أحمد منتظم").selectOption("external");await p.getByText("منتظم: 0 — انتساب: 2 — تارك: 1").waitFor();
assert.equal(await p.evaluate(()=>window.people[0].study_type),"external");
await p.getByRole("button",{name:"من تنطبق عليه قاعدة الترك؟"}).click();await p.getByText("لا يوجد طالب تنطبق عليه القاعدة",{exact:false}).waitFor();
assert.deepEqual(errors,[]);console.log(engine.name()+" study types passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
