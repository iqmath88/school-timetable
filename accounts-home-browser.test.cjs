// The accounts button is on the home screen for an administrator only.
const {chromium,webkit}=require("playwright");const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
const mock=admin=>"(()=>{let s="+(admin?"{api:{accounts:async()=>({profiles:[{id:'u1',full_name:'مدير تجريبي',username:'mang101',role:'admin',is_active:true}],teachers:[]}),userFunction:async()=>({ok:true}),dashboardStats:async()=>({students:0})}}":"null")+";window.NippurMasarSession={get:()=>s,logout:()=>{s=null},connect:async()=>s,adoptShared:x=>x};})()";
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{for(const [admin,shared] of [[true,false],[false,false],[false,true]]){
const p=await browser.newPage({viewport:{width:820,height:1180},serviceWorkers:"block"});const errors=[];p.on("pageerror",e=>errors.push(e.message));
await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
await p.route(/student-affairs-masar-session\.js(?:\?|$)/,r=>r.fulfill({contentType:"application/javascript",body:mock(admin)}));
// Signed in from the header only: the administrator check is made through that account.
if(shared)await p.route(/\/cloud\.js(?:\?|$)/,r=>r.fulfill({contentType:"application/javascript",body:"window.NippurCloudAccount={summary:()=>({configured:true,signedIn:true}),open:()=>{},studentSession:async()=>({shared:true,valid:()=>true,close(){},api:{accounts:async()=>({profiles:[{id:'u1',full_name:'مدير تجريبي',username:'mang101',role:'admin',is_active:true}],teachers:[]}),userFunction:async()=>({ok:true}),dashboardStats:async()=>({students:0})}})};window.NippurMasarSession&&0;"}));
if(shared)await p.route(/student-affairs-masar-session\.js(?:\?|$)/,r=>r.fulfill({contentType:"application/javascript",body:"(()=>{let s=null;window.NippurMasarSession={get:()=>s,logout:()=>{s=null},connect:async()=>s,adoptShared:x=>(s=x)};})()"}));
await p.goto(base+"index.html");const button=p.locator("#homeAccounts");await button.waitFor({state:"attached"});
await p.waitForFunction(()=>window.__nippurBoot?.phase==="ready");
if(shared)await button.waitFor();
assert.equal(await button.isVisible(),admin||shared);assert.equal(await p.locator("#homeMarks").isVisible(),false);
if(admin||shared){await button.click();await p.getByText("الحسابات (1)").waitFor();
  // A repaint keeps the same screen, and with it any password still shown.
  await p.evaluate(()=>{document.querySelector("[data-accounts]").dataset.kept="1";render();});
  assert.equal(await p.locator('[data-accounts][data-kept="1"]').count(),1);}
assert.deepEqual(errors,[]);await p.close();}
console.log(engine.name()+" accounts button on home passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});

// A teacher account gets only its own screen: lessons for viewing, then the marks of its students.
process.on("beforeExit",async function teacher(){process.removeListener("beforeExit",teacher);
const browser=await chromium.launch();try{const p=await browser.newPage({serviceWorkers:"block"});const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.accept());
await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
const rows={academic_years:[{id:'y',name:'2026-2027'}],teachers:[{full_name:'مدرس تجريبي'}],teacher_assignments:[{id:'a1',section_id:'s1',subject_id:'m'}],
  timetable:[{assignment_id:'a1',day_of_week:1,period_number:2},{assignment_id:'other',day_of_week:1,period_number:3}],sections:[{id:'s1',name:'أ',academic_year_id:'y',grades:{name:'الأول المتوسط',level:1}}],
  subjects:[{id:'m',name:'الرياضيات'}],timetable_day_settings:[{day_of_week:1,periods_count:7}],nippur_marks_settings:[],students:[{id:'st',full_name:'طالب تجريبي',student_code:'T1'}],nippur_marks:[]};
await p.route(/\/cloud\.js(?:\?|$)/,r=>r.fulfill({contentType:"application/javascript",body:"(()=>{const rows="+JSON.stringify(rows)+";let on=true;window.NippurCloudAccount={summary:()=>({configured:true,signedIn:on}),open:()=>{},logout:async()=>{on=false;window.dispatchEvent(new Event('nippur:account'))},studentSession:async()=>{throw Error('حساب إدارة فعال مطلوب')},marksSession:async()=>({admin:false,request:async path=>rows[path.split('/')[3].split('?')[0]]||[]})};})();"}));
await p.goto(base+"index.html");const screen=p.locator(".teacher-home");await screen.getByRole("heading",{name:"مدرس تجريبي"}).waitFor();
await screen.getByText("عدد الحصص في الأسبوع: 1 (للعرض فقط)").waitFor();
assert.equal(await screen.locator(".week td").nth(1).textContent(),"الرياضياتالأول المتوسط — أ");
assert.equal(await screen.locator(".week input,.week select").count(),0);
await p.evaluate(()=>document.body.insertAdjacentHTML("beforeend",'<div class="backup-reminder">x</div>'));
assert.equal(await p.locator(".backup-reminder").last().isVisible(),false);
await screen.getByRole("button",{name:"درجات طلبتي"}).click();await screen.getByText("طالب تجريبي").waitFor();
const name=screen.locator("td.name").first();assert.equal(await name.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);
assert.notEqual(await screen.locator("td input").first().evaluate(n=>getComputedStyle(n).borderTopWidth),"0px");
await screen.getByRole("button",{name:"تسجيل الخروج"}).click();await screen.waitFor({state:"detached"});
assert.deepEqual(errors,[]);console.log("chromium teacher screen passed");
}catch(e){console.error(e.message);process.exitCode=1;}finally{await browser.close();}});
