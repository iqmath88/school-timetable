const test=require("node:test"),assert=require("node:assert/strict");
if(!globalThis.crypto)globalThis.crypto=require("node:crypto").webcrypto;
const vault=require("./backup-vault.js");
const fixture=()=>({school:{name:"مدرسة تجريبية"},days:[{id:"d1"}],stages:[{id:"g1"}],sections:[{id:"s1"}],subjects:[],teachers:[{id:"t1",name:"مدرس تجريبي"}],assignments:[],timetable:[]});
const p="synthetic passphrase 2026";
test("encrypted restore roundtrip preserves Arabic and does not expose school name",async()=>{const data=fixture(),sealed=await vault.seal(data,p);assert.ok(!JSON.stringify(sealed).includes(data.school.name));assert.deepEqual(await vault.open(sealed,p),data);assert.equal(sealed.iterations,600000);});
test("independent random salt and IV",async()=>{const [a,b]=await Promise.all([vault.seal(fixture(),p),vault.seal(fixture(),p)]);assert.notEqual(a.salt,b.salt);assert.notEqual(a.iv,b.iv);assert.notEqual(a.ciphertext,b.ciphertext);});
test("wrong passphrase and modified ciphertext rejected",async()=>{const a=await vault.seal(fixture(),p);await assert.rejects(vault.open(a,"wrong passphrase 2026"));let b=Buffer.from(a.ciphertext,"base64");b[0]^=1;await assert.rejects(vault.open({...a,ciphertext:b.toString("base64")},p));});
test("reject unsupported or excessive KDF and invalid school structures",async()=>{const a=await vault.seal(fixture(),p);await assert.rejects(vault.open({...a,iterations:999999999},p));await assert.rejects(vault.seal({...fixture(),teachers:[null]},p));await assert.rejects(vault.seal(JSON.parse('{"school":{},"days":[],"stages":[],"sections":[],"subjects":[],"teachers":[],"assignments":[],"timetable":[],"__proto__":{}}'),p));await assert.rejects(vault.seal(fixture(),"short"));});
