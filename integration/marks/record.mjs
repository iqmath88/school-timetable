// The shape of the teacher's own record, shared by the entry screen and the printed sheet.
import {usesFixedRecord,usesEnglishRecord,englishParts,usesArabicRecord,ARABIC_PARTS,usesIslamicRecord,ISLAMIC_PARTS,islamicTotals,FIXED_PARTS,MONTHS,monthMark,dailyMean,averages,parseMark} from './marks-core.mjs';
const ORDINAL={1:'الأول',2:'الثاني',3:'الثالث'};
export const monthTitle=month=>'الفصل '+ORDINAL[month[1]]+' — الشهر '+ORDINAL[month[2]];
export function recordConfig(subjectName,layout,level){
  // sheet: a layout taken from the school's paper, which the teacher does not change.
  if(usesEnglishRecord(subjectName,level))return {fixed:false,sheet:'english',method:'sum',parts:englishParts(level)};
  if(usesArabicRecord(subjectName,level))return {fixed:false,sheet:'arabic',method:'sum',parts:ARABIC_PARTS};
  if(usesIslamicRecord(subjectName))return {fixed:false,sheet:'islamic',method:'islamic',parts:ISLAMIC_PARTS};
  const fixed=usesFixedRecord(subjectName);
  return fixed?{fixed,parts:FIXED_PARTS}:{fixed,method:layout?.method,parts:layout?.parts||[]};
}
// Columns in paper order. Each is a part of a month, a stored mark, or something computed.
export function recordColumns(cfg,rules={}){
  if(cfg.sheet==='english')return englishColumns(cfg,rules);
  if(cfg.sheet==='arabic')return arabicColumns(cfg,rules);
  if(cfg.sheet==='islamic')return islamicColumns(cfg,rules);
  const out=[];
  for(const term of [1,2]){
    for(const n of [1,2,3]){
      const month='m'+term+n;if(n===3&&!rules?.[term])continue;
      const group=monthTitle(month);
      // A subject with no columns of its own yet has just the month's mark.
      if(!cfg.parts.length){out.push({col:month,kind:'field',field:month,label:'الشهر '+ORDINAL[n],long:group,group});continue;}
      for(const part of cfg.parts){
        if(cfg.fixed&&part.id==='exam')out.push({col:month+'.daily',kind:'daily',month,label:'معدل اليومي',long:group+' — معدل اليومي',group});
        out.push({col:month+'.'+part.id,kind:'part',month,part,label:part.label+(cfg.fixed||part.max===100?'':' ('+part.max+')'),long:group+' — '+part.label,group});
      }
      out.push({col:month,kind:'month',month,label:'الشهر '+ORDINAL[n],long:group+' — الشهر '+ORDINAL[n],group});
    }
    out.push({col:'term'+term,kind:'term',term,label:'معدل الفصل '+ORDINAL[term],long:'معدل الفصل '+ORDINAL[term]});
    if(term===1)out.push({col:'mid',kind:'field',field:'mid',label:'درجة نصف السنة',long:'نصف السنة'});
  }
  out.push({col:'annual',kind:'annual',label:'السعي السنوي',long:'السعي السنوي'});
  return out;
}
// The English sheet keeps its own headings: semester, then exam, then the parts and their totals.
const SEMESTER={1:'1st Semester',2:'2nd Semester'};
function englishColumns(cfg,rules){
  const out=[];
  for(const term of [1,2]){
    const top=SEMESTER[term];
    for(const n of [1,2,3]){
      const month='m'+term+n;if(n===3&&!rules?.[term])continue;
      const group='M.Exam '+n,name=top+' — '+group+' — ';
      // The three skills have their own total before the month's exam.
      const skills=cfg.parts.filter(p=>p.id!=='p4').reduce((a,p)=>a+p.max,0),total='Total '+skills;
      for(const part of cfg.parts){
        if(part.id==='p4')out.push({col:month+'.sub',kind:'sub',month,max:skills,calc:own=>['p1','p2','p3'].every(id=>has(own[id]))?Number(own.p1)+Number(own.p2)+Number(own.p3):'',label:total,long:name+total,group,top});
        out.push({col:month+'.'+part.id,kind:'part',month,part,label:part.label+' '+part.max,long:name+part.label+' '+part.max,group,top});
      }
      out.push({col:month,kind:'month',month,label:'Total 100',long:name+'Total 100',group,top});
    }
    const label=rules?.[term]==='all3'?'Total 300/3':'Total 200/2';
    out.push({col:'term'+term,kind:'term',term,label,long:top+' — '+label,top});
    if(term===1)out.push({col:'mid',kind:'field',field:'mid',label:'Mid Year Exam 100',long:'Mid Year Exam 100'});
  }
  out.push({col:'annual',kind:'annual',label:'Total 300/3',long:'Total 300/3'});
  return out;
}
function arabicColumns(cfg,rules){
  const out=[];
  for(const term of [1,2]){
    const top='الفصل '+ORDINAL[term];
    for(const n of [1,2,3]){
      const month='m'+term+n;if(n===3&&!rules?.[term])continue;
      const group='امتحان الشهر '+ORDINAL[n],name=monthTitle(month)+' — ';
      for(const part of cfg.parts)out.push({col:month+'.'+part.id,kind:'part',month,part,label:part.label+' '+part.max,long:name+part.label+' '+part.max,group,top});
      out.push({col:month,kind:'month',month,label:'درجة الشهر '+ORDINAL[n],long:name+'درجة الشهر',group,top});
    }
    out.push({col:'term'+term,kind:'term',term,label:'معدل الفصل '+ORDINAL[term],long:'معدل الفصل '+ORDINAL[term],top});
    if(term===1)out.push({col:'mid',kind:'field',field:'mid',label:'درجة نصف السنة',long:'نصف السنة'});
  }
  out.push({col:'annual',kind:'annual',label:'السعي السنوي',long:'السعي السنوي'});
  return out;
}
function islamicColumns(cfg,rules){
  const out=[],[quran,islamic,written,spoken]=cfg.parts;
  for(const term of [1,2]){
    const top='الفصل '+ORDINAL[term];
    for(const n of [1,2,3]){
      const month='m'+term+n;if(n===3&&!rules?.[term])continue;
      const group='الشهر '+ORDINAL[n],name=monthTitle(month)+' — ';
      const part=p=>out.push({col:month+'.'+p.id,kind:'part',month,part:p,label:p.label+' '+p.max,long:name+p.label+' '+p.max,group,top});
      const total=(key,max,label)=>out.push({col:month+'.'+key,kind:'sub',month,max,calc:own=>islamicTotals(own)[key]??'',label:label+' '+max,long:name+label+' '+max,group,top});
      part(quran);part(islamic);total('oral',100,'مجموع الشفهي');part(written);part(spoken);total('total',100,'مجموع الشهر');
      out.push({col:month,kind:'month',month,label:'معدل الشهر '+ORDINAL[n],long:name+'معدل الشهر',group,top});
    }
    out.push({col:'term'+term,kind:'term',term,label:'معدل الفصل '+ORDINAL[term],long:'معدل الفصل '+ORDINAL[term],top});
    if(term===1)out.push({col:'mid',kind:'field',field:'mid',label:'درجة نصف السنة',long:'نصف السنة'});
  }
  out.push({col:'annual',kind:'annual',label:'السعي السنوي',long:'السعي السنوي'});
  return out;
}
const has=v=>v!==null&&v!==undefined&&v!=='';
// The columns an external student does not have: the daily marks and their mean.
export const isDaily=column=>column.kind==='daily'||column.kind==='part'&&['d1','d2'].includes(column.part.id);
// What a column shows for a saved row. Marks saved before the record existed are the month's exam.
export function recordValue(column,stored={},rules={}){
  const detail=stored.detail||{};
  if(column.kind==='field')return stored[column.field]??'';
  if(column.kind==='month')return stored[column.month]??'';
  if(column.kind==='sub')return column.calc(detail[column.month]||{});
  if(column.kind==='daily')return dailyMean(detail[column.month])??'';
  if(column.kind==='part'){const own=detail[column.month];return own?own[column.part.id]??'':column.part.id==='exam'?stored[column.month]??'':'';}
  return averages(stored,rules)[column.kind==='annual'?'annual':'term'+column.term]??'';
}
const parsePart=(text,max)=>{const v=parseMark(text);return v!==null&&v>max?NaN:v;};
// Turns typed text into the row to save. typed: {column key: text} for the inputs on screen.
export function readRow(columns,typed,stored,cfg,fields){
  const values=Object.fromEntries(fields.map(f=>[f,stored[f]??null])),detail=structuredClone(stored.detail||{}),months={};
  let invalid=false;
  for(const c of columns){
    if(!(c.col in typed))continue;
    if(c.col==='note'){const note=typed.note.trim();if(note)detail.note=note;else delete detail.note;continue;}
    const value=c.kind==='part'?parsePart(typed[c.col],c.part.max):parseMark(typed[c.col]);
    if(Number.isNaN(value))invalid=true;
    if(c.kind==='part'){const parts=months[c.month]||={};if(value!==null&&!Number.isNaN(value))parts[c.part.id]=value;}
    else values[c.field]=Number.isNaN(value)?null:value;
  }
  for(const [month,parts] of Object.entries(months)){
    const before=stored.detail?.[month];
    // Untouched: a saved exam mark alone must not look like a change.
    if(!before&&Object.keys(parts).every(k=>k==='exam')&&(cfg.fixed)){values[month]=parts.exam??null;continue;}
    if(!Object.keys(parts).length){delete detail[month];values[month]=before?null:stored[month]??null;continue;}
    if(cfg.fixed&&Object.keys(parts).every(k=>k==='exam')){delete detail[month];values[month]=parts.exam;continue;}
    detail[month]=parts;
    const mark=monthMark(parts,cfg);values[month]=mark===undefined?stored[month]??null:mark;
  }
  return {values,detail,invalid};
}
const stable=v=>v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>k+':'+stable(v[k])).join(',')+'}':JSON.stringify(v??null);
export const sameDetail=(a,b)=>stable(a||{})===stable(b||{});
// In the administration's register a month made by the teacher's record is not typed over.
export const decidedByRecord=(stored,month,cfg)=>MONTHS.includes(month)&&monthMark(stored?.detail?.[month],cfg)!==undefined;
