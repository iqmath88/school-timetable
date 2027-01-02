// The mark register screen: entry by section and subject, result cards and rules.
import {FIELDS,DEFAULTS,subjectResult,exemptionLevel,orderSubjects,layoutProblem} from './marks-core.mjs';
import {recordConfig,recordColumns,recordValue,readRow,sameDetail,decidedByRecord,isDaily} from './record.mjs';
import {named} from '../students/study.mjs';
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};
const LABELS={decision:'درجات القرار',m13:'الشهر الثالث',m23:'الشهر الثالث',m11:'الشهر الأول',m12:'الشهر الثاني',mid:'نصف السنة',m21:'الشهر الأول',m22:'الشهر الثاني',final_exam:'الامتحان النهائي',second_round:'الدور الثاني',third_round:'الدور الثالث'};
const LONG={m13:'الفصل 1 — الشهر 3',m23:'الفصل 2 — الشهر 3',m11:'الفصل 1 — الشهر 1',m12:'الفصل 1 — الشهر 2',m21:'الفصل 2 — الشهر 1',m22:'الفصل 2 — الشهر 2'};
const COLUMNS=['m11','m12','m13','term1','mid','m21','m22','m23','term2','annual','final_exam','final','second_round','third_round','decision','state'];
const COMPUTED={term1:'معدل ف1',term2:'معدل ف2',annual:'السعي',final:'النهائية',state:'الحالة'};
const STATE={pass:'ناجح',retake:'مكمل',fail:'راسب',incomplete:''};
const MESSAGE={MARKS_CONFLICT:'غيّر مستخدم آخر بعض هذه الدرجات. حُدّث الجدول؛ أعد إدخال تعديلك.',MARKS_FORBIDDEN:'ليست لديك صلاحية على هذه الشعبة والمادة.'};
const CSS=`.marks table{border-collapse:collapse;table-layout:auto!important;width:max-content;min-width:100%;background:var(--card,#fff);color:inherit}.marks th,.marks td{border:1px solid #8886;padding:3px 4px;text-align:center;vertical-align:middle!important;white-space:nowrap}
.marks .name{position:sticky;right:0;background:#eef1fb;color:#142b70;text-align:right;white-space:nowrap;z-index:1}
.marks input[inputmode]{width:3.6em;min-height:40px;text-align:center;font-size:16px;padding:2px;border:1px solid #7d8bb5!important;border-radius:8px;background:#fff;color:#111}.marks td[data-calc]{font-weight:700;background:#8882}
.marks th:not(.name){white-space:normal!important;min-width:4.2em;line-height:1.3}.marks input[aria-invalid=true]{outline:3px solid #c53030}.marks .wrap{overflow:auto;max-height:70vh}.marks [data-changed] input{background:#fff3bf;color:#3b2a00}
.marks .tools{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start;margin:8px 0}.marks .tools>details{margin:0;padding:0;border:0;background:none;box-shadow:none}.marks .tools>details[open]{flex-basis:100%}
.marks .tools>details>summary{display:inline-flex;align-items:center;gap:6px;min-height:42px;box-sizing:border-box;margin:0;padding:8px 16px;border:2px solid #7d8bb5;border-radius:12px;font-weight:700;cursor:pointer}
.marks .bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.marks select,.marks button{min-height:42px}
.marks .pick{display:none}.marks .months{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0}.marks .months label{display:flex;flex-wrap:wrap;gap:4px;align-items:center}.marks .months select{font-size:16px;max-width:100%}
.marks thead th{background:#e3e9f8;color:#142b70}.marks thead th.name{background:#e3e9f8}.marks .groups th{background:#d3ddf3}.marks table.sheet [data-kind=month]{background:#fff0c7;color:#14214d}.marks table.sheet [data-kind=term]{background:#e3e9f8;color:#14214d}.marks table.sheet [data-kind=annual]{background:#c9d5f2;color:#14214d}
.marks table.sheet td[data-kind=sub]{background:#f1f4fc;color:#14214d}
.marks input.note{width:11em;min-height:40px;font-size:16px;padding:2px 6px;border:1px solid #7d8bb5;border-radius:8px;background:#fff;color:#111}
/* On a phone: one exam at a time, a name beside its box, and the save button stays in reach. */
@media(max-width:700px){
.marks .pick{display:block}.marks .off{display:none}.marks .groups{display:none}
.marks .entry{position:sticky;top:0;z-index:3;background:#f4f6ff;color:#14214d;padding:8px;margin:0 0 8px;border-radius:12px;box-shadow:0 6px 14px #0f2a7522}
.marks .entry select{flex:1 1 45%;min-width:0;font-size:16px}.marks .entry select:first-child{flex-basis:100%}.marks .entry button{flex:1 1 45%}
.marks .wrap{overflow:visible;max-height:none}.marks .wrap[data-all]{overflow:auto}
.marks .wrap:not([data-all]) table{width:100%;min-width:0;table-layout:fixed!important}
.marks .wrap:not([data-all]) tr>:first-child{width:2.4em}.marks .wrap:not([data-all]) .name{position:static;white-space:normal;line-height:1.5;padding:4px 8px}
.marks .wrap:not([data-all]) tr>[data-col]{width:82px;min-width:0;padding:4px}.marks .wrap:not([data-all]) input[inputmode]{display:block;width:100%!important;min-width:0!important;box-sizing:border-box;margin:0;min-height:44px;font-size:18px}
}`;

