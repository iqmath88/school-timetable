// The whole screen of a teacher account: own lessons (read only) and the marks of own students.
// The database limits every row to the teacher's assignments; this only shows them.
import {mountMarks} from '../marks/marks.mjs';
import {createMarksData} from '../marks/marks-data.mjs';
import {mountInbox} from '../messages/messages.mjs';
import * as push from '../push/push.mjs';
import {openGuide} from '../guide/guide.mjs';
import {buildCalendar,lessonTimes} from './calendar.mjs';

const DAYS=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const el=(tag,props={},...children)=>{const node=Object.assign(document.createElement(tag),props);node.append(...children);return node;};
const CSS=`.teacher-home{position:fixed;inset:0;z-index:9000;overflow:auto;padding:16px;color:#14214d;
 background:radial-gradient(60vw 50vh at 100% 0,#7c9cff66,transparent 70%),radial-gradient(55vw 50vh at 0 35%,#2fd0c255,transparent 70%),radial-gradient(60vw 55vh at 70% 100%,#e9b94966,transparent 70%),linear-gradient(160deg,#eef2ff,#f7f4ee) fixed}
.teacher-home .glass{background:linear-gradient(135deg,#ffffffb8,#ffffff6b)!important;backdrop-filter:blur(18px) saturate(160%)!important;-webkit-backdrop-filter:blur(18px) saturate(160%)!important;border:1px solid #fff!important;border-radius:22px;box-shadow:0 12px 34px #0f2a7522,inset 0 1px 0 #fff}
.teacher-home .top,.teacher-home nav{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:14px}
.teacher-home .top{padding:16px 20px;background:linear-gradient(120deg,#0f2a75ee,#1e3fa3d9 60%,#0f766ecc)!important;border-bottom:4px solid #d9a93f!important}
.teacher-home .top h2{margin:0;flex:1;color:#fff!important;font-family:"El Messiri",sans-serif;font-size:1.7rem}
.teacher-home button{min-height:44px;padding:6px 20px;border-radius:14px;font:inherit}
.teacher-home .top button{background:#ffffff2b!important;color:#fff!important;border:1px solid #ffffff8c!important}
.teacher-home nav button[aria-pressed="true"]{background:linear-gradient(135deg,#0f2a75,#1e3fa3)!important;color:#fff!important;border:1px solid #d9a93f!important;box-shadow:0 8px 18px #0f2a7540}
.teacher-home nav button[aria-pressed="false"]{background:#ffffffa8!important;color:#0f2a75!important;border:1px solid #fff!important;box-shadow:0 4px 12px #0f2a7518}
.teacher-home .panel{padding:14px}.teacher-home .panel>p{margin:2px 6px 10px;font-weight:700}
.teacher-home .week{overflow-x:auto}
.teacher-home .week table{border-collapse:separate;border-spacing:6px;width:100%;min-width:700px;table-layout:fixed;background:transparent!important}
.teacher-home .week th{background:linear-gradient(135deg,#0f2a75,#1e3fa3)!important;color:#fff!important;border:0;border-radius:12px;padding:10px 4px;text-align:center!important;vertical-align:middle;font-family:"El Messiri",sans-serif}
.teacher-home .week td{background:#ffffff70!important;border:1px solid #ffffffd9!important;border-radius:14px;padding:4px;height:72px;text-align:center;vertical-align:middle}
.teacher-home .week tr[data-today] th{background:linear-gradient(135deg,#a9740f,#d9a93f)!important}
.teacher-home .week tr[data-today] td{background:#fff3d0b3!important;border-color:#d9a93f!important}
.teacher-home .lesson{display:block;border-radius:12px;padding:8px 4px;color:#fff;font-weight:700;background:linear-gradient(145deg,var(--a),var(--b));border:1px solid #ffffff80;box-shadow:0 8px 16px color-mix(in srgb,var(--b) 35%,transparent),inset 0 1px 0 #ffffff66}
.teacher-home .lesson small{display:block;color:#fff!important;font-weight:500;font-size:.85em;margin-top:2px}
/* One day at a time on a phone */
.teacher-home .daily{display:none}
@media(max-width:700px){
.teacher-home{padding:8px}.teacher-home .panel{padding:10px}
.teacher-home .top{padding:10px 12px;margin-bottom:8px;border-radius:18px}.teacher-home .top h2{flex:1 0 100%;font-size:1.3rem}
.teacher-home .top button{flex:1;padding:4px 8px;font-size:.9rem}
.teacher-home nav{margin-bottom:8px;flex-wrap:nowrap}.teacher-home nav button{flex:1;padding:6px}
.teacher-home .week{display:none}.teacher-home .daily{display:block}
.teacher-home .days{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.teacher-home .days button{flex:1 1 28%;padding:4px;background:#ffffffa8!important;color:#0f2a75!important;border:1px solid #c9d3f5!important}
.teacher-home .days button[aria-pressed="true"]{background:linear-gradient(135deg,#0f2a75,#1e3fa3)!important;color:#fff!important;border-color:#d9a93f!important}
.teacher-home .daily ol{list-style:none;margin:0;padding:0}
.teacher-home .daily li{display:flex;align-items:center;gap:10px;min-height:56px;padding:4px 0;border-bottom:1px solid #0f2a7518}
.teacher-home .daily li>b{width:4.6em;flex:none;color:#0f2a75}.teacher-home .daily li>.lesson,.teacher-home .daily li>.free{flex:1;text-align:center}
.teacher-home .daily .free{color:#6b7391}
}
.teacher-home .calendar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:12px;padding-top:10px;border-top:1px solid #0f2a7522}
.teacher-home .calendar label{display:flex;gap:6px;align-items:center}.teacher-home .calendar select{min-height:44px;border:1px solid #7d8bb5;border-radius:10px;background:#fff;color:#111;font:inherit;font-size:16px;padding:2px 8px}
.teacher-home .calendar input{width:22px;height:22px}.teacher-home .calendar>button{background:#0f766e!important;color:#fff!important;border:0}.teacher-home .calendar p{flex-basis:100%;margin:0;font-size:.9rem}
.teacher-home .push{margin:0 6px 10px}.teacher-home .push p{margin:4px 0;font-size:.9rem}.teacher-home .push button{background:#0f766e!important;color:#fff!important;border:0}
/* Password change */
.teacher-home .password{max-width:420px;margin-bottom:14px}.teacher-home .password[hidden]{display:none}
.teacher-home .password label{display:block;margin-bottom:8px}.teacher-home .password input{display:block;width:100%;min-height:44px;border:1px solid #7d8bb5!important;border-radius:10px;background:#fff;color:#111;font-size:16px;padding:4px 10px}
.teacher-home .password>button{background:#0f2a75!important;color:#fff!important}
/* The backup reminder is about this device's school file, which a teacher does not keep. */
body:has(.teacher-home) .backup-reminder{display:none!important}`;
// One colour per class, dark enough for white text.
const COLOURS=[['#1e3fa3','#4361c9'],['#0f766e','#13847b'],['#8a3ffc','#6d28d9'],['#b4531a','#93400f'],['#b4235a','#8f1946'],['#0b6e99','#075577']];

