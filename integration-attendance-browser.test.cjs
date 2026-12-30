// Card + cumulative report use the unified engine; its modules must work offline.
const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
const mock=`const day=(d,period)=>({student_id:'s1',attendance_date:d,period,period_estimated:period===5,status:'absent'});
const rows=[day('2026-10-01',null),day('2026-10-01',1),...[1,2,3,4,5].map(p=>day('2026-10-04',p))];
const s={id:'s1',name:'طالب تجريبي',section_id:'a',student_code:'S000001',status:'active'};
const api={academicYear:async()=>({id:'y',name:'2026-2027',start_date:'2026-09-17',end_date:'2027-05-17'}),listStudents:async()=>[s],managedStudents:async()=>[s],studentHistory:async()=>rows,attendanceRange:async()=>rows,listSections:async()=>[{id:'a',label:'الخامس العلمي — أ'}],listAttendance:async()=>[],sectionChanges:async()=>[],warningFollowup:async()=>[],warningRegister:async()=>[]};
window.NippurMasarSession={get:()=>null,logout:()=>{},connect:async()=>({api})};`;
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
 const context=await browser.newContext();const page=await context.newPage();
 await page.goto(base+"student-affairs.html");
 await page.evaluate(()=>navigator.serviceWorker.register("sw.js").then(()=>navigator.serviceWorker.ready));
 await page.waitForFunction(async()=>{for(const k of await caches.keys())if((await (await caches.open(k)).keys()).some(r=>r.url.endsWith("/student-affairs-panel.js")))return true;return false;});
 const cached=await page.evaluate(async()=>{const out=[];for(const k of await caches.keys())for(const r of await (await caches.open(k)).keys())out.push(r.url);return out;});
 for(const f of ["legacy-adapter.mjs","attendance-tools.mjs","membership.mjs"])assert.ok(cached.includes(base+"integration/attendance/"+f),f+" missing from offline cache");
 const clean=await browser.newContext({serviceWorkers:"block"});const p=await clean.newPage();const errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.route("**/student-affairs-masar-session.js*",r=>r.fulfill({contentType:"application/javascript",body:mock}));
 await p.goto(base+"student-affairs.html?tab=reports");await p.locator("[data-student-cloud]").click();
 await p.getByPlaceholder("اسم المستخدم أو البريد").fill("test@example.test");await p.locator('input[type="password"]').fill("test-only");await p.locator('input[type="password"]').press("Enter");
 const click=async name=>{const b=p.getByRole("button",{name,exact:true});await b.evaluate(el=>{for(let d=el.closest("details");d;d=d.parentElement.closest("details"))d.open=true;});await b.click();};
 await p.waitForTimeout(2500);
 await click("عرض الخلاصة");
 const table=p.locator("table",{has:p.getByRole("columnheader",{name:"مجموع أيام الغياب",exact:true})}).first();
 await table.waitFor({state:"attached"});
 // 1 full day + 5 lessons on another day = 2 days, 1 lesson left, grade 96
 assert.deepEqual((await table.locator("tbody td").allTextContents()).slice(2),["1","1","2","96 من 100"]);
 const card=p.locator("details",{has:p.getByText("بطاقة الطالب وسجل الدوام",{exact:true})}).last();
 await card.evaluate(el=>{for(let d=el;d;d=d.parentElement.closest("details"))d.open=true;});
 const tab=await card.evaluate(el=>{const panel=el.closest(".student-tab-panel");if(!panel||!panel.hidden)return -1;return [...panel.parentElement.querySelectorAll(":scope > .student-tab-panel")].indexOf(panel);});
 if(tab>=0)await p.locator(".student-tabs button").nth(tab).click();
 await card.getByRole("button",{name:"تحميل الطلبة",exact:true}).click();
 await card.locator('select option[value="s1"]').waitFor({state:"attached"});
 await card.locator("select").first().selectOption("s1");
 await card.locator('input[type="date"]').nth(1).fill("2026-12-24");
 await card.getByRole("button",{name:"عرض البطاقة",exact:true}).click();
 await card.getByText("96 من 100").first().waitFor();
 assert.equal(await card.getByRole("cell",{name:"5 (تقديرية)",exact:true}).count(),1,"estimated period not labelled");
 assert.equal(await card.getByRole("button",{name:"طباعة بطاقة الطالب",exact:true}).count(),0,"old print button still present");
 if(process.env.PDF_OUT){await card.getByRole("button",{name:"تصدير PDF مباشر",exact:true}).click();const save=card.getByRole("link",{name:"حفظ PDF",exact:true});await save.waitFor({timeout:60000});const wait=p.waitForEvent("download");await save.click();await (await wait).saveAs(process.env.PDF_OUT);}
 // Moved from A to B on 2026-10-03: A keeps the first day, B gets the five lessons of the fourth.
 const moved=mock.replace("section_id:'a',student_code","section_id:'b',student_code").replace("sectionChanges:async()=>[]","sectionChanges:async()=>[{student_id:'s1',old_section_id:'a',new_section_id:'b',old_status:'active',new_status:'active',changed_at:'2026-10-03T08:00:00Z'}]").replace("listSections:async()=>[","listSections:async()=>[{id:'b',label:'الشعبة ب'},");
 await p.route("**/student-affairs-masar-session.js*",r=>r.fulfill({contentType:"application/javascript",body:moved}));
 await p.goto(base+"student-affairs.html?tab=reports");await p.locator("[data-student-cloud]").click();
 await p.getByPlaceholder("اسم المستخدم أو البريد").fill("test@example.test");await p.locator('input[type="password"]').fill("test-only");await p.locator('input[type="password"]').press("Enter");
 await p.waitForTimeout(2500);
 await p.locator('select:has(option[value="year"])').first().evaluate(el=>{el.value="year";el.dispatchEvent(new Event("change",{bubbles:true}));});
 await click("عرض الخلاصة");
 const counts=p.locator("table",{has:p.getByRole("columnheader",{name:"حصص غ",exact:true})}).first();await counts.waitFor({state:"attached"});
 const lines=(await counts.locator("tr").allTextContents()).slice(1).sort();
 assert.deepEqual(lines,["طالب تجريبي (منقول)الخامس العلمي — أ1010","طالب تجريبي (منقول)الشعبة ب0050"].sort());
 await click("تحديث الإحصائيات");const stats=p.locator("table",{has:p.getByRole("columnheader",{name:"الطلبة",exact:true})}).first();await stats.waitFor({state:"attached"});
 assert.equal((await stats.locator("tfoot td").nth(1).textContent()),"1","a moved student was counted twice");
 assert.deepEqual(errors,[]);console.log(engine.name()+" unified attendance report and offline cache passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
