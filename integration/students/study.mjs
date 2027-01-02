import {sectionFinder} from '../attendance/membership.mjs';
// How a student studies. A regular one attends and has daily activity. An external one (انتساب) comes only to sit
// the exams: no attendance, no daily mark, the paper is the month. A dropped one (منقطع) never came: nothing is recorded.
export const STUDY={regular:'منتظم',external:'انتساب',dropped:'منقطع'};
export const studyTag=s=>s?.study_type&&s.study_type!=='regular'?STUDY[s.study_type]||'':'';
export const attends=s=>!studyTag(s);
export const named=(name,s)=>studyTag(s)?name+' ('+studyTag(s)+')':name;
// The school's rule: not present on a single day since school began, and 45 days of absence.
export const DROP_DAYS=45;
// Only absences are written down, so a day counts once anyone in the section was marked on it; a student of that
// section with no mark that day was there. A day nobody entered counts neither way.
export function droppedCandidates(students,changes,records,min=DROP_DAYS){
  const at=sectionFinder(changes),byId=new Map(students.map(s=>[s.id,s])),entered=new Map(),marked=new Map();
  for(const r of records){
    const s=byId.get(r.student_id);if(!s||Number(r.period))continue;
    const section=at(s,r.attendance_date);if(!section)continue;
    if(!entered.has(section))entered.set(section,new Set());
    if(r.status==='absent'||r.status==='excused'){entered.get(section).add(r.attendance_date);marked.set(s.id+'|'+r.attendance_date,true);}
  }
  const days=[...new Set([...entered.values()].flatMap(set=>[...set]))].sort(),out=[];
  for(const s of students){
    if(s.status!=='active'||!attends(s))continue;
    let absent=0,present=false;
    for(const day of days){if(!entered.get(at(s,day))?.has(day))continue;if(marked.has(s.id+'|'+day))absent++;else{present=true;break;}}
    if(!present&&absent>=min)out.push({...s,absent});
  }
  return {candidates:out,last:days.at(-1)||''};
}
