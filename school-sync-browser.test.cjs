// Header account on the school database: login without self-signup, linking, first upload, teachers, stale sessions.
const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
const jwt=iss=>"x."+Buffer.from(JSON.stringify({iss})).toString("base64url")+".y";
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
 for(const role of ["admin","teacher"]){
  const page=await (await browser.newContext({serviceWorkers:"block"})).newPage();const errors=[],saved=[],hosts=new Set();page.on("pageerror",e=>errors.push(e.message));
  const user={id:"00000000-0000-4000-8000-000000000001",email:role+"@masar.local"};
  await page.route("**/*",async route=>{const url=route.request().url();if(url.startsWith(base))return route.continue();if(!url.includes(".supabase.co"))return route.abort();
   hosts.add(new URL(url).hostname);
   const json=(body,status=200)=>route.fulfill({status,contentType:"application/json",headers:{"access-control-allow-origin":"*","access-control-allow-headers":"*"},body:JSON.stringify(body)});
   if(route.request().method()==="OPTIONS")return json({});
   if(url.includes("grant_type=password"))return json({access_token:jwt("https://uyzytmghqaidaeowdqiw.supabase.co/auth/v1"),refresh_token:"r",user});
   if(url.includes("/rest/v1/school_members"))return json(role==="admin"?[{school_id:"s1",role:"admin",teacher_ref:null,schools:{id:"s1",name:"مدرسة تجريبية"}}]:[]);
   if(url.includes("rpc/save_masar_school_state")){saved.push(route.request().postDataJSON());return json(1);}
   return json([]);});
  // A device that was configured for another project and still holds its session.
  await page.addInitScript(token=>{if(sessionStorage.seeded)return;sessionStorage.seeded="1";localStorage.setItem("masar-cloud-cfg",JSON.stringify({url:"https://oldoldoldold.supabase.co",anonKey:"sb_publishable_old_old_old_old_old"}));
    localStorage.setItem("masar-cloud-session-v1",JSON.stringify({access_token:token,refresh_token:"old",user:{id:"old",email:"old@example.test"}}));},jwt("https://oldoldoldold.supabase.co/auth/v1"));
  await page.goto(base+"index.html");await page.waitForFunction(()=>window.NippurCloudAccount&&window.__nippurBoot?.phase==="ready");
  await page.evaluate(()=>window.NippurCloudAccount.open());
  await page.locator("#cloudEmail").waitFor();
  assert.equal(await page.locator("#cloudSignup,#cloudReset,#cfgUrl").count(),0);
  await page.locator("#cloudEmail").fill(role);await page.locator("#cloudPass").fill("test-only-pass");await page.locator("#cloudLogin").click();
  await page.locator("#cloudLogout").waitFor();
  assert.equal(await page.locator("#cloudCreate,#cloudNewSchool,#memBtn,#delSchool,#delAccount").count(),0);
  if(role==="admin"){
   assert.equal(await page.locator("#cloudSchools").inputValue(),"s1");
   await page.locator("#linkBtn").click();await page.getByRole("button",{name:"رفع بيانات هذا الجهاز"}).click();
   await page.waitForFunction(()=>window.MASAR_SYNC.state().status==="ok");
   assert.equal(saved.length,1);assert.equal(saved[0].p_school_id,"s1");assert.ok(Array.isArray(saved[0].p_payload.timetable));
  }else{
   assert.equal(await page.locator("#linkBtn,#cloudSchools").count(),0);
   assert.match(await page.locator("#masar-cloud-panel .warning").textContent(),/لحسابات الإدارة فقط/);
  }
  assert.deepEqual([...hosts],["uyzytmghqaidaeowdqiw.supabase.co"]);assert.deepEqual(errors,[]);
  await page.context().close();
 }
 console.log(engine.name()+" school sync passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
