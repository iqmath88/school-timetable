// The shape of the teacher's own record, shared by the entry screen and the printed sheet.
import {usesFixedRecord,FIXED_PARTS,MONTHS,monthMark,dailyMean,averages,parseMark} from './marks-core.mjs';
const ORDINAL={1:'الأول',2:'الثاني',3:'الثالث'};
export const monthTitle=month=>'الفصل '+ORDINAL[month[1]]+' — الشهر '+ORDINAL[month[2]];
export function recordConfig(subjectName,layout){
  const fixed=usesFixedRecord(subjectName);
  return fixed?{fixed,parts:FIXED_PARTS}:{fixed,method:layout?.method,parts:layout?.parts||[]};
}
// Columns in paper order. Each is a part of a month, a stored mark, or something computed.
export function recordColumns(cfg,rules={}){
  const out=[];
  for(const term of [1,2]){
    for(const n of [1,2,3]){
      const month='m'+term+n;if(n===3&&!rules?.[term])continue;
      const group=monthTitle(month);
      // A subject with no columns of its own yet has just the month's mark.
      if(!cfg.parts.length){out.push({col:month,kind:'field',field:month,label:'معدل الشهر '+ORDINAL[n],long:group,tone:'month',group});continue;}
      for(const part of cfg.parts){
        if(cfg.fixed&&part.id==='exam')out.push({col:month+'.daily',kind:'daily',month,label:'معدل اليومي',long:group+' — معدل اليومي',tone:'mean',group});
        out.push({col:month+'.'+part.id,kind:'part',month,part,label:part.label+(cfg.fixed||part.max===100?'':' ('+part.max+')'),long:group+' — '+part.label,tone:cfg.fixed&&part.id==='exam'?'exam':'part',group});
      }
      out.push({col:month,kind:'month',month,label:'معدل الشهر',long:group+' — معدل الشهر',tone:'month',group});
    }
    out.push({col:'term'+term,kind:'term',term,label:'معدل الفصل '+ORDINAL[term],long:'معدل الفصل '+ORDINAL[term],tone:'term'});
    if(term===1)out.push({col:'mid',kind:'field',field:'mid',label:'درجة نصف السنة',long:'نصف السنة',tone:'annual'});
  }
  out.push({col:'annual',kind:'annual',label:'السعي السنوي',long:'السعي السنوي',tone:'annual'});
  return out;
}
const has=v=>v!==null&&v!==undefined&&v!=='';
// What a column shows for a saved row. Marks saved before the record existed are the month's exam.
export function recordValue(column,stored={},rules={}){
  const detail=stored.detail||{};
  if(column.kind==='field')return stored[column.field]??'';
  if(column.kind==='month')return stored[column.month]??'';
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
