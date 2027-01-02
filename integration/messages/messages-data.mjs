// Messages of the administration to teachers. The database decides who may read and write them.
const uuid=v=>/^[0-9a-f-]{1,40}$/i.test(String(v));
export const MARK_MONTHS=[['m11','الشهر الأول — الفصل الأول'],['m12','الشهر الثاني — الفصل الأول'],['mid','امتحان نصف السنة'],['m21','الشهر الأول — الفصل الثاني'],['m22','الشهر الثاني — الفصل الثاني'],['final_exam','امتحان آخر السنة']];

async function all(request,query,limit=1000){
  const out=[];
  for(let offset=0;offset<50000;offset+=limit){const rows=await request('/rest/v1/'+query+'&limit='+limit+'&offset='+offset);out.push(...rows);if(rows.length<limit)break;}
  return out;
}

export const listMessages=request=>request('/rest/v1/nippur_messages?select=id,teacher_id,body,created_at&order=id.desc&limit=200');
export const listReads=request=>all(request,'nippur_message_reads?select=message_id,user_id&order=message_id,user_id');
export const markRead=(request,ids)=>ids.length?request('/rest/v1/nippur_message_reads?select=message_id','POST',ids.map(message_id=>({message_id}))):null;
export async function send(request,body,teacherIds){
  body=String(body||'').trim();
  if(!body||body.length>1000)throw Error('اكتب نص الرسالة (حتى 1000 حرف)');
  const targets=teacherIds===null?[null]:teacherIds;
  if(!targets.length||targets.some(id=>id!==null&&!uuid(id)))throw Error('اختر المستلم');
  await request('/rest/v1/nippur_messages?select=id','POST',targets.map(teacher_id=>({teacher_id,body})));
  return targets.length;
}
export const removeMessage=(request,id)=>{if(!Number.isInteger(id))throw Error('رسالة غير صالحة');return request('/rest/v1/nippur_messages?id=eq.'+id,'DELETE');};

// Which teachers still have students without a mark for the chosen exam.
export function missingMarks({month,teachers,assignments,students,marks,sections,subjects}){
  const done=new Set(marks.filter(m=>m[month]!==null&&m[month]!==undefined).map(m=>m.student_id+'|'+m.subject_id));
  const name=new Map(sections.map(s=>[s.id,(s.grades?.name?s.grades.name+' ':'')+s.name])),subject=new Map(subjects.map(s=>[s.id,s.name]));
  return teachers.map(t=>{
    const items=[];
    for(const a of assignments.filter(a=>a.teacher_id===t.id)){
      const own=students.filter(s=>s.section_id===a.section_id),missing=own.filter(s=>!done.has(s.id+'|'+a.subject_id)).length;
      if(missing)items.push({text:(subject.get(a.subject_id)||'')+' — '+(name.get(a.section_id)||''),missing,total:own.length});
    }
    return {id:t.id,name:t.full_name,account:!!t.user_id,items};
  }).filter(t=>t.items.length).sort((a,b)=>a.name.localeCompare(b.name,'ar'));
}
export function reminderText(month,items){
  const label=MARK_MONTHS.find(m=>m[0]===month)?.[1]||month;
  const lines=items.map(i=>'• '+i.text+' (بقي '+i.missing+' من '+i.total+')');
  const head='تذكير: لم تكتمل درجات «'+label+'»:',tail='يرجى إدخالها في «درجات طلبتي».';
  let body=[head,...lines,tail].join('\n');
  while(body.length>1000){lines.pop();body=[head,...lines,'• وغيرها',tail].join('\n');}
  return body;
}
export async function loadProgress(request){
  const [teachers,assignments,students,marks,sections,subjects]=await Promise.all([
    all(request,'teachers?select=id,full_name,user_id&order=full_name,id'),
    all(request,'teacher_assignments?select=id,teacher_id,section_id,subject_id&status=eq.active&order=id'),
    all(request,'students?select=id,section_id&status=eq.active&study_type=neq.dropped&order=id'),
    all(request,'nippur_marks?select=id,student_id,subject_id,m11,m12,mid,m21,m22,final_exam&order=id'),
    all(request,'sections?select=id,name,grades(name)&is_active=eq.true&order=id'),
    all(request,'subjects?select=id,name&order=id')]);
  return {teachers,assignments,students,marks,sections,subjects};
}
