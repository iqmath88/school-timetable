(()=>{"use strict";
function mount(){
 const link=document.querySelector('[data-student-cloud]')||document.querySelector('a[href="student-affairs.html"]');if(!link)return;
 link.textContent="شؤون الطلبة — تجريبي";
 link.addEventListener("click",async e=>{
 e.preventDefault();
 const dialog=document.createElement("dialog");dialog.dir="rtl";dialog.style.cssText="width:min(95vw,850px);max-height:90vh;overflow:auto";
 const title=document.createElement("h2");title.textContent="شؤون الطلبة | سجل الطلبة";
 const close=document.createElement("button");close.textContent="إغلاق";close.onclick=()=>dialog.close();
 const msg=document.createElement("p");msg.setAttribute("role","status");msg.textContent="جارٍ التحقق من الاتصال";
 const body=document.createElement("div");dialog.append(title,close,msg,body);document.body.append(dialog);dialog.addEventListener("close",()=>dialog.remove(),{once:true});dialog.showModal();
 try{
 const login=document.createElement("form");const email=document.createElement("input");email.type="email";email.required=true;email.placeholder="بريد حساب الإدارة";email.autocomplete="username";const password=document.createElement("input");password.type="password";password.required=true;password.placeholder="كلمة المرور";password.autocomplete="current-password";const submit=document.createElement("button");submit.textContent="دخول شؤون الطلبة";login.append(email,password,submit);body.append(login);msg.textContent="سجل الدخول بحساب إدارة Masar School 1";
 const session=await new Promise((resolve,reject)=>{dialog.addEventListener("close",()=>reject(Error("أغلقت النافذة")),{once:true});login.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{const pending=window.NippurMasarSession.connect({url:"https://uyzytmghqaidaeowdqiw.supabase.co",anonKey:"sb_publishable_N6YovBlaaoRaqgXlbBVHxg_NL6YpOcM"},email.value,password.value);password.value="";const session=await pending;if(!dialog.open){session.close();return;}resolve(session);}catch(err){msg.textContent=err.message;}finally{submit.disabled=false;}};});
 dialog.addEventListener("close",()=>session.close(),{once:true});login.remove();const api=session.api;
 let students=await api.listStudents();
 if(!Array.isArray(students))throw Error("استجابة غير صالحة");
 msg.textContent="نجح الاتصال — "+students.length+" سجل (حد العرض 1000)";
 const table=document.createElement("table");const search=document.createElement("input");search.placeholder="البحث عن طالب";body.append(search);let labels=new Map();function render(){table.replaceChildren();for(const s of students.filter(s=>s.name.includes(search.value.trim()))){const tr=document.createElement("tr");for(const v of [s.name,labels.get(s.section_id)||s.section_id]){const td=document.createElement("td");td.textContent=v;tr.append(td);}table.append(tr);}}search.oninput=render;body.append(table);render();
 const roster=document.createElement("form");const section=document.createElement("select");section.required=true;const available=api.listSections ? await api.listSections() : await window.NippurStudentSections.read();for(const item of available){const o=document.createElement("option");o.value=item.id;o.textContent=item.label;section.append(o);}if(!available.length)throw Error("لا توجد شعب مرتبطة");labels=new Map(available.map(s=>[s.id,s.label]));render();const names=document.createElement("textarea");names.required=true;names.placeholder="اسم طالب في كل سطر";const add=document.createElement("button");add.textContent="حفظ قائمة الطلبة";roster.append(section,names,add);body.append(roster);
 roster.onsubmit=async e=>{e.preventDefault();add.disabled=true;try{const rows=[...new Set(names.value.split(/\r?\n/).map(n=>n.trim()).filter(Boolean))].map(name=>({name,sectionId:section.value.trim()}));await api.addStudents(rows);names.value="";students=await api.listStudents();render();student.replaceChildren();for(const s of students){const o=document.createElement("option");o.value=s.id;o.textContent=s.name+" — "+(labels.get(s.section_id)||s.section_id);student.append(o);}save.disabled=!students.length;msg.textContent="تم الحفظ وتحديث سجل الطلبة";}catch(err){msg.textContent="تعذر حفظ القائمة: "+err.message;}finally{add.disabled=false;}};
 const form=document.createElement("form");
 const date=document.createElement("input");date.type="date";date.required=true;
 const period=document.createElement("select");for(let i=0;i<=7;i++){const o=document.createElement("option");o.value=String(i);o.textContent=i?"الحصة "+i:"يوم كامل";period.append(o);}
 const student=document.createElement("select");for(const s of students){const o=document.createElement("option");o.value=s.id;o.textContent=s.name+" — "+(labels.get(s.section_id)||s.section_id);student.append(o);}
 const status=document.createElement("select");for(const [v,t] of [["","اختر الحالة"],["present","حاضر"],["absent","غائب"],["excused","مجاز"]]){const o=document.createElement("option");o.value=v;o.textContent=t;status.append(o);}status.required=true;
 const save=document.createElement("button");save.textContent="حفظ الحالة";save.type="submit";save.disabled=!students.length;
 for(const [label,control] of [["التاريخ",date],["الحصة",period],["الطالب",student],["الحالة",status]]){const l=document.createElement("label");l.textContent=label+" ";l.append(control);form.append(l);}
 form.append(save);body.append(form);
 form.addEventListener("submit",async e=>{e.preventDefault();save.disabled=true;try{await api.saveAttendance([{studentId:student.value,date:date.value,period:Number(period.value)||null,status:status.value}]);msg.textContent="تم حفظ الحالة سحابياً";}catch(err){msg.textContent="تعذر الحفظ: "+err.message;}finally{save.disabled=false;}});
 const batch=document.createElement("div");const load=document.createElement("button");load.textContent="عرض طلبة الشعبة";const commit=document.createElement("button");commit.textContent="حفظ الغيابات الجماعية";commit.disabled=true;const list=document.createElement("div");body.append(batch);batch.append(load,list,commit);let snapshot=null;
 const context=()=>JSON.stringify([section.value,date.value,period.value]);
 for(const el of [section,date,period])el.addEventListener("change",()=>{snapshot=null;list.replaceChildren();commit.disabled=true;});
 load.onclick=()=>{list.replaceChildren();snapshot=context();for(const s of students.filter(s=>s.section_id===section.value)){const l=document.createElement("label");l.style.display="block";l.textContent=s.name+" ";const sel=status.cloneNode(true);sel.required=false;sel.value="";sel.dataset.id=s.id;l.append(sel);list.append(l);}commit.disabled=!list.children.length;};
 commit.onclick=async()=>{if(snapshot!==context()||!date.value){msg.textContent="حدد التاريخ وأعد عرض الشعبة";return;}const rows=Array.from(list.querySelectorAll("select")).filter(s=>s.value).map(s=>({studentId:s.dataset.id,date:date.value,period:Number(period.value)||null,status:s.value}));if(!rows.length){msg.textContent="حدد حالة واحدة على الأقل";return;}commit.disabled=true;try{await api.saveAttendance(rows);msg.textContent="تم حفظ "+rows.length+" حالة";}catch(err){msg.textContent="تعذر الحفظ: "+err.message;}finally{commit.disabled=snapshot!==context();}};
 const read=document.createElement("button");read.textContent="استرجاع غيابات التاريخ";read.type="button";const result=document.createElement("div");body.append(read,result);
 read.onclick=async()=>{if(!date.value){msg.textContent="حدد التاريخ";return;}read.disabled=true;try{const rows=await api.listAttendance(date.value);result.replaceChildren();for(const a of rows){const p=document.createElement("p");p.textContent=(students.find(s=>s.id===a.student_id)?.name||"طالب غير معروض")+" — "+(a.period?"الحصة "+a.period:"يوم كامل")+" — "+({present:"حاضر",absent:"غائب",excused:"مجاز"}[a.status]||a.status);result.append(p);}msg.textContent="تم الاسترجاع: "+rows.length+" سجل (حد العرض 1000)";}catch(err){msg.textContent="تعذر الاسترجاع: "+err.message;}finally{read.disabled=false;}};

 }catch(err){msg.textContent="تعذر الاتصال: "+err.message;}
 });
}
mount();
})();