(()=>{"use strict";
const c=globalThis.NippurStudentAffairs,$=id=>document.getElementById(id);
const students=[];let records=[],seq=0;
const labels={present:"حاضر",absent:"غ — غياب",excused:"م — مجاز"};
function option(value,label){const o=document.createElement("option");o.value=value;o.textContent=label;return o;}
for(let i=1;i<=7;i++)$("period").append(option(String(i),"الحصة "+i));
const now=new Date();$("date").value=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
function row(target,values){const tr=document.createElement("tr");for(const v of values){const td=document.createElement("td");td.textContent=String(v);tr.append(td);}target.append(tr);}
function sectionLabel(id){return Array.from($("section").options).find(o=>o.value===id)?.textContent||id;}
function render(){
 const selected=$("student").value;
 $("student").replaceChildren(option("","اختر الطالب"));$("students").replaceChildren();$("records").replaceChildren();
 for(const s of students){$("student").append(option(s.id,s.name+" — "+sectionLabel(s.sectionId)));const t=c.summary(records,s.id);row($("students"),[s.name,sectionLabel(s.sectionId),t.absentDays,t.absentPeriods,t.excusedDays,t.excusedPeriods]);}
 if(students.some(s=>s.id===selected))$("student").value=selected;
 for(const a of records){const s=students.find(s=>s.id===a.studentId);row($("records"),[s?.name||a.studentId,a.date,a.period===null?"يوم كامل":"الحصة "+a.period,labels[a.status]]);}
}
$("studentForm").addEventListener("submit",e=>{e.preventDefault();try{const s=c.student({id:String(++seq),name:$("name").value,sectionId:$("section").value});if(students.some(x=>x.name===s.name&&x.sectionId===s.sectionId))throw Error("الاسم موجود في الشعبة");students.push(s);e.target.reset();render();$("student").value=s.id;$("message").textContent="تمت الإضافة إلى المعاينة";}catch(err){$("message").textContent=err.message;}});
$("attendanceForm").addEventListener("submit",e=>{e.preventDefault();try{const studentId=$("student").value;if(!students.some(s=>s.id===studentId))throw Error("اختر الطالب");records=c.upsert(records,{studentId,date:$("date").value,period:$("period").value===""?null:Number($("period").value),status:$("status").value});render();$("message").textContent="تم تسجيل الحالة في المعاينة";}catch(err){$("message").textContent=err.message;}});
const b=globalThis.NippurStudentBatch;let snapshot=null;
function clearBatch(){snapshot=null;$("batchRows").replaceChildren();}
function sections(){const old=$("batchSection").value;$("batchSection").replaceChildren(option("","اختر الشعبة"));for(const s of new Set(students.map(x=>x.sectionId)))$("batchSection").append(option(s,sectionLabel(s)));$("batchSection").value=old;clearBatch();}
$("rosterForm").addEventListener("submit",e=>{e.preventDefault();try{const names=$("rosterNames").value.split(/\r?\n/);if(names.some(n=>n.includes("\t")))throw Error("انسخ عموداً واحداً فقط");const r=b.importRows(names,students,$("rosterSection").value,()=>String(++seq));students.splice(0,students.length,...r.students);render();sections();$("message").textContent="أضيف "+r.added+"، مكرر "+r.duplicates;}catch(err){$("message").textContent=err.message;}});
const context=()=>({section:$("batchSection").value,date:$("date").value,period:$("period").value===""?null:Number($("period").value)});
for(const id of ["batchSection","date","period"])$(id).addEventListener("change",clearBatch);
$("loadBatch").addEventListener("click",()=>{clearBatch();const ctx=context();if(!ctx.section||!ctx.date){$("batchMessage").textContent="حدد الشعبة والتاريخ";return;}snapshot=ctx;for(const s of students.filter(s=>s.sectionId===ctx.section)){const label=document.createElement("label"),sel=document.createElement("select");sel.dataset.studentId=s.id;sel.append(option("","غير مسجل"));for(const [k,v] of Object.entries(labels))sel.append(option(k,v));const old=records.find(a=>a.studentId===s.id&&a.date===ctx.date&&a.period===ctx.period);sel.value=old?.status||"";label.append(document.createTextNode(s.name),sel);$("batchRows").append(label);}});
$("batchForm").addEventListener("submit",e=>{e.preventDefault();try{if(!snapshot||JSON.stringify(snapshot)!==JSON.stringify(context()))throw Error("أعد عرض السجل");const entries=Array.from($("batchRows").querySelectorAll("select")).filter(s=>s.value).map(s=>({studentId:s.dataset.studentId,status:s.value}));if(!entries.length)throw Error("حدد حالة واحدة على الأقل");records=b.batch(records,students,snapshot.section,entries,snapshot.date,snapshot.period);render();clearBatch();$("batchMessage").textContent="تم تسجيل "+entries.length+" حالة في المعاينة";}catch(err){$("batchMessage").textContent=err.message;}});
$("studentForm").addEventListener("submit",sections);
$("attendanceForm").addEventListener("submit",clearBatch);
sections();
render();
})();