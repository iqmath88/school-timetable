// The administration says who is regular, external or dropped: one choice beside each name, saved at once.
import {STUDY,droppedCandidates} from './study.mjs';
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};
export function mountStudyType(host,api){
  const section=el('select'),list=el('div'),status=el('p'),count=el('p');status.setAttribute('role','status');section.setAttribute('aria-label','شعبة نوع الدراسة');
  let students=[];
  const inSection=()=>students.filter(s=>s.section_id===section.value&&s.status==='active').sort((a,b)=>a.name.localeCompare(b.name,'ar'));
  function tally(){const n={regular:0,external:0,dropped:0};for(const s of inSection())n[s.study_type||'regular']++;
    count.textContent=Object.entries(STUDY).map(([k,v])=>v+': '+n[k]).join(' — ');}
  function render(){
    list.replaceChildren(...inSection().map((s,i)=>{
      const pick=el('select');pick.append(...Object.entries(STUDY).map(([v,t])=>new Option(t,v)));pick.value=s.study_type||'regular';pick.setAttribute('aria-label','نوع دراسة '+s.name);
      pick.onchange=async()=>{const before=s.study_type||'regular';pick.disabled=true;status.textContent='جارٍ الحفظ…';
        try{Object.assign(s,await api.setStudyType(s.id,pick.value));status.textContent='حُفظ: '+s.name+' — '+STUDY[pick.value];tally();}
        catch(e){pick.value=before;status.textContent='لم يُحفظ: '+e.message;}
        finally{pick.disabled=false;}};
      const name=el('span',{textContent:(i+1)+'. '+s.name});name.style.cssText='flex:1;min-width:10em';
      const row=el('div',{},name,pick);row.style.cssText='display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:6px;border-bottom:1px solid #d5dce5';pick.style.cssText='min-height:44px;font-size:16px';return row;}));
    tally();
  }
  const load=async()=>{status.textContent='جارٍ التحميل…';
    try{const [all,sections]=await Promise.all([api.managedStudents(),api.listSections()]);students=all;
      const chosen=section.value;section.replaceChildren(...sections.map(s=>new Option(s.label,s.id)));if(chosen)section.value=chosen;render();status.textContent='';}
    catch(e){status.textContent='تعذر التحميل: '+e.message;}};
  section.onchange=render;
  // The system finds who meets the rule; the administration confirms each name.
  const found=el('div'),check=el('button',{type:'button',textContent:'من تنطبق عليه قاعدة الترك؟',onclick:async()=>{
    check.disabled=true;found.textContent='جارٍ الفحص…';
    try{
      const {name:year,start_date}=await api.academicYear(),today=new Date(Date.now()+3*3600000).toISOString().slice(0,10);
      const [all,changes,records]=await Promise.all([api.managedStudents(),api.sectionChanges(),api.attendanceRange(year.slice(0,4)+'-09-01',today)]);
      const {candidates,last}=droppedCandidates(all,changes,records,start_date),labels=new Map((await api.listSections()).map(s=>[s.id,s.label]));
      const note=el('p',{textContent:(candidates.length?candidates.length+' طالباً لم يحضر أي يوم منذ بدء الدوام، ومضى على بدئه أكثر من 30 يوماً.':'لا يوجد طالب تنطبق عليه القاعدة (أكثر من 30 يوماً دون أي حضور).')+(last?' آخر يوم غياب مدخل: '+last+'.':' لا يوجد غياب مدخل.')});
      found.replaceChildren(note,...candidates.map(c=>{
        const mark=el('button',{type:'button',textContent:'سجّله تاركاً',onclick:async()=>{
          mark.disabled=true;
          try{await api.setStudyType(c.id,'dropped');mark.textContent='سُجل تاركاً';await load();}
          catch(e){mark.disabled=false;status.textContent='لم يُحفظ: '+e.message;}}});
        mark.style.cssText='min-height:44px';
        const row=el('div',{},el('span',{textContent:c.name+' — '+(labels.get(c.section_id)||'')+' — '+c.absent+' يوم غياب مدخل '}),mark);row.style.cssText='padding:6px;border-bottom:1px solid #d5dce5';return row;}));
    }catch(e){found.textContent='تعذر الفحص: '+e.message;}
    finally{check.disabled=false;}
  }});
  check.style.cssText='min-height:44px';
  host.replaceChildren(el('summary',{textContent:'نوع الدراسة: منتظم / انتساب / تارك'}),
    el('p',{textContent:'طالب الانتساب لا يُسجل له غياب ولا نشاط يومي. التارك لا يُسجل له غياب ولا درجات.'}),check,found,section,count,status,list);
  host.addEventListener('toggle',()=>{if(host.open)load();});
}
