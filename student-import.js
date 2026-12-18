/* Nippur import validation: workbook parser adapter receives rows, never writes data. */
(function(root){
"use strict";
function validateRows(rows,sections,existingCodes=[]){
 if(!Array.isArray(rows)||!Array.isArray(sections))throw new TypeError("Invalid input");
 const seen=new Set(existingCodes.map(x=>String(x).trim())), valid=[], errors=[];
 rows.forEach((row,i)=>{
 const code=String(row.code??"").trim(), name=String(row.name??"").trim(), grade=String(row.grade??"").trim(), section=String(row.section??"").trim();
 const matches=sections.filter(s=>String(s.grade).trim()===grade&&String(s.name).trim()===section);
 const issues=[];
 if(!code||code.length>80)issues.push("رقم الطالب غير صالح");
 if(!name||name.length>200)issues.push("اسم الطالب غير صالح");
 if(seen.has(code))issues.push("رقم الطالب مكرر");
 if(matches.length!==1||!matches[0]?.id)issues.push("الشعبة غير مطابقة");
 if(issues.length)errors.push({row:i+2,issues});
 else {seen.add(code);valid.push({student_code:code,full_name:name,section_id:String(matches[0].id)});}
 });
 return {valid,errors,canImport:valid.length>0&&errors.length===0};
}
root.NippurStudentImport={validateRows};
if(typeof module!=="undefined")module.exports=root.NippurStudentImport;
})(typeof globalThis!=="undefined"?globalThis:this);
