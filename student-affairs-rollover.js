(function(root){"use strict";
function plan(students,sections,decisions,sourceYear,targetYear){
 if(!sourceYear||!targetYear||sourceYear===targetYear||![students,sections,decisions].every(Array.isArray))throw Error("Invalid rollover input");
 const unique=(rows,key)=>{const m=new Map();for(const r of rows){if(!r[key]||m.has(r[key]))throw Error("Duplicate or missing identifier");m.set(r[key],r);}return m;};
 const roster=unique(students,"id"),catalog=unique(sections,"id"),choices=unique(decisions,"studentId");
 const rows=[],blocked=[];
 for(const s of roster.values()){
 const from=catalog.get(s.sectionId);if(s.status!=="active"||from?.yearId!==sourceYear)continue;
 const d=choices.get(s.id);choices.delete(s.id);
 if(!d){blocked.push({studentId:s.id,reason:"missing_decision"});continue;}
 if(d.action==="graduate"&&from.finalGrade===true){rows.push({studentId:s.id,oldSectionId:s.sectionId,newSectionId:s.sectionId,status:"graduated"});continue;}
 const to=catalog.get(d.targetSectionId);
 if(!["promote","repeat"].includes(d.action)||!to||to.yearId!==targetYear||to.active!==true||!Number.isInteger(from.level)||!Number.isInteger(to.level)||to.level!==from.level+(d.action==="promote"?1:0)){blocked.push({studentId:s.id,reason:"invalid_destination"});continue;}
 rows.push({studentId:s.id,oldSectionId:s.sectionId,newSectionId:to.id,status:"active"});
 }
 for(const id of choices.keys())blocked.push({studentId:id,reason:"outside_source_roster"});
 return {rows,blocked,writeAllowed:false};
}
const api={plan};if(typeof module==="object"&&module.exports)module.exports=api;else root.NippurRollover=api;
})(typeof globalThis!=="undefined"?globalThis:this);
