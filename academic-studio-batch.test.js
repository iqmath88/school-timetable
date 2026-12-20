const test=require("node:test"),assert=require("node:assert/strict"),{preview}=require("./academic-studio-batch");
const roster=[{id:"a"},{id:"b"}];
test("zero is recorded and blank is missing",()=>assert.deepEqual(preview(roster,[{studentId:"a",value:0},{studentId:"b",value:""}],100),{rows:[{studentId:"a",value:0}],missing:1,writeAllowed:false}));
test("reject duplicate or unknown students",()=>{assert.throws(()=>preview(roster,[{studentId:"a",value:1},{studentId:"a",value:2}],100));assert.throws(()=>preview(roster,[{studentId:"c",value:1}],100));});
test("reject invalid grades",()=>{for(const value of [-1,101,NaN,"90"])assert.throws(()=>preview(roster,[{studentId:"a",value}],100));});