export async function loadLessons(request){
  const [teachers,assignments,lessons,sections,subjects,days]=await Promise.all([
    request('/rest/v1/teachers?select=full_name&limit=2'),
    request('/rest/v1/teacher_assignments?select=id,section_id,subject_id&status=eq.active&order=id&limit=1000'),
    request('/rest/v1/timetable?select=assignment_id,day_of_week,period_number&is_active=eq.true&order=id&limit=1000'),
    request('/rest/v1/sections?select=id,name,grades(name)&is_active=eq.true&limit=1000'),
    request('/rest/v1/subjects?select=id,name&limit=1000'),
    request('/rest/v1/timetable_day_settings?select=day_of_week,periods_count,academic_years!inner(is_active)&academic_years.is_active=eq.true&is_working_day=eq.true&order=day_of_week')]);
  const own=new Map(assignments.map(a=>[a.id,a])),section=new Map(sections.map(s=>[s.id,s.grades.name+' — '+s.name])),subject=new Map(subjects.map(s=>[s.id,s.name]));
  const slots={};
  for(const l of lessons){const a=own.get(l.assignment_id);if(a)(slots[l.day_of_week+'-'+l.period_number]||=[]).push({id:a.id,subject:subject.get(a.subject_id)||'',section:section.get(a.section_id)||''});}
  return {name:teachers.length===1?teachers[0].full_name:'',days,slots,count:Object.values(slots).flat().length};
}

