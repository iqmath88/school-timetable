'use strict';
/* Nippur lifecycle: no session credentials, storage clearing, automatic reload or writes. */
(function(){
const root=document.getElementById('nippurLifecycle');if(!root)return;
const main=root.dataset.boot==='main';
const standalone=()=>Boolean(window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone===true);
const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
root.innerHTML='<div class="nippur-life-row"><span id="nippurConnection" role="status"></span><span id="nippurInstallState"></span><button type="button" id="nippurInstall">تثبيت التطبيق</button><button type="button" id="nippurUpdate" hidden>تفعيل التحديث</button><button type="button" id="nippurReload" hidden>إعادة التحميل</button></div><p id="nippurInstallHelp" hidden></p><p id="nippurBootState" role="status" hidden></p><p id="nippurUpdateState" role="status" hidden></p>';
const el=id=>document.getElementById(id),conn=el('nippurConnection'),install=el('nippurInstall'),help=el('nippurInstallHelp'),boot=el('nippurBootState'),update=el('nippurUpdate'),reload=el('nippurReload'),uState=el('nippurUpdateState');
let deferred=null,waiting=null,updating=false;
function message(node,text){node.textContent=text;node.hidden=!text;}
function network(){
 const offline=navigator.onLine===false;conn.textContent=offline?'غير متصل بالإنترنت':'الشبكة متاحة';
 conn.dataset.offline=String(offline);
 if(offline)conn.textContent+=' — بيانات الطلبة السحابية تحتاج اتصالاً';
 update.disabled=offline||updating;
}
function mode(){const active=standalone();el('nippurInstallState').textContent=active?'وضع التطبيق المستقل':'وضع المتصفح';install.hidden=active;if(active)message(help,'');}
function bootState(state){
 if(!main)return;const phase=state?.phase;
 root.dataset.phase=phase||'storage';
 const texts={storage:'جارٍ تجهيز نيبور وفتح التخزين المحلي…',loading:'جارٍ تحميل أدوات المدرسة…',app:'تم فتح مساحة العمل؛ جارٍ تجهيز بقية الوحدات…',degraded:'لم تكتمل بعض الوحدات. يمكنك إعادة تحميل التطبيق بعد حفظ عملك.',failed:'تعذر تشغيل مساحة العمل. أعد التحميل بعد التحقق من الاتصال. لم يتم طلب مسح البيانات.'};
 message(boot,texts[phase]||'');
 if(phase==='degraded'||phase==='failed')reload.hidden=false;
}
function askReload(){if(window.MStore?.pending>0){message(uState,'هناك عملية حفظ محلي قيد التنفيذ. انتظر اكتمالها.');return;}if(window.confirm('تأكد من حفظ عملك قبل إعادة تحميل نيبور. هل تريد المتابعة؟'))location.reload();}
reload.onclick=askReload;
window.addEventListener('online',network);window.addEventListener('offline',network);
window.addEventListener('nippur:boot',e=>bootState(e.detail));network();mode();if(main)bootState(window.__nippurBoot||{phase:'storage'});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;mode();});
window.addEventListener('appinstalled',()=>{deferred=null;install.hidden=true;el('nippurInstallState').textContent='تم تثبيت التطبيق';message(help,'');});
window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change',mode);
install.onclick=async()=>{
 if(deferred){const prompt=deferred;deferred=null;try{await prompt.prompt();const choice=await prompt.userChoice;if(choice.outcome==='accepted'){message(help,'تم قبول التثبيت.');return;}}catch(_){}}
 message(help,ios?'في Safari: اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».':'افتح قائمة المتصفح واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية» إذا كان الخيار متاحاً.');
};
function offer(worker){if(!worker||!navigator.serviceWorker.controller)return;waiting=worker;update.hidden=false;network();message(uState,'يتوفر إصدار أحدث؛ احفظ عملك قبل تفعيله.');}
update.onclick=()=>{
 if(!waiting||updating||navigator.onLine===false)return;
 if(window.MStore?.pending>0){message(uState,'هناك عملية حفظ محلي قيد التنفيذ. انتظر اكتمالها.');return;}
 if(!window.confirm('احفظ عملك في جميع نوافذ نيبور قبل تفعيل التحديث. لن تعاد الصفحة تلقائياً. هل تريد المتابعة؟'))return;
 updating=true;network();try{waiting.postMessage('skip');message(uState,'جارٍ تفعيل الإصدار…');}catch(_){updating=false;network();message(uState,'تعذر التفعيل. حاول مرة أخرى.');}
 setTimeout(()=>{if(updating){updating=false;network();message(uState,'لم يتم تأكيد التفعيل بعد. يمكنك المحاولة مجدداً.');}},15000);
};
if('serviceWorker' in navigator&&(location.protocol==='https:'||['localhost','127.0.0.1'].includes(location.hostname))){
 let controlled=Boolean(navigator.serviceWorker.controller);
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!controlled){controlled=true;return;}updating=false;waiting=null;update.hidden=true;reload.hidden=false;message(uState,'تم تفعيل إصدار أحدث. بعد حفظ عملك يمكنك إعادة التحميل.');});
 const register=()=>navigator.serviceWorker.register('sw.js').then(reg=>{offer(reg.waiting);reg.addEventListener('updatefound',()=>{const w=reg.installing;if(w)w.addEventListener('statechange',()=>{if(w.state==='installed')offer(reg.waiting||w);});});window.addEventListener('online',()=>reg.update().catch(()=>{}));}).catch(()=>message(uState,'تعذر تجهيز العمل دون اتصال.'));
 if(document.readyState==='complete')register();else window.addEventListener('load',register,{once:true});
}
})();
