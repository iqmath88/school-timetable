(()=>{"use strict";
function mount(){
 const link=document.querySelector('a[href="student-affairs.html"]');if(!link)return;
 link.textContent="شؤون الطلبة — تجريبي";
 link.addEventListener("click",async e=>{
 e.preventDefault();
 const dialog=document.createElement("dialog");dialog.dir="rtl";dialog.style.cssText="width:min(95vw,850px);max-height:90vh;overflow:auto";
 const title=document.createElement("h2");title.textContent="شؤون الطلبة — اختبار الاتصال";
 const close=document.createElement("button");close.textContent="إغلاق";close.onclick=()=>dialog.close();
 const msg=document.createElement("p");msg.setAttribute("role","status");msg.textContent="جارٍ التحقق من الاتصال";
 const body=document.createElement("div");dialog.append(title,close,msg,body);document.body.append(dialog);dialog.addEventListener("close",()=>dialog.remove(),{once:true});dialog.showModal();
 try{
 const api=await window.NippurStudentBridge.connect();
 const students=await api.listStudents();
 if(!Array.isArray(students))throw Error("استجابة غير صالحة");
 msg.textContent="نجح الاتصال — "+students.length+" سجل (حد العرض 1000)";
 const table=document.createElement("table");for(const s of students){const tr=document.createElement("tr");for(const v of [s.name,s.section_id]){const td=document.createElement("td");td.textContent=v;tr.append(td);}table.append(tr);}body.append(table);
 const roster=document.createElement("form");const section=document.createElement("select");section.required=true;const available=await window.NippurStudentSections.read();for(const item of available){const o=document.createElement("option");o.value=item.id;o.textContent=item.label;section.append(o);}if(!available.length)throw Error("لا توجد شعب مرتبطة");const names=document.createElement("textarea");names.required=true;names.placeholder="اسم طالب في كل سطر";const add=document.createElement("button");add.textContent="حفظ قائمة الطلبة";roster.append(section,names,add);body.append(roster);
 roster.onsubmit=async e=>{e.preventDefault();add.disabled=true;try{const rows=[...new Set(names.value.split(/\r?\n/).map(n=>n.trim()).filter(Boolean))].map(name=>({name,sectionId:section.value.trim()}));await api.addStudents(rows);names.value="";msg.textContent="تم الحفظ؛ أغلق النافذة وأعد فتحها لتحديث القائمة";}catch(err){msg.textContent="تعذر حفظ القائمة: "+err.message;}finally{add.disabled=false;}};
 const form=document.createElement("form");
 const date=document.createElement("input");date.type="date";date.required=true;
 const period=document.createElement("select");for(let i=0;i<=7;i++){const o=document.createElement("option");o.value=String(i);o.textContent=i?"الحصة "+i:"يوم كامل";period.append(o);}
 const student=document.createElement("select");for(const s of students){const o=document.createElement("option");o.value=s.id;o.textContent=s.name+" — "+s.section_id;student.append(o);}
 const status=document.createElement("select");for(const [v,t] of [["","اختر الحالة"],["present","حاضر"],["absent","غائب"],["excused","مجاز"]]){const o=document.createElement("option");o.value=v;o.textContent=t;status.append(o);}status.required=true;
 const save=document.createElement("button");save.textContent="حفظ الحالة";save.type="submit";save.disabled=!students.length;
 for(const [label,control] of [["التاريخ",date],["الحصة",period],["الطالب",student],["الحالة",status]]){const l=document.createElement("label");l.textContent=label+" ";l.append(control);form.append(l);}
 form.append(save);body.append(form);
 form.addEventListener("submit",async e=>{e.preventDefault();save.disabled=true;try{await api.saveAttendance([{studentId:student.value,date:date.value,period:Number(period.value)||null,status:status.value}]);msg.textContent="تم حفظ الحالة سحابياً";}catch(err){msg.textContent="تعذر الحفظ: "+err.message;}finally{save.disabled=false;}});
 const read=document.createElement("button");read.textContent="استرجاع غيابات التاريخ";read.type="button";const result=document.createElement("div");body.append(read,result);
 read.onclick=async()=>{if(!date.value){msg.textContent="حدد التاريخ";return;}read.disabled=true;try{const rows=await api.listAttendance(date.value);result.replaceChildren();for(const a of rows){const p=document.createElement("p");p.textContent=(students.find(s=>s.id===a.student_id)?.name||"طالب غير معروض")+" — "+(a.period?"الحصة "+a.period:"يوم كامل")+" — "+({present:"حاضر",absent:"غائب",excused:"مجاز"}[a.status]||a.status);result.append(p);}msg.textContent="تم الاسترجاع: "+rows.length+" سجل (حد العرض 1000)";}catch(err){msg.textContent="تعذر الاسترجاع: "+err.message;}finally{read.disabled=false;}};

 }catch(err){msg.textContent="تعذر الاتصال: "+err.message;}
 });
}
mount();
})();