function weekTable({days,slots}){
  const periods=Math.max(0,...days.map(d=>d.periods_count)),classes=[...new Set(Object.values(slots).flat().map(x=>x.section+'|'+x.subject))].sort();
  const lesson=x=>{const node=el('div',{className:'lesson'},x.subject,el('small',{textContent:x.section})),[a,b]=COLOURS[classes.indexOf(x.section+'|'+x.subject)%COLOURS.length];
    node.style.setProperty('--a',a);node.style.setProperty('--b',b);return node;};
  const today=new Date(Date.now()+3*3600000).getUTCDay()+1; // Baghdad
  const head=el('tr',{},el('th',{textContent:'اليوم'}),...Array.from({length:periods},(_,i)=>el('th',{textContent:'الحصة '+(i+1)})));
  const rows=days.map(d=>{const row=el('tr',{},el('th',{textContent:DAYS[d.day_of_week-1]||''}),...Array.from({length:periods},(_,i)=>
    el('td',{},...(slots[d.day_of_week+'-'+(i+1)]||[]).map(lesson))));if(d.day_of_week===today)row.dataset.today='';return row;});
  // On a phone the week table does not fit, so the same lessons show one day at a time.
  const list=el('ol'),chips=el('div',{className:'days'});
  const show=day=>{for(const chip of chips.children)chip.setAttribute('aria-pressed',String(Number(chip.dataset.day)===day.day_of_week));
    list.replaceChildren(...Array.from({length:day.periods_count},(_,i)=>{const own=slots[day.day_of_week+'-'+(i+1)]||[];
      return el('li',{},el('b',{textContent:'الحصة '+(i+1)}),...(own.length?own.map(lesson):[el('span',{className:'free',textContent:'فراغ'})]));}));};
  chips.append(...days.map(d=>{const chip=el('button',{type:'button',textContent:DAYS[d.day_of_week-1]||'',onclick:()=>show(d)});chip.dataset.day=d.day_of_week;return chip;}));
  if(days.length)show(days.find(d=>d.day_of_week===today)||days[0]);
  return el('div',{},el('div',{className:'week'},el('table',{},el('thead',{},head),el('tbody',{},...rows))),el('div',{className:'daily'},chips,list));
}

function passwordForm(change,done){
  const field=(label,autocomplete)=>{const input=el('input',{type:'password',autocomplete,maxLength:72,dir:'ltr'});input.setAttribute('aria-label',label);return [el('label',{},el('span',{textContent:label}),input),input];};
  const [a,now]=field('كلمة المرور الحالية','current-password'),[b,next]=field('الكلمة الجديدة (10 أحرف أو أكثر)','new-password'),[c,again]=field('أعد كتابة الجديدة','new-password');
  const status=el('p');status.setAttribute('role','status');
  const save=el('button',{type:'button',textContent:'حفظ كلمة المرور',onclick:async()=>{
    if(!now.value||!next.value){status.textContent='املأ الحقول';return;}
    if(next.value!==again.value){status.textContent='الكلمتان الجديدتان غير متطابقتين';return;}
    save.disabled=true;status.textContent='جارٍ التغيير…';
    try{await change(now.value,next.value);now.value=next.value=again.value='';status.textContent='تغيرت كلمة المرور. استخدم الجديدة من الآن.';await done?.();}
    catch(e){status.textContent='لم تتغير: '+e.message;}
    finally{save.disabled=false;}
  }});
  const show=el('button',{type:'button',textContent:'إظهار الرمز',onclick:()=>{const hidden=now.type==='password';for(const i of [now,next,again])i.type=hidden?'text':'password';show.textContent=hidden?'إخفاء الرمز':'إظهار الرمز';}});
  return el('section',{className:'glass panel password',hidden:true},a,b,c,show,save,status);
}

