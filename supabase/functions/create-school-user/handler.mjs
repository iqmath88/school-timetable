// Creates school accounts and gives new passwords. Only an active administrator may call it.
// Refusals the screen should explain come back as 200 {ok:false}; only a bad session is 401/403.
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...CORS,'Content-Type':'application/json'}});
const no=(error,status=200)=>reply({ok:false,error},status);
export const DOMAIN='@masar.local';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function handle(req,admin){
  if(req.method==='OPTIONS')return new Response('ok',{headers:CORS});
  if(req.method!=='POST')return no('طلب غير مسموح',405);
  try{
    const token=(req.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'').trim();
    if(!token)return no('جلسة المستخدم غير موجودة',401);
    const {data:auth,error:authError}=await admin.auth.getUser(token);
    if(authError||!auth?.user)return no('جلسة المستخدم غير صالحة',401);
    const {data:caller}=await admin.from('profiles').select('role,is_active').eq('id',auth.user.id).maybeSingle();
    if(caller?.role!=='admin'||caller.is_active!==true)return no('ليس لديك صلاحية لإدارة الحسابات',403);
    const body=await req.json(),password=String(body.password??'');
    if(password.length<10||password.length>72)return no('كلمة المرور من 10 أحرف على الأقل');

    if(body.action==='reset_password'){
      if(!UUID.test(body.user_id||''))return no('حساب غير صالح');
      const {data:target}=await admin.auth.admin.getUserById(body.user_id);
      // Accounts with a real e-mail belong to their owner and recover by e-mail.
      if(!target?.user?.email?.endsWith(DOMAIN))return no('هذا الحساب يستعيد كلمة المرور ببريده');
      const {error}=await admin.auth.admin.updateUserById(body.user_id,{password,user_metadata:{password_changed:false}}); // the owner chooses again at next sign-in
      return error?no('تعذر تغيير كلمة المرور: '+error.message):reply({ok:true});
    }

    const username=String(body.username??'').trim().toLowerCase(),role=body.role;
    if(!/^[a-z0-9._-]{3,32}$/.test(username))return no('اسم المستخدم: 3 إلى 32 من الحروف الإنكليزية الصغيرة أو الأرقام');
    if(role!=='admin'&&role!=='teacher')return no('نوع الحساب غير صالح');
    let fullName=String(body.full_name??'').trim().slice(0,250),teacher=null;
    if(role==='teacher'){
      if(!UUID.test(body.teacher_id||''))return no('اختر المدرس');
      ({data:teacher}=await admin.from('teachers').select('id,full_name,user_id').eq('id',body.teacher_id).maybeSingle());
      if(!teacher)return no('المدرس غير موجود');
      if(teacher.user_id)return no('لهذا المدرس حساب سابق');
      fullName=teacher.full_name||fullName;
    }
    if(!fullName)return no('الاسم الكامل مطلوب');
    const {data:taken}=await admin.from('profiles').select('id').eq('username',username).maybeSingle();
    if(taken)return no('اسم المستخدم مستخدم مسبقاً');
    const {data:created,error:createError}=await admin.auth.admin.createUser({email:username+DOMAIN,password,email_confirm:true,user_metadata:{full_name:fullName,username}});
    if(createError||!created?.user)return no('تعذر إنشاء الحساب: '+(createError?.message||''));
    const id=created.user.id;
    // A half-made account is removed, so the same name can be tried again.
    const undo=async message=>{await admin.from('profiles').delete().eq('id',id);await admin.auth.admin.deleteUser(id);return no(message);};
    const {error:profileError}=await admin.from('profiles').insert({id,full_name:fullName,username,role,is_active:true});
    if(profileError)return undo('تعذر إنشاء ملف المستخدم: '+profileError.message);
    if(teacher){
      const {data:linked,error}=await admin.from('teachers').update({user_id:id}).eq('id',teacher.id).is('user_id',null).select('id');
      if(error||!linked?.length)return undo('تعذر ربط الحساب بالمدرس');
    }
    return reply({ok:true,user_id:id,username,role});
  }catch(e){console.error(e);return no('حدث خطأ غير متوقع',500);}
}
