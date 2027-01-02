// Arranges the warning candidates for the screen and the printed report: grouped by section in
// school order, most absent first, with a count per level.
const GRADES=['الأول','الثاني','الثالث','الرابع','الخامس','السادس'];
const gradeRank=label=>{const i=GRADES.findIndex(g=>label.startsWith(g));return i<0?GRADES.length:i;};
export const levelName=name=>name==='مراجعة مؤشر الرسوب'?'مؤشر رسوب':name;
// Article 45: more than 45 school days of absence, whatever the excuse, bars the final exam.
export function bannedLines(rows,labels){
  return rows.map(r=>r.full_name+' — '+(labels.get(r.section_id)||'غير محدد')+' — '+r.total_days_with_excuses+' يوماً');
}
export function excusedDays(records){
  const days=new Map();
  for(const r of records)if(r.status==='excused'&&Number(r.period||0)===0)days.set(r.student_id,(days.get(r.student_id)||0)+1);
  return days;
}
export function arrange(candidates,labels){
  const label=r=>labels.get(r.section_id)||'غير محدد';
  return [...candidates].sort((a,b)=>gradeRank(label(a))-gradeRank(label(b))||label(a).localeCompare(label(b),'ar')
    ||b.total_absence_days-a.total_absence_days||a.full_name.localeCompare(b.full_name,'ar'));
}
export function levelSummary(rows){
  const counts=new Map();
  for(const r of [...rows].sort((a,b)=>a.total_absence_days-b.total_absence_days)){const n=levelName(r.warning_name);counts.set(n,(counts.get(n)||0)+1);}
  return [...counts].map(([n,c])=>n+': '+c).concat('المجموع: '+rows.length).join('  |  ');
}
export function printable(rows,labels,excused){
  const columns=[['ت',7],['اسم الطالب',34],['أيام الغياب',12],['أيام بعذر',12],['درجة الدوام',12],['المستوى',17],['ملاحظات',30]].map(([label,weight])=>({label,weight}));
  const out=[],headings=[];let section;
  rows.forEach((r,i)=>{
    if(r.section_id!==section){section=r.section_id;headings.push(out.length);out.push([labels.get(section)||'غير محدد','','','','','','']);}
    // The notes column is left empty for handwriting; only a letter already issued is noted.
    out.push([i+1,r.full_name,r.total_absence_days,excused.get(r.student_id)||0,r.attendance_grade,levelName(r.warning_name),r.warning_status==='pending'?'':r.followup_status||'']);
  });
  return {columns,rows:out,headings,lead:levelSummary(rows)};
}
