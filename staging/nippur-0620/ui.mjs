import {createStagingClient} from './client.mjs';
const $=id=>document.getElementById(id),value=id=>$(id).value;
let c=null,school=null,grades=[],attendance=[],busy=false;
const status=(m)=>$('status').textContent=m;
const list=(id,rows)=>$(id).replaceChildren(...rows.map(v=>{const li=document.createElement('li');li.textContent=v;return li;}));
const options=(id,rows)=>$(id).replaceChildren(...rows.map(([v,l])=>new Option(l,v)));
function reset(){c=null;school=null;grades=[];attendance=[];$('workspace').hidden=true;$('login').hidden=false;['students','gradeList','attendanceList','memberList','audit'].forEach(id=>list(id,[]));['school','gradeStudent','attendanceStudent','section'].forEach(id=>options(id,[]));['key','email','password','target','assignTarget','subject','assignSubject','score','day'].forEach(id=>$(id).value='');}
async function run(fn){if(busy)return;busy=true;document.querySelectorAll('button,select').forEach(x=>x.disabled=true);try{await fn();}catch(e){status(e.message);if(c&&!c.session())reset();}finally{busy=false;document.querySelectorAll('button,select').forEach(x=>x.disabled=false);}}
async function refresh(){school=value('school');grades=[];attendance=[];['grades','attendance','members'].forEach(id=>$(id).hidden=true);['students','gradeList','attendanceList','memberList','audit'].forEach(id=>list(id,[]));if(!school){$('role').textContent='لا توجد مدرسة مصرح بها';return;}
 const person=(await c.list('members',school)).find(m=>m.user_id===c.session().id&&m.active);if(!person){status('لا توجد عضوية فعالة');return;}
 const roles={manager:'مدير',deputy:'معاون',teacher:'مدرس'};$('role').textContent=roles[person.role];
 const students=await c.list('students',school),names=new Map(students.map(s=>[s.id,s.display_name]));list('students',students.map(s=>s.display_name));for(const id of ['gradeStudent','attendanceStudent'])options(id,students.map(s=>[s.id,s.display_name]));
 if(person.role!=='deputy'){grades=await c.list('grades',school);list('gradeList',grades.map(g=>names.get(g.student_id)+' — '+g.subject+': '+g.score));$('grades').hidden=false;}
 if(person.role!=='teacher'){attendance=await c.list('attendance',school);list('attendanceList',attendance.map(a=>names.get(a.student_id)+' — '+a.day+' — '+a.status));$('attendance').hidden=false;}
 if(person.role==='manager'){const members=await c.list('members',school),sections=await c.list('sections',school),audit=await c.list('audit',school);list('memberList',members.map(m=>m.user_id+' | '+roles[m.role]+' | '+(m.active?'فعال':'معطل')));options('section',sections.map(s=>[s.id,s.label]));list('audit',audit.slice(-20).reverse().map(a=>a.occurred_at+' — '+a.action));$('members').hidden=false;}
 status('تم تحميل السجلات المصرح بها');
}
function form(id,fn){$(id).onsubmit=e=>{e.preventDefault();run(fn);};}
form('loginForm',async()=>{try{c=createStagingClient({url:'http://127.0.0.1:54321',key:value('key').trim()});await c.signIn(value('email'),value('password'));$('login').hidden=true;$('workspace').hidden=false;options('school',(await c.list('schools')).map(s=>[s.id,s.name]));await refresh();}finally{$('password').value='';$('key').value='';}});
$('logout').onclick=()=>run(async()=>{try{await c?.signOut();}finally{reset();status('تم إنهاء الجلسة محليًا');}});
$('school').onchange=()=>run(refresh);$('refresh').onclick=()=>run(refresh);
form('gradeForm',async()=>{const student=value('gradeStudent'),subj=value('subject').trim(),old=grades.find(g=>g.student_id===student&&g.subject===subj);await c.saveGrade(school,student,subj,Number(value('score')),old?.revision||0);await refresh();});
form('attendanceForm',async()=>{const student=value('attendanceStudent'),day=value('day'),old=attendance.find(a=>a.student_id===student&&a.day===day);await c.saveAttendance(school,student,day,value('state'),old?.revision||0);await refresh();});
form('memberForm',async()=>{await c.setMember(school,value('target').trim(),value('newRole'),$('enabled').checked);await refresh();});
form('assignForm',async()=>{await c.setAssignment(school,value('assignTarget').trim(),value('section'),value('assignSubject').trim(),$('assignEnabled').checked);await refresh();});
