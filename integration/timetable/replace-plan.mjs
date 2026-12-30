// Pure planning for moving a teacher's assignments to other teachers without rebuilding the timetable.
// lesson: {id, assignment, teacher, subject, section, day, period, locked}
// Teachers are changed only as the user picks; lessons move only when the user picks a swap.
export const slotText=(day,period)=>['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'][day-1]+' — الحصة '+period;
const at=(a,b)=>a.day===b.day&&a.period===b.period;
export function assignTeachers(lessons,picks){
  return lessons.map(l=>picks.has(l.assignment)?{...l,teacher:picks.get(l.assignment),incoming:true}:{...l,incoming:false});
}
const unavailable=(rules,teacher,day,period)=>Boolean(rules?.get(teacher)?.unavailable?.get(day)?.has(period));
const busy=(draft,teacher,slot,ignore)=>draft.find(l=>l.teacher===teacher&&at(l,slot)&&!ignore.includes(l.id));
// Lessons that now belong to a replacement teacher who cannot take them where they are.
export function conflicts(draft,rules){
  return draft.filter(l=>l.incoming).map(l=>{
    const other=busy(draft,l.teacher,l,[l.id]);
    if(other)return {lesson:l,other,reason:'busy'};
    return unavailable(rules,l.teacher,l.day,l.period)?{lesson:l,reason:'unavailable'}:null;
  }).filter(Boolean);
}
// Ways to clear one conflict inside the same section: trade places with another lesson, or use a free period.
export function options(draft,id,rules,workingDays){
  const lesson=draft.find(l=>l.id===id);if(!lesson||lesson.locked)return [];
  const fits=(teacher,slot,ignore)=>!busy(draft,teacher,slot,ignore)&&!unavailable(rules,teacher,slot.day,slot.period);
  const found=[],taken=new Set();
  for(const other of draft){
    if(other.section!==lesson.section)continue;taken.add(other.day+'/'+other.period);
    if(other.id===lesson.id||other.locked||other.teacher===lesson.teacher||at(other,lesson))continue;
    const ignore=[lesson.id,other.id];
    if(fits(lesson.teacher,other,ignore)&&fits(other.teacher,lesson,ignore))found.push({type:'swap',with:other.id,day:other.day,period:other.period});
  }
  for(const d of workingDays)for(let period=1;period<=d.periods;period++){
    const slot={day:d.day,period};
    if(!taken.has(d.day+'/'+period)&&fits(lesson.teacher,slot,[lesson.id]))found.push({type:'move',...slot});
  }
  return found.sort((a,b)=>(a.day!==lesson.day)-(b.day!==lesson.day)||a.day-b.day||a.period-b.period);
}
export function applyOption(draft,id,option){
  const lesson=draft.find(l=>l.id===id),from={day:lesson.day,period:lesson.period};
  return draft.map(l=>l.id===id?{...l,day:option.day,period:option.period}
    :option.type==='swap'&&l.id===option.with?{...l,...from}:l);
}
export function movedLessons(original,draft){
  const before=new Map(original.map(l=>[l.id,l]));
  return draft.filter(l=>!at(l,before.get(l.id))).map(l=>({lesson:l,from:before.get(l.id)}));
}
export function overDaily(draft,rules){
  const out=[];
  for(const teacher of new Set(draft.filter(l=>l.incoming).map(l=>l.teacher))){
    const max=rules?.get(teacher)?.maxDaily;if(!max)continue;
    const days=new Map();for(const l of draft)if(l.teacher===teacher)days.set(l.day,(days.get(l.day)||0)+1);
    for(const [day,count] of days)if(count>max)out.push({teacher,day,count,max});
  }
  return out;
}
