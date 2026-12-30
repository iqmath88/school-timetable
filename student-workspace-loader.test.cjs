const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
const mock="window.NippurMasarSession={get:()=>null,logout:()=>{},connect:async()=>({api:{academicYear:async()=>({id:'y',name:'2026-2027',start_date:'2026-09-17',end_date:'2027-05-17'}),marksRequest:async p=>p.includes('academic_years')?[{id:'y',name:'2026-2027'}]:[],listStudents:async()=>[{id:'s1',name:'طالب تجريبي',section_id:'section1',student_code:'TEST1'}],listSections:async()=>[{id:'section1',label:'شعبة تجريبية'}],warningFollowup:async()=>[],warningRegister:async()=>[],managedStudents:async()=>[]}})};";
(async()=>{for(const engine of [chromium,webkit]){
 const browser=await engine.launch();
 try{for(const persistent of [false,true]){
 const page=await browser.newPage({viewport:{width:1366,height:900},serviceWorkers:"block"});
 let release;const gate=new Promise(resolve=>release=resolve);let retries=0;
 const dialogs=[];page.on("dialog",async d=>{dialogs.push(d.message());await d.dismiss();});
 await page.addInitScript(()=>localStorage.setItem("nippur-school-identity-v1",JSON.stringify({principal:"اسم محفوظ للاختبار"})));
 await page.route("**/*",route=>route.request().url().startsWith(base)?route.continue():route.abort());
 await page.route(/student-affairs-masar-session\.js(?:\?|$)/,route=>route.fulfill({contentType:"application/javascript",body:mock}));
 await page.route(/student-affairs-panel\.js(?:\?|$)/,async route=>{
  if(new URL(route.request().url()).searchParams.has("retry")){retries++;return persistent?route.abort():route.continue();}
  await gate;return route.abort();
 });
 await page.goto(base+"index.html",{waitUntil:"domcontentloaded"});
 await page.locator('#sideNavigation [data-nav-group="1"]').click();
 await page.locator("[data-student-cloud]").click();
 await page.getByText("جارٍ تجهيز شؤون الطلبة…",{exact:true}).waitFor();
 release();
 if(persistent){await page.getByText("تعذر تحميل الوحدة. حاول الدخول مجدداً أو افتح الصفحة المستقلة.",{exact:true}).waitFor();
  const fallback=page.getByRole("link",{name:"فتح شؤون الطلبة في صفحة مستقلة"});assert.ok(await fallback.isVisible());assert.equal(await fallback.getAttribute("href"),"student-affairs.html");
  assert.ok(await page.locator("[data-student-cloud]").isEnabled());assert.equal(retries,1);
  await page.locator("[data-student-cloud]").click();await page.getByText("تعذر تحميل الوحدة. حاول الدخول مجدداً أو افتح الصفحة المستقلة.",{exact:true}).waitFor();assert.equal(retries,2);
 }else{
  await page.getByPlaceholder("اسم المستخدم أو البريد").waitFor();
  assert.equal(await page.locator(".student-workspace").count(),1);assert.equal(retries,1);
  await page.getByPlaceholder("اسم المستخدم أو البريد").fill("test@example.invalid");
  await page.getByPlaceholder("كلمة المرور").fill("test-only-password");
  await page.locator(".student-workspace form").first().getByRole("button").click();
  await page.locator(".student-tabs").waitFor();
  await page.getByRole("button",{name:/لم تُحفظ نسخة كاملة منذ أسبوع/}).click();
  await page.getByRole("button",{name:"تنزيل نسخة كاملة",exact:true}).waitFor();
  assert.equal(await page.getByRole("link",{name:"حفظ ملف النسخة"}).isVisible(),false);
  await page.locator(".student-tabs button").nth(4).click();await page.getByText("إعدادات هوية المدرسة والتوقيع",{exact:true}).click();
  assert.equal(await page.getByLabel("اسم مدير المدرسة",{exact:true}).inputValue(),"اسم محفوظ للاختبار");
  await page.locator(".student-tabs").getByRole("button",{name:"الإنذارات",exact:true}).click();
  await page.getByText("لا توجد إنذارات صادرة",{exact:true}).waitFor();
  await page.locator(".student-tabs").getByRole("button",{name:"الدرجات",exact:true}).click();
  await page.getByText("لا توجد شعب أو مواد مسندة إليك.",{exact:true}).waitFor();
 }
 assert.deepEqual(dialogs,[]);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("nippur-school-identity-v1")).principal),"اسم محفوظ للاختبار");
 console.log(engine.name()+" main workspace "+(persistent?"persistent failure and retry link":"early click, retry and authenticated mock workspace")+" passed");await page.close();
 }}finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