export async function mountMarks(host,data,{admin=false,school='',principal='',logo=''}={}){
  host.classList.add('marks');
  const status=el('p');status.setAttribute('role','status');
  const sectionSelect=el('select'),subjectSelect=el('select'),wrap=el('div',{className:'wrap'});
  sectionSelect.setAttribute('aria-label','الشعبة');subjectSelect.setAttribute('aria-label','المادة');
  const save=el('button',{type:'button',textContent:'حفظ الدرجات',disabled:true});
  // The administration's register, or the teacher's own with the parts each month is made of.
  const viewSelect=el('select');viewSelect.setAttribute('aria-label','السجل');viewSelect.append(new Option('سجل الوسيط','register'),new Option('سجل المدرس','record'));
  // The teacher of a subject decides, per term, whether it has a third month and how it counts.
  const METHODS=[['two','شهران'],['all3','ثلاثة أشهر: المجموع ÷ 3'],['best2','ثلاثة أشهر: أعلى شهرين ÷ 2']];
  const months=el('div',{className:'months'}),method=[1,2].map(term=>{const select=el('select');select.append(...METHODS.map(([v,t])=>new Option(t,v)));
    select.setAttribute('aria-label','أشهر الفصل '+term);months.append(el('label',{},term===1?'الفصل الأول:':'الفصل الثاني:',select));
    select.onchange=async()=>{const s=section(),subjectId=subjectSelect.value,value=select.value,current=s.rules[subjectId]?.[term]||'two';
      if(dirty()){select.value=current;status.textContent='احفظ الدرجات أولاً ثم غيّر عدد الأشهر.';return;}
      select.disabled=true;
      try{await data.saveRule(s.id,subjectId,term,value);const own=s.rules[subjectId]||={};if(value==='two')delete own[term];else own[term]=value;
        await load();status.textContent='حُفظ. '+(value==='two'?'الفصل بشهرين.':'أضيف عمود الشهر الثالث.');}
      catch(e){select.value=current;status.textContent='لم يتغير: '+(MESSAGE[e.message]||e.message);}
      finally{select.disabled=false;}
    };return select;});
  const pick=el('select',{className:'pick'});pick.setAttribute('aria-label','الامتحان المعروض');
  // Wide screens show every column; a narrow one hides all but the chosen exam.
  const narrow=()=>{const all=pick.value==='all';wrap.toggleAttribute('data-all',all);
    for(const cell of wrap.querySelectorAll('[data-col]'))cell.classList.toggle('off',!all&&cell.dataset.col!==pick.value);};
  pick.onchange=narrow;
  host.replaceChildren(el('style',{textContent:CSS}),status);
  status.textContent='جارٍ التحميل…';
  let ctx,rules,rows=[],busy=false,shownSection='',shownSubject='',shownView='register';
  try{ctx=await data.context();}catch(e){status.textContent='تعذر تحميل سجل الدرجات: '+e.message;return;}
  const settingsFor=level=>({...DEFAULTS,...ctx.settings[level]});
  if(!ctx.sections.length){status.textContent='لا توجد شعب أو مواد مسندة إليك.';return;}
  const dirty=()=>rows.some(r=>r.changed());
  const fill=(select,items)=>select.replaceChildren(...items.map(i=>new Option(i.label||i.name,i.id)));
  fill(sectionSelect,ctx.sections);
  const section=()=>ctx.sections.find(s=>s.id===sectionSelect.value);
  const subjectsOf=s=>orderSubjects(s.subjects,settingsFor(s.level).subject_order);

  const subjectName=(s,id)=>s.subjects.find(x=>x.id===id)?.name||'';
  // The columns of the chosen register.
  function columnsFor(view,cfg,own,settings){
    if(view==='record')return recordColumns(cfg,own);
    const list=COLUMNS.filter(c=>(c!=='third_round'||settings.third_round)&&(c!=='decision'||admin)&&(c!=='m13'||own[1])&&(c!=='m23'||own[2]))
      .map(c=>c in COMPUTED?{col:c,kind:'result',label:COMPUTED[c]}:{col:c,kind:'field',field:c,label:LABELS[c],long:LONG[c]});
    // Each term's months and average sit under its name.
    for(const c of list){const term=/^(?:m([12])[123]|term([12]))$/.exec(c.col);if(term)c.group=(term[1]||term[2])==='1'?'الفصل الأول':'الفصل الثاني';}
    list.push({col:'note',kind:'note',label:'الملاحظات'});
    return list;
  }
  async function load(){
    const s=section(),subjectId=subjectSelect.value,view=viewSelect.value,settings=settingsFor(s.level);shownSection=s.id;shownSubject=subjectId;shownView=view;
    rows=[];wrap.replaceChildren();save.disabled=true;status.textContent='جارٍ التحميل…';
    const own=s.rules[subjectId]||{};method.forEach((select,i)=>select.value=own[i+1]||'two');
    const cfg=recordConfig(subjectName(s,subjectId),s.layouts?.[subjectId],s.level);
    columnPanel.show(view==='record'&&!cfg.fixed&&!cfg.sheet,cfg);
    try{
      const students=await data.students(s.id),marks=await data.marks(ctx.year.id,students.map(x=>x.id),subjectId);
      if(shownSection!==s.id||shownSubject!==subjectId||shownView!==view)return;
      const columns=columnsFor(view,cfg,own,settings),body=el('tbody'),chosen=pick.value;
      const editable=columns.filter(c=>['field','part','note'].includes(c.kind)),exams=editable.map(c=>c.col);
      pick.replaceChildren(...editable.map(c=>new Option(c.long||c.label,c.col)),new Option('كل الأعمدة','all'));
      pick.value=exams.includes(chosen)||chosen==='all'?chosen:exams[0];
      students.forEach((student,index)=>{
        const stored=marks[student.id]?.[subjectId]||{},inputs={},cells=[],tr=el('tr');
        tr.append(el('td',{textContent:index+1}),el('td',{className:'name',textContent:named(student.full_name,student)}));
        const typed=()=>Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value]));
        const read=()=>readRow(columns,typed(),stored,cfg,FIELDS);
        const changed=()=>{const m=read();return m.invalid||FIELDS.some(f=>!Object.is(m.values[f],stored[f]??null))||!sameDetail(m.detail,stored.detail);};
        const row={id:student.id,stored,read,changed,invalid:()=>read().invalid};
        const paint=()=>{
          const m=read(),now={...m.values,detail:m.detail},r=subjectResult(m.values,{level:s.level,settings,rules:own});
          for(const [c,td] of cells)td.textContent=student.study_type==='dropped'?(c.col==='state'?'منقطع':''):c.kind==='result'?(c.col==='state'?(r.exempt?'معفو':STATE[r.state]):r[c.col]??''):c.kind==='field'?stored[c.field]??'':recordValue(c,now,own);
          for(const [col,input] of Object.entries(inputs))if(col!=='note'){const c=columns.find(x=>x.col===col);const alone=readRow([c],{[col]:input.value},stored,cfg,FIELDS);input.setAttribute('aria-invalid',alone.invalid);}
          tr.toggleAttribute('data-changed',changed());
        };
        for(const c of columns){
          const td=el('td');td.dataset.col=c.col;td.dataset.kind=c.kind;tr.append(td);
          const locked=view==='register'&&c.kind==='field'&&decidedByRecord(stored,c.field,cfg);
          if(locked){
            // Made by the teacher's record: the same box as its neighbours, but not typed in.
            const shown=el('input',{type:'text',inputMode:'numeric',readOnly:true,tabIndex:-1,value:stored[c.field]??'',title:'من سجل المدرس'});
            shown.setAttribute('aria-label',(c.long||c.label)+' من سجل المدرس — '+student.full_name);td.dataset.calc=c.col;td.append(shown);continue;
          }
          // A dropped student has nothing to enter; an external one has no daily activity.
          if(student.study_type==='dropped'&&c.kind!=='note'){if(!['field','part'].includes(c.kind)){td.dataset.calc=c.col;cells.push([c,td]);}continue;}
          if(student.study_type==='external'&&isDaily(c)){td.textContent='انتساب';td.dataset.calc=c.col;continue;}
          if(!['field','part','note'].includes(c.kind)){td.dataset.calc=c.col;cells.push([c,td]);continue;}
          const note=c.kind==='note';
          const input=el('input',{type:'text',inputMode:note?'text':'numeric',maxLength:note?200:3,value:note?stored.detail?.note||'':view==='record'?recordValue(c,stored,own):stored[c.field]??'',autocomplete:'off'});
          if(note)input.className='note';
          input.dataset.field=c.col;input.setAttribute('aria-label',(c.long||c.label)+' — '+student.full_name);
          input.oninput=()=>{paint();save.disabled=!dirty();};
          // Enter moves down the same column, the way marks are copied from a sheet.
          input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();tr.nextElementSibling?.querySelector('[data-field="'+c.col+'"]')?.focus();}};
          inputs[c.col]=input;td.append(input);
        }
        rows.push(row);body.append(tr);paint();
      });
      const head=el('thead');
      // A paper sheet has semesters above its exams; the English headings read left to right.
      const paper=view==='record'&&!!cfg.sheet,latin=paper&&cfg.sheet==='english';
      for(const key of paper?['top','group']:['group']){
        const line=el('tr',{className:'groups'},el('th'),el('th',{className:'name'}));
        for(let i=0;i<columns.length;){const value=columns[i][key];let n=1;while(value&&columns[i+n]?.[key]===value)n++;const th=el('th',{textContent:value||'',colSpan:n});if(latin)th.dir='ltr';line.append(th);i+=n;}
        head.append(line);
      }
      head.append(el('tr',{},...['ت','اسم الطالب'].map((t,i)=>el('th',{textContent:t,className:i===1?'name':''})),...columns.map(c=>{const th=el('th',{textContent:c.label});th.dataset.col=c.col;th.dataset.kind=c.kind;if(latin)th.dir='ltr';return th;})));
      wrap.replaceChildren(el('table',{className:paper?'sheet':''},head,body));
      narrow();
      status.textContent=students.length?students.length+' طالباً':'لا يوجد طلبة في هذه الشعبة.';
    }catch(e){status.textContent='تعذر تحميل الدرجات: '+(MESSAGE[e.message]||e.message);}
  }
  function choose(sectionChanged){
    if(dirty()&&!confirm('توجد درجات غير محفوظة. تركها؟')){sectionSelect.value=shownSection;fill(subjectSelect,subjectsOf(section()));subjectSelect.value=shownSubject;viewSelect.value=shownView;return;}
    if(sectionChanged)fill(subjectSelect,subjectsOf(section()));
    load();
  }
  sectionSelect.onchange=()=>{choose(true);rules?.show(section().level);};subjectSelect.onchange=()=>choose(false);viewSelect.onchange=()=>choose(false);
  save.onclick=async()=>{
    if(busy)return;
    if(rows.some(r=>r.invalid())){status.textContent='صحّح الخانات المحددة بالأحمر: الدرجة عدد صحيح من 0 إلى 100، ولا تزيد على درجة العمود.';return;}
    const changed=rows.filter(r=>r.changed()).map(r=>{const m=r.read();return {student_id:r.id,revision:r.stored.revision||0,...m.values,...(sameDetail(m.detail,r.stored.detail)?{}:{detail:m.detail})};});
    if(!changed.length)return;
    busy=true;save.disabled=true;status.textContent='جارٍ الحفظ…';
    try{const result=await data.save(shownSection,shownSubject,changed);await load();status.textContent='حُفظت درجات '+result.saved+' طالباً';}
    catch(e){if(e.message==='MARKS_CONFLICT')await load();else save.disabled=false;status.textContent=MESSAGE[e.message]||'لم تُحفظ الدرجات: '+e.message;}
    finally{busy=false;}
  };
  addEventListener('beforeunload',e=>{if(host.isConnected&&dirty())e.preventDefault();});

  // The chosen subject on paper, from what is saved: the teacher's record or the administration's register.
  const printStatus=el('span'),printLink=el('a',{hidden:true,textContent:'حفظ ملف السجل'});let printUrl=null;
  printStatus.setAttribute('role','status');printLink.style.cssText='padding:8px 14px;border:2px solid #142b70;border-radius:10px;font-weight:700';
  const printer=(kind,title)=>{const button=el('button',{type:'button',textContent:'طباعة '+title+' PDF',onclick:async()=>{
    if(dirty()){printStatus.textContent='احفظ الدرجات أولاً ثم اطبع.';return;}
    const s=section(),subjectId=subjectSelect.value,name=subjectName(s,subjectId);
    button.disabled=true;printLink.hidden=true;printStatus.textContent='جارٍ إعداد السجل…';
    try{
      const students=await data.students(s.id);if(!students.length)throw Error('لا يوجد طلبة');
      const all=await data.marks(ctx.year.id,students.map(x=>x.id),subjectId),identity=await data.identity?.().catch(()=>null)||{};
      const module=await import('./register.mjs');
      const blob=await module[kind]({students,marks:Object.fromEntries(students.map(x=>[x.id,all[x.id]?.[subjectId]||{}])),level:s.level,settings:settingsFor(s.level),rules:s.rules[subjectId]||{},
        config:recordConfig(name,s.layouts?.[subjectId],s.level),stage:s.stage,sectionName:s.name,
        school:identity.school||school,year:ctx.year.name,section:s.label,subject:name,teacher:(s.teachers[subjectId]||[]).join('، '),principal:identity.principal||principal,logo:identity.logo||logo});
      if(printUrl)URL.revokeObjectURL(printUrl);printUrl=URL.createObjectURL(blob);
      printLink.href=printUrl;printLink.download=title.replace(/ /g,'-')+'-'+(name+'-'+s.label).replace(/[^\p{L}\p{N}]+/gu,'-')+'.pdf';printLink.hidden=false;printStatus.textContent='السجل جاهز';
    }catch(e){printStatus.textContent='تعذر إعداد السجل: '+e.message;}
    finally{button.disabled=false;}
  }});return button;};
  for(const select of [sectionSelect,subjectSelect])select.addEventListener('change',()=>{printLink.hidden=true;printStatus.textContent='';});
  // A subject without the fixed layout gets the columns its teacher chooses.
  const columnPanel=layoutPanel(async(method,parts)=>{
    const s=section(),subjectId=subjectSelect.value;await data.saveLayout(s.id,subjectId,method,parts);
    s.layouts||={};if(parts.length)s.layouts[subjectId]={method,parts};else delete s.layouts[subjectId];await load();
  },()=>dirty());
  // Everything that prints or configures sits above the names, within reach.
  const tools=el('div',{className:'tools'},printer('renderRecord','سجل المدرس'),printer('renderRegister','سجل الوسيط'),printLink,printStatus,columnPanel.element);
  host.append(el('div',{className:'bar entry'},sectionSelect,subjectSelect,viewSelect,pick,save),months,tools,wrap);
  if(admin){// A new order shows at once; the chosen subject stays chosen.
    rules=settingsPanel(data,ctx,settingsFor,async()=>{const chosen=subjectSelect.value;fill(subjectSelect,subjectsOf(section()));subjectSelect.value=chosen;await load();});tools.append(cardsPanel(data,ctx,settingsFor,{school,principal,section,logo}),rules.element);}
  fill(subjectSelect,subjectsOf(section()));
  await load();
}

