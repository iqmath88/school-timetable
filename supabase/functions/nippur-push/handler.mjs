// Rings teachers' phones after the administration sends a message. The push is empty: no text,
// no names leave the school; the phone shows a fixed line and the message is read inside the app.
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...CORS,'Content-Type':'application/json'}});
const no=(error,status=200)=>reply({ok:false,error},status);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const PUSH_HOST=/^([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const SUBJECT='https://iqmath88.github.io/school-timetable/';
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const text=v=>b64(new TextEncoder().encode(JSON.stringify(v)));
const ALG={name:'ECDSA',namedCurve:'P-256'};

// One key pair for the school, made on first use and never leaving the database and this function.
async function keys(admin){
  const read=async()=>(await admin.from('nippur_push_keys').select('public_key,private_jwk').eq('id',1).maybeSingle()).data;
  let row=await read();
  if(row)return row;
  const pair=await crypto.subtle.generateKey(ALG,true,['sign']);
  await admin.from('nippur_push_keys').insert({id:1,public_key:b64(await crypto.subtle.exportKey('raw',pair.publicKey)),private_jwk:await crypto.subtle.exportKey('jwk',pair.privateKey)});
  row=await read(); // if two calls raced, both use the row that won
  if(!row)throw Error('no key');
  return row;
}
export async function vapidHeader(endpoint,key,now=Date.now()){
  const data=text({typ:'JWT',alg:'ES256'})+'.'+text({aud:new URL(endpoint).origin,exp:Math.floor(now/1000)+12*3600,sub:SUBJECT});
  const sign=await crypto.subtle.importKey('jwk',key.private_jwk,ALG,false,['sign']);
  const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},sign,new TextEncoder().encode(data));
  return 'vapid t='+data+'.'+b64(signature)+', k='+key.public_key;
}
export async function handle(req,admin,send=fetch){
  if(req.method==='OPTIONS')return new Response('ok',{headers:CORS});
  if(req.method!=='POST')return no('طلب غير مسموح',405);
  try{
    const token=(req.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'').trim();
    if(!token)return no('جلسة المستخدم غير موجودة',401);
    const {data:auth,error}=await admin.auth.getUser(token);
    if(error||!auth?.user)return no('جلسة المستخدم غير صالحة',401);
    const {data:caller}=await admin.from('profiles').select('role,is_active').eq('id',auth.user.id).maybeSingle();
    if(caller?.is_active!==true)return no('الحساب غير مفعل',403);
    const body=await req.json();
    if(body.action==='key')return reply({ok:true,public_key:(await keys(admin)).public_key});
    if(body.action!=='notify')return no('طلب غير معروف');
    if(caller.role!=='admin')return no('للإدارة فقط',403);
    const ids=body.teacher_ids;
    if(ids!==null&&!(Array.isArray(ids)&&ids.length&&ids.length<=500&&ids.every(id=>UUID.test(id))))return no('مستلمون غير صالحين');
    let query=admin.from('teachers').select('user_id').not('user_id','is',null);
    if(ids)query=query.in('id',ids);
    const {data:teachers,error:teacherError}=await query;
    if(teacherError)throw teacherError;
    const users=teachers.map(t=>t.user_id);
    if(!users.length)return reply({ok:true,devices:0,sent:0});
    const {data:active}=await admin.from('profiles').select('id').in('id',users).eq('is_active',true);
    const {data:subscriptions,error:subError}=await admin.from('nippur_push_subscriptions').select('endpoint').in('user_id',(active||[]).map(p=>p.id));
    if(subError)throw subError;
    if(!subscriptions.length)return reply({ok:true,devices:0,sent:0});
    const key=await keys(admin);let sent=0;
    await Promise.all(subscriptions.map(async({endpoint})=>{
      const url=new URL(endpoint);
      if(url.protocol!=='https:'||!PUSH_HOST.test(url.hostname))return;
      try{
        const res=await send(endpoint,{method:'POST',redirect:'manual',signal:AbortSignal.timeout(10000),headers:{Authorization:await vapidHeader(endpoint,key),TTL:'86400',Urgency:'high'}});
        if(res.ok)sent++;
        // The phone has unsubscribed or removed the app.
        else if(res.status===404||res.status===410)await admin.from('nippur_push_subscriptions').delete().eq('endpoint',endpoint);
        else console.error('push refused',url.hostname,res.status);
      }catch(e){console.error('push failed',url.hostname,e.message);}
    }));
    return reply({ok:true,devices:subscriptions.length,sent});
  }catch(e){console.error(e);return no('حدث خطأ غير متوقع',500);}
}
