// Publishing needs a preview and a second press; unmapped lessons stop it. The server is mocked.
const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
const mock=`window.calls=[];const day={id:'d',name:'الأحد',active:true};
const local={days:[day],teachers:[{id:'t',name:'مدرس'}],subjects:[{id:'m',name:'مادة'}],sections:[{id:'s'}],assignments:[],timetable:[{teacherId:'t',subjectId:'m',sectionId:'s',dayId:'d',period:2,locked:true}]};
window.NippurStudentSections={read:async()=>[],readState:async()=>local};
localStorage.setItem('nippur-catalog-mapping-v1:uyzytmghqaidaeowdqiw:2026-2027',JSON.stringify({teachers:{t:'T'},subjects:{m:'M'}}));
localStorage.setItem('nippur-section-mapping-v1:uyzytmghqaidaeowdqiw:2026-2027',JSON.stringify({s:new URLSearchParams(location.search).has('unmapped')?'':'S'}));
const api={academicYear:async()=>({id:'y',name:'2026-2027',start_date:'2026-09-17',end_date:'2027-05-17'}),listStudents:async()=>[],managedStudents:async()=>[],listSections:async()=>[{id:'S',label:'x'}],integrationCatalog:async()=>({teachers:[],subjects:[],assignments:[{id:'A',teacher_id:'T',subject_id:'M',section_id:'S'}]}),
 cloudTimetable:async()=>[],cloudWorkingDays:async()=>[{day_of_week:1,periods_count:7,is_working_day:true}],
 publishTimetable:async(rows,token,apply)=>{window.calls.push({rows,token,apply});return {token:'v1',added:1,removed:0,applied:apply};}};
window.NippurMasarSession={get:()=>null,logout:()=>{},connect:async()=>({api})};`;
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
 const run=async query=>{const p=await (await browser.newContext({serviceWorkers:"block"})).newPage();const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.route("**/student-affairs-masar-session.js*",r=>r.fulfill({contentType:"application/javascript",body:mock}));
  await p.route("**/student-affairs-sections.js*",r=>r.fulfill({contentType:"application/javascript",body:""}));
  await p.goto(base+"student-affairs.html?tab=integration"+query);await p.locator("[data-student-cloud]").click();
  await p.getByPlaceholder("اسم المستخدم أو البريد").fill("test@example.test");await p.locator('input[type="password"]').fill("test-only");await p.locator('input[type="password"]').press("Enter");
  const title=p.getByText("مقارنة الجدول المحلي والسحابي",{exact:true});await title.waitFor({state:"attached"});
  await title.evaluate(el=>{for(let d=el.closest("details");d;d=d.parentElement.closest("details"))d.open=true;const panel=el.closest(".student-tab-panel");if(panel?.hidden){const i=[...panel.parentElement.querySelectorAll(":scope > .student-tab-panel")].indexOf(panel);document.querySelectorAll(".student-tabs button")[i].click();}});
  const press=name=>p.getByRole("button",{name,exact:true}).click();
  await press("تحميل أيام الدوام");await p.getByLabel(/رمز اليوم السحابي/).selectOption("1");await press("مقارنة دون كتابة");return {p,press,errors};};
 let {p,press,errors}=await run("");
 await press("معاينة نشر الجدول");await p.getByText(/سيضاف: 1/).waitFor();assert.equal(await p.evaluate(()=>window.calls.filter(c=>c.apply).length),0);
 await press("تأكيد نشر الجدول");await p.getByText("تم نشر الجدول.").waitFor();
 assert.deepEqual(await p.evaluate(()=>window.calls[1]),{rows:[{assignment_id:"A",day_of_week:1,period_number:2,is_locked:true}],token:"v1",apply:true});assert.deepEqual(errors,[]);
 ({p}=await run("&unmapped"));await p.getByText(/النشر متوقف: 1/).waitFor();assert.equal(await p.getByRole("button",{name:"معاينة نشر الجدول",exact:true}).count(),0);
 console.log(engine.name()+" timetable publish passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
