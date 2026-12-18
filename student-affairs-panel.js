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
 }catch(err){msg.textContent="تعذر الاتصال: "+err.message;}
 });
}
mount();
})();