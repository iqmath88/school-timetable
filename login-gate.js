/* Nothing of the app is shown or loaded until a school account signs in.
   This is the front door only; what an account may read or write is enforced by the server. */
(()=>{'use strict';
const SK='masar-cloud-session-v1',tag=document.currentScript;
// Local development and the automated tests run on this machine without an account.
if(/^(127\.0\.0\.1|localhost)$/.test(location.hostname)&&!window.__nippurGateTest)return;
const cfg=()=>window.MASAR_CLOUD_CONFIG||{};
const claim=t=>{try{return JSON.parse(atob(String(t).split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).iss||''}catch{return ''}};
const signedIn=raw=>{try{const s=JSON.parse(raw),iss=claim(s.access_token);return !!(s.access_token&&s.refresh_token)&&(!iss||iss.startsWith(cfg().url+'/'))}catch{return false}};
const root=document.documentElement,lock=()=>root.classList.add('nippur-locked'),unlock=()=>{root.classList.remove('nippur-locked');document.getElementById('nippurGate')?.remove();};
const style=document.createElement('style');
style.textContent=`html.nippur-locked body>*:not(#nippurGate){display:none!important}html.nippur-locked body{margin:0;min-height:100vh;background:linear-gradient(150deg,#0b1c4d,#16307a 55%,#315ba9)}
#nippurGate{box-sizing:border-box;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;font-family:'IBM Plex Sans Arabic',Tahoma,sans-serif}
#nippurGate form{box-sizing:border-box;width:100%;max-width:380px;background:#fff;color:#14214d;border-radius:22px;padding:28px 24px;box-shadow:0 24px 60px #0006;border-top:5px solid #c6a35c;text-align:center}
#nippurGate img{width:76px;height:76px;border-radius:18px}#nippurGate h1{font-size:28px;margin:10px 0 0;color:#0f2a75}#nippurGate p{margin:4px 0 18px;color:#55618c}
#nippurGate label{display:block;text-align:right;font-weight:700;margin:12px 0 4px}
#nippurGate input{box-sizing:border-box;width:100%;min-height:48px;font-size:17px;padding:8px 12px;border:2px solid #7d8bb5!important;border-radius:12px;background:#fff;color:#111;direction:ltr;text-align:right}
#nippurGate button{width:100%;min-height:50px;font:700 18px inherit;border:0;border-radius:12px;background:#142b70;color:#fff;margin-top:18px;cursor:pointer}#nippurGate button:disabled{opacity:.6}
#nippurGate button.show{min-height:36px;margin-top:6px;font-size:14px;background:#e7eef9;color:#142b70}
#nippurGate [role=alert]{color:#b42318;font-weight:700;min-height:1.4em;margin:10px 0 0}#nippurGate small{display:block;margin-top:14px;color:#55618c}#nippurGate footer{margin-top:16px;padding-top:12px;border-top:1px solid #c6a35c88;color:#55618c;font-size:14px}#nippurGate footer b{color:#0f2a75}`;
document.head.appendChild(style);

function form(store){
  const box=document.createElement('div');box.id='nippurGate';box.dir='rtl';
  box.innerHTML='<form novalidate><img src="icon-192.png" alt=""><h1>نيبور</h1><p>منظومة إدارة التعليم</p>'
    +'<label for="gateUser">اسم المستخدم</label><input id="gateUser" type="text" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false">'
    +'<label for="gatePass">الرمز السري</label><input id="gatePass" type="password" autocomplete="current-password">'
    +'<button type="button" class="show">إظهار الرمز</button><button type="submit">دخول</button><p role="alert"></p><small>الحسابات تنشئها إدارة المدرسة. إذا نسيت الرمز فراجع الإدارة.</small><footer>تصميم وتطوير: <b>فائز جواد عبد الكاظم</b></footer></form>';
  document.body.appendChild(box);
  const $=s=>box.querySelector(s),user=$('#gateUser'),pass=$('#gatePass'),go=$('[type=submit]'),error=$('[role=alert]'),show=$('.show');
  show.onclick=()=>{const hidden=pass.type==='password';pass.type=hidden?'text':'password';show.textContent=hidden?'إخفاء الرمز':'إظهار الرمز';};
  return new Promise(resolve=>{$('form').onsubmit=async event=>{
    event.preventDefault();error.textContent='';
    const name=user.value.trim(),email=name.includes('@')?name:name.toLowerCase()+'@masar.local';
    if(!name||!pass.value){error.textContent='اكتب اسم المستخدم والرمز السري';return;}
    go.disabled=true;go.textContent='جارٍ الدخول…';
    try{
      const response=await fetch(cfg().url+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:cfg().anonKey,'Content-Type':'application/json'},body:JSON.stringify({email,password:pass.value})});
      const session=await response.json().catch(()=>null);
      if(!response.ok||!session?.access_token){error.textContent=response.status===400?'اسم المستخدم أو الرمز السري غير صحيح':response.status===429?'محاولات كثيرة. انتظر قليلاً ثم أعد المحاولة.':'تعذر الدخول. أعد المحاولة أو راجع الإدارة.';return;}
      store.setItem(SK,JSON.stringify(session));resolve();
    }catch{error.textContent='تعذر الاتصال. تحقق من الإنترنت.';}
    finally{go.disabled=false;go.textContent='دخول';}
  };});
}
const saved=async store=>{while(store.pending)await new Promise(r=>setTimeout(r,60));};

// A page without the app's storage layer only checks, and sends visitors to the front door.
if(tag?.dataset.redirect){
  lock();
  const read=()=>new Promise(resolve=>{const fallback=()=>{try{resolve(localStorage.getItem(SK))}catch{resolve(null)}};
    try{const open=indexedDB.open('masar-store',1);open.onupgradeneeded=()=>open.result.createObjectStore('kv');
      open.onsuccess=()=>{const get=open.result.transaction('kv').objectStore('kv').get(SK);get.onsuccess=()=>get.result?resolve(get.result):fallback();get.onerror=fallback;};open.onerror=fallback;}catch{fallback()}});
  read().then(raw=>{if(signedIn(raw))unlock();else location.replace(tag.dataset.redirect);});
  return;
}
lock();
window.NippurLoginGate=Object.freeze({async require(store){
  if(!signedIn(store.getItem(SK)))await form(store);
  await saved(store);unlock();
  // Signing out, or a session the server ended, closes the door again.
  window.addEventListener('nippur:signedout',async()=>{lock();await saved(store);location.reload();},{once:true});
}});
})();
