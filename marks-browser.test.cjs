// Mark entry, conflicts, result cards and the home button, against a mock server.
const {chromium,webkit}=require("playwright");const assert=require("node:assert/strict");const fs=require("node:fs");
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
const p=await browser.newPage({viewport:{width:1180,height:820},hasTouch:true});const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.accept());
await p.goto("http://127.0.0.1:8765/privacy.html");
await p.evaluate(async()=>{
  document.body.innerHTML="";document.documentElement.dir="rtl";
  const {mountMarks}=await import("/integration/marks/marks.mjs"),{createMarksData}=await import("/integration/marks/marks-data.mjs");
  const subjects=["الأحياء","الرياضيات","الفيزياء"].map((name,i)=>({id:"s"+i,name}));
  const store={};window.saved=[];window.conflict=false;
  const base={third_round:false,individual_min:90,general_average:85,general_min:75,retake_limit:3,excluded_subjects:[],subject_order:[]};window.settings={1:{id:1,...base},5:{id:5,...base}};
  const request=async(path,method="GET",data)=>{
    if(path.includes("rpc/nippur_save_marks")){if(window.conflict){window.conflict=false;throw Error("MARKS_CONFLICT");}window.saved.push(data);
      for(const r of data.p_rows)store[r.student_id+data.p_subject]={...r,subject_id:data.p_subject,revision:r.revision+1};return {saved:data.p_rows.length};}
    if(method==="PATCH"){Object.assign(window.settings[/id=eq\.(\d)/.exec(path)[1]],data);return null;}
    if(path.includes("academic_years"))return [{id:"y",name:"2026-2027"}];
    if(path.includes("sections"))return [{id:"c1",name:"أ",academic_year_id:"y",grades:{name:"الأول المتوسط",level:1}},{id:"c5",name:"أ",academic_year_id:"y",grades:{name:"الخامس العلمي",level:5}}];
    if(path.includes("teacher_assignments"))return [...subjects.slice(0,2).map(s=>({section_id:"c1",subject_id:s.id})),...subjects.slice(1).map(s=>({section_id:"c5",subject_id:s.id}))];
    if(path.includes("nippur_marks_settings"))return Object.values(window.settings);
    if(path.includes("subjects"))return subjects;
    if(path.includes("students"))return [{id:"a",full_name:"طالب تجريبي أول",student_code:"T1"},{id:"b",full_name:"طالب تجريبي ثان",student_code:"T2"}];
    const subject=/subject_id=eq\.(\w+)/.exec(path)?.[1];return Object.values(store).filter(r=>!subject||r.subject_id===subject);
  };
  const host=document.createElement("div");document.body.append(host);await mountMarks(host,createMarksData(request),{admin:true,school:"مدرسة تجريبية",principal:"مدير تجريبي"});
});
await p.getByText("2 طالباً").waitFor();
const row=p.locator("tbody tr").first(),field=f=>row.locator('[data-field="'+f+'"]'),calc=c=>row.locator('[data-calc="'+c+'"]');
for(const [f,v] of Object.entries({m11:"٧٥",m12:"80",mid:"70",m21:"65",m22:"68",final_exam:"55"}))await field(f).fill(v);
assert.equal(await calc("term1").textContent(),"78");assert.equal(await calc("annual").textContent(),"72");assert.equal(await calc("final").textContent(),"64");assert.equal(await calc("state").textContent(),"ناجح");
assert.equal(await p.locator('[data-field="third_round"]').count(),0);
await field("m11").press("Enter");assert.equal(await p.evaluate(()=>document.activeElement.closest("tr").rowIndex),2);
await field("mid").fill("140");await p.getByRole("button",{name:"حفظ الدرجات"}).tap();await p.getByText("صحّح الخانات",{exact:false}).waitFor();assert.equal(await p.evaluate(()=>window.saved.length),0);
await field("mid").fill("70");await p.getByRole("button",{name:"حفظ الدرجات"}).tap();await p.getByText("حُفظت درجات 1 طالباً").waitFor();
let [sent]=await p.evaluate(()=>window.saved);assert.equal(sent.p_rows.length,1);assert.equal(sent.p_rows[0].m11,75);assert.equal(sent.p_rows[0].revision,0);
assert.equal(await field("m11").inputValue(),"75");
await p.evaluate(()=>window.conflict=true);await field("m12").fill("90");await p.getByRole("button",{name:"حفظ الدرجات"}).tap();await p.getByText("غيّر مستخدم آخر",{exact:false}).waitFor();
assert.equal(await field("m12").inputValue(),"80");
await p.getByText("إعدادات الدرجات والإعفاء").tap();await p.getByLabel("تفعيل الدور الثالث").check();await p.getByLabel("أقصى عدد لمواد الإكمال",{exact:false}).fill("2");await p.getByRole("button",{name:"حفظ إعدادات هذه المرحلة"}).tap();await p.getByText("حُفظت إعدادات الأول المتوسط").waitFor();
await p.locator('[data-field="third_round"]').first().waitFor();assert.deepEqual(await p.evaluate(()=>[window.settings[1].retake_limit,window.settings[1].third_round,window.settings[5].retake_limit,window.settings[5].third_round]),[2,true,3,false]);
// Each stage lists its own subjects and keeps its own rules.
const subjectBoxes=()=>p.locator("[data-subject]").allTextContents();
assert.deepEqual(await subjectBoxes(),["الرياضيات","الأحياء"]);
await p.getByRole("button",{name:"تقديم الأحياء"}).tap();await p.getByRole("button",{name:"حفظ إعدادات هذه المرحلة"}).tap();await p.getByText("حُفظت إعدادات الأول المتوسط").waitFor();
assert.deepEqual(await p.evaluate(()=>window.settings[1].subject_order),["s0","s1"]);assert.deepEqual(await p.getByLabel("المادة",{exact:true}).locator("option").allTextContents(),["الأحياء","الرياضيات"]);
await p.getByLabel("مرحلة الإعدادات").selectOption("5");assert.deepEqual(await subjectBoxes(),["الرياضيات","الفيزياء"]);
assert.equal(await p.getByLabel("تفعيل الدور الثالث").isChecked(),false);
await p.getByLabel("مرحلة الإعدادات").selectOption("1");
await p.getByText("بطاقات نتائج الطلبة").tap();
for(const scope of ["section","stage"]){
  await p.getByLabel("نطاق التصدير").selectOption(scope);await p.getByRole("button",{name:"إنشاء بطاقات النتائج PDF"}).tap();await p.getByText("جاهزة: 2 بطاقة").waitFor();
}
await p.getByLabel("نطاق التصدير").selectOption("student");await p.getByLabel("الطالب",{exact:true}).selectOption("a");
await p.getByRole("button",{name:"إنشاء بطاقات النتائج PDF"}).tap();await p.getByText("جاهزة: 1 بطاقة").waitFor();
const pdf=await p.getByRole("link",{name:"حفظ ملف البطاقات"}).evaluate(async a=>Array.from(new Uint8Array(await (await fetch(a.href)).arrayBuffer())));
assert.equal(Buffer.from(pdf.slice(0,8)).toString(),"%PDF-1.4");
if(process.env.PREVIEW){fs.writeFileSync(process.env.PREVIEW+"/card.pdf",Buffer.from(pdf));await p.screenshot({path:process.env.PREVIEW+"/screen.png"});}
assert.deepEqual(errors,[]);console.log(engine.name()+" mark register passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
