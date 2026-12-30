// The mark register screen: entry by section and subject, result cards and rules.
import {FIELDS,DEFAULTS,parseMark,subjectResult,exemptionLevel} from './marks-core.mjs';
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};
const LABELS={m11:'ف1 ش1',m12:'ف1 ش2',mid:'نصف السنة',m21:'ف2 ش1',m22:'ف2 ش2',final_exam:'الامتحان النهائي',second_round:'الدور الثاني',third_round:'الدور الثالث'};
const COLUMNS=['m11','m12','term1','mid','m21','m22','term2','annual','final_exam','final','second_round','third_round','state'];
const COMPUTED={term1:'معدل ف1',term2:'معدل ف2',annual:'السعي',final:'النهائية',state:'الحالة'};
const STATE={pass:'ناجح',retake:'مكمل',fail:'راسب',incomplete:''};
const MESSAGE={MARKS_CONFLICT:'غيّر مستخدم آخر بعض هذه الدرجات. حُدّث الجدول؛ أعد إدخال تعديلك.',MARKS_FORBIDDEN:'ليست لديك صلاحية على هذه الشعبة والمادة.'};
const CSS=`.marks table{border-collapse:collapse;background:var(--card,#fff);color:inherit}.marks th,.marks td{border:1px solid #8886;padding:3px 4px;text-align:center;white-space:nowrap}
.marks .name{position:sticky;right:0;background:#eef1fb;color:#142b70;text-align:right;max-width:40vw;overflow:hidden;text-overflow:ellipsis;z-index:1}
.marks input[inputmode]{width:3.6em;min-height:40px;text-align:center;font-size:16px;padding:2px}.marks td[data-calc]{font-weight:700;background:#8882}
.marks input[aria-invalid=true]{outline:3px solid #c53030}.marks .wrap{overflow:auto;max-height:70vh}.marks [data-changed] input{background:#fff3bf;color:#3b2a00}
.marks .bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.marks select,.marks button{min-height:42px}`;

