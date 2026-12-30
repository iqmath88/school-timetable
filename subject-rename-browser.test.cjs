// Renaming a subject changes the database and this device's timetable together.
const {chromium,webkit}=require("playwright");const assert=require("node:assert/strict");
const base="http://127.0.0.1:8765/";
const mock="(()=>{window.renamed=[];const list=[{id:'u1',name:'الرياضه'},{id:'u2',name:'الفيزياء'}];const s={api:{centralSubjects:async()=>list.map(x=>({...x})),renameSubject:async(id,name)=>{window.renamed.push([id,name]);list.find(x=>x.id===id).name=name},dashboardStats:async()=>({students:0})}};window.NippurMasarSession={get:()=>s,logout:()=>{},connect:async()=>s,adoptShared:x=>x};})()";
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
const p=await browser.newPage({viewport:{width:820,height:1180},serviceWorkers:"block"});const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.accept());
await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
await p.route(/student-affairs-masar-session\.js(?:\?|$)/,r=>r.fulfill({contentType:"application/javascript",body:mock}));
await p.goto(base+"index.html");await p.waitForFunction(()=>window.__nippurBoot?.phase==="ready");
await p.evaluate(()=>{db.subjects=[{id:"l1",name:"الرياضه",color:"#ffffff"}];page="subjects";render();});
await p.getByLabel("اسم المادة الرياضه").fill("  الرياضة ");await p.getByRole("button",{name:"تغيير اسم الرياضه"}).click();
await p.getByText("في قاعدة البيانات وفي الجدول.",{exact:false}).waitFor();
assert.deepEqual(await p.evaluate(()=>window.renamed),[["u1","الرياضة"]]);
assert.equal(await p.evaluate(()=>db.subjects[0].name),"الرياضة");
assert.equal(await p.locator("tbody tr td").first().textContent(),"الرياضة");
await p.getByLabel("اسم المادة الرياضة").fill("الفيزياء");await p.getByRole("button",{name:"تغيير اسم الرياضة"}).click();await p.getByText("توجد مادة بهذا الاسم").waitFor();
assert.equal(await p.evaluate(()=>window.renamed.length),1);
await p.getByLabel("اسم المادة الفيزياء").fill("علم الفيزياء");await p.getByRole("button",{name:"تغيير اسم الفيزياء"}).click();await p.getByText("لا توجد في جدول هذا الجهاز",{exact:false}).waitFor();
assert.deepEqual(errors,[]);console.log(engine.name()+" subject rename passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
