const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
(async()=>{
 for(const engine of [chromium,webkit]){
 const browser=await engine.launch();try{
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"block"});
 await context.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const page=await context.newPage();await page.goto(base+"index.html");
 await page.locator('#nippurLifecycle[data-phase="ready"]').waitFor();
 await page.locator("#nippurInstall").click();assert.ok(await page.locator("#nippurInstallHelp").isVisible());
 await page.evaluate(()=>{Object.defineProperty(navigator,"onLine",{configurable:true,get:()=>false});window.__nippurMarker=42;window.dispatchEvent(new Event("offline"));});
 await page.locator('#nippurConnection[data-offline="true"]').waitFor();
 await page.evaluate(()=>{Object.defineProperty(navigator,"onLine",{configurable:true,get:()=>true});window.dispatchEvent(new Event("online"));});
 await page.locator('#nippurConnection[data-offline="false"]').waitFor();assert.equal(await page.evaluate(()=>window.__nippurMarker),42);
 // Use a fresh context so a previously preloaded app cannot satisfy the failure scenario.
 const broken=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"block"});
 try{
 await broken.route("**/*",r=>r.request().url().startsWith(base)&&!new URL(r.request().url()).pathname.endsWith("/app.js")?r.continue():r.abort());
 const failedPage=await broken.newPage();await failedPage.goto(base+"index.html");
 await failedPage.locator('#nippurLifecycle[data-phase="failed"]').waitFor();assert.ok(await failedPage.locator("#nippurReload").isVisible());
 }finally{await broken.close();}
 await context.close();console.log(engine.name()+" install guidance, online/offline and safe boot failure passed");
 }finally{await browser.close();}
 }
 const browser=await chromium.launch();try{
 const context=await browser.newContext({serviceWorkers:"allow"});const page=await context.newPage();
 await context.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await page.goto(base+"index.html");await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:90000});
 await page.locator('#nippurLifecycle[data-phase="ready"]').waitFor();
 // Only public static assets may enter CacheStorage; synthetic query is never cached.
 await page.evaluate(async()=>{await fetch("index.html?student=fixture-only");await fetch("index.html",{headers:{Authorization:"Bearer synthetic-only"}});});
 const keys=await page.evaluate(async()=>{const names=(await caches.keys()).filter(k=>k.startsWith("nippur-"));if(names.length!==1)throw Error("Expected one active application cache");const c=await caches.open(names[0]);return (await c.keys()).map(r=>r.url);});
 assert.ok(keys.some(k=>k.endsWith("/student-affairs.html")));assert.ok(keys.some(k=>k.endsWith("/pwa.js")));assert.ok(keys.every(k=>!k.includes("?")));
 await context.setOffline(true);await page.goto(base+"student-affairs.html?tab=reports");await page.locator('#nippurConnection[data-offline="true"]').waitFor();
 assert.ok(await page.locator("[data-student-cloud]").isVisible());
 await page.goto(base+"index.html");await page.locator('#nippurLifecycle[data-phase="ready"]').waitFor();assert.ok(await page.locator("#nippurConnection").isVisible());
 console.log("Chromium offline shell and cache privacy passed");await context.close();
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
