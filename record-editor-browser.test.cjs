const {chromium,webkit}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
 const p=await (await browser.newContext({serviceWorkers:"block",viewport:{width:390,height:844}})).newPage();const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.accept());
 await p.goto("http://127.0.0.1:8765/privacy.html");
 await p.evaluate(async()=>{const rows=[{id:"r1",student_id:"s1",attendance_date:"2026-11-10",period:1,period_estimated:true,status:"absent",updated_at:"u"},{id:"r2",student_id:"s2",attendance_date:"2026-11-11",period:0,period_estimated:false,status:"excused",updated_at:"u"}];window.writes=[];
  window.api={managedStudents:async()=>[{id:"s1",name:"طالب تجريبي أول",section_id:"a",student_code:"S000001"},{id:"s2",name:"طالب تجريبي ثان",section_id:"b",student_code:"S000002"}],listSections:async()=>[{id:"a",label:"الأول — أ"},{id:"b",label:"الأول — ب"}],
   reviewRecords:async f=>rows.filter(r=>f.estimated?r.period_estimated:r.student_id===f.studentId).map(r=>({...r})),
   editAttendance:async(old,next)=>{window.writes.push(["edit",old.id,next]);const r=rows.find(x=>x.id===old.id);Object.assign(r,{attendance_date:next.date,period:next.period,status:next.status,period_estimated:false});return {...r};},
   addAttendanceRecord:async(id,next)=>{window.writes.push(["add",id,next]);rows.push({id:"r3",student_id:id,attendance_date:next.date,period:next.period,status:next.status,updated_at:"u"});}};
  const host=document.createElement("details");host.open=true;document.body.replaceChildren(host);(await import("./integration/attendance/record-editor.mjs")).mountRecordEditor(host,window.api);});
 await p.getByRole("button",{name:"بدء التدقيق"}).click();
 await p.getByRole("button",{name:"عرض الحصص غير المؤكدة"}).click();await p.getByText("عدد القيود: 1").waitFor();
 await p.getByLabel("الحصة",{exact:true}).selectOption("4");await p.getByRole("button",{name:"تأكيد وحفظ"}).click();await p.getByText("حُفظ التعديل").waitFor();
 assert.equal(await p.getByText("رقم الحصة غير مؤكد").count(),0);
 await p.getByLabel("الطالب",{exact:true}).selectOption("s2");await p.getByText("عدد القيود: 1").waitFor();
 await p.getByLabel("تاريخ القيد الجديد").fill("2026-11-12");await p.getByLabel("حصة القيد الجديد").selectOption("2");await p.getByRole("button",{name:"إضافة القيد"}).click();await p.getByText("أضيف القيد").waitFor();
 assert.equal(await p.locator(".record-row").count(),2);
 assert.deepEqual(await p.evaluate(()=>window.writes),[["edit","r1",{date:"2026-11-10",period:4,status:"absent"}],["add","s2",{date:"2026-11-12",period:2,status:"absent"}]]);
 if(process.env.SHOT)await p.screenshot({path:process.env.SHOT,fullPage:true});
 assert.deepEqual(errors,[]);console.log(engine.name()+" record editor passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
