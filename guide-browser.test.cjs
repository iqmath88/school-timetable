// The user guide on a phone: the teacher sees only the teacher's part, searches it and prints it.
const {chromium,webkit}=require("playwright");const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
const page=await browser.newPage({viewport:{width:375,height:740},serviceWorkers:"block"});const errors=[];page.on("pageerror",e=>errors.push(e.message));
await page.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
const mock="(()=>{window.NippurCloudAccount={summary:()=>({configured:true,signedIn:true}),open(){},logout:async()=>{},changePassword:async()=>{},studentSession:async()=>{throw Error('x')},marksSession:async()=>({admin:false,request:async()=>[]})};})();";
await page.route(/\/cloud\.js(?:\?|$)/,r=>r.fulfill({contentType:"application/javascript",body:mock}));
await page.goto(base+"index.html");const screen=page.locator(".teacher-home");
await screen.getByRole("button",{name:"دليل الاستخدام"}).click();const guide=page.locator(".user-guide");await guide.getByRole("heading",{name:"دليل الاستخدام — المدرس"}).waitFor();
assert.equal(await guide.locator("nav button").count(),0);
const all=await guide.locator("details").count();assert.ok(all>10);
await guide.getByLabel("بحث في الدليل").fill("التقويم");assert.ok(await guide.locator("details").count()<all);
await guide.getByText("كيف أجعل هاتفي ينبهني قبل الحصة؟").waitFor();
assert.ok(await guide.evaluate(n=>n.scrollWidth<=n.clientWidth));
if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+"/guide.png"});
await guide.getByLabel("بحث في الدليل").fill("");
if(engine===chromium){await page.evaluate(()=>{window.print=()=>{};});await guide.getByRole("button",{name:"طباعة"}).click();
  assert.equal(await guide.locator("details:not([open])").count(),0);await page.emulateMedia({media:"print"});assert.equal(await screen.isVisible(),false);
  if(process.env.SHOTS)await page.pdf({path:process.env.SHOTS+"/guide.pdf",format:"A4"});await page.emulateMedia({media:"screen"});}
await guide.getByRole("button",{name:"إغلاق"}).click();assert.equal(await guide.count(),0);
// The administration's copy has both parts.
await page.evaluate(async()=>{(await import("./integration/guide/guide.mjs")).openGuide(true);});
await guide.getByRole("heading",{name:"دليل الاستخدام — الإدارة"}).waitFor();await guide.getByRole("button",{name:"دليل المدرس"}).click();await guide.getByRole("heading",{name:"دليل الاستخدام — المدرس"}).waitFor();
// The sidebar button of the main app opens the administration's guide.
const main=await browser.newPage({viewport:{width:1180,height:800},serviceWorkers:"block"});main.on("pageerror",e=>errors.push(e.message));
await main.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
await main.goto(base+"index.html");await main.locator("#sideNavigation button").first().waitFor();
await main.locator("#menuToggle").click({timeout:3000}).catch(()=>{});
await main.locator("[data-open-guide]").click();await main.locator(".user-guide").getByRole("heading",{name:"دليل الاستخدام — الإدارة"}).waitFor();
// The administration's password box, opened from the side menu.
await main.locator(".user-guide").getByRole("button",{name:"إغلاق"}).click();
await main.evaluate(()=>{window.__changed=null;window.NippurCloudAccount={...window.NippurCloudAccount,summary:()=>({signedIn:true}),changePassword:async(a,b)=>{window.__changed=[a,b];}};});
await main.locator("#menuToggle").click({timeout:3000}).catch(()=>{});await main.locator("[data-open-password]").click();const box=main.locator(".own-password");
await box.getByLabel("كلمة المرور الحالية").fill("old-password-x");await box.getByLabel("الكلمة الجديدة (10 أحرف أو أكثر)").fill("new-password-1");
await box.getByLabel("أعد كتابة الجديدة").fill("different");await box.getByRole("button",{name:"حفظ كلمة المرور"}).click();await box.getByText("غير متطابقتين").waitFor();
await box.getByLabel("أعد كتابة الجديدة").fill("new-password-1");await box.getByRole("button",{name:"حفظ كلمة المرور"}).click();await box.getByText("تغيرت كلمة المرور").waitFor();
assert.deepEqual(await main.evaluate(()=>window.__changed),["old-password-x","new-password-1"]);
assert.deepEqual(errors,[]);console.log(engine.name()+" user guide passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
