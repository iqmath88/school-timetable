// Review and correct saved attendance records, e.g. after comparing them with the paper register.
// Records are never deleted: "present" cancels one, and every change is written into its note.
export const STATUS={absent:'غائب دون عذر',excused:'مجاز بعذر',late:'متأخر',present:'حاضر (إلغاء الغياب)'};
const PAGE=30;
import {named} from '../students/study.mjs';
export function editorStudents(students,sectionId,text){
  const q=text.trim();
  return students.filter(s=>(!sectionId||s.section_id===sectionId)&&(!q||s.name.includes(q)||(s.student_code||'').includes(q)));
}
export function mountRecordEditor(host,api){
  const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};
  const field=(label,node)=>{node.setAttribute('aria-label',label);const box=el('label',{},el('span',{textContent:label}),node);box.style.cssText='display:inline-flex;flex-direction:column;vertical-align:bottom;margin:4px';return box;};
  const option=(value,text)=>el('option',{value:String(value),textContent:text});
  const section=el('select'),search=el('input',{type:'search',placeholder:'اسم الطالب أو رقمه'}),pick=el('select'),reason=el('input',{type:'text',maxLength:300,value:'تدقيق الكشف الورقي'});
  const list=el('div'),adder=el('div'),message=el('p');message.setAttribute('role','status');
  const say=t=>{message.textContent=t;};
  let students=null,labels=new Map(),records=[],shown=0,mode='',generation=0;
  const byId=id=>students.find(s=>s.id===id);
  const who=id=>{const s=byId(id);return s?named(s.name,s)+' — '+(labels.get(s.section_id)||''):id;};
  const day=d=>new Intl.DateTimeFormat('ar-IQ-u-nu-latn',{weekday:'long',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
  function controls(r){
    const date=el('input',{type:'date',value:r.attendance_date||''}),period=el('select'),status=el('select');
    period.append(option(0,'يوم كامل'));
    for(let i=1;i<=Math.max(8,r.period||0);i++)period.append(option(i,i===r.period&&i>=9&&r.period_estimated?'حصة غير محددة':'الحصة '+i));
    period.value=String(r.period||0);
    for(const [v,t] of Object.entries(STATUS))status.append(option(v,t));
    status.value=r.status||'absent';
    return {date,period,status,read:()=>({date:date.value,period:Number(period.value),status:status.value})};
  }
  function row(r){
    const c=controls(r),box=el('div',{className:'record-row'});
    box.style.cssText='border:1px solid #aab8cc;border-radius:10px;padding:8px;margin:8px 0';
    const head=el('p',{},who(r.student_id)+' — '+day(r.attendance_date)+' '+r.attendance_date);
    const flag=el('strong',{textContent:r.period_estimated?' • رقم الحصة غير مؤكد':''});head.append(flag);
    // A lesson saved with its subject and teacher is a historical record: cancel it and add the right one.
    if(r.snapshot_recorded_at){c.date.disabled=c.period.disabled=true;head.append(el('small',{textContent:' (مرتبط بالجدول: لتغيير التاريخ أو الحصة ألغِه وأضف قيداً جديداً)'}));}
    const save=el('button',{type:'button',textContent:r.period_estimated?'تأكيد وحفظ':'حفظ التعديل'});
    save.onclick=async()=>{
      const next=c.read();
      if((next.status==='present'&&r.status!=='present'||next.date!==r.attendance_date)&&!confirm('تعديل قيد '+who(r.student_id)+' بتاريخ '+r.attendance_date+'؟'))return;
      save.disabled=true;
      try{
        Object.assign(r,await api.editAttendance({...r},next,reason.value));
        const fresh=row(r);box.replaceWith(fresh);say('حُفظ التعديل: '+who(r.student_id)+' '+r.attendance_date);
      }catch(e){say('لم يُحفظ: '+e.message);save.disabled=false;}
    };
    const trail=el('div'),history=el('button',{type:'button',textContent:'سجل التعديلات',onclick:async()=>{
      try{const rows=await api.attendanceAudit(r.id);
        trail.replaceChildren(...(rows.length?rows.map(h=>el('p',{textContent:new Date(h.changed_at).toLocaleString('en-GB',{timeZone:'Asia/Baghdad'})+' — '+(h.action==='insert'?'إضافة':'تعديل: '+(STATUS[h.old_row?.status]||'')+' ← ')+' '+(STATUS[h.new_row?.status]||'')+(h.reason?' — '+h.reason:'')})):[el('p',{textContent:'لا تعديلات مسجلة منذ تفعيل سجل التدقيق'})]));
      }catch(e){say('تعذر قراءة السجل: '+e.message);}
    }});
    box.append(head,field('التاريخ',c.date),field('الحصة',c.period),field('الحالة',c.status),save,...(r.id?[history,trail]:[]));
    return box;
  }
  const more=el('button',{type:'button',textContent:'عرض المزيد',hidden:true,onclick:()=>page()});
  function page(){
    const next=records.slice(shown,shown+PAGE);shown+=next.length;
    list.append(...next.map(row));more.hidden=shown>=records.length;
  }
  function reset(){generation++;records=[];shown=0;list.replaceChildren();adder.replaceChildren();more.hidden=true;say('');}
  function addForm(studentId){
    const c=controls({}),add=el('button',{type:'button',textContent:'إضافة القيد'});
    add.onclick=async()=>{
      const next=c.read();
      if(!confirm('إضافة '+STATUS[next.status]+' لـ'+who(studentId)+' بتاريخ '+next.date+'؟'))return;
      add.disabled=true;
      try{await api.addAttendanceRecord(studentId,next,reason.value);await showStudent();say('أضيف القيد');}
      catch(e){say('لم يُضف: '+e.message);add.disabled=false;}
    };
    adder.replaceChildren(el('h4',{textContent:'إضافة قيد ناقص'}),field('تاريخ القيد الجديد',c.date),field('حصة القيد الجديد',c.period),field('حالة القيد الجديد',c.status),add);
  }
  async function load(filter,empty){
    const turn=generation;say('جارٍ التحميل');
    const found=await api.reviewRecords(filter);
    if(turn!==generation)return false;
    records=filter.estimated&&section.value?found.filter(r=>byId(r.student_id)?.section_id===section.value):found;
    say(records.length?'عدد القيود: '+records.length:empty);page();return true;
  }
  async function showStudent(){
    reset();mode='student';const id=pick.value;if(!id)return;
    try{if(await load({studentId:id},'لا توجد قيود لهذا الطالب'))addForm(id);}catch(e){say('تعذر التحميل: '+e.message);}
  }
  async function showEstimated(){
    reset();mode='estimated';
    try{await load({estimated:true},'لا توجد حصص غير مؤكدة');}catch(e){say('تعذر التحميل: '+e.message);}
  }
  function fillStudents(){
    const keep=pick.value;
    pick.replaceChildren(option('','اختر الطالب'),...editorStudents(students,section.value,search.value).map(s=>option(s.id,who(s.id))));
    pick.value=[...pick.options].some(o=>o.value===keep)?keep:'';
  }
  const body=el('div',{hidden:true},
    field('الشعبة',section),field('بحث',search),field('الطالب',pick),field('سبب التعديل',reason),
    el('button',{type:'button',textContent:'عرض الحصص غير المؤكدة',onclick:showEstimated}),
    message,list,more,adder);
  const open=el('button',{type:'button',textContent:'بدء التدقيق'});
  open.onclick=async()=>{
    open.disabled=true;
    try{
      const [roster,sections]=await Promise.all([api.managedStudents(),api.listSections()]);
      students=roster;labels=new Map(sections.map(s=>[s.id,s.label]));
      section.replaceChildren(option('','كل الشعب'),...sections.map(s=>option(s.id,s.label)));
      fillStudents();body.hidden=false;open.hidden=true;
    }catch(e){host.append(el('p',{textContent:'تعذر التحميل: '+e.message}));open.disabled=false;}
  };
  search.oninput=()=>{fillStudents();if(mode==='student'&&!pick.value)reset();};
  section.onchange=()=>{fillStudents();if(mode==='estimated')showEstimated();else reset();};
  pick.onchange=showStudent;
  host.replaceChildren(el('summary',{textContent:'تدقيق وتعديل القيود المدخلة'}),open,body);
}
