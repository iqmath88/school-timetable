import {rosterFor} from './membership.mjs';
import {draftKey,state,createStore,legacyDrafts} from './matrix-draft.mjs';
import {openLessonDialog,lessonName} from './lesson-dialog.mjs';
import {attends,named,studyTag} from '../students/study.mjs';
// Editable weekly/monthly register over the same daily records (period 0). Blank never means absent.
export const MARKS={present:['✓','#d8f3dc','حاضر'],absent:['غ','#ffd6d6','غائب'],excused:['م','#e9d8fd','مجاز'],late:['ت','#fff3bf','متأخر'],'':['—','#eef0f3','غير مسجل']};
const iso=d=>d.toISOString().slice(0,10),utc=s=>new Date(s+'T00:00:00Z');
export function schoolDates(mode,anchor,weekdays){
  let from=utc(anchor),to;
  if(mode==='month'){from.setUTCDate(1);to=new Date(Date.UTC(from.getUTCFullYear(),from.getUTCMonth()+1,0));}
  else if(mode==='day')to=new Date(from);
  else{from.setUTCDate(from.getUTCDate()-from.getUTCDay());to=new Date(from);to.setUTCDate(to.getUTCDate()+6);}
  const out=[];for(const d=new Date(from);d<=to;d.setUTCDate(d.getUTCDate()+1))if(weekdays.includes(d.getUTCDay()+1))out.push(iso(d));
  return out;
}
export const chunks=(list,size=500)=>Array.from({length:Math.ceil(list.length/size)},(_,i)=>list.slice(i*size,(i+1)*size));
// Keys are "student|date" for a whole day and "student|date|period" for one lesson.
export const dayKey=k=>k.split('|').slice(0,2).join('|');
export const isLesson=k=>k.split('|').length===3;
export function index(rows){const daily={},lessons={},records={};for(const r of rows){const k=r.student_id+'|'+r.attendance_date;
  if(!r.period){daily[k]=r.status;continue;}records[k+'|'+r.period]=r;if(r.status==='absent'||r.status==='excused')lessons[k]=(lessons[k]||0)+1;}return {daily,lessons,records};}
// Absent lessons of one day, counting what the draft changes.
export function lessonCount(records,cells,day){
  const keys=new Set([...Object.keys(records),...Object.keys(cells)].filter(k=>isLesson(k)&&dayKey(k)===day));
  return [...keys].filter(k=>['absent','excused'].includes(cells[k]?cells[k].mark:records[k]?.status)).length;
}
export function summary(cells){
  const count=new Map();for(const [k,c] of Object.entries(cells)){const label=(isLesson(k)?'حصة: ':'يوم: ')+MARKS[c.mark][2];count.set(label,(count.get(label)||0)+1);}
  return [...count].map(([label,n])=>label+' = '+n).join('\n');
}

// The app theme paints buttons with !important, so register colours have to be !important too.
export const paint=(node,css)=>{node.style.cssText=css.split(';').filter(Boolean).map(d=>d+' !important').join(';');};
// Toggle buttons must show which one is active; names and dates are labels, not call-to-action buttons.
export const toggle=(b,on)=>{b.setAttribute('aria-pressed',on);paint(b,'min-height:40px;margin:0;padding:6px 14px;border:2px solid #142b70;background:'+(on?'#142b70':'#fff')+';color:'+(on?'#fff':'#142b70'));};
const PLAIN='background:transparent;color:#142b54;border:0;box-shadow:none;transform:none;margin:0;padding:2px 6px;min-height:40px;';