function layoutPanel(store,dirty){
  const status=el('p'),method=el('select'),list=el('div');status.setAttribute('role','status');method.setAttribute('aria-label','طريقة معدل الشهر');
  method.append(new Option('مجموع الأعمدة (من 100)','sum'),new Option('معدل الأعمدة (كل عمود من 100)','mean'));
  const add=(label='',max='')=>{if(list.children.length>=8)return;
    const name=el('input',{type:'text',maxLength:30,value:label,placeholder:'اسم العمود'}),top=el('input',{type:'number',min:1,max:100,value:max,placeholder:'الدرجة'});
    name.setAttribute('aria-label','اسم العمود');top.setAttribute('aria-label','درجة العمود');
    const row=el('div',{className:'bar'},name,top,el('button',{type:'button',textContent:'حذف العمود',onclick:()=>row.remove()}));list.append(row);};
  const apply=async(value,parts)=>{
    if(dirty()){status.textContent='احفظ الدرجات أولاً ثم غيّر الأعمدة.';return;}
    save.disabled=true;status.textContent='جارٍ الحفظ…';
    try{await store(value,parts);status.textContent=parts.length?'حُفظت أعمدة سجلك.':'عاد السجل إلى خانة معدل الشهر.';}
    catch(e){status.textContent='لم تُحفظ: '+(MESSAGE[e.message]||e.message);}
    finally{save.disabled=false;}
  };
  const save=el('button',{type:'button',textContent:'حفظ أعمدة السجل',onclick:()=>{
    const parts=[...list.children].map((row,i)=>{const [name,top]=row.querySelectorAll('input');return {id:'p'+(i+1),label:name.value.trim(),max:method.value==='mean'?100:Number(top.value)};});
    const problem=layoutProblem({method:method.value,parts});if(problem){status.textContent=problem;return;}
    apply(method.value,parts);}});
  method.onchange=()=>{for(const top of list.querySelectorAll('input[type=number]')){top.hidden=method.value==='mean';if(method.value==='mean')top.value=100;}};
  const element=el('details',{hidden:true},el('summary',{textContent:'تخصيص أعمدة سجل المدرس'}),
    el('p',{textContent:'حدد الأعمدة التي يتكون منها معدل الشهر في هذه المادة والشعبة.'}),
    el('div',{className:'bar'},el('label',{},'معدل الشهر = ',method)),list,
    el('div',{className:'bar'},el('button',{type:'button',textContent:'إضافة عمود',onclick:()=>{add();method.onchange();}}),save,
      el('button',{type:'button',textContent:'إلغاء التخصيص',onclick:()=>apply('sum',[])})),status);
  let shown='';
  return {element,show(visible,cfg){
    element.hidden=!visible;const key=JSON.stringify([visible,cfg.method,cfg.parts]);if(key===shown)return;shown=key;
    method.value=cfg.method||'sum';list.replaceChildren();for(const p of cfg.parts)add(p.label,p.max);if(!cfg.parts.length)add();method.onchange();
  }};
}

