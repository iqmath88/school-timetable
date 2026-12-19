const {test}=require("node:test");const assert=require("node:assert/strict");const {candidates,assign}=require("./teacher-duty-core");
const lesson={dayId:"sun",period:1,teacherId:"a",sectionId:"s",subjectId:"math"};
const base={teachers:["a","b","c","d"].map(id=>({id})),timetable:[lesson,{...lesson,teacherId:"b",sectionId:"s2"}],absences:{a:"absent",c:"leave"},rules:{},substitutions:[]};
test("only free present candidate",()=>assert.deepEqual(candidates({...base,dayId:"sun",period:1}).map(t=>t.id),["d"]));
test("valid assignment",()=>assert.equal(assign(base,lesson,"d").substituteId,"d"));
test("busy rejected",()=>assert.throws(()=>assign(base,lesson,"b")));
test("double booking rejected",()=>assert.throws(()=>assign({...base,substitutions:[{...lesson,sectionId:"s3",substituteId:"d"}]},lesson,"d")));
test("duplicate section rejected",()=>assert.throws(()=>assign({...base,substitutions:[{...lesson,substituteId:"d"}]},lesson,"d")));
