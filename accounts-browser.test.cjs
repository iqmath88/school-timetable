// Creating an account shows its credentials once; a new password needs a confirmation.
const {chromium,webkit}=require("playwright");const assert=require("node:assert/strict");
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
const p=await browser.newPage({viewport:{width:820,height:1180},hasTouch:true});const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.accept());
await p.goto("http://127.0.0.1:8765/privacy.html");
await p.evaluate(async()=>{
  document.body.innerHTML="";const m=await import("/integration/accounts/accounts.mjs");
  window.emails=[m.loginEmail(" T101 "),m.loginEmail("a@b.com"),m.loginEmail("")];
  window.sent=[];const profiles=[{id:"u1",full_name:"مدير تجريبي",username:"mang101",role:"admin",is_active:true},{id:"u2",full_name:"صاحب البريد",username:null,role:"admin",is_active:true}];
  const api={accounts:async()=>({profiles:[...profiles],teachers:[{id:"t1",full_name:"مدرس تجريبي"}]}),
    userFunction:async body=>{window.sent.push(body);if(body.username==="taken")return {ok:false,error:"اسم المستخدم مستخدم مسبقاً"};return {ok:true};}};
  const host=document.createElement("details");document.body.append(host);m.mountAccounts(host,api);
});
assert.deepEqual(await p.evaluate(()=>window.emails),["t101@masar.local","a@b.com",""]);
await p.getByText("حسابات المستخدمين",{exact:true}).tap();await p.getByText("الحسابات (2)").waitFor();
assert.equal(await p.getByRole("button",{name:"كلمة مرور جديدة"}).count(),1);
assert.equal(await p.getByLabel("اسم المستخدم").inputValue(),"t101");
await p.getByLabel("المدرس",{exact:true}).selectOption("t1");await p.getByRole("button",{name:"إنشاء الحساب"}).tap();
const card=p.locator("[data-credentials]");await card.waitFor();
let [body]=await p.evaluate(()=>window.sent);
assert.equal(body.teacher_id,"t1");assert.equal(body.role,"teacher");assert.match(body.password,/^[a-z2-9]{12}$/);
assert.ok((await card.textContent()).includes(body.password));
await card.getByRole("button",{name:"سلّمتها، أخفِها"}).tap();assert.equal(await card.isVisible(),false);
assert.ok(!(await p.content()).includes(body.password));
await p.getByLabel("نوع الحساب").selectOption("deputy");assert.equal(await p.getByLabel("اسم المستخدم").inputValue(),"mang102");
await p.getByLabel("الاسم الكامل").fill("معاون تجريبي");await p.getByLabel("اسم المستخدم").fill("taken");await p.getByRole("button",{name:"إنشاء الحساب"}).tap();
await p.getByText("لم يُنشأ الحساب: اسم المستخدم مستخدم مسبقاً").waitFor();assert.equal(await card.isVisible(),false);
await p.getByRole("button",{name:"كلمة مرور جديدة"}).tap();await card.waitFor();
const last=await p.evaluate(()=>window.sent.at(-1));assert.equal(last.action,"reset_password");assert.equal(last.user_id,"u1");
// Hand-out sheet: only the unlinked teacher by default, with a downloadable PDF.
const before=await p.evaluate(()=>window.sent.length);
await p.getByRole("button",{name:"إصدار ورقة المدرسين"}).tap();
const link=p.getByRole("link",{name:"تنزيل ورقة التوزيع PDF (1)"});await link.waitFor();
const made=await p.evaluate(n=>window.sent.slice(n),before);assert.equal(made.length,1);assert.equal(made[0].teacher_id,"t1");
assert.equal(await link.evaluate(async a=>(await (await fetch(a.href)).text()).slice(0,5)),"%PDF-");
assert.ok(!(await p.content()).includes(made[0].password));
await p.getByRole("button",{name:"حفظتها، أخفِها"}).tap();assert.equal(await link.count(),0);
assert.deepEqual(errors,[]);console.log(engine.name()+" accounts screen passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
