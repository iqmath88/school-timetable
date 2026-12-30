// A subject is renamed once: in the database first, then in this device's timetable copy.
// Publishing matches the two by name, so they must not drift apart.
export const norm=x=>String(x??'').normalize('NFC').trim().replace(/\s+/g,' ');
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};

export async function mountSubjectNames(host,{api,renameLocal}){
  const status=el('p'),list=el('div');status.setAttribute('role','status');
  host.replaceChildren(el('h3',{textContent:'تغيير اسم مادة في كل التطبيق'}),
    el('p',{textContent:'يغيّر الاسم في قاعدة البيانات وفي الجدول معاً. سجلات الغياب السابقة تبقى بالاسم الذي سُجّلت به.'}),status,list);
  let subjects=[],busy=false;
  async function load(){
    try{subjects=await api.centralSubjects();}catch(e){status.textContent='تعذر تحميل المواد: '+e.message;return;}
    list.replaceChildren(...subjects.map(row));
  }
  function row(subject){
    const input=el('input',{type:'text',value:subject.name,maxLength:80});input.setAttribute('aria-label','اسم المادة '+subject.name);input.style.cssText='flex:1;min-width:10em';
    const save=el('button',{type:'button',textContent:'تغيير',onclick:()=>rename(subject,input,save)});save.setAttribute('aria-label','تغيير اسم '+subject.name);
    const line=el('div',{},input,save);line.style.cssText='display:flex;gap:8px;align-items:center;max-width:520px;margin:4px 0';return line;
  }
  async function rename(subject,input,button){
    const next=norm(input.value),old=subject.name;
    if(busy)return;
    if(!next){status.textContent='اسم المادة مطلوب';return;}
    if(next===old){status.textContent='لم يتغير الاسم';return;}
    if(subjects.some(s=>s.id!==subject.id&&norm(s.name)===next)){status.textContent='توجد مادة بهذا الاسم';return;}
    if(!confirm('تغيير «'+old+'» إلى «'+next+'» في كل التطبيق؟'))return;
    busy=true;button.disabled=true;status.textContent='جارٍ التغيير…';
    try{
      await api.renameSubject(subject.id,next);
      const local=renameLocal(old,next);
      await load();
      status.textContent='صار اسم المادة «'+next+'»'+(local==='renamed'?' في قاعدة البيانات وفي الجدول.':local==='already'?' وهو مطابق لاسمها في الجدول.':local==='failed'?' في قاعدة البيانات، وتعذر حفظه في الجدول؛ غيّره هناك بالاسم نفسه.':' في قاعدة البيانات. لا توجد في جدول هذا الجهاز مادة باسمها السابق.');
    }catch(e){status.textContent='لم يتغير الاسم: '+e.message;button.disabled=false;}
    finally{busy=false;}
  }
  await load();
}