// "Add my lessons to the phone calendar": the school's lesson times, the school year and the holidays.
async function calendarBox(data,request){
  const [identity,years,holidays]=await Promise.all([
    request('/rest/v1/nippur_identity?select=bell&id=eq.1'),
    request('/rest/v1/academic_years?select=start_date,end_date&is_active=eq.true&limit=1'),
    request('/rest/v1/nippur_holidays?select=day&order=day&limit=1000').catch(()=>[])]);
  const bell=identity[0]?.bell,year=years[0];
  if(!year||!lessonTimes(bell,1).length)return null;
  const before=el('select',{},...[0,5,10,15].map(n=>el('option',{value:n,textContent:n?'قبل '+n+' دقائق':'عند بدء الحصة'})));before.value='5';
  const atEnd=el('input',{type:'checkbox'}),note=el('p',{textContent:'يفتح الملف في تقويم الهاتف، ثم اختر «إضافة الكل». إذا تغير جدولك احذف الحصص القديمة وأضفها من جديد.'});note.setAttribute('role','status');
  const add=el('button',{type:'button',textContent:'أضف حصصي إلى تقويم الهاتف',onclick:()=>{
    try{
      const today=new Date(Date.now()+3*3600000).toISOString().slice(0,10); // Baghdad
      const {text,events}=buildCalendar({slots:data.slots,bell,from:today>year.start_date?today:year.start_date,until:year.end_date,holidays:holidays.map(h=>h.day),before:Number(before.value),atEnd:atEnd.checked});
      const url=URL.createObjectURL(new Blob([text],{type:'text/calendar;charset=utf-8'})),link=el('a',{href:url,download:'nippur-lessons.ics'});
      document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
      note.textContent='جُهز ملف فيه '+events+' حصة أسبوعية. افتحه ثم اختر «إضافة الكل».';
    }catch(e){note.textContent=e.message;}
  }});
  return el('div',{className:'calendar'},el('label',{},el('span',{textContent:'التنبيه'}),before),el('label',{},atEnd,el('span',{textContent:'ونبهني عند انتهائها'})),add,note);
}

// Phone notifications: one button, and what to do when the phone does not allow it yet.
function pushBox(request){
  const note=el('p'),button=el('button',{type:'button',textContent:'فعّل إشعارات هذا الهاتف',hidden:true});note.setAttribute('role','status');
  const show=now=>{
    button.hidden=now!=='off';
    note.textContent={on:'إشعارات هذا الهاتف مفعلة.',off:'',blocked:'الإشعارات محظورة لهذا التطبيق. اسمح بها من إعدادات الهاتف.',
      unsupported:'للإشعارات على الآيفون: من زر المشاركة اختر «إضافة إلى الشاشة الرئيسية»، ثم افتح التطبيق من أيقونته.'}[now];
  };
  const check=()=>push.state(request).then(show,()=>{note.textContent='تعذر فحص الإشعارات';});
  button.onclick=async()=>{button.disabled=true;note.textContent='جارٍ التفعيل…';
    try{await push.turnOn(request);show('on');}catch(e){note.textContent=e.message;}finally{button.disabled=false;}};
  check();
  return el('div',{className:'push'},button,note);
}

