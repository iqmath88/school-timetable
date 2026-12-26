const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
test("batch save rejects future dates and weekends before any request",async()=>{
 const src=fs.readFileSync("student-affairs-masar.js","utf8");
 const guard=src.match(/function assertSchoolDate\(date\)\{[\s\S]*?\n  [^\n]*\}\n/)[0];
 const check=new Function(guard+";return assertSchoolDate")();
 assert.throws(()=>check("2999-01-03"),/مستقبلي/);
 assert.throws(()=>check("2026-10-02"),/عطلة/);
 assert.throws(()=>check("2026-10-03"),/عطلة/);
 assert.doesNotThrow(()=>check("2026-10-04"));
 assert.match(src,/assertSchoolDate\(a\.date\);return/);
});
