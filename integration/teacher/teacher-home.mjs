// The whole screen of a teacher account: own lessons (read only) and the marks of own students.
// The database limits every row to the teacher's assignments; this only shows them.
import {mountMarks} from '../marks/marks.mjs';
import {createMarksData} from '../marks/marks-data.mjs';

const DAYS=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const el=(tag,props={},...children)=>{const node=Object.assign(document.createElement(tag),props);node.append(...children);return node;};
const CSS=`.teacher-home{position:fixed;inset:0;z-index:9000;overflow:auto;background:#f4f6fb;color:#1b2340;padding:16px}
.teacher-home .top,.teacher-home nav{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.teacher-home .top h2{margin:0;flex:1}.teacher-home button{min-height:40px;padding:6px 16px;border-radius:10px;border:1px solid #aab6d6;background:#fff;color:#0f2a75;font:inherit}
.teacher-home nav button[aria-pressed="true"]{background:#0f2a75!important;color:#fff!important}
.teacher-home nav button[aria-pressed="false"]{background:#fff!important;color:#0f2a75!important;border:2px solid #0f2a75!important}
/* The backup reminder is about this device's school file, which a teacher does not keep. */
body:has(.teacher-home) .backup-reminder{display:none!important}
.teacher-home .week{overflow-x:auto}.teacher-home .week table{border-collapse:collapse;width:100%;min-width:640px;background:#fff}
.teacher-home .week th,.teacher-home .week td{border:1px solid #c9d2ea;padding:8px;text-align:center}.teacher-home .week small{display:block;color:#555}`;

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
  for(const l of lessons){const a=own.get(l.assignment_id);if(a)(slots[l.day_of_week+'-'+l.period_number]||=[]).push({subject:subject.get(a.subject_id)||'',section:section.get(a.section_id)||''});}
  return {name:teachers.length===1?teachers[0].full_name:'',days,slots,count:Object.values(slots).flat().length};
}

function weekTable({days,slots}){
  const periods=Math.max(0,...days.map(d=>d.periods_count));
  const head=el('tr',{},el('th',{textContent:'اليوم'}),...Array.from({length:periods},(_,i)=>el('th',{textContent:'الحصة '+(i+1)})));
  const rows=days.map(d=>el('tr',{},el('th',{textContent:DAYS[d.day_of_week-1]||''}),...Array.from({length:periods},(_,i)=>
    el('td',{},...(slots[d.day_of_week+'-'+(i+1)]||[]).map(x=>el('div',{},x.subject,el('small',{textContent:x.section})))))));
  return el('div',{className:'week'},el('table',{},el('thead',{},head),el('tbody',{},...rows)));
}

export function mountTeacherHome(host,{request,logout}){
  const title=el('h2',{textContent:'صفحة المدرس'}),lessons=el('section'),marks=el('section',{hidden:true}),status=el('p');status.setAttribute('role','status');
  const tabs=[['حصصي',lessons],['درجات طلبتي',marks]].map(([text,panel])=>{const b=el('button',{type:'button',textContent:text});b.setAttribute('aria-pressed',String(!panel.hidden));
    b.onclick=()=>{for(const [other,p] of tabs){const on=other===b;p.hidden=!on;other.setAttribute('aria-pressed',String(on));}
      if(panel===marks&&!marks.childElementCount){const box=el('div');marks.append(box);mountMarks(box,createMarksData(request));}};return [b,panel];});
  host.replaceChildren(el('style',{textContent:CSS}),el('div',{className:'top'},title,el('button',{type:'button',textContent:'تسجيل الخروج',onclick:()=>{if(confirm('تسجيل الخروج؟'))logout();}})),
    el('nav',{},...tabs.map(t=>t[0])),lessons,marks);
  lessons.append(status);status.textContent='جارٍ تحميل حصصك…';
  return loadLessons(request).then(data=>{
    if(data.name)title.textContent=data.name;
    status.textContent=data.count?'عدد الحصص في الأسبوع: '+data.count+' (للعرض فقط)':'لا توجد حصص منشورة باسمك. راجع الإدارة.';
    if(data.count)lessons.append(weekTable(data));
  },e=>{status.textContent='تعذر تحميل الحصص: '+e.message;});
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
    const host=el('div',{className:'teacher-home',dir:'rtl'});document.body.append(host);
    const panel=document.getElementById('masar-cloud-panel');if(panel)panel.hidden=true;
    await mountTeacherHome(host,{request:access.request,logout:async()=>{await account.logout();}});
  }
  window.addEventListener('nippur:account',check);
  return check();
}
