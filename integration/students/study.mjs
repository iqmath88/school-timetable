import {sectionFinder} from '../attendance/membership.mjs';
// How a student studies. A regular one attends and has daily activity. An external one (انتساب) comes only to sit
// the exams: no attendance, no daily mark, the paper is the month. A dropped one (تارك) never came: nothing is recorded.
export const STUDY={regular:'منتظم',external:'انتساب',dropped:'تارك'};
export const studyTag=s=>s?.study_type&&s.study_type!=='regular'?STUDY[s.study_type]||'':'';
export const attends=s=>!studyTag(s);
export const named=(name,s)=>studyTag(s)?name+' ('+studyTag(s)+')':name;
// Secondary schools regulation 2/1977, article 11 (amended 1994): not begun more than 30 days into the year is تارك.
// The article says days, where article 45 says school days, so these are calendar days from the year's first day.
export const LEFT_AFTER=30;
// Present is the default: a student not named in a day's absences was there. The school's days are those with
// any absence entered, so a holiday or a day not yet entered anywhere is not read as everyone attending it.
export function droppedCandidates(students,changes,records,since,over=LEFT_AFTER){
  const at=sectionFinder(changes),byId=new Map(students.map(s=>[s.id,s])),entered=new Set(),marked=new Set();
  for(const r of records){
    const s=byId.get(r.student_id);if(!s||Number(r.period)||r.attendance_date<since)continue;
    if(at(s,r.attendance_date)&&(r.status==='absent'||r.status==='excused')){entered.add(r.attendance_date);marked.add(s.id+'|'+r.attendance_date);}
  }
  const days=[...entered].sort(),last=days.at(-1)||'',out=[];
  const span=last?Math.round((Date.parse(last)-Date.parse(since))/86400000)+1:0;
  for(const s of students){
    if(s.status!=='active'||!attends(s)||span<=over)continue;
    let absent=0,present=false;
    for(const day of days){if(!at(s,day))continue;if(marked.has(s.id+'|'+day))absent++;else{present=true;break;}}
    if(!present&&absent)out.push({...s,absent});
  }
  return {candidates:out,last,span};
}
