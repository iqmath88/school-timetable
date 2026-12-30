const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{for(const engine of [chromium,webkit]){const browser=await engine.launch();try{for(const width of [1024,390]){
const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:"block"});
await page.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:8765/")?r.continue():r.abort());
const errors=[];page.on("pageerror",e=>errors.push(e.message));
await page.route("**/student-affairs-masar-session.js*",r=>r.fulfill({contentType:"application/javascript",body:`
const roster=[{id:'original',name:'طالب تجريبي',section_id:'test-section',student_code:'S000001',status:'active',updated_at:'initial'}];
window.rosterCalls=[];window.rosterFixture=roster;
window.NippurMasarSession={get:()=>null,logout:()=>{},connect:async()=>({api:{
academicYear:async()=>({id:'y',name:'2026-2027',start_date:'2026-09-17',end_date:'2027-05-17'}),listStudents:async()=>roster.filter(r=>r.status==='active').map(r=>({...r})),
listSections:async()=>[{id:'test-section',label:'الخامس العلمي — أ'}],
managedStudents:async()=>roster.map(r=>({...r})),
addStudents:async rows=>{window.rosterCalls.push(['add',rows]);return rows.map(a=>{const r={id:'new-'+roster.length,name:a.name,section_id:a.sectionId,student_code:a.code||'S000009',status:'active',updated_at:'created',...a.profile};roster.push(r);return {...r};});},
updateStudent:async(old,changes)=>{window.rosterCalls.push(['update',old,changes]);const r=roster.find(r=>r.id===old.id&&r.updated_at===old.updated_at);if(!r)throw Error('stale');Object.assign(r,{name:changes.name,section_id:changes.sectionId,status:changes.status,updated_at:'edited',...changes.profile});return {...r};},
listAttendance:async()=>[],saveAttendance:async()=>{window.rosterCalls.push(['attendance']);throw Error('unexpected');}
}})};
`}));
await page.goto("http://127.0.0.1:8765/student-affairs.html");
await page.locator("[data-student-cloud]").click();await page.getByPlaceholder("اسم المستخدم أو البريد").fill("test@example.invalid");await page.locator("input[type=password]").fill("test-only-password");await page.locator("form").first().locator("button").click();await page.locator(".student-tabs").waitFor();
page.on("dialog",d=>d.accept());
const toolbar=page.locator(".student-roster-actions");
assert.equal(await toolbar.locator("button").count(),3);
if(width===390){const row=page.locator(".student-roster-table tbody tr").first();const edit=row.getByRole("button",{name:"تعديل بيانات طالب تجريبي"});const box=await edit.boundingBox();assert.ok(box&&box.x>=0&&box.x+box.width<=width+1&&box.height>=44,"edit button fits phone");assert.equal(await row.evaluate(n=>getComputedStyle(n).display),"grid");assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),"standalone document fits phone");}
await toolbar.getByRole("button",{name:"إضافة طالب جديد",exact:true}).click();
await page.getByLabel("اسم الطالب الجديد",{exact:true}).fill("طالب جديد تجريبي");
await page.getByLabel("صف وشعبة الطالب الجديد",{exact:true}).selectOption("test-section");
await page.getByLabel("الرقم التعريفي (اختياري)",{exact:true}).fill("S000002");
await page.getByLabel("إضافة: اسم ولي الأمر",{exact:true}).fill("ولي تجريبي");
await page.getByRole("button",{name:"حفظ الطالب الجديد",exact:true}).click();
await page.getByText("تمت إضافة الطالب إلى السجل",{exact:true}).waitFor();
await page.getByRole("button",{name:"تعديل بيانات طالب جديد تجريبي",exact:true}).click();
await page.getByLabel("اسم الطالب الكامل",{exact:true}).waitFor();
await page.waitForFunction(()=>document.querySelector('[aria-label="اسم الطالب الكامل"]').value==="طالب جديد تجريبي");
assert.equal(await page.getByLabel("الرقم التعريفي الحالي",{exact:true}).inputValue(),"S000002");
assert.equal(await page.getByLabel("الرقم التعريفي الحالي",{exact:true}).getAttribute("readonly"),"");
await page.getByLabel("اسم الطالب الكامل",{exact:true}).fill("طالب معدل تجريبي");
await page.getByLabel("تعديل: هاتف ولي الأمر",{exact:true}).fill("0000000000");
await page.getByRole("button",{name:"حفظ تعديلات الطالب",exact:true}).click();
await page.getByText("تم حفظ بيانات الطالب دون حذف غياباته",{exact:true}).waitFor();
await page.getByRole("button",{name:"تعديل بيانات طالب معدل تجريبي",exact:true}).waitFor();
const result=await page.evaluate(()=>({calls:window.rosterCalls,roster:window.rosterFixture}));
assert.deepEqual(result.calls.map(x=>x[0]),["add","update"]);assert.equal(result.calls[1][1].id,"new-1");assert.equal(result.calls[1][1].updated_at,"created");assert.equal(result.roster[0].name,"طالب تجريبي");assert.equal(result.roster[1].student_code,"S000002");assert.equal(result.roster[1].parent_name,"ولي تجريبي");assert.equal(result.roster[1].parent_phone,"0000000000");
await toolbar.getByRole("button",{name:"إضافة مجموعة طلبة",exact:true}).click();assert.ok(await page.getByRole("button",{name:"حفظ قائمة الطلبة",exact:true}).isVisible());
assert.deepEqual(errors,[]);console.log(engine.name()+" student roster add and edit passed at "+width);await page.close();}
}finally{await browser.close();}}})().catch(e=>{console.error(e);process.exitCode=1;});
