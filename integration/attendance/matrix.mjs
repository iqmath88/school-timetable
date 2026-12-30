import {rosterFor} from './membership.mjs';
import {draftKey,state,createStore,legacyDrafts} from './matrix-draft.mjs';
// Editable weekly/monthly register over the same daily records (period 0). Blank never means absent.
export const MARKS={present:['✓','#d8f3dc','حاضر'],absent:['غ','#ffd6d6','غائب'],excused:['م','#e9d8fd','مجاز'],late:['ت','#d8f3dc','متأخر'],'':['—','#eef0f3','غير مسجل']};
const iso=d=>d.toISOString().slice(0,10),utc=s=>new Date(s+'T00:00:00Z');
export function schoolDates(mode,anchor,weekdays){
  let from=utc(anchor),to;
  if(mode==='month'){from.setUTCDate(1);to=new Date(Date.UTC(from.getUTCFullYear(),from.getUTCMonth()+1,0));}
  else{from.setUTCDate(from.getUTCDate()-from.getUTCDay());to=new Date(from);to.setUTCDate(to.getUTCDate()+6);}
  const out=[];for(const d=new Date(from);d<=to;d.setUTCDate(d.getUTCDate()+1))if(weekdays.includes(d.getUTCDay()+1))out.push(iso(d));
  return out;
}
export const chunks=(list,size=500)=>Array.from({length:Math.ceil(list.length/size)},(_,i)=>list.slice(i*size,(i+1)*size));
export function index(rows){const daily={},lessons={};for(const r of rows){const k=r.student_id+'|'+r.attendance_date;
  if(!r.period)daily[k]=r.status;else if(r.status==='absent'||r.status==='excused')lessons[k]=(lessons[k]||0)+1;}return {daily,lessons};}

// The app theme paints buttons with !important, so register colours have to be !important too.
export const paint=(node,css)=>{node.style.cssText=css.split(';').filter(Boolean).map(d=>d+' !important').join(';');};
// Toggle buttons must show which one is active; names and dates are labels, not call-to-action buttons.
export const toggle=(b,on)=>{b.setAttribute('aria-pressed',on);paint(b,'min-height:40px;margin:0;padding:6px 14px;border:2px solid #142b70;background:'+(on?'#142b70':'#fff')+';color:'+(on?'#fff':'#142b70'));};
const PLAIN='background:transparent;color:#142b54;border:0;box-shadow:none;transform:none;margin:0;padding:2px 6px;min-height:40px;';

