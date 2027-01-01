// The teacher's own record: daily marks make the month, custom columns, and both printouts.
const {chromium,webkit}=require("playwright");const assert=require("node:assert/strict");const fs=require("node:fs");
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
const p=await browser.newPage({viewport:{width:1180,height:820},hasTouch:true,serviceWorkers:"block"});const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.accept());
await p.goto("http://127.0.0.1:8765/privacy.html");
await p.evaluate(async()=>{
  document.body.innerHTML="";document.documentElement.dir="rtl";
  const {mountMarks}=await import("/integration/marks/marks.mjs"),{createMarksData}=await import("/integration/marks/marks-data.mjs");
  const subjects=[{id:"s0",name:"الرياضيات"},{id:"s1",name:"التربية الإسلامية"}],store={a_s0:{student_id:"a",subject_id:"s0",m11:80,revision:1,detail:{}}};window.saved=[];window.layouts={};
  const names=["علي","حسين","زيد","احمد","محمد","حسن"];
  const request=async(path,method="GET",data)=>{
    if(path.includes("rpc/nippur_save_marks")){window.saved.push(data);for(const r of data.p_rows){const k=r.student_id+"_"+data.p_subject;store[k]={...store[k],...r,subject_id:data.p_subject,revision:r.revision+1};}return {saved:data.p_rows.length};}
    if(path.includes("rpc/nippur_set_record_layout")){if(data.p_parts.length)window.layouts[data.p_subject]={section_id:data.p_section,subject_id:data.p_subject,method:data.p_method,parts:data.p_parts};else delete window.layouts[data.p_subject];return null;}
    if(path.includes("nippur_record_layouts"))return Object.values(window.layouts);
    if(path.includes("nippur_term_rules")||path.includes("nippur_marks_settings"))return [];
    if(path.includes("nippur_identity")){const c=document.createElement("canvas");c.width=c.height=300;const g=c.getContext("2d");g.strokeStyle="#0f766e";g.lineWidth=14;g.beginPath();g.arc(150,150,140,0,7);g.stroke();g.fillStyle="#0f2a75";g.font="bold 44px Arial";g.textAlign="center";g.direction="rtl";g.fillText("شعار",150,160);return [{school:"ثانوية تجريبية",principal:"مدير تجريبي",logo:c.toDataURL("image/png")}];}
    if(path.includes("academic_years"))return [{id:"y",name:"2026-2027"}];
    if(path.includes("sections"))return [{id:"c5",name:"أ",academic_year_id:"y",grades:{name:"الخامس العلمي",level:5}}];
    if(path.includes("teacher_assignments"))return subjects.map(s=>({section_id:"c5",subject_id:s.id,teachers:{full_name:"مدرس تجريبي"}}));
    if(path.includes("subjects"))return subjects;
    if(path.includes("students"))return Array.from({length:24},(_,i)=>({id:i?"x"+i:"a",full_name:"طالب تجريبي "+names[i%6]+" "+(i+1)}));
    const subject=/subject_id=eq\.(\w+)/.exec(path)?.[1];return Object.values(store).filter(r=>r.subject_id===subject);
  };
  const host=document.createElement("div");document.body.append(host);await mountMarks(host,createMarksData(request),{admin:false});
});
await p.getByText("24 طالباً").waitFor();
const subject=p.getByLabel("المادة",{exact:true}),view=p.getByLabel("السجل",{exact:true});
const row=p.locator("tbody tr").first(),field=f=>row.locator('[data-field="'+f+'"]'),calc=c=>row.locator('[data-calc="'+c+'"]');
const save=async()=>{await p.getByRole("button",{name:"حفظ الدرجات"}).tap();await p.getByText("حُفظت درجات 1 طالباً").waitFor();};
const print=async(name,file)=>{await p.getByRole("button",{name}).tap();await p.getByText("السجل جاهز").waitFor();
  const bytes=await p.getByRole("link",{name:"حفظ ملف السجل"}).evaluate(async a=>Array.from(new Uint8Array(await (await fetch(a.href)).arrayBuffer())));
  assert.equal(Buffer.from(bytes.slice(0,8)).toString(),"%PDF-1.4");if(process.env.PREVIEW)fs.writeFileSync(process.env.PREVIEW+"/"+file,Buffer.from(bytes));};
