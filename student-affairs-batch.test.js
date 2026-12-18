const test=require("node:test"),assert=require("node:assert/strict"),b=require("./student-affairs-batch.js");
const students=[{id:"1",name:"علي",sectionId:"أ"},{id:"2",name:"حسن",sectionId:"ب"}];
test("roster skips duplicate and blank names",()=>{const r=b.importRows([" علي ","","محمد","محمد"],students,"أ",()=>"3");assert.equal(r.added,1);assert.equal(r.duplicates,2);assert.equal(students.length,2);});
test("batch rejects other section",()=>assert.throws(()=>b.batch([],students,"أ",[{studentId:"2",status:"absent"}],"2026-12-19",null)));
test("batch rejects duplicate entries",()=>assert.throws(()=>b.batch([],students,"أ",[{studentId:"1",status:"absent"},{studentId:"1",status:"present"}],"2026-12-19",null)));
test("batch corrects existing record",()=>{const old=[{studentId:"1",date:"2026-12-19",period:null,status:"absent"}];const r=b.batch(old,students,"أ",[{studentId:"1",status:"excused"}],"2026-12-19",null);assert.equal(r.length,1);assert.equal(r[0].status,"excused");assert.equal(old[0].status,"absent");});
