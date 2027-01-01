/* مسار — طبقة التخزين: IndexedDB بدل localStorage (سعة أكبر بكثير) مع نقل تلقائي آمن.
   تُحمَّل أولاً، وتحمّل بقية ملفات التطبيق بعد جاهزية التخزين. */
(function(){
'use strict';
const VER='100r50';
const SCRIPTS=['dialogs.js','excel-export.js','word-export.js','excel-import.js','backup-vault.js','app.js','school-day.js','identity.js','print-view.js','output-identity.js','pdf-vector.js','manual-editor.js','storage-ui.js','ui-enhancements.js','cloud-config.js','state-diff.js','student-affairs-core.js','student-affairs-rest.js','cloud.js','student-affairs-sections.js','student-affairs-masar.js','student-affairs-masar-session.js','student-affairs-migration-plan.js','student-affairs-panel.js','mobile.js','access.js','selfcheck.js'];
const DB_NAME='masar-store',STORE='kv';
const cache=new Map();let idb=null,mode='localStorage',listeners=[],lastError=null,pending=0,batchBusy=false;
const ls=(()=>{try{return window.localStorage}catch(e){return null}})();
const isOurs=k=>/^(school-timetable-v01|masar-)/.test(k);

function openDB(){return new Promise((res,rej)=>{
  if(!window.indexedDB)return rej(new Error('no-idb'));
  const r=indexedDB.open(DB_NAME,1);
  r.onupgradeneeded=()=>{r.result.createObjectStore(STORE)};
  r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error||new Error('idb-open'));r.onblocked=()=>rej(new Error('idb-blocked'));
  setTimeout(()=>rej(new Error('idb-timeout')),6000);
})}
const tx=(m)=>idb.transaction(STORE,m).objectStore(STORE);
const reqP=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
async function readAll(){
  const out=new Map(),store=tx('readonly');
  await new Promise((res,rej)=>{const c=store.openCursor();c.onsuccess=()=>{const cur=c.result;if(cur){out.set(cur.key,cur.value);cur.continue()}else res()};c.onerror=()=>rej(c.error)});
  return out;
}
function fail(e){lastError=e;try{window.dispatchEvent(new CustomEvent('masar-storage-error',{detail:String(e&&e.message||e)}))}catch(_){}}
function persist(op){
  pending++;
  const done=()=>{pending--};
  try{const t=idb.transaction(STORE,'readwrite');op(t.objectStore(STORE));t.oncomplete=done;t.onerror=()=>{done();fail(t.error)};t.onabort=()=>{done();fail(t.error||new Error('idb-abort'))}}
  catch(e){done();fail(e)}
}
const MStore={
  getItem(k){k=String(k);if(mode==='idb')return cache.has(k)?cache.get(k):null;return ls?ls.getItem(k):null},
  setItem(k,v){if(batchBusy)throw Error('storage-transaction-busy');k=String(k);v=String(v);
    if(mode==='idb'){cache.set(k,v);persist(s=>s.put(v,k))}else{if(!ls)throw new Error('no-storage');ls.setItem(k,v)}
    listeners.forEach(f=>{try{f(k)}catch(_){}})},
  removeItem(k){if(batchBusy)throw Error('storage-transaction-busy');k=String(k);if(mode==='idb'){cache.delete(k);persist(s=>s.delete(k))}else if(ls)ls.removeItem(k)},
  async commitBatch(entries,expected){
    if(mode!=='idb'||!idb)throw Error('الاستعادة الآمنة تتطلب IndexedDB');
    if(batchBusy)throw Error('عملية تخزين أخرى قيد التنفيذ');
    const pairs=Object.entries(entries);if(!pairs.length||pairs.some(([k,v])=>!isOurs(k)||typeof v!=='string')||Object.keys(expected).some(k=>!isOurs(k)))throw Error('مفاتيح تخزين غير صالحة');
    batchBusy=true;try{
      await new Promise((resolve,reject)=>{
        const t=idb.transaction(STORE,'readwrite'),s=t.objectStore(STORE);let reason=null;
        t.oncomplete=resolve;t.onabort=()=>reject(reason||t.error||Error('transaction aborted'));t.onerror=()=>{};
        const checks=Object.entries(expected);let remaining=checks.length;
        function commit(){try{for(const [k,v] of pairs)s.put(v,k);}catch(e){reason=e;t.abort();}}
        if(!remaining){commit();return;}
        for(const [k,v] of checks){const q=s.get(k);q.onsuccess=()=>{if(reason)return;if((q.result??null)!==v){reason=Error('تغيرت البيانات منذ المعاينة؛ أعد المحاولة');t.abort();return;}if(--remaining===0)commit();};}
      });
      for(const [k,v] of pairs)cache.set(k,v);
    }finally{batchBusy=false;}
    for(const [k] of pairs)listeners.forEach(f=>{try{f(k)}catch(_){}});
  },
  get mode(){return mode},get lastError(){return lastError},get pending(){return pending},
  onWrite(f){listeners.push(f)},
  keys(){return mode==='idb'?[...cache.keys()]:(ls?Object.keys(ls):[])},
  sizeBytes(){let n=0;for(const k of this.keys()){const v=this.getItem(k);if(v!=null)n+=(k.length+String(v).length)*2}return n},
  /* قراءة/كتابة مباشرة بقيم غير نصية (مثل مقبض الملف) */
  async rawGet(k){if(mode!=='idb')return null;return reqP(tx('readonly').get('__raw:'+k))},
  async rawSet(k,v){if(mode!=='idb')return;return reqP(tx('readwrite').put(v,'__raw:'+k))}
};
window.MStore=MStore;

async function migrate(all){
  // نقل مرة واحدة من localStorage إلى IndexedDB مع تحقق، وحفظ نسخة أصلية داخل IndexedDB قبل أي حذف
  if(all.get('__meta:migrated'))return {done:false};
  if(!ls)return {done:false};
  const keys=Object.keys(ls).filter(isOurs);
  if(!keys.length){await reqP(tx('readwrite').put('1','__meta:migrated'));return {done:false,empty:true}}
  const backup={at:new Date().toISOString(),items:{}};keys.forEach(k=>backup.items[k]=ls.getItem(k));
  await reqP(tx('readwrite').put(JSON.stringify(backup),'__meta:ls-backup'));
  for(const k of keys){const v=ls.getItem(k);await reqP(tx('readwrite').put(v,k));all.set(k,v)}
  // تحقق: قراءة كل مفتاح من IndexedDB ومقارنته
  for(const k of keys){const back=await reqP(tx('readonly').get(k));if(back!==ls.getItem(k))throw new Error('verify-failed:'+k)}
  await reqP(tx('readwrite').put(new Date().toISOString(),'__meta:migrated'));
  keys.forEach(k=>{try{ls.removeItem(k)}catch(_){}});
  return {done:true,count:keys.length};
}

// Coordinate early navigation with the sequential boot loader. Retry only missing modules.
const STUDENT_MODULES=[
 ['student-affairs-core.js','NippurStudentAffairs'],['student-affairs-rest.js','NippurStudentREST'],
 ['student-affairs-sections.js','NippurStudentSections'],['student-affairs-masar.js','NippurMasarAdapter'],
 ['student-affairs-masar-session.js','NippurMasarSession'],['student-affairs-migration-plan.js','NippurMigrationPlan'],
 ['student-affairs-panel.js','NippurStudentWorkspace']
];
let bootStudentDone;const studentBoot=new Promise(resolve=>bootStudentDone=resolve);let recovery=null;
const studentReady=()=>STUDENT_MODULES.every(([,name])=>!!window[name])&&typeof window.NippurStudentWorkspace?.mount==='function';
const pendingScripts=new Map();
function appendScript(file,retry=false){if(pendingScripts.has(file))return pendingScripts.get(file);const job=new Promise((resolve,reject)=>{
 const script=document.createElement('script');script.src=file+'?v='+VER+(retry?'&retry=1':'');script.async=false;
 let timer;const finish=(ok)=>{clearTimeout(timer);script.onload=script.onerror=null;if(ok)resolve();else{script.remove();reject(Error(file));}};
 script.onload=()=>finish(true);script.onerror=()=>finish(false);
 if(retry||STUDENT_MODULES.some(([name])=>name===file))timer=setTimeout(()=>finish(false),15000);document.head.appendChild(script);
}).finally(()=>pendingScripts.delete(file));pendingScripts.set(file,job);return job;}
window.NippurStudentLoader=Object.freeze({ready:studentReady,ensure(){
 if(studentReady())return Promise.resolve();
 if(!recovery)recovery=(async()=>{
  // Load missing dependencies immediately, sharing any in-flight script with boot.
  for(const [file,name] of STUDENT_MODULES)if(!window[name]){const initial=pendingScripts.get(file);if(initial){try{await initial;}catch(_){/* retry failed initial request below */}}if(!window[name])await appendScript(file,true);if(!window[name])throw Error(file);}
  if(!studentReady())throw Error('student-workspace-not-ready');
 })().finally(()=>{recovery=null;});
 return recovery;
}});
function bootStatus(phase,failed=[]){window.__nippurBoot={phase,failed:[...failed],elapsedMs:Math.round(performance.now()-bootStarted)};window.dispatchEvent(new CustomEvent('nippur:boot',{detail:window.__nippurBoot}));}
// Download the initial dependency chain concurrently, but execute in original order.
function preloadInitialScripts(){
 for(const file of SCRIPTS.slice(0,SCRIPTS.indexOf('app.js')+1)){
  const link=document.createElement('link');link.rel='preload';link.as='script';link.href=file+'?v='+VER;document.head.appendChild(link);
 }
}
const bootStarted=performance.now();
async function loadScripts(){
 const failed=[];
 for(const file of SCRIPTS){
  try{const module=STUDENT_MODULES.find(([name])=>name===file);if(!module||!window[module[1]])await appendScript(file);}catch(e){failed.push(file);console.error('failed',file);}
  if(file==='app.js')bootStatus(failed.includes('app.js')||typeof window.render!=='function'?'failed':'app',failed);
  if(file==='student-affairs-panel.js')bootStudentDone();
 }
 bootStatus(failed.includes('app.js')||typeof window.render!=='function'?'failed':failed.length?'degraded':'ready',failed);
}
(async function boot(){
  preloadInitialScripts();
  bootStatus('storage');
  try{
    idb=await openDB();
    const all=await readAll();
    await migrate(all);
    all.forEach((v,k)=>{if(typeof v==='string'&&!k.startsWith('__'))cache.set(k,v)});
    mode='idb';
    try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(_){}
  }catch(e){
    mode='localStorage';fail(e);
    window.__masarStorageFallback=String(e&&e.message||e);
  }
  if(window.NippurLoginGate)await window.NippurLoginGate.require(MStore);
  bootStatus('loading');
  loadScripts();
})();
})();
