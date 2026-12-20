(function(root){"use strict";
const FORMAT="nippur-encrypted-timetable",VERSION=1,ITERATIONS=600000,MAX_BYTES=24*1024*1024;
const enc=new TextEncoder(),dec=new TextDecoder("utf-8",{fatal:true});
const aad=enc.encode(FORMAT+":"+VERSION+":"+ITERATIONS);
const plain=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
function validate(data){if(!plain(data)||!plain(data.school))throw Error("نسخة المدرسة غير صالحة");for(const k of ["days","stages","sections","subjects","teachers","assignments","timetable"])if(!Array.isArray(data[k])||data[k].some(x=>!plain(x)))throw Error("بنية النسخة غير صالحة: "+k);
 // Reject object-prototype keys before handing imported data to legacy code.
 const pending=[data];let seen=0;while(pending.length){const x=pending.pop();if(++seen>1000000)throw Error("النسخة كبيرة جداً");for(const k of Object.keys(x)){if(["__proto__","constructor","prototype"].includes(k))throw Error("مفتاح غير آمن في النسخة");const v=x[k];if(v&&typeof v==="object")pending.push(v);}}
 return data;}
function crypto(){if(!root.crypto?.subtle||!root.crypto.getRandomValues)throw Error("التشفير يتطلب متصفحاً حديثاً واتصال HTTPS");return root.crypto;}
function b64(bytes){let s="";for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(s);}
function un64(s,max){if(typeof s!=="string"||s.length>Math.ceil(max/3)*4||!/^[A-Za-z0-9+/]*={0,2}$/.test(s)||s.length%4)throw Error("صيغة تشفير غير صالحة");const bytes=Uint8Array.from(atob(s),c=>c.charCodeAt(0));if(bytes.length>max)throw Error("ملف كبير جداً");return bytes;}
function pass(p){if(typeof p!=="string"||p.length<12||p.length>200)throw Error("استخدم عبارة مرور من 12 إلى 200 حرف");return p;}
async function key(p,salt,usage){const c=crypto();const material=await c.subtle.importKey("raw",enc.encode(pass(p)),"PBKDF2",false,["deriveKey"]);return c.subtle.deriveKey({name:"PBKDF2",salt,iterations:ITERATIONS,hash:"SHA-256"},material,{name:"AES-GCM",length:256},false,[usage]);}
async function seal(data,p){validate(data);const bytes=enc.encode(JSON.stringify(data));if(bytes.length>MAX_BYTES)throw Error("حجم النسخة يتجاوز الحد");const c=crypto(),salt=c.getRandomValues(new Uint8Array(16)),iv=c.getRandomValues(new Uint8Array(12));const k=await key(p,salt,"encrypt");const buffer=await c.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad,tagLength:128},k,bytes);return {format:FORMAT,version:VERSION,kdf:"PBKDF2-SHA256",iterations:ITERATIONS,cipher:"AES-256-GCM",salt:b64(salt),iv:b64(iv),ciphertext:b64(new Uint8Array(buffer))};}
async function open(file,p){if(!plain(file)||file.format!==FORMAT||file.version!==VERSION||file.kdf!=="PBKDF2-SHA256"||file.iterations!==ITERATIONS||file.cipher!=="AES-256-GCM")throw Error("صيغة نسخة مشفرة غير مدعومة");const salt=un64(file.salt,16),iv=un64(file.iv,12),ciphertext=un64(file.ciphertext,MAX_BYTES+16);if(salt.length!==16||iv.length!==12||ciphertext.length<16)throw Error("بنية التشفير غير صالحة");const k=await key(p,salt,"decrypt");let bytes;try{bytes=await crypto().subtle.decrypt({name:"AES-GCM",iv,additionalData:aad,tagLength:128},k,ciphertext);}catch(e){throw Error("عبارة المرور خاطئة أو الملف تالف");}return validate(JSON.parse(dec.decode(bytes)));}
const api=Object.freeze({seal,open,validate,maxFileBytes:Math.ceil((MAX_BYTES+16)/3)*4+1024});
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.NippurBackupVault=api;
})(globalThis);
