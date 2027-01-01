// Teacher: calendar file and inbox. Administration: send a message and remind who has missing marks.
const {chromium,webkit}=require("playwright");const assert=require("node:assert/strict");const fs=require("node:fs");
const base="http://127.0.0.1:8765/";
const rows={academic_years:[{id:'y',name:'2026-2027',start_date:'2026-10-04',end_date:'2099-05-17'}],teachers:[{id:'a1a1',full_name:'مدرس تجريبي',user_id:'u1'},{id:'b2b2',full_name:'مدرس بلا حساب',user_id:null}],
  teacher_assignments:[{id:'a1',teacher_id:'a1a1',section_id:'s1',subject_id:'m'},{id:'a2',teacher_id:'b2b2',section_id:'s1',subject_id:'p'}],
  timetable:[{assignment_id:'a1',day_of_week:1,period_number:1},{assignment_id:'a1',day_of_week:3,period_number:2}],
  sections:[{id:'s1',name:'أ',grades:{name:'الخامس العلمي'}}],subjects:[{id:'m',name:'الرياضيات'},{id:'p',name:'الفيزياء'}],
  timetable_day_settings:[1,2,3,4,5].map(d=>({day_of_week:d,periods_count:7})),students:[{id:'st1',section_id:'s1'}],nippur_marks:[],
  nippur_identity:[{bell:{start:'08:00',duration:40,breaks:{1:5}}}],nippur_holidays:[],
  nippur_messages:[{id:2,teacher_id:'a1a1',body:'رسالة خاصة تجريبية',created_at:'2027-01-01T08:00:00Z'},{id:1,teacher_id:null,body:'اجتماع غداً',created_at:'2026-12-31T08:00:00Z'}],nippur_message_reads:[{message_id:1,user_id:'u1'}]};
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
const page=await browser.newPage({viewport:{width:375,height:740},serviceWorkers:"block",acceptDownloads:true});const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
await page.route("**/*",r=>r.request().url().startsWith(base)||r.request().url().startsWith("blob:")?r.continue():r.abort());
const mock="(()=>{const rows="+JSON.stringify(rows)+";window.__posted=[];window.NippurCloudAccount={summary:()=>({configured:true,signedIn:true}),open(){},logout:async()=>{},changePassword:async()=>{},studentSession:async()=>{throw Error('x')},marksSession:async()=>({admin:false,request:async(path,method='GET',body)=>{if(method!=='GET'){window.__posted.push([path,body]);return null;}return rows[path.split('/rest/v1/')[1].split('?')[0]]||[];}})};})();";
await page.route(/\/cloud\.js(?:\?|$)/,r=>r.fulfill({contentType:"application/javascript",body:mock}));
await page.goto(base+"index.html");const screen=page.locator(".teacher-home");
await screen.getByRole("button",{name:"أضف حصصي إلى تقويم الهاتف"}).waitFor();
const [download]=await Promise.all([page.waitForEvent("download"),screen.getByRole("button",{name:"أضف حصصي إلى تقويم الهاتف"}).click()]);
const ics=fs.readFileSync(await download.path(),"utf8");assert.equal((ics.match(/BEGIN:VEVENT/g)||[]).length,2);assert.match(ics,/TRIGGER:-PT5M/);
await screen.getByRole("button",{name:"الإشعارات (1)"}).click();await screen.getByText("رسالة خاصة تجريبية").waitFor();
await screen.getByRole("button",{name:"الإشعارات",exact:true}).waitFor();
// Service workers are blocked here, so the button or the reason shows without breaking the inbox.
await screen.locator(".push").waitFor();
assert.deepEqual(await page.evaluate(()=>window.__posted[0][1]),[{message_id:2}]);
if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+"/inbox.png"});
// The administration's page, on its own.
await page.goto(base+"privacy.html");
await page.evaluate(async rows=>{window.__posted=[];const host=document.createElement("div");host.dir="rtl";document.body.replaceChildren(host);
  await (await import("./integration/messages/messages.mjs")).mountAdminMessages(host,async(path,method="GET",body)=>{if(method!=="GET"){if(path.startsWith("/functions/")){window.__rung=body;return {ok:true,sent:1};}window.__posted.push(body);return null;}return rows[path.split("/rest/v1/")[1].split("?")[0]]||[];});},rows);
await page.getByLabel("نص الرسالة").fill("تجربة");await page.getByRole("button",{name:"إرسال الرسالة"}).click();await page.getByText("أُرسلت الرسالة").waitFor();
await page.getByRole("button",{name:"من لم يُدخل درجاته؟"}).click();await page.getByText(/لم تكتمل درجاتهم: 2/).waitFor();
if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+"/admin.png",fullPage:true});
await page.getByRole("button",{name:"أرسل التذكير للمحددين"}).click();await page.getByText(/أُرسل التذكير إلى 1 — /).waitFor();
const posted=await page.evaluate(()=>window.__posted);assert.deepEqual(posted[0],[{teacher_id:null,body:"تجربة"}]);assert.equal(posted[1][0].teacher_id,"a1a1");assert.match(posted[1][0].body,/بقي 1 من 1/);
assert.deepEqual(await page.evaluate(()=>window.__rung),{action:"notify",teacher_ids:["a1a1"]});
assert.deepEqual(errors,[]);console.log(engine.name()+" calendar and messages passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
