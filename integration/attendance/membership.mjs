// Who belonged to a section on a given date. nippur_student_history keeps the state *before* each
// change, so the state on a date is the "old" side of the first change made after that day.
// A change counts from the Baghdad day on which it was entered.
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Baghdad',year:'numeric',month:'2-digit',day:'2-digit'});
// Returns (student, date) -> the section where the student was active that day, or null.
export function sectionFinder(changes){
  const byStudent=new Map();
  for(const c of [...changes].sort((a,b)=>Date.parse(a.changed_at)-Date.parse(b.changed_at))){
    if(!byStudent.has(c.student_id))byStudent.set(c.student_id,[]);
    byStudent.get(c.student_id).push({...c,on:day.format(new Date(c.changed_at))});
  }
  return (s,date)=>{const c=byStudent.get(s.id)?.find(x=>x.on>date);
    return (c?c.old_status:s.status||'active')==='active'?(c?c.old_section_id:s.section_id):null;};
}
export function rosterFor(students,changes,sectionId,dates){
  const at=sectionFinder(changes),out=[];
  for(const s of students){
    const member=new Set(dates.filter(d=>at(s,d)===sectionId));
    if(member.size)out.push({...s,member,partial:member.size<dates.length,current:s.section_id===sectionId&&(s.status||'active')==='active'});
  }
  return out;
}
// One row per student and section for a period, with each record counted where it happened.
// Row ids are "student|section" and the returned records carry the same ids.
export function splitBySection(students,changes,records,from,to,sectionId=''){
  const at=sectionFinder(changes),days=[];
  for(const d=new Date(from+'T00:00:00Z');d.toISOString().slice(0,10)<=to;d.setUTCDate(d.getUTCDate()+1))days.push(d.toISOString().slice(0,10));
  const rows=[],byId=new Map(students.map(s=>[s.id,s]));
  for(const s of students){
    const count=new Map();for(const d of days){const sec=at(s,d);if(sec&&(!sectionId||sec===sectionId))count.set(sec,(count.get(sec)||0)+1);}
    for(const [sec,n] of count)rows.push({...s,id:s.id+'|'+sec,studentId:s.id,section_id:sec,partial:n<days.length});
  }
  const keys=new Set(rows.map(r=>r.id)),kept=[];
  for(const r of records){const s=byId.get(r.student_id);if(!s)continue;const key=s.id+'|'+at(s,r.attendance_date);if(keys.has(key))kept.push({...r,student_id:key});}
  return {rows,records:kept};
}
