// Who belonged to a section on a given date. nippur_student_history keeps the state *before* each
// change, so the state on a date is the "old" side of the first change made after that day.
// A change counts from the Baghdad day on which it was entered.
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Baghdad',year:'numeric',month:'2-digit',day:'2-digit'});
export function rosterFor(students,changes,sectionId,dates){
  const byStudent=new Map();
  for(const c of [...changes].sort((a,b)=>Date.parse(a.changed_at)-Date.parse(b.changed_at))){
    if(!byStudent.has(c.student_id))byStudent.set(c.student_id,[]);
    byStudent.get(c.student_id).push({...c,on:day.format(new Date(c.changed_at))});
  }
  const out=[];
  for(const s of students){
    const history=byStudent.get(s.id)||[];
    const member=new Set(dates.filter(d=>{const c=history.find(x=>x.on>d);
      return (c?c.old_section_id:s.section_id)===sectionId&&(c?c.old_status:s.status||'active')==='active';}));
    if(member.size)out.push({...s,member,partial:member.size<dates.length,current:s.section_id===sectionId&&(s.status||'active')==='active'});
  }
  return out;
}
