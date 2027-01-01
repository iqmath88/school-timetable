// Calculation rules of the mark register. Marks are whole numbers; every average rounds half up.
export const FIELDS=['m11','m12','m13','mid','m21','m22','m23','final_exam','second_round','third_round','decision'];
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
// A term is two months, unless its teacher added a third: all three, or the best two of those sat.
function termMean(m,term,method){
  const months=[m['m'+term+'1'],m['m'+term+'2']];
  if(method!=='all3'&&method!=='best2')return mean(...months);
  months.push(m['m'+term+'3']);
  if(method==='all3')return mean(...months);
  const sat=months.filter(has).map(Number).sort((a,b)=>b-a);
  return sat.length<2?null:mean(sat[0],sat[1]);
}
export function averages(m={},rules={}){
  const term1=termMean(m,1,rules?.[1]),term2=termMean(m,2,rules?.[2]);
  return {term1,term2,annual:mean(term1,m.mid,term2)};
}
// general: the student already holds the general exemption.
// barred: failed in too many subjects to sit the later rounds.
// Decision marks are added to the grade of whichever round the student has reached.
export function subjectResult(m={},{level,settings=DEFAULTS,general=false,barred=false,rules={}}={}){
  const a=averages(m,rules),out={...a,exempt:false,first:null,final:null,decision:0,state:'incomplete',round:1};
  if(a.annual===null)return out;
  if(exemptionLevel(level)&&(general||a.annual>=settings.individual_min))return {...out,exempt:true,final:a.annual,state:'pass'};
  const first=mean(a.annual,m.final_exam);if(first===null)return out;
  const added=has(m.decision)?Number(m.decision):0,boost=v=>Math.min(100,v+added);
  let raw=first,round=1;
  const done=state=>({...out,first,final:boost(raw),decision:boost(raw)-raw,round,state});
  if(barred&&boost(raw)<PASS)return done('fail');
  if(boost(raw)<PASS&&has(m.second_round)){raw=mean(a.annual,m.second_round);round=2;}
  if(boost(raw)<PASS&&round===2&&settings.third_round&&has(m.third_round)){raw=mean(a.annual,m.third_round);round=3;}
  const last=settings.third_round?3:2;
  return done(boost(raw)>=PASS?'pass':round<last?'retake':'fail');
}
// The general exemption looks at every counted subject, so all of them must have an annual mark.
export function generalExemption(subjects,marksBySubject,{level,settings=DEFAULTS,rules={}}){
  if(!exemptionLevel(level)||!subjects.length)return false;
  const annual=subjects.map(s=>averages(marksBySubject[s.id],rules?.[s.id]).annual);
  if(annual.some(v=>v===null))return false;
  return annual.reduce((a,b)=>a+b,0)/annual.length>=settings.general_average&&Math.min(...annual)>=settings.general_min;
}
// rules: {subjectId:{1:method,2:method}} for the student's section.
export function studentResult(subjects,marksBySubject,{level,settings=DEFAULTS,rules={}}){
  const counted=orderSubjects(subjects,settings.subject_order).filter(s=>!(settings.excluded_subjects||[]).includes(s.id));
  const general=generalExemption(counted,marksBySubject,{level,settings,rules});
  const build=barred=>counted.map(s=>({subject:s,marks:marksBySubject[s.id]||{},...subjectResult(marksBySubject[s.id],{level,settings,general,barred,rules:rules?.[s.id]})}));
  // Counted on the first round only, so marks of a later round cannot lift the bar.
  const firstFails=counted.filter(s=>{const r=subjectResult({...marksBySubject[s.id],second_round:null,third_round:null},{level,settings,general,rules:rules?.[s.id]});return r.final!==null&&r.final<PASS;});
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

// ---- The teacher's own record. Its parts make each month's mark, which is what the administration's register shows. ----
export const MONTHS=['m11','m12','m13','m21','m22','m23'];
// These subjects share one fixed layout: two daily marks and the month's exam. The others set their own columns.
const FIXED_SUBJECTS=['رياضيات','كيمياء','فيزياء','اجتماعيات','جرائم','احياء'];
export const usesFixedRecord=name=>FIXED_SUBJECTS.some(word=>plain(name).includes(word));
export const FIXED_PARTS=[{id:'d1',label:'يومي 1',max:100},{id:'d2',label:'يومي 2',max:100},{id:'exam',label:'درجة الشهر',max:100}];
// English has the school's own paper sheets: four parts that add up to the month. The sixth year weighs them differently.
export const usesEnglishRecord=(name,level)=>/(انكليز|انگليز|انجليز)/.test(plain(name))&&Number(level)>=1&&Number(level)<=6;
const parts=(...max)=>['Reading','Speaking','Listening','M.Exam'].map((label,i)=>({id:'p'+(i+1),label,max:max[i]}));
export const englishParts=level=>Number(level)===6?parts(5,5,10,80):parts(10,10,10,70);
// Arabic in the fourth and fifth scientific years: the school's sheet splits each month into four branches.
export const usesArabicRecord=(name,level)=>/عربي/.test(plain(name))&&(Number(level)===4||Number(level)===5);
export const ARABIC_PARTS=[{id:'p1',label:'القواعد',max:35},{id:'p2',label:'الأدب',max:30},{id:'p3',label:'الإنشاء',max:25},{id:'p4',label:'المطالعة',max:10}];
// Islamic education, every year: two oral marks of 50 give an oral total of 100; the written exam of 90 with
// its own oral mark of 10 gives the month's total; the month's mark is the mean of the two totals.
export const usesIslamicRecord=name=>/اسلامي/.test(plain(name));
export const ISLAMIC_PARTS=[{id:'p1',label:'شفهي القرآن',max:50},{id:'p2',label:'شفهي الإسلامية',max:50},{id:'p3',label:'درجة التحريري',max:90},{id:'p4',label:'درجة الشفهي',max:10}];
export function islamicTotals(detail){
  const has=v=>v!==null&&v!==undefined&&v!=='',own=detail||{};
  const oral=has(own.p1)&&has(own.p2)?Number(own.p1)+Number(own.p2):null;
  const total=has(own.p3)&&has(own.p4)?Number(own.p3)+Number(own.p4):null;
  return {oral,total,mark:oral===null||total===null?null:Math.round((oral+total)/2)};
}
export const dailyMean=(detail={})=>{const v=[detail.d1,detail.d2].filter(has);return v.length?mean(...v):null;};
// undefined means "not decided by the parts": the stored month mark stays as it is.
export function monthMark(detail,{fixed,method,parts=[]}={}){
  if(!detail)return undefined;
  if(fixed){if(!has(detail.exam))return null;const daily=dailyMean(detail);return daily===null?Number(detail.exam):mean(daily,detail.exam);}
  if(method==='islamic')return parts.every(p=>has(detail[p.id])&&Number(detail[p.id])<=p.max)?islamicTotals(detail).mark:undefined;
  if(!parts.length||!parts.every(p=>has(detail[p.id])&&Number(detail[p.id])<=p.max))return undefined;
  const values=parts.map(p=>Number(detail[p.id]));
  return method==='mean'?mean(...values):Math.min(100,values.reduce((a,b)=>a+b,0));
}
export function layoutProblem({method,parts}){
  if(!['sum','mean'].includes(method))return 'اختر طريقة حساب معدل الشهر';
  if(!parts.length||parts.length>8)return 'عدد الأعمدة من 1 إلى 8';
  if(parts.some(p=>!p.label||p.label.length>30))return 'اكتب اسماً لكل عمود (حتى 30 حرفاً)';
  if(parts.some(p=>!Number.isInteger(p.max)||p.max<1||p.max>100))return 'درجة كل عمود من 1 إلى 100';
  if(method==='sum'&&parts.reduce((a,p)=>a+p.max,0)!==100)return 'في طريقة المجموع يجب أن يكون مجموع الدرجات 100';
  if(method==='mean'&&parts.some(p=>p.max!==100))return 'في طريقة المعدل تكون درجة كل عمود من 100';
  return '';
}
