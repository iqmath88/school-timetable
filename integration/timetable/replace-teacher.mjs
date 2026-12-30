import {assignTeachers,conflicts,options,applyOption,movedLessons,overDaily,slotText} from './replace-plan.mjs';
import {localRules,applyLocal,norm} from './replace-local.mjs';
const el=(tag,text,parent)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent?.append(n);return n;};
const NEW='new:';
export function mountReplaceTeacher(host,{api,getLocal,saveLocal,done}){
  const box=el('details');box.className='replace-teacher';el('summary','استبدال مدرس',box);
  el('p','تُنقل تكليفات المدرس إلى من تختاره، وتبقى الحصص في أماكنها. لا تتحرك إلا حصة متعارضة تختار لها تبديلاً.',box);
  const body=el('div',undefined,box),status=el('p',undefined,box);status.setAttribute('role','status');host.append(box);
  let data,oldId='',picks=new Map(),steps=[];
  const load=async()=>{
    status.textContent='جارٍ التحميل…';body.replaceChildren();
    try{data=await api.replacementData();picks=new Map();steps=[];oldId='';status.textContent='';render();}
    catch(e){data=undefined;status.textContent='تعذر التحميل: '+e.message;}
  };
  box.addEventListener('toggle',()=>{if(box.open&&!data)load();});
  const nameOf=key=>key.startsWith(NEW)?key.slice(NEW.length):data.teachers.get(key);
  // The draft is rebuilt from the picks and the swaps chosen so far.
  function compute(){
    const base=assignTeachers(data.lessons,picks);
    const keys=new Map([...data.teachers,...[...picks.values()].filter(k=>k.startsWith(NEW)).map(k=>[k,nameOf(k)])]);
    const rules=localRules(getLocal?.(),keys);
    let draft=base;for(const s of steps)draft=applyOption(draft,s.id,s.option);
    return {base,draft,rules,conflicts:conflicts(draft,rules)};
  }
  const describe=l=>data.subjects.get(l.subject)+' ('+nameOf(l.teacher)+')';
  function render(){
    body.replaceChildren();
    const label=el('label','المدرس المنتقل: ',body),old=el('select',undefined,label);old.setAttribute('aria-label','المدرس المنتقل');
    old.append(new Option('اختر المدرس',''));
    const active=new Set(data.assignments.map(a=>a.teacher));
    for(const [id,name] of [...data.teachers].filter(([id])=>active.has(id)).sort((a,b)=>a[1].localeCompare(b[1],'ar')))old.append(new Option(name,id));
    old.value=oldId;old.onchange=()=>{oldId=old.value;picks=new Map();steps=[];status.textContent='';render();};
    if(!oldId)return;
    const table=el('table',undefined,body),head=table.createTHead().insertRow();
    for(const c of ['المادة','الشعبة','الحصص','المدرس البديل'])el('th',c,head);
    const rows=table.createTBody();
    for(const a of data.assignments.filter(a=>a.teacher===oldId)){
      const row=rows.insertRow();
      for(const v of [data.subjects.get(a.subject),data.sections.get(a.section),data.lessons.filter(l=>l.assignment===a.id).length])el('td',String(v),row);
      const pick=el('select',undefined,row.insertCell());pick.setAttribute('aria-label','البديل لمادة '+data.subjects.get(a.subject)+' '+data.sections.get(a.section));
      pick.append(new Option('يبقى دون تغيير',''),new Option('➕ مدرس جديد…',NEW));
      for(const [id,name] of [...data.teachers].filter(([id])=>id!==oldId).sort((x,y)=>x[1].localeCompare(y[1],'ar')))pick.append(new Option(name,id));
      const chosen=picks.get(a.id)||'';
      if(chosen.startsWith(NEW))pick.append(new Option(nameOf(chosen)+' (جديد)',chosen));
      pick.value=chosen;
      pick.onchange=()=>{
        let value=pick.value;
        if(value===NEW){
          const name=(prompt('اسم المدرس الجديد كاملاً')||'').trim().replace(/\s+/g,' ');
          const same=[...data.teachers].find(([,n])=>norm(n)===norm(name));
          value=same?same[0]:name?NEW+name:'';
          if(value===oldId)value='';
        }
        if(value)picks.set(a.id,value);else picks.delete(a.id);
        steps=[];render();
      };
    }
    if(!picks.size)return;
    const state=compute(),working=data.days;
    el('h4',state.conflicts.length?'الحصص المتعارضة: '+state.conflicts.length:'✅ لا يوجد تعارض',body);
    for(const c of state.conflicts){
      const l=c.lesson,card=el('div',undefined,body);card.className='notice warning';
      el('p',data.sections.get(l.section)+' | '+data.subjects.get(l.subject)+' | '+slotText(l.day,l.period)+' — '+nameOf(l.teacher)+(c.reason==='busy'?' عنده حصة في '+data.sections.get(c.other.section):' غير متفرغ في هذا الوقت'),card);
      const list=options(state.draft,l.id,state.rules,working);
      if(!list.length){el('p',l.locked?'الحصة مثبتة. اختر مدرساً آخر لهذا التكليف.':'لا يوجد تبديل بسيط داخل الشعبة. اختر مدرساً آخر لهذا التكليف.',card);continue;}
      const select=el('select',undefined,card);select.setAttribute('aria-label','حل التعارض');
      select.append(new Option('اختر وقتاً ('+list.length+')',''));
      list.forEach((o,i)=>{const other=o.type==='swap'&&state.draft.find(x=>x.id===o.with);select.append(new Option(slotText(o.day,o.period)+(other?' — تبديل مع '+describe(other):' — خانة فارغة'),String(i)));});
      select.onchange=()=>{if(select.value==='')return;steps.push({id:l.id,option:list[Number(select.value)]});render();};
    }
    if(steps.length){const undo=el('button','تراجع عن آخر تبديل',body);undo.type='button';undo.onclick=()=>{steps.pop();render();};}
    const moved=movedLessons(state.base,state.draft),changed=state.draft.filter(l=>l.incoming);
    el('h4','ما سيتغير',body);const summary=el('ul',undefined,body);
    for(const [assignment,key] of picks){const a=data.assignments.find(x=>x.id===assignment);el('li',data.subjects.get(a.subject)+' — '+data.sections.get(a.section)+': إلى '+nameOf(key),summary);}
    for(const m of moved)el('li','تنتقل '+describe(m.lesson)+' في '+data.sections.get(m.lesson.section)+' من '+slotText(m.from.day,m.from.period)+' إلى '+slotText(m.lesson.day,m.lesson.period),summary);
    for(const key of new Set(changed.map(l=>l.teacher))){const total=state.draft.filter(l=>l.teacher===key).length;el('li','نصاب '+nameOf(key)+' بعد الاستبدال: '+total+' حصة',summary);}
    for(const o of overDaily(state.draft,state.rules))el('li','⚠️ '+nameOf(o.teacher)+': '+o.count+' حصص يوم '+slotText(o.day,1).split(' — ')[0]+' والحد اليومي '+o.max,summary);
    const confirmButton=el('button','تأكيد الاستبدال',body);confirmButton.type='button';confirmButton.disabled=state.conflicts.length>0;
    confirmButton.onclick=async()=>{
      if(!confirm('سيُنفذ الاستبدال من اليوم على الجدول المركزي. متابعة؟'))return;
      confirmButton.disabled=true;status.textContent='جارٍ التنفيذ…';
      const before=new Map(data.lessons.map(l=>[l.id,l]));
      const moves=[...picks].map(([assignment,key])=>key.startsWith(NEW)?{assignment_id:assignment,teacher_name:nameOf(key)}:{assignment_id:assignment,teacher_id:key});
      const slots=moved.map(m=>({timetable_id:m.lesson.id,from_day:m.from.day,from_period:m.from.period,day:m.lesson.day,period:m.lesson.period}));
      const changes=state.draft.filter(l=>{const b=before.get(l.id);return l.teacher!==b.teacher||l.day!==b.day||l.period!==b.period;})
        .map(l=>{const b=before.get(l.id);return {from:{teacher:data.teachers.get(b.teacher),day:b.day,period:b.period},to:{teacher:nameOf(l.teacher),day:l.day,period:l.period}};});
      try{await api.replaceTeacher(oldId,moves,slots);}
      catch(e){status.textContent='لم يُنفذ شيء: '+e.message;confirmButton.disabled=false;return;}
      let note='';
      try{note=saveLocal?.(db=>applyLocal(db,changes,p=>p+'_'+crypto.randomUUID()))?' وحُدّث جدول هذا الجهاز.':' لم يُحدَّث جدول هذا الجهاز لأنه غير موجود أو يختلف عن المركزي.';}
      catch(e){note=' تعذر تحديث جدول هذا الجهاز: '+e.message;}
      await load();status.textContent='✓ تم الاستبدال في الجدول المركزي.'+note;done?.();
    };
  }
  return {reload:load};
}
