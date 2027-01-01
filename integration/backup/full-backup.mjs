// One file holding every school table the administrator can read, plus what only this device holds.
// Either everything is read or no file is made.
export const TABLES=[
  ['schools','id'],['school_members','school_id,user_id'],['school_states','school_id'],
  ['academic_years','id'],['grades','id'],['sections','id'],['subjects','id'],['teachers','id'],['students','id'],
  ['profiles','id'],['teacher_assignments','id'],['assignment_timetable_rules','assignment_id'],
  ['teacher_availability','teacher_id,day_of_week,period_number'],['timetable_day_settings','id'],['timetable','id'],
  ['timetable_publications','id'],['nippur_timetable_history','id'],['nippur_timetable_history_start','only_row'],
  ['nippur_teacher_replacements','id'],['nippur_attendance','id'],['nippur_attendance_audit','id'],['nippur_holidays','day'],
  ['nippur_student_history','id'],['nippur_student_warnings','id'],['nippur_warning_audit','id'],
  ['nippur_marks','id'],['nippur_marks_audit','id'],['nippur_marks_settings','id'],['nippur_term_rules','section_id,subject_id,term'],['nippur_record_layouts','section_id,subject_id'],['nippur_identity','id'],['nippur_messages','id'],['nippur_message_reads','message_id,user_id'],
  ['attendance','id'],['exams','id'],['scores','id'],['student_notes','id'],['system_meta','id']];
export const LAST_KEY='nippur-full-backup-at';
const SECRET=/session|token|auth|secret|password|apikey|anonkey|cloud/i,HOLDS_TOKEN=/access_token|refresh_token|eyJhbGciOi|sb_secret_|sb_publishable_/;

export async function readTable(api,table,order,size=500){
  const rows=[],seen=new Set(),columns=order.split(',');
  // Read until an empty page, so a smaller server limit can never cut the table short.
  for(;;){
    const page=await api.backupRows(table,order,rows.length,size);
    if(!Array.isArray(page))throw Error('رد غير صالح من الجدول '+table);
    if(!page.length)return rows;
    for(const row of page){const key=JSON.stringify(columns.map(c=>row[c]));
      if(seen.has(key))throw Error('تغيرت البيانات أثناء القراءة، أعد المحاولة ('+table+')');seen.add(key);rows.push(row);}
    if(rows.length>500000)throw Error('حجم غير متوقع في الجدول '+table);
  }
}
// Sign-in sessions and keys never go into the file.
export function deviceData(...stores){
  const out={};
  for(const store of stores){if(!store)continue;
    for(const key of store.keys()){
      if(!/^(school-timetable|masar|nippur)/i.test(key)||SECRET.test(key))continue;
      const value=store.getItem(key);
      if(typeof value==='string'&&!HOLDS_TOKEN.test(value))out[key]=value;
    }
  }
  return out;
}
export async function buildBackup(api,{device={},progress=()=>{},now=new Date()}={}){
  const tables={},counts={};
  for(const [table,order] of TABLES){progress(table);tables[table]=await readTable(api,table,order);counts[table]=tables[table].length;}
  return {format:'nippur-full-backup',version:1,createdAt:now.toISOString(),counts,tables,device,
    notIncluded:['كلمات المرور وحسابات الدخول','جدول صلاحيات النظام القديم n76_members','بنية قاعدة البيانات (محفوظة في مستودع الكود)']};
}
export function overdue(last,now=Date.now()){return !last||now-Date.parse(last)>7*86400000;}
const browserStore={keys:()=>Object.keys(localStorage),getItem:k=>localStorage.getItem(k)};
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};

export function mountFullBackup(host,api,reminder){
  const status=el('p'),last=el('p'),link=el('a',{hidden:true,textContent:'حفظ ملف النسخة'});status.setAttribute('role','status');
  link.style.cssText='min-height:44px;line-height:22px;padding:10px 16px;margin:6px 0;border:2px solid #142b70;border-radius:10px;font-weight:700';
  const show=()=>{const at=localStorage.getItem(LAST_KEY),late=overdue(at);
    last.textContent=at?'آخر نسخة كاملة حُفظت من هذا الجهاز: '+new Date(at).toLocaleDateString('ar-IQ-u-nu-latn'):'لم تُحفظ نسخة كاملة من هذا الجهاز بعد.';
    if(reminder){reminder.hidden=!late;}};
  let url=null,made=null;
  const button=el('button',{type:'button',textContent:'تنزيل نسخة كاملة',onclick:async()=>{
    button.disabled=true;link.hidden=true;
    try{
      const data=await buildBackup(api,{device:deviceData(browserStore,window.MStore),progress:t=>status.textContent='جارٍ قراءة '+t+'…'});
      if(url)URL.revokeObjectURL(url);
      url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));made=data.createdAt;
      link.href=url;link.download='nippur-full-backup-'+made.replace(/[:.]/g,'-')+'.json';link.hidden=false;
      status.textContent='النسخة جاهزة: '+data.counts.students+' طالباً، '+data.counts.nippur_attendance+' سجل غياب، '+data.counts.teachers+' مدرساً. اضغط «حفظ ملف النسخة».';
    }catch(e){status.textContent='لم تُنشأ النسخة، لأن القراءة لم تكتمل: '+e.message;}
    finally{button.disabled=false;}
  }});
  link.onclick=()=>{localStorage.setItem(LAST_KEY,made);setTimeout(show,0);};
  host.append(el('summary',{textContent:'النسخة الاحتياطية الكاملة'}),
    el('p',{textContent:'تشمل الطلبة والغيابات وسجل التعديلات والإنذارات والعطل والمدرسين والشعب والجدول، وما حُفظ على هذا الجهاز من مسودات. الملف يحوي أسماء الطلبة وبياناتهم، فاحفظه في مكان خاص ولا ترسله لأحد.'}),
    button,status,link,last);
  host.open=true;show();
}
