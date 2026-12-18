const test=require("node:test"),assert=require("node:assert/strict");
globalThis.NippurStudentAffairs=require("./student-affairs-core.js");
require("./student-affairs-masar.js");
function fixture(role="admin"){const calls=[];const api=globalThis.NippurMasarAdapter.create(async(...args)=>{calls.push(args);return {value:args[0].includes("sections?")?[{id:"section-a",name:"أ",grades:{name:"الخامس العلمي"},academic_years:{name:"2026-2027"}}]:[]};},()=>({role}));return {api,calls};}
test("canonical sections",async()=>{const {api}=fixture();assert.deepEqual(await api.listSections(),[{id:"section-a",label:"الخامس العلمي — أ"}]);});
test("roster uses original students table",async()=>{const {api,calls}=fixture();await api.addStudents([{name:"طالب",sectionId:"section-a"}]);assert.deepEqual(calls[1][2],[{full_name:"طالب",section_id:"section-a"}]);});
test("unknown section rejected",async()=>{const {api,calls}=fixture();await assert.rejects(api.addStudents([{name:"طالب",sectionId:"other"}]));assert.equal(calls.length,1);});
test("attendance matches deployed unique constraint",async()=>{const {api,calls}=fixture();await api.saveAttendance([{studentId:"s",date:"2026-12-19",period:null,status:"absent"}]);assert.match(calls[0][0],/on_conflict=student_id,attendance_date,period$/);assert.equal(calls[0][2][0].period,0);assert.equal("school_id" in calls[0][2][0],false);});
test("teacher denied",async()=>{const {api,calls}=fixture("teacher");await assert.rejects(api.listStudents());assert.equal(calls.length,0);});
