(async()=>{"use strict";
const byId=id=>document.getElementById(id);
try{
 const sections=await NippurStudentSections.read();
 for(const id of ["section","rosterSection"]){
 const select=byId(id);select.replaceChildren(new Option("اختر الشعبة",""));
 for(const s of sections)select.append(new Option(s.label,s.id));
 }
 if(!sections.length)throw Error("لا توجد شعب في الجدول الحالي");
}catch(e){byId("message").textContent="تعذر تحميل الشعب: "+e.message;}
})();