// Inside the main app the global theme paints every button: the register colours must still win.
const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
const mock=`const store=JSON.parse(sessionStorage.matrixStore||'{"s1|2026-10-04":"excused"}');window.batches=[];
window.matrixApi={timetableSince:async()=>'2026-11-26',identity:()=>({userId:'u1',school:'t',year:'2026-2027'}),academicYear:async()=>({id:'y',name:'2026-2027',start_date:'2026-09-17',end_date:'2027-05-17'}),listStudents:async()=>[{id:'s1',name:'طالب أول',section_id:'A'},{id:'s2',name:'طالب ثان',section_id:'A'}],managedStudents:async()=>[{id:'s1',name:'طالب أول',section_id:'A',status:'active'},{id:'s2',name:'طالب ثان',section_id:'A',status:'active'}],sectionChanges:async()=>JSON.parse(sessionStorage.moves||'[]'),listSections:async()=>[{id:'A',label:'شعبة تجريبية'}],
 holidays:async()=>[],cloudWorkingDays:async()=>[1,2,3,4,5].map(d=>({day_of_week:d,is_working_day:true,periods_count:7})),
 attendanceRange:async()=>Object.entries(store).map(([k,status])=>({student_id:k.split('|')[0],attendance_date:k.split('|')[1],period:0,status})),
 saveAttendance:async rows=>{window.batches.push(rows.length);for(const r of rows)store[r.studentId+'|'+r.date]=r.status;sessionStorage.matrixStore=JSON.stringify(store);}};
window.NippurMasarSession={get:()=>null,logout:()=>{},connect:async()=>({api:window.matrixApi})};`;
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
 const p=await (await browser.newContext({serviceWorkers:"block",viewport:{width:1106,height:830}})).newPage();const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.accept());
 await p.route("**/student-affairs-masar-session.js*",r=>r.fulfill({contentType:"application/javascript",body:mock}));
  await p.route("**/*",r=>r.request().url().startsWith(base)?r.fallback():r.abort());
 await p.goto(base+"index.html");await p.locator('#sideNavigation [data-nav-group="1"]').click();await p.locator("[data-student-cloud]").click();
 await p.getByPlaceholder("اسم المستخدم أو البريد").fill("test@example.invalid");await p.getByPlaceholder("كلمة المرور").fill("test-only");await p.locator(".student-workspace form").first().getByRole("button").click();
 await p.locator(".student-tabs button",{hasText:"الغياب"}).click();await p.getByRole("button",{name:"شهري",exact:true}).click();
 await p.getByLabel("تاريخ الدفتر").fill("2026-10-15");const cell=d=>p.getByRole("button",{name:new RegExp("^طالب أول "+d)});
 await cell("2026-10-05").click();
 const look=l=>l.evaluate(e=>{const c=getComputedStyle(e);return [c.backgroundColor,c.backgroundImage,c.color];});
 if(process.env.SHOT){await p.locator("[data-matrix]").evaluate(e=>e.scrollIntoView());await p.screenshot({path:process.env.SHOT});}
 assert.deepEqual(await look(cell("2026-10-05")),["rgb(255, 214, 214)","none","rgb(20, 43, 84)"]);
 assert.deepEqual(await look(cell("2026-10-04")),["rgb(233, 216, 253)","none","rgb(20, 43, 84)"]);
 assert.deepEqual(await look(cell("2026-10-06")),["rgb(238, 240, 243)","none","rgb(20, 43, 84)"]);
 assert.equal((await look(p.getByRole("button",{name:"طالب أول",exact:true})))[1],"none");
 assert.deepEqual(errors,[]);console.log(engine.name()+" register colours inside the main app passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
