// Official and school holidays, entered by the administration. The database refuses new attendance
// records on these days; records saved earlier are kept.
export function holidayDates(from,to){
  const ok=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&new Date(d+'T00:00:00Z').toISOString().startsWith(d);
  if(!ok(from)||!ok(to||from)||(to||from)<from)throw Error('حدد تاريخ البداية والنهاية بشكل صحيح');
  const out=[];for(const d=new Date(from+'T00:00:00Z');d.toISOString().slice(0,10)<=(to||from);d.setUTCDate(d.getUTCDate()+1)){
    if(d.getUTCDay()!==5&&d.getUTCDay()!==6)out.push(d.toISOString().slice(0,10));if(out.length>120)throw Error('المدة طويلة جداً؛ أضفها على دفعات');}
  if(!out.length)throw Error('المدة كلها جمعة وسبت');
  return out;
}
export function mountHolidays(host,api){
  const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};
  const from=el('input',{type:'date'}),to=el('input',{type:'date'}),name=el('input',{type:'text',maxLength:120,placeholder:'مثال: عيد الجيش'});
  from.setAttribute('aria-label','بداية العطلة');to.setAttribute('aria-label','نهاية العطلة');name.setAttribute('aria-label','اسم العطلة');
  const list=el('div'),message=el('p');message.setAttribute('role','status');
  const say=t=>{message.textContent=t;};
  const label=d=>new Intl.DateTimeFormat('ar-IQ-u-nu-latn',{weekday:'long',day:'numeric',month:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
  async function show(){const all=await api.holidays();
    list.replaceChildren(...(all.length?all.map(h=>el('div',{},label(h.day)+' — '+h.name+' ',el('button',{type:'button',textContent:'حذف',onclick:async()=>{
      if(!confirm('حذف عطلة '+h.day+' ('+h.name+')؟'))return;
      try{await api.removeHoliday(h.day);await show();changed();say('حُذفت العطلة');}catch(e){say('تعذر الحذف: '+e.message);}}}))):[el('p',{textContent:'لا توجد عطل مسجلة'})]));}
  const changed=()=>dispatchEvent(new Event('nippur-holidays-changed'));
  const add=el('button',{type:'button',textContent:'إضافة العطلة',onclick:async()=>{
    add.disabled=true;
    try{
      const days=holidayDates(from.value,to.value),title=name.value.trim();
      if(!title)throw Error('اكتب اسم العطلة');
      const year=await api.academicYear();
      if(days[0]<year.start_date||days.at(-1)>year.end_date)throw Error('التاريخ خارج العام الدراسي ('+year.start_date+' إلى '+year.end_date+')');
      const taken=(await api.attendanceRange(days[0],days.at(-1))).filter(r=>days.includes(r.attendance_date)).length;
      if(!confirm('إضافة «'+title+'» — '+days.length+' يوم دوام'+(taken?'. توجد '+taken+' سجلات في هذه الأيام وستبقى محفوظة':'')+'. متابعة؟'))return;
      const added=await api.addHolidays(days,title);
      from.value=to.value=name.value='';await show();changed();
      say('أضيف '+added+' يوم'+(added<days.length?'، والباقي مسجل سابقاً':''));
    }catch(e){say(e.message);}finally{add.disabled=false;}
  }});
  const field=(text,control)=>el('label',{},text+' ',control);
  const form=el('div',{},field('من',from),field('إلى (اختياري)',to),field('الاسم',name),add);
  form.style.cssText='display:flex;flex-wrap:wrap;gap:10px;align-items:end';
  host.append(el('summary',{textContent:'العطل الرسمية'}),el('p',{textContent:'الجمعة والسبت عطلة دائماً ولا تحتاج إلى إضافة. لا يمكن تسجيل غياب جديد في أيام العطل.'}),form,message,list);
  show().catch(e=>say('تعذر تحميل العطل: '+e.message));
}