function cardsPanel(data,ctx,settingsFor,{school,principal,section,logo:ownLogo}){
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
      // The school's central logo; this device's own copy when there is none or it cannot be read.
      const central=(await data.identity?.().catch(()=>null))?.logo||'';
      const blob=await renderCards(cards,{settings:settingsFor(s.level),year:ctx.year.name,school:schoolInput.value.trim(),principal:principalInput.value.trim(),logo:central||ownLogo,progress:n=>{status.textContent='جارٍ رسم البطاقة '+n+' من '+cards.length;}});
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
    // One row per subject: its place on the result card, and whether it counts.
    const list=el('ol'),move=(row,step)=>{const other=step<0?row.previousElementSibling:row.nextElementSibling;if(other)step<0?other.before(row):other.after(row);};
    list.style.cssText='padding-inline-start:28px;max-width:560px';
    list.append(...orderSubjects(ctx.subjects.filter(s=>taught.has(s.id)),settings.subject_order).map(s=>{
      const row=el('li'),box=el('input',{type:'checkbox',checked:excluded.has(s.id),value:s.id}),name=el('span',{textContent:s.name});name.dataset.subject=s.id;name.style.cssText='flex:1;min-width:9em';
      const up=el('button',{type:'button',textContent:'▲',onclick:()=>move(row,-1)}),down=el('button',{type:'button',textContent:'▼',onclick:()=>move(row,1)});
      up.setAttribute('aria-label','تقديم '+s.name);down.setAttribute('aria-label','تأخير '+s.name);
      const line=el('div',{className:'bar'},name,up,down,el('label',{},box,' لا تدخل في النتيجة'));line.style.margin='3px 0';row.append(line);return row;}));
    const save=el('button',{type:'button',textContent:'حفظ إعدادات هذه المرحلة',onclick:async()=>{
      const next={third_round:third.checked,individual_min:Number(individual.value),general_average:Number(average.value),general_min:Number(minimum.value),retake_limit:limit.value===''?NaN:Number(limit.value),
        excluded_subjects:[...list.querySelectorAll('input:checked')].map(b=>b.value),
        subject_order:[...list.querySelectorAll('[data-subject]')].map(n=>n.dataset.subject)};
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
      el('p',{textContent:'ترتيب المواد في النتيجة. علّم المادة التي لا تدخل في النتيجة ولا في الإعفاء العام، ثم احفظ.'}),list,save);
  }
  stage.onchange=()=>show(stage.value);
  show(ctx.sections[0].level);
  return {show,element:el('details',{},el('summary',{textContent:'إعدادات الدرجات والإعفاء لكل مرحلة'}),el('div',{className:'bar'},el('label',{},'المرحلة ',stage)),body,status)};
}
