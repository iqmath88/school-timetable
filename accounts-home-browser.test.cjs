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

// A teacher sees the mark register button, not the accounts one.
process.on("beforeExit",async function teacher(){process.removeListener("beforeExit",teacher);
const browser=await chromium.launch();try{const p=await browser.newPage({serviceWorkers:"block"});const errors=[];p.on("pageerror",e=>errors.push(e.message));
await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
await p.route(/\/cloud\.js(?:\?|$)/,r=>r.fulfill({contentType:"application/javascript",body:"window.NippurCloudAccount={summary:()=>({configured:true,signedIn:true}),open:()=>{},studentSession:async()=>{throw Error('حساب إدارة فعال مطلوب')},marksSession:async()=>({admin:false,request:async path=>path.includes('academic_years')?[{id:'y',name:'2026-2027'}]:[]})};"}));
await p.goto(base+"index.html");const marks=p.locator("#homeMarks");await marks.waitFor();
assert.equal(await p.locator("#homeAccounts").isVisible(),false);
await marks.click();await p.getByText("لا توجد شعب أو مواد مسندة إليك.").waitFor();
assert.deepEqual(errors,[]);console.log("chromium teacher mark register button passed");
}catch(e){console.error(e.message);process.exitCode=1;}finally{await browser.close();}});
