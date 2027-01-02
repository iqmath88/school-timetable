// Reads and writes of the mark register. `request(path, method, data)` resolves to the response body.
const PAGE=1000;
export function createMarksData(request){
  async function all(path){const out=[];for(let offset=0;offset<50000;offset+=PAGE){const rows=await request(path+'&limit='+PAGE+'&offset='+offset);if(!Array.isArray(rows))throw Error('استجابة غير صالحة');out.push(...rows);if(rows.length<PAGE)return out;}throw Error('تجاوز حد السجل');}
  async function context(){
    const [years,sections,subjects,assignments,settings]=await Promise.all([
      request('/rest/v1/academic_years?select=id,name&is_active=eq.true&limit=2'),
      all('/rest/v1/sections?select=id,name,academic_year_id,grades(name,level)&is_active=eq.true&order=id'),
      all('/rest/v1/subjects?select=id,name&order=name,id'),
      all('/rest/v1/teacher_assignments?select=section_id,subject_id,teachers(full_name)&status=eq.active&order=id'),
      request('/rest/v1/nippur_marks_settings?select=*&order=id')]);
    const ruleRows=await all('/rest/v1/nippur_term_rules?select=section_id,subject_id,term,method&order=section_id,subject_id,term'),rules={};
    for(const r of ruleRows||[])((rules[r.section_id]||={})[r.subject_id]||={})[r.term]=r.method;
    const layouts={};
    for(const r of await all('/rest/v1/nippur_record_layouts?select=section_id,subject_id,method,parts&order=section_id,subject_id'))(layouts[r.section_id]||={})[r.subject_id]={method:r.method,parts:r.parts};
    if(years?.length!==1)throw Error('يجب أن يكون في القاعدة عام دراسي فعال واحد');
    const year=years[0],names=new Map(subjects.map(s=>[s.id,s.name])),taught=new Map();
    const teachers={};
    for(const a of assignments){const name=a.teachers?.full_name,own=(teachers[a.section_id]||={})[a.subject_id]||=[];if(name&&!own.includes(name))own.push(name);
      if(!taught.has(a.section_id))taught.set(a.section_id,new Set());taught.get(a.section_id).add(a.subject_id);}
    const list=sections.filter(s=>s.academic_year_id===year.id&&taught.has(s.id)).map(s=>({id:s.id,stage:s.grades.name,level:s.grades.level,name:s.name,label:s.grades.name+' — '+s.name,rules:rules[s.id]||{},layouts:layouts[s.id]||{},teachers:teachers[s.id]||{},
      subjects:[...taught.get(s.id)].filter(id=>names.has(id)).map(id=>({id,name:names.get(id)})).sort((a,b)=>a.name.localeCompare(b.name,'ar'))}))
      .sort((a,b)=>a.level-b.level||a.name.localeCompare(b.name,'ar'));
    // Settings are kept per stage; the row id is the stage level.
    return {year,sections:list,subjects,settings:Object.fromEntries((settings||[]).map(r=>[r.id,r]))};
  }
  const students=sectionId=>all('/rest/v1/students?select=id,full_name,student_code,study_type&status=eq.active&section_id=eq.'+sectionId+'&order=full_name,id');
  // Returns {studentId: {subjectId: row}}.
  async function marks(yearId,studentIds,subjectId){
    const out={};
    for(let i=0;i<studentIds.length;i+=40){
      const rows=await all('/rest/v1/nippur_marks?select=*&academic_year_id=eq.'+yearId+(subjectId?'&subject_id=eq.'+subjectId:'')+'&student_id=in.('+studentIds.slice(i,i+40).join(',')+')&order=id');
      for(const r of rows)(out[r.student_id]||={})[r.subject_id]=r;
    }
    return out;
  }
  const save=(sectionId,subjectId,rows)=>request('/rest/v1/rpc/nippur_save_marks','POST',{p_section:sectionId,p_subject:subjectId,p_rows:rows});
  const saveSettings=(level,patch)=>request('/rest/v1/nippur_marks_settings?id=eq.'+Number(level),'PATCH',{...patch,updated_at:new Date().toISOString()});
  const saveRule=(sectionId,subjectId,term,method)=>request('/rest/v1/rpc/nippur_set_term_rule','POST',{p_section:sectionId,p_subject:subjectId,p_term:term,p_method:method});
  const saveLayout=(sectionId,subjectId,method,parts)=>request('/rest/v1/rpc/nippur_set_record_layout','POST',{p_section:sectionId,p_subject:subjectId,p_method:method,p_parts:parts});
  // What every printout carries: the school's name, its principal and its logo.
  const identity=async()=>(await request('/rest/v1/nippur_identity?select=logo,school,principal&id=eq.1'))?.[0]||{};
  return {context,students,marks,save,saveSettings,saveRule,saveLayout,identity};
}
