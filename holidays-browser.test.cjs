const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
 const p=await (await browser.newContext({serviceWorkers:"block"})).newPage();const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.accept());
 await p.goto("http://127.0.0.1:8765/privacy.html");
 await p.evaluate(async()=>{const rows=new Map();window.api={holidays:async()=>[...rows].sort().map(([day,name])=>({day,name})),academicYear:async()=>({start_date:'2026-09-17',end_date:'2027-05-17'}),attendanceRange:async()=>[],
   addHolidays:async(days,name)=>{let n=0;for(const d of days)if(!rows.has(d)){rows.set(d,name);n++;}return n;},removeHoliday:async d=>{rows.delete(d);}};
  const host=document.createElement("details");host.open=true;document.body.replaceChildren(host);(await import("./integration/attendance/holidays.mjs")).mountHolidays(host,window.api);});
 await p.getByText("لا توجد عطل مسجلة").waitFor();
 await p.getByLabel("بداية العطلة").fill("2026-12-31");await p.getByLabel("نهاية العطلة").fill("2027-01-04");await p.getByLabel("اسم العطلة").fill("رأس السنة");
 await p.getByRole("button",{name:"إضافة العطلة"}).click();await p.getByText("أضيف 3 يوم").waitFor();
 await p.getByRole("button",{name:"حذف"}).first().click();await p.getByText("حُذفت العطلة").waitFor();assert.equal(await p.getByRole("button",{name:"حذف"}).count(),2);
 await p.getByLabel("بداية العطلة").fill("2027-08-01");await p.getByLabel("اسم العطلة").fill("خارج العام");await p.getByRole("button",{name:"إضافة العطلة"}).click();await p.getByText(/خارج العام الدراسي/).waitFor();
 assert.deepEqual(errors,[]);console.log(engine.name()+" holiday screen passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
