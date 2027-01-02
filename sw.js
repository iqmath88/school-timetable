/* نيبور — Service Worker: يعمل التطبيق بلا إنترنت. الشبكة أولاً (لتصل التحديثات فور رفعها) ثم النسخة المخزنة. */
const V='nippur-1.0.0-r62';
const FILES=[
  "./",
  "access.js",
  "app.js",
  "backup-vault.js",
  "apple-touch-icon.png",
  "candidate-validator.js",
  "cloud-config.js",
  "cloud.css",
  "cloud.js",
  "dialogs.js",
  "errorlog.js",
  "excel-export.js",
  "excel-import.js",
  "font-amiri-ar-700.woff2",
  "font-amiri-la-700.woff2",
  "font-naskh-ar-400.woff2",
  "font-naskh-ar-700.woff2",
  "font-naskh-la-400.woff2",
  "font-naskh-la-700.woff2",
  "font-nsans-ar-500.woff2",
  "font-nsans-ar-700.woff2",
  "font-messiri-ar-500.woff2",
  "font-messiri-ar-700.woff2",
  "font-messiri-la-500.woff2",
  "font-messiri-la-700.woff2",
  "font-plex-ar-400.woff2",
  "font-plex-ar-500.woff2",
  "font-plex-ar-700.woff2",
  "font-plex-la-400.woff2",
  "font-plex-la-500.woff2",
  "font-plex-la-700.woff2",
  "fonts.css",
  "generator-worker.js",
  "highs-engine.js",
  "highs.wasm",
  "highs.js",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "identity.css",
  "identity.js",
  "index.html",
  "login-gate.js",
  "manifest.json",
  "manual-editor.js",
  "mip-engine.js",
  "mobile.js",
  "mobile-layout.css",
  "output-identity.js",
  "pdf-vector.js",
  "harfbuzz.mjs",
  "harfbuzz.js",
  "harfbuzz.wasm",
  "pdf-font-sans-400.ttf",
  "pdf-font-sans-700.ttf",
  "pdf-font-amiri-700.ttf",
  "print-view.js",
  "privacy.html",
  "pwa.js",
  "pwa.css",
  "school-day.js",
  "selfcheck.js",
  "state-diff.js",
  "storage-ui.js",
  "storage.js",
  "student-affairs.html",
  "student-affairs-core.js",
  "student-affairs-batch.js",
  "teacher-duty-core.js",
  "student-affairs-rest.js",
  "student-affairs-sections.js",
  "student-affairs-masar.js",
  "student-affairs-masar-session.js",
  "student-affairs-migration-plan.js",
  "student-affairs-panel.js",
  "integration/attendance/legacy-adapter.mjs",
  "integration/attendance/matrix.mjs",
  "integration/attendance/holidays.mjs",
  "integration/backup/full-backup.mjs",
  "integration/backup/header-backup.mjs",
  "integration/identity/logo.mjs",
  "integration/accounts/accounts.mjs",
  "integration/subjects/rename.mjs",
  "integration/teacher/teacher-home.mjs",
  "integration/teacher/calendar.mjs",
  "integration/messages/messages.mjs",
  "integration/push/push.mjs",
  "integration/guide/guide.mjs",
  "integration/guide/content.mjs",
  "integration/accounts/password.mjs",
  "integration/messages/messages-data.mjs",
  "integration/accounts/slips.mjs",
  "integration/students/study.mjs",
  "integration/students/study-type.mjs",
  "integration/marks/marks.mjs",
  "integration/marks/marks-core.mjs",
  "integration/marks/marks-data.mjs",
  "integration/marks/cards.mjs",
  "integration/marks/register.mjs",
  "integration/marks/record.mjs",
  "integration/attendance/matrix-draft.mjs",
  "integration/attendance/lesson-dialog.mjs",
  "integration/attendance/membership.mjs",
  "integration/attendance/lesson-entry.mjs",
  "integration/attendance/attendance-tools.mjs",
  "integration/attendance/record-editor.mjs",
  "integration/attendance/warning-report.mjs",
  "integration/attendance/report-layout.mjs",
  "integration/timetable/replace-plan.mjs",
  "integration/timetable/replace-local.mjs",
  "integration/timetable/replace-teacher.mjs",
  "student-affairs-rollover.js",
  "report-pdf-core.js",
  "report-pdf-renderer.js",
  "styles.css",
  "theme.css",
  "ui-enhancements.js",
  "word-export.js"
];
const scope=new URL(self.registration.scope);
const allowed=new Set(FILES.map(f=>new URL(f,scope).href));
const version='1.0.0',compact='100',assetRevision='100r62';
function classify(request){
 if(request.method!=='GET'||request.headers.has('authorization')||request.headers.has('range'))return null;
 const u=new URL(request.url),base=new URL(u);base.search='';base.hash='';
 if(!allowed.has(base.href))return null;
 const navigation=request.mode==='navigate';
 if(navigation)return {key:base.href,cacheWrite:!u.search,cacheFirst:false}; // query parameters are never stored
 const params=[...u.searchParams];
 if(!params.length)return {key:base.href,cacheWrite:true,cacheFirst:false};
 const valid=params.every(([k,v])=>(k==='v'&&(v===assetRevision||v===compact||v===version||v==='09491'||(base.pathname.endsWith('/student-affairs-sections.js')&&v==='16')))||(k==='retry'&&v==='1'));
 if(!valid||params.filter(([k])=>k==='v').length!==1||params.length>2)return null;
 return {key:base.href,cacheWrite:true,cacheFirst:u.searchParams.get('v')===assetRevision&&!u.searchParams.has('retry')};
}
self.addEventListener('install',e=>{
 e.waitUntil((async()=>{const c=await caches.open(V);await Promise.all(FILES.map(async f=>{try{const url=new URL(f,scope);const r=await fetch(url,{cache:'reload'});if(r.ok&&r.type==='basic')await c.put(url,r)}catch(_){}}));})());
});
self.addEventListener('activate',e=>{
 e.waitUntil((async()=>{for(const k of await caches.keys())if((k.startsWith('masar-')||k.startsWith('nippur-'))&&k!==V)await caches.delete(k);await self.clients.claim();})());
});
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});
// A push from the school carries no content; the message itself is read inside the app.
self.addEventListener('push',e=>{e.waitUntil(self.registration.showNotification('نيبور',{body:'رسالة جديدة من الإدارة',icon:'icon-192.png',badge:'icon-192.png',tag:'nippur-message',renotify:true,dir:'rtl',lang:'ar'}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(open=>open.length?open[0].focus():clients.openWindow('./')))});
self.addEventListener('fetch',e=>{
 const r=e.request,rule=classify(r);if(!rule)return;
 e.respondWith((async()=>{
  const c=await caches.open(V);
  if(rule.cacheFirst){const hit=await c.match(rule.key);if(hit)return hit;}
  try{const net=await fetch(r);if(net.ok&&net.type==='basic'&&rule.cacheWrite)await c.put(rule.key,net.clone()).catch(()=>{});return net;}
  catch(err){const hit=await c.match(rule.key);if(hit)return hit;return new Response('غير متاح دون اتصال',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});}
 })());
});
