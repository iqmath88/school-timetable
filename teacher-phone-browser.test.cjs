// A teacher on a phone: one day of lessons at a time, and one exam column beside each name.
const {chromium,webkit}=require("playwright");const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
const names=["طالب تجريبي أول","عبدالرحمن محمدعلي صاحب التجريبي","طالب تجريبي ثالث"];
const rows={academic_years:[{id:'y',name:'2026-2027'}],teachers:[{full_name:'مدرس تجريبي باسم طويل'}],
  teacher_assignments:[{id:'a1',section_id:'s1',subject_id:'m'},{id:'a2',section_id:'s2',subject_id:'m'}],
  timetable:[1,2,3,4,5].flatMap(d=>[{assignment_id:'a1',day_of_week:d,period_number:1+d%3},{assignment_id:'a2',day_of_week:d,period_number:5}]),
  sections:[{id:'s1',name:'أ',academic_year_id:'y',grades:{name:'الخامس العلمي',level:5}},{id:'s2',name:'ب',academic_year_id:'y',grades:{name:'الخامس العلمي',level:5}}],
  subjects:[{id:'m',name:'الرياضيات'}],timetable_day_settings:[1,2,3,4,5].map(d=>({day_of_week:d,periods_count:7})),nippur_marks_settings:[],
  students:names.map((full_name,i)=>({id:'st'+i,full_name,student_code:'T'+i})),nippur_marks:[{student_id:'st0',subject_id:'m',m11:88,revision:1}]};
const mock="(()=>{const rows="+JSON.stringify(rows)+";window.__saved=[];window.NippurCloudAccount={summary:()=>({configured:true,signedIn:true}),open(){},logout:async()=>{},changePassword:async()=>{},studentSession:async()=>{throw Error('x')},marksSession:async()=>({admin:false,request:async(path,method,body)=>{if(path.includes('rpc/nippur_save_marks')){window.__saved.push(body);return {saved:body.p_rows.length};}return rows[path.split('/rest/v1/')[1].split('?')[0]]||[];}})};})();";
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
const page=await browser.newPage({viewport:{width:375,height:740},serviceWorkers:"block",hasTouch:true});const errors=[];page.on("pageerror",e=>errors.push(e.message));
await page.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
await page.route(/\/cloud\.js(?:\?|$)/,r=>r.fulfill({contentType:"application/javascript",body:mock}));
await page.goto(base+"index.html");const screen=page.locator(".teacher-home");await screen.locator(".daily li").first().waitFor();
const fits=()=>screen.evaluate(n=>n.scrollWidth<=n.clientWidth&&[...n.querySelectorAll(".marks td input")].filter(i=>i.offsetParent&&!n.querySelector(".wrap[data-all]")).every(i=>{const a=i.getBoundingClientRect(),b=i.parentElement.getBoundingClientRect();return a.left>=b.left-1&&a.right<=b.right+1;}));
assert.equal(await screen.locator(".week").isVisible(),false);assert.equal(await screen.locator(".daily li").count(),7);assert.ok(await fits());
await screen.getByRole("button",{name:"الأحد"}).click();assert.equal(await screen.locator(".daily .lesson").count(),2);
if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+"/lessons.png"});
await screen.getByRole("button",{name:"درجات طلبتي"}).click();await screen.locator(".marks tbody tr").first().waitFor();
assert.equal(await screen.locator(".marks tbody tr:first-child input:visible").count(),1);assert.ok(await fits());
assert.equal(await screen.getByLabel("الفصل 1 — الشهر 1 — "+names[0]).inputValue(),"88");
await screen.getByLabel("الامتحان المعروض").selectOption("m12");
await screen.getByLabel("الفصل 1 — الشهر 2 — "+names[1]).fill("٩٥");
if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+"/marks.png"});
await screen.getByRole("button",{name:"حفظ الدرجات"}).click();await screen.getByText(/حُفظت درجات 1/).waitFor();
assert.equal(await page.evaluate(()=>window.__saved[0].p_rows[0].m12),95);
assert.equal(await screen.getByLabel("الامتحان المعروض").inputValue(),"m12");
await screen.getByLabel("الامتحان المعروض").selectOption("all");assert.ok(await screen.locator(".marks tbody tr:first-child input:visible").count()>1);assert.ok(await fits());
// A wide screen still shows the whole week and every column.
await page.setViewportSize({width:1180,height:800});await screen.getByLabel("الامتحان المعروض").isHidden();
await screen.getByRole("button",{name:"حصصي"}).click();assert.equal(await screen.locator(".week").isVisible(),true);assert.equal(await screen.locator(".daily").isVisible(),false);
// First sign-in: nothing opens until the teacher chooses a password of their own.
await page.setViewportSize({width:375,height:740});
await page.route(/\/cloud\.js(?:\?|$)/,r=>r.fulfill({contentType:"application/javascript",body:mock+";window.__changed=[];window.NippurCloudAccount={...window.NippurCloudAccount,mustChangePassword:async()=>true,changePassword:async(a,b)=>{if(a!=='old-password-1')throw Error('كلمة المرور الحالية غير صحيحة');window.__changed.push(b);}};"}));
await page.reload();await screen.getByRole("heading",{name:"غيّر كلمة المرور أولاً"}).waitFor();
assert.equal(await screen.locator("nav,.week,.daily").count(),0);assert.ok(await fits());
const type=async(current)=>{await screen.getByLabel("كلمة المرور الحالية").fill(current);await screen.getByLabel("الكلمة الجديدة (10 أحرف أو أكثر)").fill("my-own-password");await screen.getByLabel("أعد كتابة الجديدة").fill("my-own-password");await screen.getByRole("button",{name:"حفظ كلمة المرور"}).click();};
await type("wrong-password");await screen.getByText(/لم تتغير/).waitFor();assert.equal(await screen.locator("nav").count(),0);
if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+"/first.png"});
await type("old-password-1");await screen.locator(".daily li").first().waitFor();
assert.deepEqual(await page.evaluate(()=>window.__changed),["my-own-password"]);
assert.deepEqual(errors,[]);console.log(engine.name()+" teacher phone screen passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