export function mountTeacherHome(host,{request,logout,changePassword}){
  const title=el('h2',{textContent:'صفحة المدرس'}),lessons=el('section',{className:'glass panel'}),marks=el('section',{className:'glass panel',hidden:true}),inbox=el('section',{className:'glass panel',hidden:true}),status=el('p');status.setAttribute('role','status');
  const tabs=[['حصصي',lessons],['درجات طلبتي',marks],['الإشعارات',inbox]].map(([text,panel])=>{const b=el('button',{type:'button',textContent:text});b.setAttribute('aria-pressed',String(!panel.hidden));
    b.onclick=()=>{for(const [other,p] of tabs){const on=other===b;p.hidden=!on;other.setAttribute('aria-pressed',String(on));}
      if(panel===marks&&!marks.childElementCount){const box=el('div');marks.append(box);mountMarks(box,createMarksData(request));}
      if(panel===inbox)messages.open();};return [b,panel];});
  const messageList=el('div');inbox.append(pushBox(request),messageList);
  const messages=mountInbox(messageList,request,count=>{tabs[2][0].textContent=count?'الإشعارات ('+count+')':'الإشعارات';});
  const password=passwordForm(changePassword);
  host.replaceChildren(el('style',{textContent:CSS}),el('div',{className:'glass top'},title,el('button',{type:'button',textContent:'دليل الاستخدام',onclick:()=>openGuide(false)}),el('button',{type:'button',textContent:'تغيير كلمة المرور',onclick:()=>{password.hidden=!password.hidden;if(!password.hidden)password.scrollIntoView({block:'nearest'});}}),el('button',{type:'button',textContent:'تسجيل الخروج',onclick:()=>{if(confirm('تسجيل الخروج؟'))logout();}})),
    password,el('nav',{},...tabs.map(t=>t[0])),lessons,marks,inbox);
  lessons.append(status);status.textContent='جارٍ تحميل حصصك…';
  return loadLessons(request).then(data=>{
    if(data.name)title.textContent=data.name;
    status.textContent=data.count?'عدد الحصص في الأسبوع: '+data.count+' (للعرض فقط)':'لا توجد حصص منشورة باسمك. راجع الإدارة.';
    if(data.count){lessons.append(weekTable(data));calendarBox(data,request).then(box=>box&&lessons.append(box),()=>{});}
  },e=>{status.textContent='تعذر تحميل الحصص: '+e.message;});
}

// The first sign-in: nothing opens until the teacher has chosen a password of their own.
export function mountFirstPassword(host,{logout,changePassword,done}){
  const form=passwordForm(changePassword,done);form.hidden=false;
  host.replaceChildren(el('style',{textContent:CSS}),el('div',{className:'glass top'},el('h2',{textContent:'غيّر كلمة المرور أولاً'}),el('button',{type:'button',textContent:'تسجيل الخروج',onclick:logout})),
    el('p',{textContent:'كلمة المرور التي استلمتها مؤقتة. اختر كلمة خاصة بك لا يعرفها غيرك، ثم تفتح صفحتك.'}),form);
}

export function watchTeacher(){
  let run=0;
  async function check(){
    const mine=++run,account=window.NippurCloudAccount;let access=null;
    try{if(account?.summary?.().signedIn)access=await account.marksSession?.();}catch{return;}
    if(mine!==run)return;
    const shown=document.querySelector('.teacher-home');
    if(!access||access.admin){shown?.remove();return;}
    if(shown)return;
    let first=false;
    try{first=await account.mustChangePassword?.();}catch{return;}
    if(mine!==run||document.querySelector('.teacher-home'))return;
    const host=el('div',{className:'teacher-home',dir:'rtl'});document.body.append(host);
    const panel=document.getElementById('masar-cloud-panel');if(panel)panel.hidden=true;
    const options={request:access.request,logout:async()=>{await push.turnOff().catch(()=>{});await account.logout();},changePassword:(a,b)=>account.changePassword(a,b)};
    if(first){mountFirstPassword(host,{...options,done:()=>mountTeacherHome(host,options)});return;}
    await mountTeacherHome(host,options);
  }
  window.addEventListener('nippur:account',check);
  return check();
}
