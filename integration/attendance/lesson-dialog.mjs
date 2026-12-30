// Lesson absences of one student on one day, chosen inside the register.
// A lesson whose number is not on the paper register is kept in the slots from 9 up, marked
// unconfirmed, so that no real lesson number, subject or teacher is made up.
export const UNKNOWN_FROM=9;
export const isUnknown=(period,estimated)=>period>=UNKNOWN_FROM&&Boolean(estimated);
export const lessonName=(period,estimated)=>isUnknown(period,estimated)?'حصة غير محددة الرقم':'الحصة '+period;
export function freeUnknown(taken,count){
  const out=[];for(let p=12;p>=UNKNOWN_FROM&&out.length<count;p--)if(!taken.has(p))out.push(p);
  return out;
}
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};
// lessons: [{period,subject,teacher}], records: Map period -> {saved,value,estimated}
export function openLessonDialog(host,{title,lessons,records,documented,dayText,onDay,onDiscard,onApply}){
  const box=el('div',{className:'lesson-dialog'});box.setAttribute('role','dialog');box.setAttribute('aria-label','غياب الحصص');
  box.style.cssText='position:fixed;inset:auto 0 0 0;max-height:80vh;overflow:auto;z-index:50;background:#fff;color:#142b54;border:2px solid #142b70;border-radius:14px 14px 0 0;padding:14px;box-shadow:0 -8px 30px #0004';
  box.append(el('h4',{textContent:title}));
  if(dayText)box.append(el('p',{textContent:dayText}));
  if(!documented)box.append(el('p',{textContent:'سجل الجدول لا يغطي هذا التاريخ، فلا تُعرض المادة والمدرس.'}));
  const periods=[...new Set([...lessons.map(l=>l.period),...records.keys()])].sort((a,b)=>a-b),selects=new Map();
  for(const p of periods){
    const record=records.get(p),lesson=lessons.find(l=>l.period===p),select=el('select');
    select.append(new Option('— لا غياب',''),new Option('غائب دون عذر','absent'),new Option('مجاز بعذر','excused'));
    if(record?.saved)select.append(new Option('حاضر (إلغاء الغياب)','present'));
    select.value=record?.value||'';const name=lessonName(p,record?.estimated);select.setAttribute('aria-label',name);
    const what=lesson?.subject?lesson.subject+' — '+lesson.teacher:'المادة غير موثقة';
    const row=el('label',{},el('span',{textContent:name+(isUnknown(p,record?.estimated)?'':(record?.estimated?' (رقم غير مؤكد)':'')+' | '+what)}),select);
    row.style.cssText='display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin:6px 0;min-height:44px';
    box.append(row);selects.set(p,select);
  }
  const unknown=el('input',{type:'number',min:'0',max:'4',value:'0',inputMode:'numeric'}),unknownStatus=el('select'),note=el('input',{type:'text',maxLength:300}),message=el('p');
  unknownStatus.append(new Option('دون عذر','absent'),new Option('بعذر','excused'));message.setAttribute('role','status');
  unknown.setAttribute('aria-label','عدد الحصص غير المحددة');unknownStatus.setAttribute('aria-label','حالة الحصص غير المحددة');note.setAttribute('aria-label','ملاحظة غياب الحصص');
  box.append(el('label',{},'إضافة حصص رقمها غير معروف: ',unknown,' ',unknownStatus),el('label',{},' ملاحظة (اختيارية): ',note),message);
  const close=()=>box.remove();
  box.append(el('button',{type:'button',textContent:'إضافة إلى المسودة',onclick:()=>{
    const count=Number(unknown.value)||0,free=freeUnknown(new Set(periods),count);
    if(count<0||free.length<count){message.textContent='أقصى عدد للحصص غير المحددة هو '+free.length;return;}
    const changes=[...selects].filter(([p,s])=>s.value!==(records.get(p)?.value||'')).map(([period,s])=>({period,status:s.value,estimated:Boolean(records.get(period)?.estimated)}));
    changes.push(...free.map(period=>({period,status:unknownStatus.value,estimated:true})));
    onApply(changes,note.value.trim());close();
  }}),el('button',{type:'button',textContent:'إغلاق',onclick:close}));
  const extra=(text,fn)=>{if(fn)box.append(el('button',{type:'button',textContent:text,onclick:()=>{fn();close();}}));};
  extra('تسجيل غياب اليوم كاملاً',onDay);extra('إلغاء تعديلات هذا اليوم غير المحفوظة',onDiscard);
  for(const b of box.querySelectorAll('button'))b.style.cssText='min-height:44px;margin:6px 4px';
  host.querySelector('.lesson-dialog')?.remove();host.append(box);
}
