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
  let students=[],shown=[],dates=[],server={daily:{},lessons:{}},edits={},history=[],picked=new Set(),last=null,brush='absent',draftKey='';
  const section=el('select'),mode=el('select'),anchor=el('input',{type:'date',value:today,max:today}),search=el('input',{type:'search',placeholder:'بحث بالاسم أو المعرف'}),only=el('input',{type:'checkbox'});
  section.setAttribute('aria-label','شعبة الدفتر');mode.setAttribute('aria-label','نوع الدفتر');anchor.setAttribute('aria-label','تاريخ الدفتر');
  mode.append(new Option('أسبوعي','week'),new Option('شهري','month'));
  const status=el('p');status.setAttribute('role','status');
  const wrap=el('div');wrap.style.cssText='overflow:auto;max-height:65vh;border:1px solid #b8c8df';
  const say=t=>{status.textContent=t;};
  const value=k=>k in edits?edits[k]:(server.daily[k]||'');
  const persist=()=>{try{Object.keys(edits).length?localStorage.setItem(draftKey,JSON.stringify({edits,base:Object.fromEntries(Object.keys(edits).map(k=>[k,server.daily[k]||'']))})):localStorage.removeItem(draftKey);}catch{say('تعذر حفظ المسودة على هذا الجهاز');}};
  const apply=(keys,mark)=>{const before={...edits};for(const k of keys){if(k.split('|')[1]>today)continue;if(mark===(server.daily[k]||''))delete edits[k];else if(mark)edits[k]=mark;}
    history.push(before);persist();render();};
  function step(n){const d=utc(anchor.value);if(mode.value==='month'){d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);}else d.setUTCDate(d.getUTCDate()+7*n);anchor.value=iso(d)>today?today:iso(d);load();}
  async function load(){
    if(!section.value)return;say('جارٍ التحميل');picked.clear();history=[];
    try{const days=(await api.cloudWorkingDays()).filter(d=>d.is_working_day).map(d=>d.day_of_week);
      dates=schoolDates(mode.value,anchor.value,days);students=(await api.listStudents()).filter(s=>s.section_id===section.value);
      server=index(dates.length?await api.attendanceRange(dates[0],dates.at(-1)):[]);
      draftKey='nippur-matrix-draft:'+[section.value,mode.value,dates[0]].join(':');edits={};
      let saved=null;try{saved=JSON.parse(localStorage.getItem(draftKey));}catch{}
      if(saved)edits=saved.edits||{};
      render();say(saved?'استعيدت مسودة غير محفوظة':'تم التحميل');
    }catch(e){say('تعذر التحميل: '+e.message);}
  }
  function render(){
    const q=search.value.trim();shown=students.filter(s=>(!q||s.name.includes(q)||String(s.student_code||'').includes(q))&&(!only.checked||dates.some(d=>['absent','excused'].includes(value(s.id+'|'+d)))));
    const top=wrap.scrollTop,left=wrap.scrollLeft,table=el('table');table.style.cssText='border-collapse:separate;border-spacing:1px;width:auto';
    const head=table.createTHead().insertRow(),sticky='position:sticky;background:#fff;';
    const name=el('th',{textContent:'اسم الطالب'});name.style.cssText=sticky+'top:0;right:0;z-index:3';head.append(name);
    for(const d of dates){const th=el('th',{},btn(new Intl.DateTimeFormat('ar-IQ',{weekday:'short',day:'numeric',month:'numeric',timeZone:'UTC'}).format(utc(d)),()=>{picked=new Set(shown.map(s=>s.id+'|'+d));render();}));paint(th.firstChild,PLAIN+'font-size:13px');th.style.cssText=sticky+'top:0;z-index:2';head.append(th);}
    for(const t of ['غياب','إجازة','غ د']){const th=el('th',{textContent:t});th.style.cssText=sticky+'top:0';head.append(th);}
    const body=table.createTBody();
    shown.forEach((s,r)=>{const row=body.insertRow(),th=el('th',{},btn(s.name,()=>{picked=new Set(dates.map(d=>s.id+'|'+d));render();}));paint(th.firstChild,PLAIN+'text-align:right;white-space:nowrap;max-width:190px;overflow:hidden;text-overflow:ellipsis');th.firstChild.title=s.name;th.style.cssText=sticky+'right:0;z-index:1;text-align:right';row.append(th);
      let a=0,x=0,l=0;dates.forEach((d,c)=>{const k=s.id+'|'+d,m=value(k),n=server.lessons[k]||0;a+=m==='absent';x+=m==='excused';l+=n;
        const cell=btn(!m&&n?'غ د '+n:MARKS[m][0]+(n?' +'+n:''),e=>{if(e.shiftKey&&last){const [r0,c0]=last;picked=new Set();for(let i=Math.min(r,r0);i<=Math.max(r,r0);i++)for(let j=Math.min(c,c0);j<=Math.max(c,c0);j++)picked.add(shown[i].id+'|'+dates[j]);render();}else{last=[r,c];picked.clear();apply([k],brush);}focus(r,c);});
        cell.disabled=d>today;cell.dataset.cell=r+','+c;cell.setAttribute('aria-label',s.name+' '+d+' '+MARKS[m][2]);
        paint(cell,'box-shadow:none;transform:none;min-width:44px;min-height:44px;padding:4px;margin:0;color:#142b54;background:'+(!m&&n?'#ffe0b2':MARKS[m][1])+(picked.has(k)?';outline:3px solid #142b70':'')+(k in edits?';border:2px dashed #142b70':''));
        cell.onkeydown=e=>{const move={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,1],ArrowRight:[0,-1]}[e.key],mark={'غ':'absent','م':'excused','ح':'present'}[e.key];
          if(move){e.preventDefault();focus(r+move[0],c+move[1]);}else if(mark){last=[r,c];apply([k],mark);focus(r,c);}};
        row.insertCell().append(cell);});
      for(const n of [a,x,l])row.insertCell().textContent=n;});
    const foot=table.createTFoot().insertRow();foot.append(el('th',{textContent:'غياب اليوم'}));
    for(const d of dates)foot.insertCell().textContent=shown.filter(s=>value(s.id+'|'+d)==='absent').length;
    wrap.replaceChildren(table);wrap.scrollTop=top;wrap.scrollLeft=left;
    save.textContent='حفظ التعديلات ('+Object.keys(edits).length+')';save.disabled=!Object.keys(edits).length;confirmBox.checked=false;confirmLabel.hidden=!Object.keys(edits).some(k=>server.daily[k]);
  }
  const focus=(r,c)=>wrap.querySelector('[data-cell="'+r+','+c+'"]')?.focus({preventScroll:false});
  const confirmBox=el('input',{type:'checkbox'}),confirmLabel=el('label',{hidden:true},confirmBox,' أؤكد استبدال السجلات المحفوظة');
  const save=btn('حفظ التعديلات (0)',async()=>{
    const keys=Object.keys(edits),changed=keys.filter(k=>server.daily[k]);
    if(changed.length&&!confirmBox.checked){say('ستستبدل '+changed.length+' سجلات محفوظة. فعّل خانة التأكيد ثم احفظ.');return;}
    save.disabled=true;
    try{const fresh=index(await api.attendanceRange(dates[0],dates.at(-1)));
      const clash=keys.filter(k=>(fresh.daily[k]||'')!==(server.daily[k]||''));
      if(clash.length){server=fresh;render();say('عدّل جهاز آخر '+clash.length+' خلايا. راجعها ثم احفظ من جديد.');return;}
      let done=0;for(const part of chunks(keys)){await api.saveAttendance(part.map(k=>{const [studentId,date]=k.split('|');return {studentId,date,period:null,status:edits[k]};}));
        for(const k of part){server.daily[k]=edits[k];delete edits[k];}done+=part.length;persist();say('حُفظ '+done+' من '+keys.length);}
      history=[];render();say('تم حفظ '+done+' سجلاً');
    }catch(e){render();say('تعذر الحفظ وبقيت المسودة: '+e.message);}
  });
  const palette=el('div');for(const m of ['absent','excused','present']){const b=btn(MARKS[m][0]+' '+MARKS[m][2],()=>{brush=m;for(const o of palette.children)toggle(o,o===b);if(picked.size){const k=[...picked];picked.clear();apply(k,m);}});toggle(b,m===brush);palette.append(b);}
  const tools=el('div',{},btn('غير المسجلين حاضر',()=>apply(shown.flatMap(s=>dates.map(d=>s.id+'|'+d)).filter(k=>!value(k)&&!server.lessons[k]),'present')),
    btn('تراجع',()=>{if(history.length){edits=history.pop();persist();render();}}));
  mode.hidden=true;const nav=el('div',{},section,mode,btn('السابق',()=>step(-1)),anchor,btn('التالي',()=>step(1)));
  const bar=el('div',{},palette,tools,save,confirmLabel,status);
  bar.style.cssText='position:sticky;top:0;z-index:5;background:#f4f7fd;padding:8px;border:1px solid #b8c8df;border-radius:10px;display:flex;flex-wrap:wrap;gap:10px;align-items:center';status.style.cssText='margin:0';
  for(const g of [palette,tools,nav])g.style.cssText='display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0';
  const more=el('details',{},el('summary',{textContent:'المزيد'}),btn('مسح غير المحفوظ',()=>{history.push({...edits});edits={};persist();render();}),el('label',{},only,' الغائبون والمجازون فقط'));
  host.append(nav,bar,search,more,wrap);
  host.setMode=m=>{mode.value=m;load();};
  search.oninput=only.onchange=()=>{picked.clear();render();};mode.onchange=anchor.onchange=section.onchange=load;
  addEventListener('beforeunload',e=>{if(host.isConnected&&Object.keys(edits).length){e.preventDefault();e.returnValue='';}});
  api.listSections().then(list=>{for(const s of list)section.append(new Option(s.label,s.id));if(host.dataset.mode){mode.value=host.dataset.mode;load();}}).catch(e=>say(e.message));
}
