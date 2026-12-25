(function(root){"use strict";
function extract(state){
 if(!state||!Array.isArray(state.sections)||!Array.isArray(state.stages))throw Error("بيانات الجدول غير متاحة");
 const stages=new Map(state.stages.map(s=>[s.id,s.name]));
 return state.sections.filter(s=>typeof s.id==="string"&&s.id&&stages.has(s.stageId)).map(s=>({id:s.id,label:stages.get(s.stageId)+" — "+s.name}));
}
async function readState(){
 return new Promise((resolve,reject)=>{
 const req=indexedDB.open("masar-store");
 req.onupgradeneeded=()=>{req.transaction.abort();reject(Error("افتح نيبور أولاً"));};
 req.onerror=()=>reject(req.error);
 req.onsuccess=()=>{const db=req.result;try{const tx=db.transaction("kv","readonly"),r=tx.objectStore("kv").get("school-timetable-v01");r.onsuccess=()=>{try{resolve(typeof r.result==="string"?JSON.parse(r.result):r.result);}catch(e){reject(e);}};r.onerror=()=>reject(r.error);tx.oncomplete=tx.onabort=()=>db.close();}catch(e){db.close();reject(e);}};
 });
}
async function read(){return extract(await readState());}
root.NippurStudentSections={extract,read,readState};
})(globalThis);