// One student, typed lesson numbers. The database stores the subject and teacher with each new
// lesson record and refuses to change them later, so later timetable edits do not rewrite history.
import {rosterFor} from './membership.mjs';
import {attends,named,studyTag} from '../students/study.mjs';
export function parsePeriods(text){
  const parts=String(text).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).split(/[\s,،]+/).filter(Boolean);
  if(!parts.length||parts.some(p=>!/^\d{1,2}$/.test(p)||Number(p)<1||Number(p)>12))throw Error('اكتب أرقام الحصص، مثل: 2 أو 2، 3');
  return [...new Set(parts.map(Number))].sort((a,b)=>a-b);
}
const WORD={absent:'غائب',excused:'مجاز',present:'حاضر',late:'متأخر'};
export function mountLessonEntry(host,api,now=new Date()){
  const today=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};
  const section=el('select'),student=el('select'),date=el('input',{type:'date',value:today,max:today});
  const periods=el('input',{type:'text',inputMode:'numeric',placeholder:'مثال: 2 أو 2، 3'}),status=el('select');
  status.append(new Option('غائب','absent'),new Option('مجاز','excused'));
  for(const [c,label] of [[section,'شعبة غياب الدرس'],[student,'طالب غياب الدرس'],[date,'تاريخ غياب الدرس'],[periods,'أرقام الحصص'],[status,'حالة غياب الدرس']])c.setAttribute('aria-label',label);
  const preview=el('div'),message=el('p');message.setAttribute('role','status');
  let ready=null,revision=0,students=[];
  const say=t=>{message.textContent=t;};
  const reset=()=>{revision++;ready=null;preview.replaceChildren();save.disabled=true;say('');};
  // The list follows the date: whoever belonged to the section that day.
  async function loadStudents(){reset();const id=section.value,day=date.value,keep=student.value;student.replaceChildren();
    const all=await api.managedStudents(),changes=await api.sectionChanges();if(id!==section.value||day!==date.value)return;
    students=day?rosterFor(all,changes,id,[day]).sort((a,b)=>a.name.localeCompare(b.name,'ar')):[];
    student.append(new Option('اختر الطالب',''),...students.map(s=>new Option(named(s.name,s)+(s.current?'':' (منقول)'),s.id)));
    if(students.some(s=>s.id===keep))student.value=keep;}
  const describe=r=>'الحصة '+r.period+': '+(WORD[r.status]||r.status)+' — '+(r.subject_snapshot||'المادة غير موثقة')+' — '+(r.teacher_snapshot||'المدرس غير موثق');
  const check=el('button',{type:'button',textContent:'عرض المادة',onclick:async()=>{
    reset();const run=revision,who=student.value,day=date.value,sectionId=section.value,mark=status.value;
    try{
      if(!who||!day)throw Error('اختر الشعبة والطالب والتاريخ');
      const chosen=students.find(s=>s.id===who);if(!attends(chosen))throw Error('طالب '+studyTag(chosen)+' غير مطالب بالحضور، فلا يُسجل له غياب');
      const wanted=parsePeriods(periods.value);say('جارٍ قراءة الجدول');
      const holiday=(await api.holidays()).find(h=>h.day===day);
      const since=await api.timetableSince(),unknown=day<since;
      const slots=await api.lessonsForDate(sectionId,day),stored=(await api.studentHistory(who)).filter(r=>r.attendance_date===day&&Number(r.period)>0);
      if(run!==revision)return;
      if(holiday&&wanted.some(p=>!stored.some(r=>Number(r.period)===p)))throw Error('هذا اليوم عطلة: '+holiday.name);
      const rows=[],lines=[],seen=p=>stored.find(r=>Number(r.period)===p)?.status||'';
      for(const p of wanted){const old=stored.find(r=>Number(r.period)===p);
        if(old){lines.push(el('p',{textContent:'مسجلة سابقاً — '+describe(old)+(old.status===mark?'':' ← ستصبح «'+WORD[mark]+'» وتبقى المادة والمدرس كما هما')}));if(old.status!==mark)rows.push(p);continue;}
        if(unknown){lines.push(el('p',{textContent:'الحصة '+p+': المادة غير موثقة'}));rows.push(p);continue;}
        const a=slots.find(x=>Number(x.period_number)===p)?.teacher_assignments;
        if(!a?.subjects?.name||!a?.teachers?.full_name)throw Error('لا توجد حصة رقم '+p+' لهذه الشعبة في ذلك اليوم');
        lines.push(el('p',{textContent:'الحصة '+p+': '+a.subjects.name+' — '+a.teachers.full_name}));rows.push(p);}
      if(unknown)lines.push(el('strong',{textContent:'سجل الجدول يبدأ من '+since+'؛ سيُحفظ الغياب دون مادة ولا مدرس.'}));
      preview.replaceChildren(...lines);say(rows.length?'راجع المادة ثم احفظ':'لا يوجد ما يُحفظ');
      ready=rows.length?{rows:rows.map(period=>({studentId:who,date:day,period,status:mark,expected:seen(period)})),who,day,wanted,run}:null;save.disabled=!ready;
    }catch(e){if(run===revision)say(e.message);}
  }});
  const save=el('button',{type:'button',textContent:'حفظ غياب الدرس',disabled:true,onclick:async()=>{
    const job=ready;if(!job||job.run!==revision)return;ready=null;save.disabled=true;say('جارٍ الحفظ');
    try{await api.saveAttendance(job.rows);
      // Read back what was stored, so the user sees the subject that is now fixed on the record.
      const stored=(await api.studentHistory(job.who)).filter(r=>r.attendance_date===job.day&&job.wanted.includes(Number(r.period)));
      if(job.run!==revision)return;
      preview.replaceChildren(...stored.map(r=>el('p',{textContent:describe(r)})));say('تم الحفظ');
    }catch(e){if(job.run===revision)say('تعذر تأكيد الحفظ: '+e.message+' — اضغط «عرض المادة» للتحقق');}
  }});
  section.onchange=()=>loadStudents().catch(e=>say(e.message));
  student.onchange=status.onchange=periods.oninput=reset;
  date.onchange=()=>loadStudents().catch(e=>say(e.message));
  const field=(label,control)=>el('label',{},label+' ',control);
  const form=el('div',{},field('الشعبة',section),field('الطالب',student),field('التاريخ',date),field('رقم الحصة',periods),field('الحالة',status),check,save);
  form.style.cssText='display:flex;flex-wrap:wrap;gap:10px;align-items:end';
  host.append(el('summary',{textContent:'تسجيل غياب درس لطالب'}),form,preview,message);
  api.listSections().then(list=>{section.append(...list.map(s=>new Option(s.label,s.id)));return loadStudents();}).catch(e=>say(e.message));
}
