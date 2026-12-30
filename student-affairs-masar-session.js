(function(root){"use strict";
let current=null,generation=0;
function get(){if(current&&!current.valid()){current.close();current=null;}return current;}
function logout(){generation++;if(current)current.close();current=null;}
async function connect(config,email,password){
 const url=new URL(config.url);if(url.protocol!=="https:"||url.hostname!=="uyzytmghqaidaeowdqiw.supabase.co"||url.port||url.username||url.password)throw Error("عنوان المشروع غير معتمد");
 const key=config.anonKey;if(!key||typeof key!=="string"||key.startsWith("sb_secret_"))throw Error("مفتاح النشر مطلوب");
 if(!key.startsWith("sb_publishable_")){let payload;try{payload=JSON.parse(atob(key.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));}catch{throw Error("مفتاح غير صالح");}if(payload.role!=="anon")throw Error("استخدم مفتاح anon فقط");}
 // A pending sign-in cannot reopen a session after logout or a newer sign-in.
 const attempt=++generation;
 // A school-made account signs in with its username alone.
 email=String(email??"").trim();if(email&&!email.includes("@"))email=email.toLowerCase()+"@masar.local";
 let token=null,role=null,expires=0,refreshToken=null,refreshing=null,closed=false,userId=null;
 function clear(){closed=true;token=null;refreshToken=null;role=null;expires=0;userId=null;}
 function assertOpen(){if(closed||attempt!==generation){clear();throw Error("انتهت الجلسة؛ سجل الدخول مجدداً");}}
 function acceptAuth(a,expectedId){const secs=Number(a?.expires_in);if(!a?.access_token||typeof a.access_token!=="string"||!Number.isFinite(secs)||secs<=0||!a?.user?.id||(expectedId&&a.user.id!==expectedId))throw Error("جلسة غير صالحة");token=a.access_token;refreshToken=typeof a.refresh_token==="string"?a.refresh_token:null;expires=Date.now()+secs*1000;userId=a.user.id;}
 async function refresh(){assertOpen();if(!refreshToken){clear();throw Error("انتهت الجلسة؛ سجل الدخول مجدداً");}if(refreshing)return refreshing;refreshing=(async()=>{try{
 const res=await fetch(url.origin+"/auth/v1/token?grant_type=refresh_token",{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({refresh_token:refreshToken}),cache:"no-store"});
 assertOpen();if(!res.ok)throw Error("تعذر تجديد الجلسة؛ سجل الدخول مجدداً");const a=await res.json();assertOpen();if(!a.refresh_token)throw Error("جلسة غير صالحة");acceptAuth(a,userId);
 }catch(e){clear();throw e;}finally{refreshing=null;}})();return refreshing;}
 async function req(path,method="GET",data,extra={}){
 assertOpen();if(token&&Date.now()>=expires-60000)await refresh();assertOpen();
 const headers={apikey:key,"Content-Type":"application/json",...extra};if(token)headers.Authorization="Bearer "+token;
 const res=await fetch(url.origin+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data),cache:"no-store"});assertOpen();
 if((res.status===401||res.status===403)&&token){clear();throw Error("انتهت صلاحية جلسة شؤون الطلبة؛ سجل الخروج ثم الدخول مجدداً");}
 if(!res.ok){const code=(await res.json().catch(()=>null))?.message;throw Error(code==="ATTENDANCE_CONFLICT"||code==="HOLIDAY_DATE"||code==="MARKS_CONFLICT"||code==="MARKS_FORBIDDEN"?code:"تعذر الاتصال ("+res.status+")");}const value=res.status===204?null:await res.json();assertOpen();return {value};
 }
 async function checkAdmin(){assertOpen();const profiles=(await req("/rest/v1/profiles?select=role,is_active&id=eq."+encodeURIComponent(userId))).value;
 if(!Array.isArray(profiles)||profiles.length!==1||profiles[0].role!=="admin"||profiles[0].is_active!==true){clear();throw Error("حساب إدارة فعال مطلوب");}}
 try{
 const auth=(await req("/auth/v1/token?grant_type=password","POST",{email,password})).value;acceptAuth(auth,null);
 await checkAdmin();assertOpen();role="admin";
 const api=root.NippurMasarAdapter.create(async(path,method,data,extra)=>{await checkAdmin();assertOpen();return req(path,method,data,extra);},()=>({role:!closed&&attempt===generation?role:null,userId}));
 if(current)current.close();current=Object.freeze({api,valid(){return !closed&&attempt===generation&&!!token&&role==="admin"&&(Date.now()<expires||!!refreshToken);},close(){clear();}});return current;
 }catch(e){clear();throw e;}
}
function adoptShared(shared){if(!shared?.shared||!shared.valid())throw Error("جلسة مشتركة غير صالحة");const previous=get();if(previous===shared)return shared;generation++;if(previous)previous.close();current=shared;return current;}
root.NippurMasarSession={connect,get,logout,adoptShared};
})(globalThis);