export async function mountMarks(host,data,{admin=false,school='',principal=''}={}){
  host.classList.add('marks');
  const status=el('p');status.setAttribute('role','status');
  const sectionSelect=el('select'),subjectSelect=el('select'),wrap=el('div',{className:'wrap'});
  sectionSelect.setAttribute('aria-label','الشعبة');subjectSelect.setAttribute('aria-label','المادة');
  const save=el('button',{type:'button',textContent:'حفظ الدرجات',disabled:true});
  host.replaceChildren(el('style',{textContent:CSS}),status);
  status.textContent='جارٍ التحميل…';
  let ctx,rules,rows=[],busy=false,shownSection='',shownSubject='';
  try{ctx=await data.context();}catch(e){status.textContent='تعذر تحميل سجل الدرجات: '+e.message;return;}
  const settingsFor=level=>({...DEFAULTS,...ctx.settings[level]});
  if(!ctx.sections.length){status.textContent='لا توجد شعب أو مواد مسندة إليك.';return;}
  const dirty=()=>rows.some(r=>r.changed());
  const fill=(select,items)=>select.replaceChildren(...items.map(i=>new Option(i.label||i.name,i.id)));
  fill(sectionSelect,ctx.sections);
  const section=()=>ctx.sections.find(s=>s.id===sectionSelect.value);

  async function load(){
    const s=section(),subjectId=subjectSelect.value,settings=settingsFor(s.level);shownSection=s.id;shownSubject=subjectId;
    rows=[];wrap.replaceChildren();save.disabled=true;status.textContent='جارٍ التحميل…';
    try{
      const students=await data.students(s.id),marks=await data.marks(ctx.year.id,students.map(x=>x.id),subjectId);
      if(shownSection!==s.id||shownSubject!==subjectId)return;
      const columns=COLUMNS.filter(c=>c!=='third_round'||settings.third_round);
      const body=el('tbody');
      students.forEach((student,index)=>{
        const stored=marks[student.id]?.[subjectId]||{},inputs={},cells={},tr=el('tr');
        tr.append(el('td',{textContent:index+1}),el('td',{className:'name',textContent:student.full_name}));
        const read=()=>Object.fromEntries(FIELDS.map(f=>[f,inputs[f]?parseMark(inputs[f].value):stored[f]??null]));
        const row={id:student.id,stored,read,changed:()=>FIELDS.some(f=>!Object.is(read()[f],stored[f]??null)),
          invalid:()=>Object.values(read()).some(Number.isNaN)};
        const paint=()=>{
          const m=read(),r=subjectResult(Object.fromEntries(Object.entries(m).map(([k,v])=>[k,Number.isNaN(v)?null:v])),{level:s.level,settings});
          for(const k of Object.keys(COMPUTED))if(cells[k])cells[k].textContent=k==='state'?(r.exempt?'معفو':STATE[r.state]):r[k]??'';
          for(const f in inputs)inputs[f].setAttribute('aria-invalid',Number.isNaN(m[f]));
          tr.toggleAttribute('data-changed',row.changed());
        };
        for(const c of columns){
          const td=el('td');tr.append(td);
          if(c in COMPUTED){td.dataset.calc=c;cells[c]=td;continue;}
          const input=el('input',{type:'text',inputMode:'numeric',maxLength:3,value:stored[c]??'',autocomplete:'off'});
          input.dataset.field=c;input.setAttribute('aria-label',LABELS[c]+' — '+student.full_name);
          input.oninput=()=>{paint();save.disabled=!dirty();};
          // Enter moves down the same column, the way marks are copied from a sheet.
          input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();tr.nextElementSibling?.querySelector('[data-field="'+c+'"]')?.focus();}};
          inputs[c]=input;td.append(input);
        }
        rows.push(row);body.append(tr);paint();
      });
      wrap.replaceChildren(el('table',{},el('thead',{},el('tr',{},...['ت','اسم الطالب',...columns.map(c=>COMPUTED[c]||LABELS[c])].map((t,i)=>el('th',{textContent:t,className:i===1?'name':''})))),body));
      status.textContent=students.length?students.length+' طالباً':'لا يوجد طلبة في هذه الشعبة.';
    }catch(e){status.textContent='تعذر تحميل الدرجات: '+(MESSAGE[e.message]||e.message);}
  }
  function choose(sectionChanged){
    if(dirty()&&!confirm('توجد درجات غير محفوظة. تركها؟')){sectionSelect.value=shownSection;fill(subjectSelect,section().subjects);subjectSelect.value=shownSubject;return;}
    if(sectionChanged)fill(subjectSelect,section().subjects);
    load();
  }
  sectionSelect.onchange=()=>{choose(true);rules?.show(section().level);};subjectSelect.onchange=()=>choose(false);
  save.onclick=async()=>{
    if(busy)return;
    if(rows.some(r=>r.invalid())){status.textContent='صحّح الخانات المحددة بالأحمر: الدرجة عدد صحيح من 0 إلى 100.';return;}
    const changed=rows.filter(r=>r.changed()).map(r=>({student_id:r.id,revision:r.stored.revision||0,...r.read()}));
    if(!changed.length)return;
    busy=true;save.disabled=true;status.textContent='جارٍ الحفظ…';
    try{const result=await data.save(shownSection,shownSubject,changed);await load();status.textContent='حُفظت درجات '+result.saved+' طالباً';}
    catch(e){if(e.message==='MARKS_CONFLICT')await load();else save.disabled=false;status.textContent=MESSAGE[e.message]||'لم تُحفظ الدرجات: '+e.message;}
    finally{busy=false;}
  };
  addEventListener('beforeunload',e=>{if(host.isConnected&&dirty())e.preventDefault();});

  host.append(el('div',{className:'bar'},sectionSelect,subjectSelect,save),wrap);
  if(admin){rules=settingsPanel(data,ctx,settingsFor,load);host.append(cardsPanel(data,ctx,settingsFor,{school,principal,section}),rules.element);}
  fill(subjectSelect,section().subjects);
  await load();
}

function cardsPanel(data,ctx,settingsFor,{school,principal,section}){
  const scope=el('select'),student=el('select',{hidden:true}),status=el('p'),link=el('a',{hidden:true,textContent:'حفظ ملف البطاقات'});
  status.setAttribute('role','status');scope.setAttribute('aria-label','نطاق التصدير');student.setAttribute('aria-label','الطالب');
  scope.append(new Option('الشعبة المختارة','section'),new Option('طالب واحد من الشعبة المختارة','student'),new Option('المرحلة كلها','stage'));
  const schoolInput=el('input',{type:'text',value:school,maxLength:120}),principalInput=el('input',{type:'text',value:principal,maxLength:120});
  let listed='',url=null;
  const list=async()=>{student.hidden=scope.value!=='student';if(student.hidden)return;const s=section();listed=s.id;
    const students=await data.students(s.id);if(listed===s.id)student.replaceChildren(...students.map(x=>new Option(x.full_name,x.id)));};
  scope.onchange=list;student.onfocus=()=>{if(listed!==section().id)list();};
  const make=el('button',{type:'button',textContent:'إنشاء بطاقات النتائج PDF',onclick:async()=>{
    make.disabled=true;link.hidden=true;status.textContent='جارٍ جمع الدرجات…';
    try{
      const s=section(),targets=scope.value==='stage'?ctx.sections.filter(x=>x.level===s.level):[s],cards=[];
      for(const target of targets){
        let students=await data.students(target.id);
        if(scope.value==='student'){if(listed!==target.id)throw Error('اختر الطالب من جديد');students=students.filter(x=>x.id===student.value);}
        const marks=await data.marks(ctx.year.id,students.map(x=>x.id));
        for(const x of students)cards.push({student:x,section:target,marks:marks[x.id]||{}});
      }
      if(!cards.length)throw Error('لا يوجد طلبة');
      const {renderCards}=await import('./cards.mjs');
      const blob=await renderCards(cards,{settings:settingsFor(s.level),year:ctx.year.name,school:schoolInput.value.trim(),principal:principalInput.value.trim(),progress:n=>{status.textContent='جارٍ رسم البطاقة '+n+' من '+cards.length;}});
      if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(blob);
      link.href=url;link.download='نتائج-'+(scope.value==='stage'?s.stage:scope.value==='student'?cards[0].student.full_name:s.label).replace(/[^\p{L}\p{N}]+/gu,'-')+'.pdf';link.hidden=false;
      status.textContent='جاهزة: '+cards.length+' بطاقة';
    }catch(e){status.textContent='تعذر إنشاء البطاقات: '+e.message;}
    finally{make.disabled=false;}
  }});
  link.style.cssText='display:inline-block;padding:10px 16px;border:2px solid #142b70;border-radius:10px;font-weight:700';
  return el('details',{},el('summary',{textContent:'بطاقات نتائج الطلبة'}),
    el('div',{className:'bar'},el('label',{},'اسم المدرسة ',schoolInput),el('label',{},'اسم المدير ',principalInput)),
    el('div',{className:'bar'},scope,student,make),status,link);
}

