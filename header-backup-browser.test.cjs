// The header backup button gives the administrator the full backup; a teacher must choose their own password first.
const {chromium,webkit}=require("playwright");const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
const HOST="https://uyzytmghqaidaeowdqiw.supabase.co";
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
const user={id:"00000000-0000-4000-8000-000000000001",email:"t101@masar.local"};
const page=await browser.newPage({serviceWorkers:"block"});const errors=[],calls=[];let role="teacher";page.on("pageerror",e=>errors.push(e.message));
await page.route("**/*",async route=>{const req=route.request(),url=req.url();if(url.startsWith(base))return route.continue();if(!url.startsWith(HOST))return route.abort();
 const json=(body,status=200)=>route.fulfill({status,contentType:"application/json",headers:{"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"*"},body:JSON.stringify(body)});
 if(req.method()==="OPTIONS")return json({});
 if(url.includes("grant_type=password")){const body=req.postDataJSON();return body.password==="wrong-password"?json({error_description:"Invalid login credentials"},400):json({access_token:"t",refresh_token:"r",user});}
 if(url.endsWith("/auth/v1/user")){if(req.method()==="PUT"){const body=req.postDataJSON();calls.push(body);user.user_metadata=body.data;}return json(user);}
 if(url.includes("/rest/v1/profiles?select=role"))return json([{role,is_active:true}]);
 return json([]);});
await page.goto(base+"index.html");await page.waitForFunction(()=>window.NippurCloudAccount&&window.__nippurBoot?.phase==="ready");
// Signed out: the button says what is missing and offers this device only.
await page.locator("#exportBtn").click();const dialog=page.getByRole("dialog",{name:"النسخ الاحتياطي"});
await dialog.getByRole("button",{name:/نسخة هذا الجهاز فقط/}).waitFor();await dialog.getByRole("button",{name:"إغلاق"}).click();
// Teacher signs in and changes the password.
await page.evaluate(()=>window.NippurCloudAccount.open());await page.locator("#cloudEmail").fill("t101");await page.locator("#cloudPass").fill("old-password-1");await page.locator("#cloudLogin").click();
const screen=page.locator(".teacher-home");await screen.getByRole("heading",{name:"غيّر كلمة المرور أولاً"}).waitFor();assert.equal(await screen.locator("nav").count(),0);
const fill=async(a,b,c)=>{await screen.getByLabel("كلمة المرور الحالية").fill(a);await screen.getByLabel(/الكلمة الجديدة/).fill(b);await screen.getByLabel("أعد كتابة الجديدة").fill(c);await screen.getByRole("button",{name:"حفظ كلمة المرور"}).click();};
await fill("old-password-1","new-password-22","different-33");await screen.getByText("الكلمتان الجديدتان غير متطابقتين").waitFor();
await fill("old-password-1","short","short");await screen.getByText(/من 10 أحرف/).last().waitFor();
await fill("wrong-password","new-password-22","new-password-22");await screen.getByText(/الحالية غير صحيحة/).waitFor();assert.equal(calls.length,0);
await fill("old-password-1","new-password-22","new-password-22");await screen.getByRole("button",{name:"حصصي"}).waitFor();assert.deepEqual(calls,[{password:"new-password-22",data:{password_changed:true}}]);
page.on("dialog",d=>d.accept());await screen.getByRole("button",{name:"تسجيل الخروج"}).click();await screen.waitFor({state:"detached"});
// The administrator gets the full backup from the header.
role="admin";await page.evaluate(()=>window.NippurCloudAccount.open());await page.locator("#cloudEmail").fill("boss@example.test");await page.locator("#cloudPass").fill("old-password-1");await page.locator("#cloudLogin").click();
await page.locator("#cloudLogout").waitFor();await page.locator("#cloudClose").click();
await page.locator("#exportBtn").click();await dialog.getByRole("link",{name:"حفظ ملف النسخة"}).waitFor();
await dialog.getByRole("button",{name:"إغلاق"}).click();assert.equal(await dialog.count(),0);
assert.deepEqual(errors,[]);console.log(engine.name()+" header backup and password passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
