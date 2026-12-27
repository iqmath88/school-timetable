// Turns the local timetable into cloud rows. Nothing is guessed: any lesson without exactly one match is reported.
const norm=v=>String(v??'').normalize('NFKC').replace(/[\u064B-\u065F\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').trim().replace(/\s+/g,' ');
const subject=v=>norm(v).split(' ').map(w=>w.replace(/^ال/,'')).join(' ');
const section=(grade,name)=>norm(grade).split(' ')[0]+'|'+norm(name);

/**
 * cloud: [{id, grade, section, teacher, subject}] (active assignments of the year)
 * saved: {"sectionId|subjectId|teacherId": cloudAssignmentId} confirmed by the administration
 */
export function mapTimetable(db,cloud,saved={}){
  const by=list=>new Map(list.map(x=>[x.id,x]));
  const sections=by(db.sections),stages=by(db.stages),teachers=by(db.teachers),subjects=by(db.subjects),days=by(db.days);
  const ids=new Set(cloud.map(a=>a.id)),rows=[],unmatched=new Map(),matched={};
  for(const e of db.timetable){
    const key=[e.sectionId,e.subjectId,e.teacherId].join('|');
    const s=sections.get(e.sectionId),stage=stages.get(s?.stageId),t=teachers.get(e.teacherId),m=subjects.get(e.subjectId),day=days.get(e.dayId);
    if(!s||!stage||!t||!m||!day)throw Error('حصة محلية ناقصة البيانات');
    let id=ids.has(saved[key])?saved[key]:null;
    const sameSection=cloud.filter(a=>section(a.grade,a.section)===section(stage.name,s.name)&&subject(a.subject)===subject(m.name));
    if(!id){const exact=sameSection.filter(a=>norm(a.teacher)===norm(t.name));if(exact.length===1)id=exact[0].id;}
    if(!id){unmatched.set(key,{key,stage:stage.name,section:s.name,subject:m.name,teacher:t.name,candidates:sameSection.map(a=>({id:a.id,teacher:a.teacher}))});continue;}
    matched[key]=id;
    rows.push({assignment_id:id,day_of_week:day.order,period_number:Number(e.period),is_locked:!!e.locked});
  }
  // Two local assignments must never collapse into one cloud assignment.
  const used=Object.values(matched);
  if(new Set(used).size!==used.length)throw Error('تكليفان محليان مرتبطان بتكليف سحابي واحد');
  return {rows,unmatched:[...unmatched.values()],matched,complete:unmatched.size===0};
}
