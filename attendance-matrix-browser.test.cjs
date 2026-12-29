const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
const mock=`const db=JSON.parse(sessionStorage.db||'{"s1|2026-10-04":"excused"}');window.batches=[];
const api={listStudents:async()=>[{id:'s1',name:'طالب أول',section_id:'A'},{id:'s2',name:'طالب ثان',section_id:'A'}],managedStudents:async()=>[],listSections:async()=>[{id:'A',label:'شعبة تجريبية'}],
 cloudWorkingDays:async()=>[1,2,3,4,5].map(d=>({day_of_week:d,is_working_day:true,periods_count:7})),
 attendanceRange:async()=>Object.entries(db).map(([k,status])=>({student_id:k.split('|')[0],attendance_date:k.split('|')[1],period:0,status})),
 saveAttendance:async rows=>{window.batches.push(rows.length);for(const r of rows)db[r.studentId+'|'+r.date]=r.status;sessionStorage.db=JSON.stringify(db);}};
window.NippurMasarSession={get:()=>null,logout:()=>{},connect:async()=>({api})};`;
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
 const p=await (await browser.newContext({serviceWorkers:"block",viewport:{width:820,height:1180}})).newPage();const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.accept());
 await p.route("**/student-affairs-masar-session.js*",r=>r.fulfill({contentType:"application/javascript",body:mock}));
 const open=async()=>{await p.goto(base+"student-affairs.html?tab=absences");await p.locator("[data-student-cloud]").click();
  await p.locator('input[type="email"]').fill("test@example.test");await p.locator('input[type="password"]').fill("test-only");await p.locator('input[type="password"]').press("Enter");
  const mode=p.getByLabel("نوع الدفتر");await mode.waitFor({state:"attached"});
  await mode.evaluate(el=>{for(let d=el.closest("details");d;d=d.parentElement.closest("details"))d.open=true;const panel=el.closest(".student-tab-panel");if(panel?.hidden){const i=[...panel.parentElement.querySelectorAll(":scope > .student-tab-panel")].indexOf(panel);document.querySelectorAll(".student-tabs button")[i].click();}});
  await p.getByRole("button",{name:"شهري",exact:true}).click();await p.getByLabel("تاريخ الدفتر").fill("2026-10-15");await p.getByRole("button",{name:/حفظ التعديلات/}).waitFor();await p.getByRole("button",{name:/^طالب أول 2026-10-05/}).waitFor();};
 const cell=(name,date)=>p.getByRole("button",{name:new RegExp("^"+name+" "+date)});
 const press=name=>p.getByRole("button",{name,exact:true}).click();
 await open();await cell("طالب أول","2026-10-05").click();await cell("طالب ثان","2026-10-06").click();
 await open();assert.equal(await cell("طالب أول","2026-10-05").textContent(),"غ","draft not restored");
 await press("غير المسجلين حاضر");await press("حفظ التعديلات (41)");await p.getByText("تم حفظ 41 سجلاً").waitFor();
 await open();assert.equal(await cell("طالب ثان","2026-10-06").textContent(),"غ");assert.equal(await cell("طالب أول","2026-10-04").textContent(),"م");
 await cell("طالب أول","2026-10-04").click();await press("حفظ التعديلات (1)");await p.getByText(/ستستبدل 1/).waitFor();assert.equal(await p.evaluate(()=>window.batches.length),0);
 await p.getByLabel("أؤكد استبدال السجلات المحفوظة").check();await press("حفظ التعديلات (1)");await p.getByText("تم حفظ 1 سجلاً").waitFor();
 assert.deepEqual(errors,[]);console.log(engine.name()+" monthly register passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
