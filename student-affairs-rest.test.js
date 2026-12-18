const test=require("node:test"),assert=require("node:assert/strict");
require("./student-affairs-core.js");
globalThis.NippurStudentAffairs=require("./student-affairs-core.js");
require("./student-affairs-rest.js");
function fixture(){const calls=[];const ctx={school:"school-a",role:"admin"};const api=globalThis.NippurStudentREST.create(async(...args)=>{calls.push(args);return {value:[]};},()=>ctx);return {calls,ctx,api};}
test("student query is scoped",async()=>{const {api,calls}=fixture();await api.listStudents();assert.match(calls[0][0],/school_id=eq.school-a/);});
test("teacher cannot access records",async()=>{const {api,ctx,calls}=fixture();ctx.role="teacher";await assert.rejects(api.listStudents());assert.equal(calls.length,0);});
test("roster cannot override school",async()=>{const {api,calls}=fixture();await api.addStudents([{name:"طالب",sectionId:"a",school_id:"other"}]);assert.equal(calls[0][2][0].school_id,"school-a");});
test("daily absence uses period zero",async()=>{const {api,calls}=fixture();await api.saveAttendance([{studentId:"s",date:"2026-12-19",period:null,status:"absent"}]);assert.equal(calls[0][2][0].period,0);assert.equal(calls[0][2][0].school_id,"school-a");});
test("invalid date rejected before request",async()=>{const {api,calls}=fixture();await assert.rejects(api.saveAttendance([{studentId:"s",date:"2026-02-30",period:1,status:"absent"}]));assert.equal(calls.length,0);});
