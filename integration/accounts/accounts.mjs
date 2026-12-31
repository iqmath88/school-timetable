// School accounts: a short username and a random password, shown once and kept nowhere.
export const loginEmail=v=>{v=String(v??'').trim();return !v||v.includes('@')?v:v.toLowerCase()+'@masar.local';};
// Letters and digits that are not mistaken for one another when copied by hand.
const ALPHABET='abcdefghjkmnpqrstuvwxyz23456789';
export function makePassword(length=12,random=crypto){
  const limit=256-256%ALPHABET.length,buf=new Uint8Array(1);
  for(;;){let out='';while(out.length<length){random.getRandomValues(buf);if(buf[0]<limit)out+=ALPHABET[buf[0]%ALPHABET.length];}
    if(/[0-9]/.test(out)&&/[a-z]/.test(out))return out;}
}
export function nextUsername(prefix,taken){const used=new Set(taken);let n=101;while(used.has(prefix+n))n++;return prefix+n;}
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};
const KINDS={teacher:'مدرس',deputy:'معاون',principal:'مدير'};

export function mountAccounts(host,api){
  const status=el('p'),card=el('div',{hidden:true}),list=el('div'),kind=el('select'),teacher=el('select'),name=el('input',{type:'text',maxLength:250,placeholder:'الاسم الكامل'}),user=el('input',{type:'text',maxLength:32,autocapitalize:'off',autocomplete:'off',dir:'ltr'});
  status.setAttribute('role','status');kind.setAttribute('aria-label','نوع الحساب');teacher.setAttribute('aria-label','المدرس');name.setAttribute('aria-label','الاسم الكامل');user.setAttribute('aria-label','اسم المستخدم');
  for(const [v,t] of Object.entries(KINDS))kind.append(new Option(t,v));
  card.style.cssText='border:3px solid #b7791f;border-radius:12px;padding:12px;margin:8px 0;background:#fff3bf;color:#3b2a00';card.dataset.credentials='';
  let accounts=[],loaded=false,busy=false;
  const suggest=()=>{const isTeacher=kind.value==='teacher';teacher.hidden=!isTeacher;name.hidden=isTeacher;user.value=nextUsername(isTeacher?'t':'mang',accounts.map(a=>a.username));};
  kind.onchange=suggest;
  // The password lives only in this card until it is hidden.
  function show(title,username,password){
    const text='تطبيق نيبور\nاسم المستخدم: '+username+'\nكلمة المرور: '+password,done=el('span');
    const lines=el('pre',{textContent:text,dir:'rtl'});lines.style.cssText='font-size:18px;white-space:pre-wrap;user-select:all;margin:6px 0';
    card.replaceChildren(el('strong',{textContent:title+' — انسخ البيانات الآن، فلن تظهر مرة ثانية.'}),lines,
      el('button',{type:'button',textContent:'نسخ',onclick:async()=>{try{await navigator.clipboard.writeText(text);done.textContent=' تم النسخ';}catch{done.textContent=' تعذر النسخ؛ ظلّل النص وانسخه';}}}),
      el('button',{type:'button',textContent:'سلّمتها، أخفِها',onclick:()=>{card.replaceChildren();card.hidden=true;}}),done);
    card.hidden=false;card.scrollIntoView({block:'nearest'});
  }
  async function send(body){
    const r=await api.userFunction(body);if(!r?.ok)throw Error(r?.error||'رد غير صالح من الخادم');return r;
  }
  const create=el('button',{type:'button',textContent:'إنشاء الحساب',onclick:async()=>{
    if(busy)return;const isTeacher=kind.value==='teacher',username=user.value.trim().toLowerCase(),password=makePassword();
    if(isTeacher&&!teacher.value){status.textContent='اختر المدرس';return;}
    if(!isTeacher&&!name.value.trim()){status.textContent='اكتب الاسم الكامل';return;}
    const who=isTeacher?teacher.selectedOptions[0].textContent:name.value.trim();
    if(!isTeacher&&!confirm('حساب «'+KINDS[kind.value]+'» له صلاحية كاملة على كل بيانات المدرسة. إنشاؤه لـ'+who+'؟'))return;
    busy=true;create.disabled=true;status.textContent='جارٍ الإنشاء…';
    try{await send({username,password,role:isTeacher?'teacher':'admin',full_name:who,...(isTeacher?{teacher_id:teacher.value}:{})});
      show('حساب '+who,username,password);name.value='';status.textContent='أُنشئ الحساب';await load();
    }catch(e){status.textContent='لم يُنشأ الحساب: '+e.message;}
    finally{busy=false;create.disabled=false;}
  }});
  async function renew(a){
    if(busy||!confirm('إنشاء كلمة مرور جديدة لـ'+a.full_name+'؟ ستتوقف القديمة.'))return;
    busy=true;const password=makePassword();status.textContent='جارٍ التغيير…';
    try{await send({action:'reset_password',user_id:a.id,password});show('كلمة مرور جديدة لـ'+a.full_name,a.username,password);status.textContent='تغيرت كلمة المرور';}
    catch(e){status.textContent='لم تتغير كلمة المرور: '+e.message;}
    finally{busy=false;}
  }
  // Hand-out sheet. Old passwords cannot be read back, so existing accounts get new ones.
  const sheet=el('div'),sheetOut=el('div'),withOld=el('input',{type:'checkbox'}),withNew=el('input',{type:'checkbox',checked:true});
  let free=[];
  const make=el('button',{type:'button',textContent:'إصدار ورقة المدرسين',onclick:async()=>{
    if(busy)return;const renewList=withOld.checked?accounts.filter(a=>a.role==='teacher'&&a.username&&a.is_active):[],createList=withNew.checked?[...free]:[];
    if(!renewList.length&&!createList.length){status.textContent='لا توجد حسابات ضمن هذا الاختيار';return;}
    if(!confirm('سيُنشأ '+createList.length+' حساباً جديداً، وتتغير كلمة مرور '+renewList.length+' حساباً (تتوقف القديمة). المتابعة؟'))return;
    busy=true;make.disabled=true;create.disabled=true;sheetOut.replaceChildren();
    const slips=[],failed=[],taken=accounts.map(a=>a.username),total=createList.length+renewList.length;
    const step=async(name,username,body)=>{status.textContent='جارٍ الإصدار '+(slips.length+failed.length+1)+' من '+total+'…';
      try{await send(body);slips.push({name,username,password:body.password});}catch(e){failed.push(name+': '+e.message);}};
    for(const t of createList){const username=nextUsername('t',taken);taken.push(username);await step(t.full_name,username,{username,password:makePassword(),role:'teacher',full_name:t.full_name,teacher_id:t.id});}
    for(const a of renewList)await step(a.full_name,a.username,{action:'reset_password',user_id:a.id,password:makePassword()});
    status.textContent='جاهز: '+slips.length+' من '+total+(failed.length?' — تعذر: '+failed.join('، '):'');
    if(slips.length)await offer(slips);
    await load();busy=false;make.disabled=false;create.disabled=false;
  }});
  async function offer(slips){
    const done=el('button',{type:'button',textContent:'حفظتها، أخفِها',onclick:()=>{if(!confirm('لن تظهر كلمات المرور مرة ثانية. إخفاء؟'))return;URL.revokeObjectURL(link?.href);sheetOut.replaceChildren();}});
    let link=null;
    try{const {slipsPdf}=await import('./slips.mjs'),blob=new Blob([await slipsPdf(slips)],{type:'application/pdf'});
      link=el('a',{href:URL.createObjectURL(blob),download:'nippur-accounts.pdf',target:'_blank',textContent:'تنزيل ورقة التوزيع PDF ('+slips.length+')'});
      link.style.cssText='display:inline-block;padding:10px 16px;border-radius:10px;background:#0f2a75;color:#fff';
      sheetOut.replaceChildren(el('p',{textContent:'نزّل الملف واطبعه وقصّه، ثم احذفه من الجهاز.'}),link,done);
    }catch(e){ // The passwords are already in force: never lose them.
      sheetOut.replaceChildren(el('p',{textContent:'تعذر إنشاء PDF ('+e.message+'). انسخ البيانات الآن:'}),el('pre',{textContent:slips.map(s=>s.name+' | '+s.username+' | '+s.password).join('\n'),dir:'rtl'}),done);
    }
  }
  const choice=(box,text)=>{const l=el('label',{},box,' '+text);l.style.cssText='display:block;min-height:36px';return l;};
  const newText=el('span'),oldText=el('span');
  sheet.append(el('h4',{textContent:'ورقة توزيع الحسابات'}),choice(withNew,'إنشاء حساب لكل مدرس بلا حساب '),choice(withOld,'كلمة مرور جديدة للمدرسين الذين لهم حساب '),make,sheetOut);
  sheet.children[1].append(newText);sheet.children[2].append(oldText);
  sheet.dataset.sheet='';
  async function load(){
    try{const data=await api.accounts();accounts=data.profiles;loaded=true;
      teacher.replaceChildren(new Option('اختر المدرس',''),...data.teachers.map(t=>new Option(t.full_name,t.id)));
      list.replaceChildren(el('h4',{textContent:'الحسابات ('+accounts.length+')'}),...accounts.map(a=>{
        const row=el('div',{},el('span',{textContent:a.full_name+' — '+(a.role==='admin'?'إدارة':'مدرس')+' — '+(a.username||'يدخل ببريده')+(a.is_active?'':' — معطل')}));
        if(a.username)row.append(el('button',{type:'button',textContent:'كلمة مرور جديدة',onclick:()=>renew(a)}));
        row.style.cssText='display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;border-bottom:1px solid #8884;min-height:48px';return row;}));
      free=data.teachers;newText.textContent='('+free.length+')';oldText.textContent='('+accounts.filter(a=>a.role==='teacher'&&a.username&&a.is_active).length+')';
      suggest();
    }catch(e){status.textContent='تعذر تحميل الحسابات: '+e.message;}
  }
  host.append(el('summary',{textContent:'حسابات المستخدمين'}),
    el('p',{textContent:'يُنشأ اسم مستخدم وكلمة مرور تلقائياً. الدخول باسم المستخدم وحده.'}),
    el('div',{},kind,teacher,name,el('label',{},' اسم المستخدم: ',user),create),status,card,sheet,list);
  host.addEventListener('toggle',()=>{if(host.open&&!loaded)load();});
}
