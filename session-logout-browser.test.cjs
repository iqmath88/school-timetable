// Logout must end every admin session, even while a token refresh is in flight.
const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
 const page=await (await browser.newContext({serviceWorkers:"block"})).newPage();
 let expired=false,release,refreshStarted;const started=new Promise(r=>refreshStarted=r),gate=new Promise(r=>release=r);
 const user={id:"00000000-0000-4000-8000-000000000001",email:"test@example.test"};
 const session=t=>({access_token:t,refresh_token:t+"-r",expires_in:3600,user});
 await page.route("**/*",async route=>{const url=route.request().url();if(url.startsWith(base))return route.continue();if(!url.includes(".supabase.co"))return route.abort();
  const json=(body,status=200)=>route.fulfill({status,contentType:"application/json",headers:{"access-control-allow-origin":"*","access-control-allow-headers":"*"},body:JSON.stringify(body)});
  if(route.request().method()==="OPTIONS")return json({});
  if(url.includes("grant_type=password"))return json(session("first"));
  if(url.includes("grant_type=refresh_token")){refreshStarted();await gate;return json(session("second"));}
  if(url.includes("/auth/v1/user"))return expired?json({message:"JWT expired"},401):json(user);
  return json([]);});
 await page.route(base+"cloud-config.js*",r=>r.fulfill({contentType:"application/javascript",body:"window.MASAR_CLOUD_CONFIG={url:'https://uyzytmghqaidaeowdqiw.supabase.co',anonKey:'sb_publishable_test_only_not_a_real_key'};"}));
 await page.goto(base+"index.html");await page.waitForFunction(()=>window.NippurCloudAccount);
 await page.evaluate(()=>window.NippurCloudAccount.open());
 await page.locator("#cloudEmail").fill(user.email);await page.locator("#cloudPass").fill("test-only");await page.locator("#cloudLogin").click();
 await page.locator("#cloudLogout").waitFor();
 await page.evaluate(()=>{window.directLogouts=0;window.NippurMasarSession={logout:()=>window.directLogouts++,get:()=>null};});
 expired=true;
 await page.evaluate(()=>{window.pending=window.NippurCloudAccount.studentSession().then(()=>"opened",()=>"rejected");});
 await started;await page.locator("#cloudLogout").evaluate(b=>b.click());
 await page.waitForFunction(()=>!window.NippurCloudAccount.summary().signedIn);
 release();assert.equal(await page.evaluate(()=>window.pending),"rejected");
 assert.equal(await page.evaluate(()=>window.NippurCloudAccount.summary().signedIn),false,"session came back after logout");
 assert.equal(await page.evaluate(()=>window.directLogouts),1,"direct student session left open");
 console.log(engine.name()+" unified logout passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
