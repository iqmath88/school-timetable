// Reads teacher rules from this device's timetable, and repeats an applied replacement on it.
// Lessons are matched by teacher name, weekday and period: a teacher has one lesson per slot.
const DAY_NAMES=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
export const norm=x=>String(x??'').normalize('NFC').trim().replace(/\s+/g,' ').replace(/[أإآ]/g,'ا');
const dayNumber=(db,id)=>{const d=db.days.find(x=>x.id===id);return d?DAY_NAMES.findIndex(n=>norm(n)===norm(d.name))+1:0;};
export function localRules(db,teacherKeys){
  const out=new Map();if(!db)return out;
  for(const [key,name] of teacherKeys){
    const t=db.teachers.find(x=>norm(x.name)===norm(name)),r=t&&db.teacherRules?.[t.id];if(!r)continue;
    const unavailable=new Map(Object.entries(r.unavailable||{}).map(([day,periods])=>[dayNumber(db,day),new Set(periods)]));
    out.set(key,{unavailable,maxDaily:Number(r.maxDaily)||0});
  }
  return out;
}
// changes: [{from:{teacher,day,period}, to:{teacher,day,period}}] with teacher names.
// Returns the updated copy, or null when this device's timetable does not contain every lesson.
export function applyLocal(db,changes,newId){
  if(!db?.timetable?.length)return null;
  const copy=structuredClone(db);
  const teacher=name=>{let t=copy.teachers.find(x=>norm(x.name)===norm(name));if(!t){t={id:newId('tea'),name,specialty:'',notes:''};copy.teachers.push(t);}return t;};
  const found=changes.map(c=>{
    const old=copy.teachers.find(x=>norm(x.name)===norm(c.from.teacher));
    const entry=old&&copy.timetable.find(e=>e.teacherId===old.id&&dayNumber(copy,e.dayId)===c.from.day&&e.period===c.from.period);
    return entry?{c,entry,was:{dayId:entry.dayId,period:entry.period,assignmentId:entry.assignmentId}}:null;
  });
  if(found.some(x=>!x))return null;
  for(const {c,entry,was} of found){
    const t=teacher(c.to.teacher),day=copy.days.find(d=>dayNumber(copy,d.id)===c.to.day);if(!day)return null;
    for(const f of copy.fixedLessons||[])if(f.assignmentId===was.assignmentId&&f.dayId===was.dayId&&f.period===was.period){f.dayId=day.id;f.period=c.to.period;}
    entry.dayId=day.id;entry.period=c.to.period;
    if(entry.teacherId!==t.id){entry.teacherId=t.id;const a=copy.assignments.find(x=>x.id===entry.assignmentId);if(a)a.teacherId=t.id;}
  }
  return copy;
}
