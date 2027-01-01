// Turning phone notifications on for the signed-in teacher, and ringing after a message.
const FN='/functions/v1/nippur-push';
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),c=>c.charCodeAt(0));
export const supported=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const registration=()=>navigator.serviceWorker.getRegistration();

// 'on' | 'off' | 'blocked' | 'unsupported'. A phone that is already on is tied to this account again.
export async function state(request){
  if(!supported())return 'unsupported';
  if(Notification.permission==='denied')return 'blocked';
  const sub=await (await registration())?.pushManager.getSubscription();
  if(!sub||Notification.permission!=='granted')return 'off';
  await request('/rest/v1/rpc/nippur_save_push','POST',{p_endpoint:sub.endpoint});
  return 'on';
}
// Must start from a tap: the phone asks for permission only then.
export async function turnOn(request){
  if(!supported())throw Error('هذا المتصفح لا يدعم الإشعارات');
  if(await Notification.requestPermission()!=='granted')throw Error('لم تسمح بالإشعارات');
  const reg=await registration();
  if(!reg)throw Error('أعد فتح التطبيق ثم حاول');
  const key=await request(FN,'POST',{action:'key'});
  if(!key?.public_key)throw Error(key?.error||'تعذر تجهيز الإشعارات');
  await (await reg.pushManager.getSubscription())?.unsubscribe();
  const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(key.public_key)});
  await request('/rest/v1/rpc/nippur_save_push','POST',{p_endpoint:sub.endpoint});
}
// Signing out stops this phone from ringing; the server drops the dead address on its next try.
export async function turnOff(){
  if(!supported())return;
  await (await (await registration())?.pushManager.getSubscription())?.unsubscribe();
}
// teacherIds null = everyone. Returns a short line for the administration.
export async function ring(request,teacherIds){
  try{
    const out=await request(FN,'POST',{action:'notify',teacher_ids:teacherIds});
    if(!out?.ok)return 'تعذر إرسال الإشعار إلى الهواتف';
    return out.sent?'وصل الإشعار إلى '+out.sent+' من الأجهزة':'لم يُفعّل أحد الإشعارات بعد';
  }catch{return 'تعذر إرسال الإشعار إلى الهواتف';}
}
