// Signed out, the app shows a sign-in form and nothing else; signing out returns to it.
const {chromium,webkit}=require("playwright");const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
const context=await browser.newContext({serviceWorkers:"block",viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
await context.addInitScript(()=>{window.__nippurGateTest=true;});
const user={id:"00000000-0000-4000-8000-000000000001",email:"mang101@masar.local"};const sent=[],scripts=[];
page.on("request",r=>scripts.push(r.url()));
await page.route("**/*",async route=>{const url=route.request().url();if(url.startsWith(base))return route.continue();if(!url.includes(".supabase.co"))return route.abort();
  const json=(body,status=200)=>route.fulfill({status,contentType:"application/json",headers:{"access-control-allow-origin":"*","access-control-allow-headers":"*"},body:JSON.stringify(body)});
  if(route.request().method()==="OPTIONS")return json({});
  if(url.includes("grant_type=password")){const body=route.request().postDataJSON();sent.push(body.email);return body.password==="right-pass"?json({access_token:"t",refresh_token:"r",user}):json({error:"invalid_grant"},400);}
  if(url.includes("/auth/v1/user"))return json(user);return json([]);});
await page.goto(base+"index.html");
await page.locator("#gateUser").waitFor();await page.locator("#nippurGate").getByText("فائز جواد عبد الكاظم").waitFor();
assert.equal(await page.locator("header.topbar").isVisible(),false);assert.equal(await page.locator("#workspace").isVisible(),false);
assert.equal(await page.evaluate(()=>typeof window.render),"undefined","the app ran before sign-in");
if(process.env.PREVIEW)await page.screenshot({path:process.env.PREVIEW+"/gate.png"});
await page.locator("#gateUser").fill("Mang101");await page.locator("#gatePass").fill("wrong");await page.getByRole("button",{name:"دخول"}).click();
await page.getByText("اسم المستخدم أو الرمز السري غير صحيح").waitFor();
await page.locator("#gatePass").fill("right-pass");await page.getByRole("button",{name:"دخول"}).click();
await page.waitForFunction(()=>window.NippurCloudAccount?.summary().signedIn);
assert.equal(await page.locator("#nippurGate").count(),0);assert.equal(await page.locator("header.topbar").isVisible(),true);assert.equal(sent.at(-1),"mang101@masar.local");
// A saved session opens the app directly.
await page.reload();await page.waitForFunction(()=>window.NippurCloudAccount?.summary().signedIn);assert.equal(await page.locator("#nippurGate").count(),0);
await page.evaluate(()=>window.NippurCloudAccount.logout());
await page.locator("#gateUser").waitFor();assert.equal(await page.locator("header.topbar").isVisible(),false);
// The standalone student page sends a signed-out visitor to the front door.
await page.goto(base+"student-affairs.html");await page.waitForURL(/index\.html/);await page.locator("#gateUser").waitFor();
assert.deepEqual(errors,[]);console.log(engine.name()+" sign-in gate passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e);process.exit(1);});
