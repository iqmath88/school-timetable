(()=>{"use strict";
const c=globalThis.NippurStudentAffairs,$=id=>document.getElementById(id);
const students=[];let records=[],seq=0;
const labels={present:"حاضر",absent:"غ — غياب",excused:"م — مجاز"};
function option(value,label){const o=document.createElement("option");o.value=value;o.textContent=label;return o;}
for(let i=1;i<=7;i++)$("period").append(option(String(i),"الحصة "+i));
const now=new Date();$("date").value=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
function row(target,values){const tr=document.createElement("tr");for(const v of values){const td=document.createElement("td");td.textContent=String(v);tr.append(td);}target.append(tr);}
function render(){
 const selected=$("student").value;
 $("student").replaceChildren(option("","اختر الطالب"));$("students").replaceChildren();$("records").replaceChildren();
 for(const s of students){$("student").append(option(s.id,s.name+" — "+s.sectionId));const t=c.summary(records,s.id);row($("students"),[s.name,s.sectionId,t.absentDays,t.absentPeriods,t.excusedDays,t.excusedPeriods]);}
 if(students.some(s=>s.id===selected))$("student").value=selected;
 for(const a of records){const s=students.find(s=>s.id===a.studentId);row($("records"),[s?.name||a.studentId,a.date,a.period===null?"يوم كامل":"الحصة "+a.period,labels[a.status]]);}
}
$("studentForm").addEventListener("submit",e=>{e.preventDefault();try{const s=c.student({id:String(++seq),name:$("name").value,sectionId:$("section").value});if(students.some(x=>x.name===s.name&&x.sectionId===s.sectionId))throw Error("الاسم موجود في الشعبة");students.push(s);e.target.reset();render();$("student").value=s.id;$("message").textContent="تمت الإضافة إلى المعاينة";}catch(err){$("message").textContent=err.message;}});
$("attendanceForm").addEventListener("submit",e=>{e.preventDefault();try{const studentId=$("student").value;if(!students.some(s=>s.id===studentId))throw Error("اختر الطالب");records=c.upsert(records,{studentId,date:$("date").value,period:$("period").value===""?null:Number($("period").value),status:$("status").value});render();$("message").textContent="تم تسجيل الحالة في المعاينة";}catch(err){$("message").textContent=err.message;}});
render();
})();