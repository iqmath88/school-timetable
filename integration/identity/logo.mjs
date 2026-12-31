// The school's identity on paper (name, principal, logo): set once in the school settings, kept centrally, copied to this device for printing.
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};
const PATH='/rest/v1/nippur_identity?';
const KEY='nippur-school-identity-v1';
const stored=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')||{};}catch{return {};}};
const remember=principal=>{try{localStorage.setItem(KEY,JSON.stringify({...stored(),principal}));}catch{}};

async function access(){try{return await window.NippurCloudAccount?.marksSession?.()||null;}catch{return null;}}

// Reads the central logo into this device. An administrator's device that alone has one uploads it.
export async function syncLogo({get,set,school=()=>''}){
  const session=await access();if(!session)return;
  try{
    const row=(await session.request(PATH+'select=logo,school,principal&id=eq.1'))?.[0]||{},patch={};
    if(row.logo){if(row.logo!==get())set(row.logo);}
    else if(session.admin&&get()&&fits(get()))patch.logo=get();
    if(row.principal)remember(row.principal);
    else if(session.admin&&stored().principal)patch.principal=stored().principal.slice(0,120);
    // The school's name follows the administrator's device, which is where it is edited.
    if(session.admin&&school()&&school()!==row.school)patch.school=school().slice(0,120);
    if(Object.keys(patch).length)await session.request(PATH+'id=eq.1','PATCH',patch);
  }catch{/* The device keeps what it has. */}
}
const fits=data=>/^data:image\/(png|jpeg);base64,/.test(data)&&data.length<=1500000;

// Any picture the device can show, shrunk to a size that prints well and stores small.
async function shrink(file){
  if(!['image/png','image/jpeg'].includes(file.type)||file.size>8*1024*1024)throw Error('اختر صورة PNG أو JPG لا تتجاوز 8 ميغابايت');
  const url=URL.createObjectURL(file);
  try{
    const image=new Image();image.src=url;await image.decode();
    const k=Math.min(1,600/Math.max(image.naturalWidth,image.naturalHeight));
    const canvas=el('canvas');canvas.width=Math.round(image.naturalWidth*k);canvas.height=Math.round(image.naturalHeight*k);
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    const data=canvas.toDataURL('image/png');if(!fits(data))throw Error('الصورة كبيرة، اختر صورة أبسط');return data;
  }finally{URL.revokeObjectURL(url);}
}

export function mountLogoSettings(host,{get,set,school=()=>''}){
  const principal=el('input',{type:'text',maxLength:120,value:stored().principal||''}),named=el('p');named.setAttribute('role','status');
  principal.setAttribute('aria-label','اسم مدير المدرسة');
  principal.onchange=async()=>{const value=principal.value.trim();remember(value);
    const session=await access();
    if(!session?.admin){named.textContent='حُفظ على هذا الجهاز فقط. ادخل بحساب الإدارة ليظهر في جميع الأجهزة.';return;}
    try{await session.request(PATH+'id=eq.1','PATCH',{principal:value||null,...(school()?{school:school().slice(0,120)}:{}),updated_at:new Date().toISOString()});named.textContent='حُفظ اسم المدير لجميع الأجهزة.';}
    catch(e){named.textContent='حُفظ على هذا الجهاز، وتعذر حفظه مركزياً: '+e.message;}
  };
  const preview=el('img',{alt:'شعار المدرسة'}),status=el('p'),file=el('input',{type:'file',accept:'image/png,image/jpeg'});
  status.setAttribute('role','status');file.setAttribute('aria-label','ملف شعار المدرسة');
  preview.style.cssText='width:110px;height:110px;object-fit:contain;display:block;margin:6px 0';
  const paint=()=>{preview.hidden=!get();if(get())preview.src=get();remove.disabled=!get();};
  const keep=async data=>{
    set(data);paint();
    const session=await access();
    if(!session?.admin){status.textContent='حُفظ على هذا الجهاز فقط. ادخل بحساب الإدارة ليظهر في جميع الأجهزة.';return;}
    try{await session.request(PATH+'id=eq.1','PATCH',{logo:data||null,updated_at:new Date().toISOString()});status.textContent=data?'حُفظ الشعار لجميع الأجهزة.':'أزيل الشعار.';}
    catch(e){status.textContent='حُفظ على هذا الجهاز، وتعذر حفظه مركزياً: '+e.message;}
  };
  const remove=el('button',{type:'button',textContent:'إزالة الشعار',onclick:()=>{if(confirm('إزالة شعار المدرسة؟'))keep('');}});
  file.onchange=async()=>{const chosen=file.files[0];if(!chosen)return;status.textContent='جارٍ الحفظ…';
    try{await keep(await shrink(chosen));}catch(e){status.textContent=e.message;}finally{file.value='';}};
  const box=el('section',{},el('h3',{textContent:'شعار المدرسة'}),
    el('p',{textContent:'يظهر في رأس المطبوعات، وعلامة مائية في بطاقة الدرجات.'}),preview,file,remove,status,el('label',{},'اسم مدير المدرسة (يظهر في تذييل سجل الدرجات) ',principal),named);
  box.dataset.logoSettings='';host.append(box);paint();
}
