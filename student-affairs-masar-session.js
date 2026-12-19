(function(root){"use strict";
let current=null;
function get(){if(current&&!current.valid()){current.close();current=null;}return current;}
function logout(){if(current)current.close();current=null;}
async function connect(config,email,password){
 const url=new URL(config.url);if(url.protocol!=="https:"||url.hostname!=="uyzytmghqaidaeowdqiw.supabase.co")throw Error("عنوان المشروع غير معتمد");
 const key=config.anonKey;if(!key||typeof key!=="string"||key.startsWith("sb_secret_"))throw Error("مفتاح النشر مطلوب");
 if(!key.startsWith("sb_publishable_")){let payload;try{payload=JSON.parse(atob(key.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));}catch{throw Error("مفتاح غير صالح");}if(payload.role!=="anon")throw Error("استخدم مفتاح anon فقط");}
 let token=null,role=null,expires=0;
 async function req(path,method="GET",data,extra={}){
 const headers={apikey:key,"Content-Type":"application/json",...extra};if(token)headers.Authorization="Bearer "+token;
 const res=await fetch(url.origin+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data),cache:"no-store"});
 if(res.status===401&&token){token=null;role=null;}if(!res.ok)throw Error("تعذر الاتصال ("+res.status+")");return {value:res.status===204?null:await res.json()};
 }
 const auth=(await req("/auth/v1/token?grant_type=password","POST",{email,password})).value;
 token=auth.access_token;expires=Date.now()+Math.max(0,Number(auth.expires_in)||0)*1000;if(!token||!auth.user?.id)throw Error("جلسة غير صالحة");
 const profiles=(await req("/rest/v1/profiles?select=role,is_active&id=eq."+encodeURIComponent(auth.user.id))).value;
 if(profiles.length!==1||profiles[0].role!=="admin"||profiles[0].is_active!==true){token=null;throw Error("حساب إدارة فعال مطلوب");}
 role="admin";const api=root.NippurMasarAdapter.create(req,()=>({role}));
 logout();current=Object.freeze({api,valid(){return !!token&&role==="admin"&&Date.now()<expires;},close(){token=null;role=null;expires=0;}});return current;
}
root.NippurMasarSession={connect,get,logout};
})(globalThis);
