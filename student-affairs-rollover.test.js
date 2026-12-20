const test=require("node:test"),assert=require("node:assert/strict"),{plan}=require("./student-affairs-rollover.js");
const sections=[{id:"a",yearId:"old",level:5,active:true},{id:"b",yearId:"new",level:6,active:true},{id:"c",yearId:"new",level:5,active:true},{id:"d",yearId:"old",level:6,finalGrade:true}];
const students=[{id:"s",sectionId:"a",status:"active"},{id:"g",sectionId:"d",status:"active"}];
test("explicit promotion and graduation remain read only",()=>{const p=plan(students,sections,[{studentId:"s",action:"promote",targetSectionId:"b"},{studentId:"g",action:"graduate"}],"old","new");assert.equal(p.blocked.length,0);assert.equal(p.rows[0].newSectionId,"b");assert.equal(p.rows[1].status,"graduated");assert.equal(p.writeAllowed,false);});
test("missing and invalid decisions block",()=>{const p=plan(students,sections,[{studentId:"s",action:"promote",targetSectionId:"c"}],"old","new");assert.equal(p.blocked.length,2);assert.equal(p.rows.length,0);});
test("repeat stays at same grade in new year",()=>{const p=plan(students,sections,[{studentId:"s",action:"repeat",targetSectionId:"c"}],"old","new");assert.equal(p.rows[0].newSectionId,"c");});
test("duplicate decisions rejected",()=>assert.throws(()=>plan(students,sections,[{studentId:"s"},{studentId:"s"}],"old","new")));
