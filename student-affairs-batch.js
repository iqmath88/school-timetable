(function(root){"use strict";
const core=typeof module!=="undefined"&&module.exports?require("./student-affairs-core.js"):root.NippurStudentAffairs;
function importRows(rows,existing,sectionId,makeId){
 if(!Array.isArray(rows)||rows.length>5000)throw Error("Invalid roster size");
 const result=existing.slice(),seen=new Set(existing.map(s=>JSON.stringify([s.sectionId,s.name]))),ids=new Set(existing.map(s=>s.id));
 let added=0,duplicates=0;
 for(const raw of rows){
 if(typeof raw!=="string")throw Error("Invalid name");
 const name=raw.trim();if(!name)continue;if(name.length>120)throw Error("Name too long");
 const k=JSON.stringify([sectionId.trim(),name]);if(seen.has(k)){duplicates++;continue;}
 const s=core.student({id:makeId(),name,sectionId});if(ids.has(s.id))throw Error("Duplicate ID");
 ids.add(s.id);seen.add(k);result.push(s);added++;
 }
 return {students:result,added,duplicates};
}
function batch(records,students,sectionId,entries,date,period){
 const allowed=new Set(students.filter(s=>s.sectionId===sectionId).map(s=>s.id));
 const map=new Map(records.map(r=>[core.key(r),r]));
 const seen=new Set();
 for(const e of entries){
 if(!allowed.has(e.studentId)||seen.has(e.studentId))throw Error("Invalid or duplicate student");
 seen.add(e.studentId);
 const a=core.attendance({studentId:e.studentId,date,period,status:e.status});map.set(core.key(a),a);
 }
 return [...map.values()];
}
const api=Object.freeze({importRows,batch});
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NippurStudentBatch=api;
})(globalThis);