export function mountMatrix(host,api,now=new Date()){
  const today=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};
  const btn=(text,fn)=>el('button',{type:'button',textContent:text,onclick:fn});
  let students=[],shown=[],dates=[],server={daily:{},lessons:{}},store=createStore(localStorage,'nippur-draft-unbound'),history=[],picked=new Set(),last=null,brush='absent',off=new Map(),view=0,saving=false,old=null;
  const section=el('select'),mode=el('select'),anchor=el('input',{type:'date',value:today,max:today}),search=el('input',{type:'search',placeholder:'بحث بالاسم أو المعرف'}),only=el('input',{type:'checkbox'});
  section.setAttribute('aria-label','شعبة الدفتر');mode.setAttribute('aria-label','نوع الدفتر');anchor.setAttribute('aria-label','تاريخ الدفتر');
  mode.append(new Option('أسبوعي','week'),new Option('شهري','month'));
  const status=el('p');status.setAttribute('role','status');
  const wrap=el('div');wrap.style.cssText='overflow:auto;max-height:65vh;border:1px solid #b8c8df';
  const say=t=>{status.textContent=t;};
  const saved=k=>server.daily[k]||'';
  // A holiday cell is closed unless a record was saved there before the holiday was entered.
  const closed=k=>off.has(k.split('|')[1])&&!saved(k);
  const roster=()=>new Set(students.flatMap(s=>[...s.member].map(d=>s.id+'|'+d)).filter(k=>!closed(k)));
  // Only the cells on screen are edited or saved; the rest of the section's draft stays stored.
  const visible=()=>{const on=roster();return Object.fromEntries(Object.entries(store.all()).filter(([k])=>on.has(k)));};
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
  function step(n){const d=utc(anchor.value);if(mode.value==='month'){d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);}else d.setUTCDate(d.getUTCDate()+7*n);anchor.value=iso(d)>today?today:iso(d);load();}
  async function load(){
    if(!section.value)return;const run=++view,sectionId=section.value,kind=mode.value,date=anchor.value;
    say('جارٍ التحميل');picked.clear();history=[];students=[];dates=[];old=null;render();
    try{const me=await api.identity();
      const days=(await api.cloudWorkingDays()).filter(d=>d.is_working_day).map(d=>d.day_of_week);
      const range=schoolDates(kind,date,days);
      // Membership is per day, so a moved student keeps the records made while in this section.
      const list=rosterFor(await api.managedStudents(),await api.sectionChanges(),sectionId,range).sort((a,b)=>a.name.localeCompare(b.name,'ar'));
      const rows=index(range.length?await api.attendanceRange(range[0],range.at(-1)):[]);
      const free=new Map((await api.holidays()).map(h=>[h.day,h.name]));
      // A slower, older request must not replace the view chosen after it.
      if(run!==view)return;
      dates=range;students=list;server=rows;off=free;store=createStore(localStorage,draftKey(me,sectionId));
      const found=legacyDrafts(localStorage,sectionId);old=found.count?found:null;
      const cells=visible(),done=Object.keys(cells).filter(k=>state(cells[k],saved(k))==='saved');
      if(done.length)write(Object.fromEntries(done.map(k=>[k,null])));
      render();say(Object.keys(visible()).length?'استعيدت مسودة غير محفوظة':'تم التحميل');
    }catch(e){if(run===view)say('تعذر التحميل، ومسودتك باقية على الجهاز: '+e.message);}
  }
  const dayName=d=>new Intl.DateTimeFormat('ar-IQ',{weekday:'short',day:'numeric',month:'numeric',timeZone:'UTC'}).format(utc(d));
  function renderNotices(cells){
    const bad=conflicts(cells),nodes=[];
    if(bad.length){const names=new Map(students.map(s=>[s.id,s.name]));
      nodes.push(el('strong',{textContent:'تعارض في '+bad.length+' خلايا: تغير المحفوظ بعد تعديلك، ولن يُحفظ شيء قبل أن تختار.'}),
        el('div',{},btn('أبقِ كل تعديلاتي',()=>resolve(bad,true)),btn('خذ كل المحفوظ',()=>resolve(bad,false))),
        ...bad.slice(0,30).map(k=>{const [id,d]=k.split('|');return el('div',{},names.get(id)+' — '+dayName(d)+': المحفوظ الآن «'+MARKS[saved(k)][2]+'»، وتعديلك «'+MARKS[cells[k].mark][2]+'» ',btn('أبقِ تعديلي',()=>resolve([k],true)),btn('خذ المحفوظ',()=>resolve([k],false)));}));}
    const rest=dates.length?Object.keys(store.all()).filter(k=>!(k in cells)):[],holiday=rest.filter(k=>dates.includes(k.split('|')[1])&&closed(k)),stranded=rest.filter(k=>dates.includes(k.split('|')[1])&&!closed(k));
    if(holiday.length)nodes.push(el('p',{textContent:'توجد '+holiday.length+' تعديلات غير محفوظة في أيام عطلة، ولن تُحفظ.'}),btn('حذف تعديلات العطلة',()=>change(Object.fromEntries(holiday.map(k=>[k,null])))));
    if(stranded.length)nodes.push(el('p',{textContent:'توجد '+stranded.length+' تعديلات غير محفوظة لطلبة ليسوا في هذه الشعبة بتلك الأيام، ولن تُحفظ.'}),btn('حذفها',()=>change(Object.fromEntries(stranded.map(k=>[k,null])))));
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
    for(const d of dates){const th=el('th',{},btn(dayName(d)+(off.has(d)?' عطلة':''),()=>{picked=new Set(shown.filter(s=>s.member.has(d)).map(s=>s.id+'|'+d));render();}));paint(th.firstChild,PLAIN+'font-size:13px');th.style.cssText=sticky+'top:0;z-index:2';head.append(th);}
    for(const t of ['غياب','إجازة','غ د']){const th=el('th',{textContent:t});th.style.cssText=sticky+'top:0';head.append(th);}
    const body=table.createTBody();
    shown.forEach((s,r)=>{const row=body.insertRow(),th=el('th',{},btn(s.name+(s.partial?' (منقول)':''),()=>{picked=new Set([...s.member].map(d=>s.id+'|'+d));render();}));paint(th.firstChild,PLAIN+'text-align:right;white-space:nowrap;max-width:190px;overflow:hidden;text-overflow:ellipsis');th.firstChild.title=s.name;th.style.cssText=sticky+'right:0;z-index:1;text-align:right';row.append(th);
      let a=0,x=0,l=0;dates.forEach((d,c)=>{if(!s.member.has(d)){const out=row.insertCell();out.textContent='·';out.title='لم يكن في هذه الشعبة';out.style.textAlign='center';return;}
        const k=s.id+'|'+d,m=value(k,cells),n=server.lessons[k]||0;a+=m==='absent';x+=m==='excused';l+=n;
        const cell=btn(!m&&n?'غ د '+n:!m&&!n&&off.has(d)?'ع':MARKS[m][0]+(n?' +'+n:''),e=>{if(e.shiftKey&&last){const [r0,c0]=last;picked=new Set();for(let i=Math.min(r,r0);i<=Math.max(r,r0);i++)for(let j=Math.min(c,c0);j<=Math.max(c,c0);j++)picked.add(shown[i].id+'|'+dates[j]);render();}else{last=[r,c];picked.clear();apply([k],brush);}focus(r,c);});
        cell.disabled=d>today||closed(k);if(off.has(d))cell.title='عطلة: '+off.get(d);cell.dataset.cell=r+','+c;cell.setAttribute('aria-label',s.name+' '+d+' '+MARKS[m][2]);
        paint(cell,'box-shadow:none;transform:none;min-width:44px;min-height:44px;padding:4px;margin:0;color:#142b54;background:'+(!m&&n?'#ffe0b2':MARKS[m][1])+(picked.has(k)?';outline:3px solid #142b70':'')+(cells[k]?(state(cells[k],saved(k))==='conflict'?';border:3px solid #c1121f':';border:2px dashed #142b70'):''));
        cell.onkeydown=e=>{const move={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,1],ArrowRight:[0,-1]}[e.key],mark={'غ':'absent','م':'excused','ح':'present'}[e.key];
          if(move){e.preventDefault();focus(r+move[0],c+move[1]);}else if(mark){last=[r,c];apply([k],mark);focus(r,c);}};
        row.insertCell().append(cell);});
      for(const n of [a,x,l])row.insertCell().textContent=n;});
    const foot=table.createTFoot().insertRow();foot.append(el('th',{textContent:'غياب اليوم'}));
    for(const d of dates)foot.insertCell().textContent=shown.filter(s=>s.member.has(d)&&value(s.id+'|'+d,cells)==='absent').length;
    wrap.replaceChildren(table);wrap.scrollTop=top;wrap.scrollLeft=left;
    const keys=Object.keys(cells);save.textContent='حفظ التعديلات ('+keys.length+')';save.disabled=saving||!keys.length;confirmBox.checked=false;confirmLabel.hidden=!keys.some(k=>saved(k));renderNotices(cells);
  }
  const focus=(r,c)=>wrap.querySelector('[data-cell="'+r+','+c+'"]')?.focus({preventScroll:false});
  const confirmBox=el('input',{type:'checkbox'}),confirmLabel=el('label',{hidden:true},confirmBox,' أؤكد استبدال السجلات المحفوظة');
  const notices=el('div',{hidden:true});notices.dataset.notices='';notices.style.cssText='border:2px solid #c1121f;border-radius:10px;padding:8px;margin:6px 0;max-height:30vh;overflow:auto';
  addEventListener('nippur-holidays-changed',()=>{if(host.isConnected)load();});
  const save=btn('حفظ التعديلات (0)',async()=>{
    const cells=visible(),keys=Object.keys(cells),run=view,target=store,from=dates[0],to=dates.at(-1);
    if(saving||!keys.length)return;
    if(conflicts(cells).length){say('اختر لكل خلية متعارضة قبل الحفظ');return;}
    const changed=keys.filter(k=>saved(k));
    if(changed.length&&!confirmBox.checked){say('ستستبدل '+changed.length+' سجلات محفوظة. فعّل خانة التأكيد ثم احفظ.');return;}
    saving=true;save.disabled=true;let done=0;
    try{const fresh=index(await api.attendanceRange(from,to));
      if(run!==view)return;
      server=fresh;
      if(keys.some(k=>state(cells[k],saved(k))==='conflict')){render();say('عدّل جهاز آخر بعض الخلايا. لم يُحفظ شيء؛ راجع التعارض أعلاه.');return;}
      for(const part of chunks(keys.filter(k=>state(cells[k],saved(k))==='clean'))){
        await api.saveAttendance(part.map(k=>{const [studentId,date]=k.split('|');return {studentId,date,period:null,status:cells[k].mark,expected:saved(k)};}));
        const now=target.all(),after={};
        // A cell edited again while this batch was in flight stays in the draft.
        for(const k of part){after[k]=now[k]&&now[k].mark!==cells[k].mark?{mark:now[k].mark,base:cells[k].mark}:null;if(run===view)server.daily[k]=cells[k].mark;}
        target.set(after);done+=part.length;say('حُفظ '+done+' من '+keys.length);}
      const same=keys.filter(k=>state(cells[k],fresh.daily[k]||'')==='saved');target.set(Object.fromEntries(same.map(k=>[k,null])));
      history=[];if(run===view)render();say('تم حفظ '+done+' سجلاً');
    }catch(e){if(run===view)render();say('تعذر الحفظ وبقيت المسودة: '+e.message);}
    finally{saving=false;save.disabled=!Object.keys(visible()).length;}
  });
  const palette=el('div');for(const m of ['absent','excused','present']){const b=btn(MARKS[m][0]+' '+MARKS[m][2],()=>{brush=m;for(const o of palette.children)toggle(o,o===b);if(picked.size){const k=[...picked];picked.clear();apply(k,m);}});toggle(b,m===brush);palette.append(b);}
  const tools=el('div',{},btn('غير المسجلين حاضر',()=>apply(shown.flatMap(s=>[...s.member].map(d=>s.id+'|'+d)).filter(k=>!value(k,visible())&&!server.lessons[k]),'present')),
    btn('تراجع',()=>{if(history.length){write(history.pop());render();}}));
  mode.hidden=true;const nav=el('div',{},section,mode,btn('السابق',()=>step(-1)),anchor,btn('التالي',()=>step(1)));
  const bar=el('div',{},palette,tools,save,confirmLabel,status);
  bar.style.cssText='position:sticky;top:0;z-index:5;background:#f4f7fd;padding:8px;border:1px solid #b8c8df;border-radius:10px;display:flex;flex-wrap:wrap;gap:10px;align-items:center';status.style.cssText='margin:0';
  for(const g of [palette,tools,nav])g.style.cssText='display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0';
  const more=el('details',{},el('summary',{textContent:'المزيد'}),btn('مسح غير المحفوظ',()=>change(Object.fromEntries(Object.keys(visible()).map(k=>[k,null])))),el('label',{},only,' الغائبون والمجازون فقط'));
  host.append(nav,bar,notices,search,more,wrap);
  host.setMode=m=>{mode.value=m;load();};
  search.oninput=only.onchange=()=>{picked.clear();render();};mode.onchange=anchor.onchange=section.onchange=load;
  addEventListener('beforeunload',e=>{if(host.isConnected&&Object.keys(visible()).length){e.preventDefault();e.returnValue='';}});
  api.listSections().then(list=>{for(const s of list)section.append(new Option(s.label,s.id));if(host.dataset.mode){mode.value=host.dataset.mode;load();}}).catch(e=>say(e.message));
}