await subject.selectOption("s0");await view.selectOption("record");
// A mark saved earlier is the month's exam until daily marks are added.
await field("m11.exam").waitFor();assert.equal(await field("m11.exam").inputValue(),"80");assert.equal(await calc("m11").textContent(),"80");
assert.equal(await p.getByRole("button",{name:"حفظ الدرجات"}).isDisabled(),true);
await field("m11.d1").fill("90");await field("m11.d2").fill("91");
assert.equal(await calc("m11.daily").textContent(),"91");assert.equal(await calc("m11").textContent(),"86");
for(const [f,v] of Object.entries({"m12.d1":"70","m12.d2":"80","m12.exam":"85",mid:"60"}))await field(f).fill(v);
assert.equal(await calc("m12").textContent(),"80");assert.equal(await calc("term1").textContent(),"83");
await save();
let sent=await p.evaluate(()=>window.saved.at(-1).p_rows[0]);assert.equal(sent.m11,86);assert.equal(sent.m12,80);assert.deepEqual(sent.detail.m11,{d1:90,d2:91,exam:80});
if(process.env.PREVIEW)await p.screenshot({path:process.env.PREVIEW+"/record-screen.png"});
await print("طباعة سجل المدرس PDF","record.pdf");
// The administration's register takes the month from the record and keeps a note.
await view.selectOption("register");await field("note").waitFor();
assert.equal(await calc("m11").locator("input").inputValue(),"86");assert.equal(await calc("m11").locator("input").getAttribute("readonly"),"");assert.equal(await field("m11").count(),0);
// Same box as a typed cell, and every cell sits in the middle.
const size=async l=>{const b=await l.boundingBox();return [Math.round(b.width),Math.round(b.height)];};
assert.deepEqual(await size(calc("m11").locator("input")),await size(field("mid")));
assert.equal(await calc("term1").evaluate(e=>getComputedStyle(e).verticalAlign),"middle");
await field("note").fill("متميز");await save();
sent=await p.evaluate(()=>window.saved.at(-1).p_rows[0]);assert.equal(sent.detail.note,"متميز");assert.deepEqual(sent.detail.m11,{d1:90,d2:91,exam:80});
await print("طباعة سجل الوسيط PDF","register.pdf");
// Another subject: the teacher sets the columns.
await subject.selectOption("s1");await view.selectOption("record");await field("m11").waitFor();
await p.getByText("تخصيص أعمدة سجل المدرس").tap();
await p.getByLabel("اسم العمود").fill("شفهي");await p.getByLabel("درجة العمود").fill("40");
await p.getByRole("button",{name:"حفظ أعمدة السجل"}).tap();await p.getByText("مجموع الدرجات 100",{exact:false}).waitFor();
await p.getByRole("button",{name:"إضافة عمود"}).tap();await p.getByLabel("اسم العمود").nth(1).fill("تحريري");await p.getByLabel("درجة العمود").nth(1).fill("60");
await p.getByRole("button",{name:"حفظ أعمدة السجل"}).tap();await field("m11.p1").waitFor();
await field("m11.p1").fill("41");assert.equal(await field("m11.p1").getAttribute("aria-invalid"),"true");
await field("m11.p1").fill("30");await field("m11.p2").fill("55");assert.equal(await calc("m11").textContent(),"85");
await save();assert.equal(await p.evaluate(()=>window.saved.at(-1).p_rows[0].m11),85);
await print("طباعة سجل المدرس PDF","record-custom.pdf");
assert.deepEqual(errors,[]);console.log(engine.name()+" teacher record passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e);process.exit(1);});