function settingsPanel(data,ctx,settingsFor,reload){
  const status=el('p'),stage=el('select'),body=el('div');status.setAttribute('role','status');stage.setAttribute('aria-label','مرحلة الإعدادات');
  const levels=[...new Map(ctx.sections.map(s=>[s.level,s.stage]))];
  stage.append(...levels.map(([level,name])=>new Option(name,level)));
  function show(level){
    stage.value=String(level);status.textContent='';
    const settings=settingsFor(level),exempting=exemptionLevel(level);
    const third=el('input',{type:'checkbox',checked:!!settings.third_round});
    const number=(key,min,max)=>el('input',{type:'number',min,max,value:settings[key]});
    const individual=number('individual_min',50,100),average=number('general_average',50,100),minimum=number('general_min',50,100),limit=number('retake_limit',0,12);
    const excluded=new Set(settings.excluded_subjects||[]);
    const taught=new Set(ctx.sections.filter(s=>s.level===Number(level)).flatMap(s=>s.subjects.map(x=>x.id)));
    const boxes=ctx.subjects.filter(s=>taught.has(s.id)).map(s=>{const box=el('input',{type:'checkbox',checked:excluded.has(s.id),value:s.id});return el('label',{},box,' '+s.name);});
    const save=el('button',{type:'button',textContent:'حفظ إعدادات هذه المرحلة',onclick:async()=>{
      const next={third_round:third.checked,individual_min:Number(individual.value),general_average:Number(average.value),general_min:Number(minimum.value),retake_limit:limit.value===''?NaN:Number(limit.value),
        excluded_subjects:boxes.map(l=>l.querySelector('input')).filter(b=>b.checked).map(b=>b.value)};
      if([next.individual_min,next.general_average,next.general_min].some(v=>!Number.isInteger(v)||v<50||v>100)){status.textContent='حدود الإعفاء أعداد صحيحة من 50 إلى 100';return;}
      if(!Number.isInteger(next.retake_limit)||next.retake_limit<0||next.retake_limit>12){status.textContent='أقصى عدد لمواد الإكمال من 0 إلى 12';return;}
      save.disabled=true;
      try{await data.saveSettings(level,next);ctx.settings[level]={...ctx.settings[level],...next,id:Number(level)};await reload();status.textContent='حُفظت إعدادات '+stage.selectedOptions[0].textContent;}
      catch(e){status.textContent='لم تُحفظ الإعدادات: '+e.message;}
      finally{save.disabled=false;}
    }});
    body.replaceChildren(
      el('div',{className:'bar'},el('label',{},third,' تفعيل الدور الثالث')),
      exempting?el('div',{className:'bar'},el('label',{},'الإعفاء الفردي: سعي المادة ',individual),el('label',{},'الإعفاء العام: المعدل ',average),el('label',{},'وأقل مادة ',minimum))
        :el('p',{textContent:'مرحلة منتهية: لا إعفاء فيها.'}),
      el('div',{className:'bar'},el('label',{},'أقصى عدد لمواد الإكمال (أكثر منه يعني راسباً) ',limit)),
      el('p',{textContent:'مواد هذه المرحلة التي لا تدخل في النتيجة ولا في الإعفاء العام:'}),el('div',{className:'bar'},...boxes),save);
  }
  stage.onchange=()=>show(stage.value);
  show(ctx.sections[0].level);
  return {show,element:el('details',{},el('summary',{textContent:'إعدادات الدرجات والإعفاء لكل مرحلة'}),el('div',{className:'bar'},el('label',{},'المرحلة ',stage)),body,status)};
}
