// The full backup button makes one downloadable file, or none when a table cannot be read.
const {chromium,webkit}=require("playwright");const assert=require("node:assert/strict");const fs=require("node:fs");
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
const p=await browser.newPage({viewport:{width:820,height:1180},hasTouch:true,acceptDownloads:true});const errors=[];p.on("pageerror",e=>errors.push(e.message));
await p.goto("http://127.0.0.1:8765/privacy.html");
await p.evaluate(async()=>{
  localStorage.clear();document.body.innerHTML="";localStorage.setItem("school-timetable-v01","{}");
  const {mountFullBackup}=await import("/integration/backup/full-backup.mjs");
  window.broken=false;const api={backupRows:async(t,o,offset)=>{if(window.broken&&t==="nippur_attendance")throw Error("403");return offset||!["students","nippur_attendance","teachers"].includes(t)?[]:[{id:t}];}};
  const host=document.createElement("details"),reminder=document.createElement("button");reminder.textContent="تذكير";reminder.hidden=true;document.body.append(reminder,host);
  mountFullBackup(host,api,reminder);
});
assert.equal(await p.getByRole("button",{name:"تذكير"}).isVisible(),true);
await p.getByRole("button",{name:"تنزيل نسخة كاملة"}).tap();
const [download]=await Promise.all([p.waitForEvent("download"),p.getByRole("link",{name:"حفظ ملف النسخة"}).tap()]);
const data=JSON.parse(fs.readFileSync(await download.path(),"utf8"));
assert.equal(data.format,"nippur-full-backup");assert.equal(data.counts.students,1);assert.equal(data.device["school-timetable-v01"],"{}");
await p.getByRole("button",{name:"تذكير"}).waitFor({state:"hidden"});
await p.evaluate(()=>{window.broken=true;});await p.getByRole("button",{name:"تنزيل نسخة كاملة"}).tap();
await p.getByText("لم تُنشأ النسخة").waitFor();assert.equal(await p.getByRole("link",{name:"حفظ ملف النسخة"}).isVisible(),false);
assert.deepEqual(errors,[]);console.log(engine.name()+" full backup passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
