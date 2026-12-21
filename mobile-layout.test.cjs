const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
(async()=>{for(const engine of [chromium,webkit]){const browser=await engine.launch();try{
const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:"block"});
await page.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
await page.goto(base+"index.html");
const dock=page.locator("#mobileNav");await dock.waitFor();
assert.equal(await dock.locator("button").count(),5);
for(const id of ["studentHome","teacherHome","timetableHome","school"]){const b=dock.locator('[data-mn="'+id+'"]');await b.click();await b.and(page.locator('[aria-current=page]')).waitFor();const box=await b.boundingBox();assert.ok(box&&box.x>=0&&box.x+box.width<=391&&box.height>=44);if(id==="studentHome")await page.locator("[data-student-cloud]").waitFor();}
await page.waitForFunction(()=>!!window.MASAR_ACCESS);
await page.evaluate(()=>{const original=window.MASAR_SYNC;window.__mobileTestOriginalSync=original;window.MASAR_SYNC={...original,state:()=>({sync:{school:"fixture",role:"teacher",teacherRef:""}})};window.dispatchEvent(new Event("masar-sync-state"));});
await dock.locator("[data-mn=__mine]").waitFor();assert.equal(await dock.locator("[data-mn=studentHome]").count(),0);assert.equal(await dock.locator("[data-mn=liveBoard]").count(),1);assert.equal(await dock.locator("[data-mn=workspaceTT]").count(),1);
await page.evaluate(()=>{window.MASAR_SYNC=window.__mobileTestOriginalSync;delete window.__mobileTestOriginalSync;window.dispatchEvent(new Event("masar-sync-state"));});await dock.locator("[data-mn=studentHome]").waitFor();
await page.setViewportSize({width:1366,height:900});assert.equal(await dock.isVisible(),false);
console.log(engine.name()+" mobile navigation passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e);process.exitCode=1;});