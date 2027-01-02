import {sectionFinder} from '../attendance/membership.mjs';
// How a student studies. A regular one attends and has daily activity. An external one (انتساب) comes only to sit
// the exams: no attendance, no daily mark, the paper is the month. A dropped one (منقطع) never came: nothing is recorded.
export const STUDY={regular:'منتظم',external:'انتساب',dropped:'منقطع'};
export const studyTag=s=>s?.study_type&&s.study_type!=='regular'?STUDY[s.study_type]||'':'';
export const attends=s=>!studyTag(s);
export const named=(name,s)=>studyTag(s)?name+' ('+studyTag(s)+')':name;
// The school's rule: not present on a single day since school began, and 45 days of absence.
export const DROP_DAYS=45;
// Present is the default: a student not named in a day's absences was there. The school's days are those with
// any absence entered, so a holiday or a day not yet entered anywhere is not read as everyone attending it.
export function droppedCandidates(students,changes,records,min=DROP_DAYS){
  const at=sectionFinder(changes),byId=new Map(students.map(s=>[s.id,s])),entered=new Set(),marked=new Set();
  for(const r of records){
    const s=byId.get(r.student_id);if(!s||Number(r.period))continue;
    if(at(s,r.attendance_date)&&(r.status==='absent'||r.status==='excused')){entered.add(r.attendance_date);marked.add(s.id+'|'+r.attendance_date);}
  }
  const days=[...entered].sort(),out=[];
  for(const s of students){
    if(s.status!=='active'||!attends(s))continue;
    let absent=0,present=false;
    for(const day of days){if(!at(s,day))continue;if(marked.has(s.id+'|'+day))absent++;else{present=true;break;}}
    if(!present&&absent>=min)out.push({...s,absent});
  }
  return {candidates:out,last:days.at(-1)||''};
}