export function mountMatrix(host,api,now=new Date()){
  const today=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};
  const btn=(text,fn)=>el('button',{type:'button',textContent:text,onclick:fn});
  let students=[],shown=[],dates=[],server={daily:{},lessons:{},records:{}},store=createStore(localStorage,'nippur-draft-unbound'),history=[],picked=new Set(),last=null,brush='absent',off=new Map(),view=0,saving=false,old=null,workdays=[],since='',first=null,owner=null;
  const section=el('select'),mode=el('select'),anchor=el('input',{type:'date',value:today,max:today}),search=el('input',{type:'search',placeholder:'بحث بالاسم أو المعرف'}),only=el('input',{type:'checkbox'});
  section.setAttribute('aria-label','شعبة الدفتر');mode.setAttribute('aria-label','نوع الدفتر');anchor.setAttribute('aria-label','تاريخ الدفتر');
  mode.append(new Option('يومي','day'),new Option('أسبوعي','week'),new Option('شهري','month'));
  const status=el('p');status.setAttribute('role','status');
  const wrap=el('div');wrap.style.cssText='overflow:auto;max-height:65vh;border:1px solid #b8c8df';
  const say=t=>{status.textContent=t;};
  const saved=k=>isLesson(k)?server.records[k]?.status||'':server.daily[k]||'';
  const members=()=>new Set(students.flatMap(s=>[...s.member].map(d=>s.id+'|'+d)));
  // A holiday cell is closed unless a record was saved there before the holiday was entered.
  const closed=k=>off.has(k.split('|')[1])&&!saved(k);
  const roster=()=>new Set([...members()].filter(k=>!closed(k)));
  // Only the cells on screen are edited or saved; the rest of the section's draft stays stored.
  const visible=()=>{const on=members();return Object.fromEntries(Object.entries(store.all()).filter(([k])=>on.has(dayKey(k))&&!closed(k)));};
  const value=(k,cells)=>cells[k]?cells[k].mark:saved(k);
  const conflicts=cells=>Object.keys(cells).filter(k=>state(cells[k],saved(k))==='conflict');
  const write=changes=>{if(!store.set(changes))say('تعذر حفظ المسودة على هذا الجهاز؛ لا تغلق الصفحة قبل الحفظ');};
  const change=changes=>{const cells=store.all();history.push(Object.fromEntries(Object.keys(changes).map(k=>[k,cells[k]||null])));write(changes);render();};
  const apply=(keys,mark)=>{if(!mark)return;const cells=store.all(),changes={},on=roster();
    for(const k of keys.filter(k=>on.has(k))){const cell=cells[k];if(k.split('|')[1]>today||(cell&&state(cell,saved(k))==='conflict'))continue;
      if(mark===saved(k)){if(cell)changes[k]=null;}else changes[k]={mark,base:saved(k)};}
    change(changes);};
  // Keeping my value is an explicit decision made against what the server holds now.
  const resolve=(keys,mine)=>{const cells=store.all();change(Object.fromEntries(keys.map(k=>[k,mine?{mark:cells[k].mark,base:saved(k)}:null])));say(mine?'بقيت تعديلاتك؛ اضغط حفظ لاعتمادها':'أخذت القيم المحفوظة');};
  function step(n){const d=utc(anchor.value);if(mode.value==='day')d.setUTCDate(d.getUTCDate()+n);else if(mode.value==='month'){d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);}else d.setUTCDate(d.getUTCDate()+7*n);anchor.value=iso(d)>today?today:iso(d);load();}
  async function load(){
    if(!section.value)return;const run=++view,sectionId=section.value,kind=mode.value,date=anchor.value;
    say('جارٍ التحميل');picked.clear();history=[];students=[];dates=[];old=null;render();
    try{const me=await api.identity();
      const settings=(await api.cloudWorkingDays()).filter(d=>d.is_working_day),days=settings.map(d=>d.day_of_week);
      const historyStart=await api.timetableSince();
      const range=schoolDates(kind,date,days);
      // Membership is per day, so a moved student keeps the records made while in this section.
      const list=rosterFor(await api.managedStudents(),await api.sectionChanges(),sectionId,range).sort((a,b)=>a.name.localeCompare(b.name,'ar'))
        // External and dropped students are listed, with no cells to mark.
        .map(s=>attends(s)?s:{...s,member:new Set()});
      const rows=index(range.length?await api.attendanceRange(range[0],range.at(-1)):[]);
      const free=new Map((await api.holidays()).map(h=>[h.day,h.name]));
      // A slower, older request must not replace the view chosen after it.
      if(run!==view)return;
      dates=range;students=list;server=rows;off=free;workdays=settings;since=historyStart;owner={me,sectionId};first=null;store=createStore(localStorage,draftKey(me,sectionId));
      const found=legacyDrafts(localStorage,sectionId);old=found.count?found:null;
      const cells=visible(),done=Object.keys(cells).filter(k=>state(cells[k],saved(k))==='saved');
      if(done.length)write(Object.fromEntries(done.map(k=>[k,null])));
      render();say(Object.keys(visible()).length?'استعيدت مسودة غير محفوظة':'تم التحميل');
    }catch(e){if(run===view)say('تعذر التحميل، ومسودتك باقية على الجهاز: '+e.message);}
  }
  const dayName=d=>new Intl.DateTimeFormat('ar-IQ-u-nu-latn',{weekday:'short',day:'numeric',month:'numeric',timeZone:'UTC'}).format(utc(d));
  function renderNotices(cells){
    const bad=conflicts(cells),nodes=[];
    if(bad.length){const names=new Map(students.map(s=>[s.id,s.name]));
      nodes.push(el('strong',{textContent:'تعارض في '+bad.length+' خلايا: تغير المحفوظ بعد تعديلك، ولن يُحفظ شيء قبل أن تختار.'}),
        el('div',{},btn('أبقِ كل تعديلاتي',()=>resolve(bad,true)),btn('خذ كل المحفوظ',()=>resolve(bad,false))),
        ...bad.slice(0,30).map(k=>{const [id,d]=k.split('|');return el('div',{},names.get(id)+' — '+dayName(d)+(isLesson(k)?' — '+lessonName(Number(k.split('|')[2]),cells[k].est):'')+': المحفوظ الآن «'+MARKS[saved(k)][2]+'»، وتعديلك «'+MARKS[cells[k].mark][2]+'» ',btn('أبقِ تعديلي',()=>resolve([k],true)),btn('خذ المحفوظ',()=>resolve([k],false)));}));}
    const rest=dates.length?Object.keys(store.all()).filter(k=>!(k in cells)):[],holiday=rest.filter(k=>dates.includes(k.split('|')[1])&&closed(k)),stranded=rest.filter(k=>dates.includes(k.split('|')[1])&&!closed(k));
    if(holiday.length)nodes.push(el('p',{textContent:'توجد '+holiday.length+' تعديلات غير محفوظة في أيام عطلة، ولن تُحفظ.'}),btn('حذف تعديلات العطلة',()=>change(Object.fromEntries(holiday.map(k=>[k,null])))));
    if(stranded.length)nodes.push(el('p',{textContent:'توجد '+stranded.length+' تعديلات غير محفوظة لطلبة ليسوا في هذه الشعبة بتلك الأيام، ولن تُحفظ.'}),btn('حذفها',()=>change(Object.fromEntries(stranded.map(k=>[k,null])))));
    const onHoliday=Object.keys(server.daily).concat(Object.keys(server.records)).filter(k=>off.has(k.split('|')[1])&&['absent','excused'].includes(saved(k))&&members().has(dayKey(k)));
    if(onHoliday.length)nodes.push(el('p',{textContent:'للمراجعة: '+onHoliday.length+' غياباً محفوظاً في أيام أصبحت عطلة. لم يُحذف منها شيء.'}));
    const hidden=rest.filter(k=>!stranded.includes(k)&&!holiday.includes(k)).map(k=>k.split('|')[1]).sort();
    if(hidden.length)nodes.push(el('p',{textContent:'لديك '+hidden.length+' تعديلات غير محفوظة خارج ما تراه، أولها بتاريخ '+hidden[0]+'.'}));
    if(old){const found=old;nodes.push(el('p',{textContent:'توجد مسودة من الإصدار السابق ('+found.count+' خلايا) لا يُعرف صاحبها.'}),
      el('div',{},btn('استعادتها للمراجعة',()=>{const have=store.all();old=null;change(Object.fromEntries(Object.entries(found.cells).filter(([k])=>!have[k])));found.remove();}),
        btn('حذفها',()=>{found.remove();old=null;render();})));}
    notices.replaceChildren(...nodes);notices.hidden=!nodes.length;
  }
  function render(){
    const q=search.value.trim(),cells=visible();shown=students.filter(s=>(!q||s.name.includes(q)||String(s.student_code||'').includes(q))&&(!only.checked||[...s.member].some(d=>['absent','excused'].includes(value(s.id+'|'+d,cells)))));
    const top=wrap.scrollTop,left=wrap.scrollLeft,table=el('table');table.style.cssText='border-collapse:separate;border-spacing:1px;width:auto';
    const head=table.createTHead().insertRow(),sticky='position:sticky;background:#fff;';
    const name=el('th',{textContent:'اسم الطالب'});name.style.cssText=sticky+'top:0;right:0;z-index:3';head.append(name);
    for(const d of dates){const th=el('th',{},btn(dayName(d)+(off.has(d)?' عطلة':''),()=>{selectMany(shown.filter(s=>s.member.has(d)).map(s=>s.id+'|'+d));}));paint(th.firstChild,PLAIN+'font-size:13px');th.style.cssText=sticky+'top:0;z-index:2';head.append(th);}
    for(const t of ['غياب','إجازة','غ د']){const th=el('th',{textContent:t});th.style.cssText=sticky+'top:0';head.append(th);}
    const body=table.createTBody();
    shown.forEach((s,r)=>{const row=body.insertRow(),th=el('th',{},btn(named(s.name,s)+(s.partial&&attends(s)?' (منقول)':''),()=>{selectMany([...s.member].map(d=>s.id+'|'+d));}));paint(th.firstChild,PLAIN+'text-align:right;white-space:nowrap;max-width:190px;overflow:hidden;text-overflow:ellipsis');th.firstChild.title=s.name;th.style.cssText=sticky+'right:0;z-index:1;text-align:right';row.append(th);
      let a=0,x=0,l=0;
      if(!attends(s)){const out=row.insertCell();out.colSpan=dates.length+3;out.textContent=studyTag(s)+' — غير مطالب بالحضور';out.style.textAlign='center';return;}
      dates.forEach((d,c)=>{if(!s.member.has(d)){const out=row.insertCell();out.textContent='·';out.title='لم يكن في هذه الشعبة';out.style.textAlign='center';return;}
        const k=s.id+'|'+d,m=value(k,cells),n=lessonCount(server.records,cells,k),partial=n&&(!m||m==='present'),pending=Object.keys(cells).filter(c=>dayKey(c)===k);a+=m==='absent';x+=m==='excused';l+=n;
        const cell=btn(partial?'غ د ('+n+')':!m&&off.has(d)?'ع':MARKS[m][0]+(n?' +'+n:''),e=>{if(brush==='lesson'){lessonsOf(s,d);return;}if(multi.checked){pickCell(k,r,c);return;}if(e.shiftKey&&last){const [r0,c0]=last;picked=new Set();for(let i=Math.min(r,r0);i<=Math.max(r,r0);i++)for(let j=Math.min(c,c0);j<=Math.max(c,c0);j++)picked.add(shown[i].id+'|'+dates[j]);render();}else if(n||pending.some(isLesson)){lessonsOf(s,d);return;}else{last=[r,c];picked.clear();if(store.all()[k]?.mark===brush)change({[k]:null});else apply([k],brush);}focus(r,c);});
        cell.disabled=d>today||(closed(k)&&!server.lessons[k]);if(off.has(d))cell.title='عطلة: '+off.get(d);cell.dataset.cell=r+','+c;cell.setAttribute('aria-label',s.name+' '+d+' '+(partial?'غياب حصص':MARKS[m][2]));
        paint(cell,'box-shadow:none;transform:none;min-width:44px;min-height:44px;padding:4px;margin:0;color:#142b54;background:'+(partial?'#ffe0b2':MARKS[m][1])+(picked.has(k)?';outline:3px solid #142b70':'')+(pending.length?(pending.some(c=>state(cells[c],saved(c))==='conflict')?';border:3px solid #c1121f':';border:2px dashed #142b70'):''));
        cell.onkeydown=e=>{const move={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,1],ArrowRight:[0,-1]}[e.key],mark={'غ':'absent','م':'excused','ح':'present'}[e.key];
          if(move){e.preventDefault();focus(r+move[0],c+move[1]);}else if(mark){last=[r,c];apply([k],mark);focus(r,c);}else if(e.key==='د'){e.preventDefault();lessonsOf(s,d);}};
        row.insertCell().append(cell);});
      for(const n of [a,x,l])row.insertCell().textContent=n;});
    const foot=table.createTFoot().insertRow();foot.append(el('th',{textContent:'غياب اليوم'}));
    for(const d of dates)foot.insertCell().textContent=shown.filter(s=>s.member.has(d)&&value(s.id+'|'+d,cells)==='absent').length;
    wrap.replaceChildren(table);wrap.scrollTop=top;wrap.scrollLeft=left;
    const keys=Object.keys(cells);save.textContent='حفظ التعديلات ('+keys.length+')';save.disabled=saving||!keys.length;confirmBox.checked=false;confirmLabel.hidden=!keys.some(k=>saved(k));clear.textContent='إلغاء التحديد ('+picked.size+')';clear.hidden=!picked.size;renderNotices(cells);
  }
  const focus=(r,c)=>wrap.querySelector('[data-cell="'+r+','+c+'"]')?.focus({preventScroll:false});
  const confirmBox=el('input',{type:'checkbox'}),confirmLabel=el('label',{hidden:true},confirmBox,' أؤكد استبدال السجلات المحفوظة');
  const notices=el('div',{hidden:true});notices.dataset.notices='';notices.style.cssText='border:2px solid #c1121f;border-radius:10px;padding:8px;margin:6px 0;max-height:30vh;overflow:auto';
  addEventListener('nippur-holidays-changed',()=>{if(host.isConnected)load();});
  const selectMany=keys=>{picked=new Set(multi.checked?[...picked,...keys]:keys);render();};
  // Touch selection without a keyboard: tap toggles a cell; in range mode two taps mark a rectangle.
  function pickCell(k,r,c){
    if(ranged.checked){
      if(!first){first=[r,c];picked.add(k);}
      else{const [r0,c0]=first;first=null;for(let i=Math.min(r,r0);i<=Math.max(r,r0);i++)for(let j=Math.min(c,c0);j<=Math.max(c,c0);j++)if(shown[i].member.has(dates[j]))picked.add(shown[i].id+'|'+dates[j]);}
    }else if(picked.has(k))picked.delete(k);else picked.add(k);
    render();
  }
  async function lessonsOf(student,date){
    const run=view,day=student.id+'|'+date;
    if(date>today){say('لا يمكن التسجيل في المستقبل');return;}
    try{
      const weekday=utc(date).getUTCDay()+1,count=workdays.find(w=>w.day_of_week===weekday)?.periods_count||7,documented=date>=since;
      const slots=documented?await api.lessonsForDate(owner.sectionId,date):[];
      if(run!==view)return;
      const lessons=slots.length?slots.map(x=>({period:Number(x.period_number),subject:x.teacher_assignments?.subjects?.name,teacher:x.teacher_assignments?.teachers?.full_name}))
        :Array.from({length:count},(_,i)=>({period:i+1}));
      const cells=visible(),records=new Map();
      for(const k of new Set([...Object.keys(server.records),...Object.keys(cells)])){
        if(!isLesson(k)||dayKey(k)!==day)continue;const record=server.records[k],period=Number(k.split('|')[2]);
        records.set(period,{saved:Boolean(record),value:cells[k]?cells[k].mark:record.status,estimated:cells[k]?cells[k].est:record.period_estimated});
        if(record?.subject_snapshot){const at=lessons.findIndex(l=>l.period===period),kept={period,subject:record.subject_snapshot,teacher:record.teacher_snapshot};if(at>=0)lessons[at]=kept;else lessons.push(kept);}
      }
      if(off.has(date)&&!records.size){say('هذا اليوم عطلة: '+off.get(date));return;}
      const unsaved=Object.keys(cells).filter(k=>dayKey(k)===day),mark=value(day,cells);
      openLessonDialog(host,{title:student.name+' — '+dayName(date),lessons,records,documented,
        dayText:'اليوم كاملاً: '+MARKS[mark][2]+(cells[day]?' (غير محفوظ)':''),
        onDay:date<=today&&!closed(day)&&mark!=='absent'?()=>{if(run===view)apply([day],'absent');}:null,
        onDiscard:unsaved.length?()=>{if(run===view)change(Object.fromEntries(unsaved.map(k=>[k,null])));}:null,
        onApply:(changes,note)=>{
        if(run!==view||!changes.length)return;
        change(Object.fromEntries(changes.map(c=>{const k=day+'|'+c.period,base=saved(k);return [k,c.status&&c.status!==base?{mark:c.status,base,est:c.estimated,note}:null];})));
        say(['absent','excused'].includes(value(day,visible()))?'تنبيه: اليوم مسجل غياباً كاملاً، فلا تُحتسب حصصه مرة ثانية':'أضيفت الحصص إلى المسودة');
      }});
    }catch(e){say('تعذر قراءة حصص اليوم: '+e.message);}
  }
  const save=btn('حفظ التعديلات (0)',async()=>{
    const cells=visible(),keys=Object.keys(cells),run=view,target=store,from=dates[0],to=dates.at(-1);
    if(saving||!keys.length)return;
    if(conflicts(cells).length){say('اختر لكل خلية متعارضة قبل الحفظ');return;}
    const changed=keys.filter(k=>saved(k));
    if(changed.length&&!confirmBox.checked){say('ستستبدل '+changed.length+' سجلات محفوظة. فعّل خانة التأكيد ثم احفظ.');return;}
    if(!confirm('اعتماد '+keys.length+' تعديلاً:\n'+summary(cells)))return;
    saving=true;save.disabled=true;
    try{const fresh=index(await api.attendanceRange(from,to));
      if(run!==view)return;
      server=fresh;
      if(keys.some(k=>state(cells[k],saved(k))==='conflict')){render();say('عدّل جهاز آخر بعض الخلايا. لم يُحفظ شيء؛ راجع التعارض أعلاه.');return;}
      const clean=keys.filter(k=>state(cells[k],saved(k))==='clean');say('جارٍ حفظ '+clean.length+' سجلاً…');
      // One transaction on the server: everything is written, or nothing is and the draft stays.
      const rows=clean.map(k=>{const [student_id,attendance_date,period]=k.split('|'),c=cells[k];
        return {student_id,attendance_date,period:Number(period||0),status:c.mark,expected:saved(k),...(c.note?{note:c.note}:{}),...(period?{period_estimated:Boolean(c.est)}:{})};});
      const result=rows.length?await api.saveRegister(rows):{saved:0,unchanged:0,conflicts:[]};
      if(result.conflicts.length){server=index(await api.attendanceRange(from,to));if(run===view)render();say('تعارض في '+result.conflicts.length+' سجلاً على الخادم. لم يُحفظ شيء.');return;}
      const now=target.all(),after={};
      // A cell edited again while the save was in flight stays in the draft.
      for(const k of keys)after[k]=now[k]&&now[k].mark!==cells[k].mark?{...now[k],base:cells[k].mark}:null;
      target.set(after);server=index(await api.attendanceRange(from,to));history=[];if(run===view)render();
      say('تم حفظ '+result.saved+' سجلاً'+(result.unchanged?'، و'+result.unchanged+' محفوظة سابقاً':''));
    }catch(e){if(run===view)render();say('تعذر الحفظ ولم يُكتب شيء، وبقيت المسودة: '+e.message);}
    finally{saving=false;save.disabled=!Object.keys(visible()).length;}
  });
  const multi=el('input',{type:'checkbox'}),ranged=el('input',{type:'checkbox'});
  const clear=btn('إلغاء التحديد (0)',()=>{picked.clear();first=null;render();});clear.hidden=true;
  multi.onchange=()=>{if(!multi.checked){ranged.checked=false;picked.clear();}first=null;render();};
  ranged.onchange=()=>{if(ranged.checked)multi.checked=true;first=null;};
  function exportDraft(){
    if(!owner)return;const data={nippurDraft:1,key:draftKey(owner.me,owner.sectionId),cells:store.all()};
    const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'})),link=el('a',{href:url,download:'nippur-attendance-draft.json'});link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const importer=el('input',{type:'file',accept:'.json,application/json'});importer.setAttribute('aria-label','استيراد مسودة');
  importer.onchange=async()=>{
    try{const data=JSON.parse(await importer.files[0].text());
      if(data?.nippurDraft!==1||data.key!==draftKey(owner.me,owner.sectionId))throw Error('هذه المسودة لشعبة أو حساب أو عام آخر');
      const have=store.all(),good=Object.entries(data.cells||{}).filter(([k,c])=>/^[^|]+\|\d{4}-\d{2}-\d{2}(\|\d{1,2})?$/.test(k)&&MARKS[c?.mark]&&c.mark&&typeof c.base==='string'&&!have[k]);
      change(Object.fromEntries(good));say('استوردت '+good.length+' تعديلاً إلى المسودة');
    }catch(e){say('تعذر الاستيراد: '+e.message);}finally{importer.value='';}
  };
  const palette=el('div');for(const m of ['absent','excused','late','present']){const b=btn(MARKS[m][0]+' '+MARKS[m][2],()=>{brush=m;for(const o of palette.children)toggle(o,o===b);if(picked.size){const k=[...picked];picked.clear();apply(k,m);}});toggle(b,m===brush);palette.append(b);}
  const lessonBrush=btn('غ د غياب حصة',()=>{brush='lesson';picked.clear();for(const o of palette.children)toggle(o,o===lessonBrush);say('انقر خلية الطالب واليوم لاختيار الحصص');render();});toggle(lessonBrush,false);palette.append(lessonBrush);
  const tools=el('div',{},btn('غير المسجلين حاضر',()=>apply((picked.size?[...picked]:shown.flatMap(s=>[...s.member].map(d=>s.id+'|'+d))).filter(k=>!value(k,visible())&&!lessonCount(server.records,visible(),k)),'present')),
    btn('تراجع',()=>{if(history.length){write(history.pop());render();}}),el('label',{},multi,' تحديد متعدد'),el('label',{},ranged,' تحديد نطاق'),clear);
  mode.hidden=true;const nav=el('div',{},section,mode,btn('السابق',()=>step(-1)),anchor,btn('التالي',()=>step(1)));
  const bar=el('div',{},palette,tools,save,confirmLabel,status);
  bar.style.cssText='position:sticky;top:0;z-index:5;background:#f4f7fd;padding:8px;border:1px solid #b8c8df;border-radius:10px;display:flex;flex-wrap:wrap;gap:10px;align-items:center';status.style.cssText='margin:0';
  for(const g of [palette,tools,nav])g.style.cssText='display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0';
  const more=el('details',{},el('summary',{textContent:'المزيد'}),btn('مسح غير المحفوظ',()=>change(Object.fromEntries(Object.keys(visible()).map(k=>[k,null])))),el('label',{},only,' الغائبون والمجازون فقط'),el('div',{},btn('تصدير المسودة',exportDraft),el('label',{},' استيراد مسودة: ',importer)));
  host.append(nav,bar,notices,search,more,wrap);
  host.setMode=m=>{mode.value=m;load();};
  search.oninput=only.onchange=()=>{picked.clear();render();};mode.onchange=anchor.onchange=section.onchange=load;
  addEventListener('beforeunload',e=>{if(host.isConnected&&Object.keys(visible()).length){e.preventDefault();e.returnValue='';}});
  api.listSections().then(list=>{for(const s of list)section.append(new Option(s.label,s.id));if(host.dataset.mode){mode.value=host.dataset.mode;load();}}).catch(e=>say(e.message));
}
