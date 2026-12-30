const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
const mock=`const db=JSON.parse(sessionStorage.db||'{"s1|2026-10-04":"excused"}');window.batches=[];
const api={timetableSince:async()=>'2026-11-26',lessonsForDate:async()=>[],saveRegister:async rows=>{window.batches.push(rows.length);for(const r of rows)db[r.student_id+'|'+r.attendance_date]=r.status;sessionStorage.db=JSON.stringify(db);return {saved:rows.length,unchanged:0,conflicts:[]};},holidays:async()=>JSON.parse(sessionStorage.holidays||'[]'),identity:()=>({userId:localStorage.testUser||'u1',school:'t',year:'2026-2027'}),listAttendance:async date=>Object.entries(db).filter(([k])=>k.split('|')[1]===date).map(([k,status])=>({student_id:k.split('|')[0],period:0,status})),academicYear:async()=>({id:'y',name:'2026-2027',start_date:'2026-09-17',end_date:'2027-05-17'}),listStudents:async()=>[{id:'s1',name:'طالب أول',section_id:'A'},{id:'s2',name:'طالب ثان',section_id:'A'}],managedStudents:async()=>[{id:'s1',name:'طالب أول',section_id:'A',status:'active'},{id:'s2',name:'طالب ثان',section_id:'A',status:'active'}],sectionChanges:async()=>JSON.parse(sessionStorage.moves||'[]'),listSections:async()=>[{id:'A',label:'شعبة تجريبية'}],
 cloudWorkingDays:async()=>[1,2,3,4,5].map(d=>({day_of_week:d,is_working_day:true,periods_count:7})),
 attendanceRange:async()=>Object.entries(db).map(([k,status])=>({student_id:k.split('|')[0],attendance_date:k.split('|')[1],period:0,status})),
 saveAttendance:async rows=>{window.batches.push(rows.length);for(const r of rows)db[r.studentId+'|'+r.date]=r.status;sessionStorage.db=JSON.stringify(db);}};
window.NippurMasarSession={get:()=>null,logout:()=>{},connect:async()=>({api})};`;
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
 const p=await (await browser.newContext({serviceWorkers:"block",viewport:{width:820,height:1180}})).newPage();const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.accept());
 await p.route("**/student-affairs-masar-session.js*",r=>r.fulfill({contentType:"application/javascript",body:mock}));
 const open=async()=>{await p.goto(base+"student-affairs.html?tab=absences");await p.locator("[data-student-cloud]").click();
  await p.getByPlaceholder("اسم المستخدم أو البريد").fill("test@example.test");await p.locator('input[type="password"]').fill("test-only");await p.locator('input[type="password"]').press("Enter");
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
 // Another device changes a cell after it was drafted: nothing is written until the user chooses.
 const server=(k,v)=>p.evaluate(([k,v])=>{db[k]=v;sessionStorage.db=JSON.stringify(db);},[k,v]);
 const stored=k=>p.evaluate(k=>JSON.parse(sessionStorage.db)[k],k);
 const notices=p.locator("[data-notices]");
 await p.getByRole("button",{name:"م مجاز",exact:true}).click();await cell("طالب أول","2026-10-07").click();await cell("طالب ثان","2026-10-07").click();
 await server("s1|2026-10-07","absent");await p.getByLabel("أؤكد استبدال السجلات المحفوظة").check().catch(()=>{});
 const before=await p.evaluate(()=>window.batches.length);
 await press("حفظ التعديلات (2)");await p.getByText(/عدّل جهاز آخر/).waitFor();assert.equal(await p.evaluate(()=>window.batches.length),before);
 assert.equal(await stored("s1|2026-10-07"),"absent");
 // The conflict survives a reload because the original base is stored with the draft.
 await open();await notices.getByText(/تعارض في 1/).waitFor();await press("حفظ التعديلات (2)");await p.getByText("اختر لكل خلية متعارضة قبل الحفظ").waitFor();
 await press("خذ المحفوظ");assert.equal(await cell("طالب أول","2026-10-07").textContent(),"غ");
 await p.getByLabel("أؤكد استبدال السجلات المحفوظة").check();await press("حفظ التعديلات (1)");await p.getByText("تم حفظ 1 سجلاً").waitFor();
 assert.equal(await stored("s1|2026-10-07"),"absent");
 // A draft of one account is invisible to another and comes back for its owner.
 await p.getByRole("button",{name:"م مجاز",exact:true}).click();await cell("طالب أول","2026-10-11").click();
 await p.evaluate(()=>localStorage.testUser="u2");await open();assert.equal(await cell("طالب أول","2026-10-11").textContent(),"✓");
 await p.evaluate(()=>delete localStorage.testUser);await open();assert.equal(await cell("طالب أول","2026-10-11").textContent(),"م");
 // Month and week views share the draft of the same section.
 await press("أسبوعي");await p.getByLabel("تاريخ الدفتر").fill("2026-10-11");await p.getByRole("button",{name:"حفظ التعديلات (1)",exact:true}).waitFor();
 // Drafts from 1.0.0 are offered, never applied silently.
 await p.evaluate(()=>localStorage.setItem("nippur-matrix-draft:A:month:2026-10-01",JSON.stringify({edits:{"s2|2026-10-12":"absent"},base:{"s2|2026-10-12":""}})));
 await open();await notices.getByText(/الإصدار السابق/).waitFor();assert.notEqual(await cell("طالب ثان","2026-10-12").textContent(),"غ");
 await press("استعادتها للمراجعة");await notices.getByText(/تعارض في 1/).waitFor();await press("أبقِ تعديلي");
 assert.equal(await cell("طالب ثان","2026-10-12").textContent(),"غ");
 // Daily register: a newer value from another device is reported before anything is written.
 await p.locator(".student-subtabs button",{hasText:"يومي"}).click();
 await p.getByText("الدفتر اليومي السابق (قائمة)",{exact:true}).click();await p.getByRole("button",{name:"فتح دفتر الغياب اليومي"}).waitFor();
 const daily=p.getByRole("button",{name:"فتح دفتر الغياب اليومي"}).locator("..");
 await daily.locator('input[type="date"]:visible').first().fill("2026-10-13");await daily.locator("select:not([aria-label='نطاق دفتر الغياب']):visible").first().selectOption("A");await p.getByRole("button",{name:"فتح دفتر الغياب اليومي"}).click();
 const first=daily.locator("select[data-id='s1']").locator("..");await first.getByRole("button",{name:"مجاز",exact:true}).click();
 await server("s1|2026-10-13","absent");const n=await p.evaluate(()=>window.batches.length);
 await press("حفظ دفتر الغياب");await p.getByText(/لم يُحفظ شيء/).waitFor();assert.equal(await p.evaluate(()=>window.batches.length),n);
 await press("حفظ دفتر الغياب");await p.getByText("تم حفظ 1 حالة").waitFor();assert.equal(await stored("s1|2026-10-13"),"excused");
 // A move made on 2026-10-13 keeps the earlier days here and closes the later ones.
 await p.evaluate(()=>sessionStorage.moves=JSON.stringify([{student_id:'s2',old_section_id:'A',new_section_id:'B',old_status:'active',new_status:'active',changed_at:'2026-10-13T08:00:00Z'}]));
 await p.route("**/student-affairs-masar-session.js*",r=>r.fulfill({contentType:"application/javascript",body:mock.replace("{id:'s2',name:'طالب ثان',section_id:'A',status:'active'}","{id:'s2',name:'طالب ثان',section_id:'B',status:'active'}")}));
 await open();assert.equal(await cell("طالب ثان","2026-10-12").count(),1);assert.equal(await cell("طالب ثان","2026-10-13").count(),0);
 await p.getByRole("button",{name:"طالب ثان (منقول)",exact:true}).waitFor();
 // A holiday closes empty cells, keeps saved ones, and no bulk action writes into it.
 await p.evaluate(()=>sessionStorage.holidays=JSON.stringify([{day:'2026-11-04',name:'عطلة تجريبية'},{day:'2026-10-13',name:'عطلة ثانية'}]));
 await open();assert.equal(await cell("طالب أول","2026-10-13").isDisabled(),false,"saved record must stay editable");
 await p.getByLabel("تاريخ الدفتر").fill("2026-11-15");await cell("طالب أول","2026-11-04").waitFor();
 assert.equal(await cell("طالب أول","2026-11-04").isDisabled(),true);assert.equal(await cell("طالب أول","2026-11-04").textContent(),"ع");
 await press("غير المسجلين حاضر");assert.equal(await cell("طالب أول","2026-11-04").textContent(),"ع");assert.equal(await cell("طالب أول","2026-11-05").textContent(),"✓");
 assert.deepEqual(errors,[]);console.log(engine.name()+" monthly register passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
