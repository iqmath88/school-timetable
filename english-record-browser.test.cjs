// The English teacher's sheet: parts, totals, headings, printout, and the phone.
const {chromium,webkit}=require("playwright");const assert=require("node:assert/strict");const fs=require("node:fs");
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
const p=await browser.newPage({viewport:{width:1180,height:820},serviceWorkers:"block"});const errors=[];p.on("pageerror",e=>errors.push(e.message));
await p.goto("http://127.0.0.1:8765/privacy.html");
await p.evaluate(async()=>{
  document.body.innerHTML="";document.documentElement.dir="rtl";
  const {mountMarks}=await import("/integration/marks/marks.mjs"),{createMarksData}=await import("/integration/marks/marks-data.mjs");
  const store={a:{student_id:"a",subject_id:"en",m11:75,revision:1,detail:{}}};window.saved=[];
  const names=["علي","حسين","زيد","احمد","محمد","حسن"];
  const request=async(path,method="GET",data)=>{
    if(path.includes("rpc/nippur_save_marks")){window.saved.push(data);for(const r of data.p_rows)store[r.student_id]={...store[r.student_id],...r,subject_id:"en",revision:r.revision+1};return {saved:data.p_rows.length};}
    if(/nippur_record_layouts|nippur_term_rules|nippur_marks_settings|nippur_identity/.test(path))return [];
    if(path.includes("academic_years"))return [{id:"y",name:"2026-2027"}];
    if(path.includes("sections"))return [{id:"c5",name:"أ",academic_year_id:"y",grades:{name:"الخامس العلمي",level:5}}];
    if(path.includes("teacher_assignments"))return [{section_id:"c5",subject_id:"en",teachers:{full_name:"مدرس تجريبي"}}];
    if(path.includes("subjects"))return [{id:"en",name:"اللغة الانكليزية"}];
    if(path.includes("students"))return Array.from({length:22},(_,i)=>({id:i?"x"+i:"a",full_name:"طالب تجريبي "+names[i%6]+" "+(i+1)}));
    return Object.values(store);
  };
  const host=document.createElement("div");document.body.append(host);await mountMarks(host,createMarksData(request),{admin:false,school:"ثانوية تجريبية"});
});
await p.getByText("22 طالباً").waitFor();await p.getByLabel("السجل",{exact:true}).selectOption("record");
const row=p.locator("tbody tr").first(),field=f=>row.locator('[data-field="'+f+'"]'),calc=c=>row.locator('[data-calc="'+c+'"]');
await field("m11.p1").waitFor();assert.equal(await calc("m11").textContent(),"75");
assert.equal(await p.getByText("تخصيص أعمدة سجل المدرس").isVisible(),false);
for(const text of ["1st Semester","2nd Semester","Mid Year Exam 100","M.Exam 70"])assert.ok(await p.getByRole("cell",{name:text}).or(p.getByRole("columnheader",{name:text})).count(),text);
for(const [f,v] of Object.entries({"m11.p1":"8","m11.p2":"9","m11.p3":"7","m11.p4":"60","m12.p1":"10","m12.p2":"10","m12.p3":"10","m12.p4":"66",mid:"90"}))await field(f).fill(v);
assert.equal(await calc("m11.sub").textContent(),"24");assert.equal(await calc("m11").textContent(),"84");assert.equal(await calc("m12").textContent(),"96");assert.equal(await calc("term1").textContent(),"90");
await p.getByRole("button",{name:"حفظ الدرجات"}).click();await p.getByText("حُفظت درجات 1 طالباً").waitFor();
const sent=await p.evaluate(()=>window.saved.at(-1).p_rows[0]);assert.equal(sent.m11,84);assert.deepEqual(sent.detail.m11,{p1:8,p2:9,p3:7,p4:60});
if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+"/english-screen.png"});
await p.getByRole("button",{name:"طباعة سجل المدرس PDF"}).click();await p.getByText("السجل جاهز").waitFor();
const bytes=await p.getByRole("link",{name:"حفظ ملف السجل"}).evaluate(async a=>Array.from(new Uint8Array(await (await fetch(a.href)).arrayBuffer())));
if(process.env.SHOTS)fs.writeFileSync(process.env.SHOTS+"/english-record.pdf",Buffer.from(bytes));
await p.setViewportSize({width:375,height:740});await p.getByLabel("الامتحان المعروض").selectOption("m11.p1");
assert.equal(await field("m11.p1").isVisible(),true);assert.equal(await field("m11.p2").isVisible(),false);
if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+"/english-phone.png"});
assert.deepEqual(errors,[]);console.log(engine.name()+" English record passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
