// The administration says who is regular, external or dropped: one choice beside each name, saved at once.
import {STUDY} from './study.mjs';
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
  host.replaceChildren(el('summary',{textContent:'نوع الدراسة: منتظم / انتساب / منقطع'}),
    el('p',{textContent:'طالب الانتساب لا يُسجل له غياب ولا نشاط يومي. المنقطع لا يُسجل له غياب ولا درجات.'}),section,count,status,list);
  host.addEventListener('toggle',()=>{if(host.open)load();});
}
