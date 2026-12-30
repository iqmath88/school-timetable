// Calculation rules of the mark register. Marks are whole numbers; every average rounds half up.
export const FIELDS=['m11','m12','mid','m21','m22','final_exam','second_round','third_round'];
export const PASS=50;
export const DEFAULTS={third_round:false,individual_min:90,general_average:85,general_min:75,retake_limit:3,excluded_subjects:[],subject_order:[]};
// The usual order on an Iraqi result sheet, used until the school arranges its own.
const USUAL=['الاسلامية','العربية','الانكليزية','الرياضيات','الاجتماعيات','الفيزياء','الكيمياء','الاحياء','الحاسوب','جرائم','الاخلاقية','الفنية','الرياضه'];
const plain=name=>String(name).replace(/[أإآ]/g,'ا').replace(/ة/g,'ه');
const usualRank=name=>{const n=plain(name),i=USUAL.findIndex(word=>n.includes(plain(word)));return i<0?USUAL.length:i;};
export function orderSubjects(subjects,order=[]){
  const chosen=new Map((order||[]).map((id,i)=>[id,i])),rank=s=>chosen.has(s.id)?chosen.get(s.id):chosen.size+usualRank(s.name);
  return [...subjects].sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name,'ar'));
}
// Stages that end with a ministerial exam have no exemption.
export const exemptionLevel=level=>[1,2,4,5].includes(Number(level));
const has=v=>v!==null&&v!==undefined&&v!=='';
export const mean=(...v)=>v.every(has)?Math.floor(v.reduce((a,b)=>a+Number(b),0)/v.length+0.5):null;
// Accepts Arabic or Latin digits; returns null for empty and NaN for anything else out of range.
export function parseMark(text){
  const s=String(text??'').trim().replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  if(!s)return null;return /^\d{1,3}$/.test(s)&&Number(s)<=100?Number(s):NaN;
}
export function averages(m={}){
  const term1=mean(m.m11,m.m12),term2=mean(m.m21,m.m22);
  return {term1,term2,annual:mean(term1,m.mid,term2)};
}
// general: the student already holds the general exemption.
// barred: failed in too many subjects to sit the later rounds.
export function subjectResult(m={},{level,settings=DEFAULTS,general=false,barred=false}={}){
  const a=averages(m),out={...a,exempt:false,final:null,state:'incomplete',round:1};
  if(a.annual===null)return out;
  if(exemptionLevel(level)&&(general||a.annual>=settings.individual_min))return {...out,exempt:true,final:a.annual,state:'pass'};
  const first=mean(a.annual,m.final_exam);if(first===null)return out;
  let final=first,round=1;
  if(barred&&final<PASS)return {...out,final,round,state:'fail'};
  if(final<PASS&&has(m.second_round)){final=mean(a.annual,m.second_round);round=2;}
  if(final<PASS&&round===2&&settings.third_round&&has(m.third_round)){final=mean(a.annual,m.third_round);round=3;}
  const last=settings.third_round?3:2;
  return {...out,final,round,state:final>=PASS?'pass':round<last?'retake':'fail'};
}
// The general exemption looks at every counted subject, so all of them must have an annual mark.
export function generalExemption(subjects,marksBySubject,{level,settings=DEFAULTS}){
  if(!exemptionLevel(level)||!subjects.length)return false;
  const annual=subjects.map(s=>averages(marksBySubject[s.id]).annual);
  if(annual.some(v=>v===null))return false;
  return annual.reduce((a,b)=>a+b,0)/annual.length>=settings.general_average&&Math.min(...annual)>=settings.general_min;
}
export function studentResult(subjects,marksBySubject,{level,settings=DEFAULTS}){
  const counted=orderSubjects(subjects,settings.subject_order).filter(s=>!(settings.excluded_subjects||[]).includes(s.id));
  const general=generalExemption(counted,marksBySubject,{level,settings});
  const build=barred=>counted.map(s=>({subject:s,marks:marksBySubject[s.id]||{},...subjectResult(marksBySubject[s.id],{level,settings,general,barred})}));
  // Counted on the first round only, so marks of a later round cannot lift the bar.
  const firstFails=counted.filter(s=>{const r=subjectResult({...marksBySubject[s.id],second_round:null,third_round:null},{level,settings,general});return r.final!==null&&r.final<PASS;});
  const barred=firstFails.length>(settings.retake_limit??DEFAULTS.retake_limit);
  const rows=build(barred);
  const names=state=>rows.filter(r=>r.state===state).map(r=>r.subject.name);
  const state=barred?'fail':!rows.length||names('incomplete').length?'incomplete':names('fail').length?'fail':names('retake').length?'retake':'pass';
  return {rows,general,barred,state,retake:names('retake'),failed:names('fail')};
}
export function resultText(result){
  if(result.state==='pass')return result.general?'ناجح — معفو إعفاءً عاماً':'ناجح';
  if(result.state==='retake')return 'مكمل في: '+result.retake.join('، ');
  if(result.state==='fail')return 'راسب في: '+result.failed.join('، ');
  return 'النتيجة غير مكتملة';
}
