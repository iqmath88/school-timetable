// One subject's mark register on paper: A4 landscape, drawn on a canvas so Arabic prints as shown.
import {subjectResult} from './marks-core.mjs';
import {recordColumns,recordValue,isDaily} from './record.mjs';
import {named} from '../students/study.mjs';
import {pdfCore,loadLogo} from './cards.mjs';
const W=841.89,H=595.28,SCALE=2.2,INK='#0f2a75',GOLD='#b08a2e',PER_PAGE=22;

// The administration's register: month marks, term averages, the year and its notes.
export function registerTable({students,marks,level,settings,rules={}}){
  const results=students.map(s=>({student:s,m:marks[s.id]||{},r:subjectResult(marks[s.id]||{},{level,settings,rules})}));
  const columns=[['ت',22],['اسم الطالب',140],['الشهر الأول',36,'month'],['الشهر الثاني',36,'month'],...(rules[1]?[['الشهر الثالث',36,'month']]:[]),['معدل الفصل الأول',38,'calc'],['نصف السنة',36],
    ['الشهر الأول',36,'month'],['الشهر الثاني',36,'month'],...(rules[2]?[['الشهر الثالث',36,'month']]:[]),['معدل الفصل الثاني',38,'calc'],['السعي السنوي',38,'calc'],['امتحان آخر السنة',40],['الدرجة النهائية',40,'final'],['الملاحظات',78,'note']];
  const rows=results.map(({student,m,r},i)=>student.study_type==='dropped'?[i+1,named(student.full_name,student),...columns.slice(2).map(c=>c[2]==='note'?'منقطع':'')]:[i+1,named(student.full_name,student),m.m11,m.m12,...(rules[1]?[m.m13]:[]),r.term1,m.mid,m.m21,m.m22,...(rules[2]?[m.m23]:[]),r.term2,r.annual,
    r.exempt?'معفو':m.final_exam,r.final,m.detail?.note||'']);
  return {columns,rows};
}

// One identity for both sheets: the same header, colours, boxes and signatures.
const NAME='#eef1fb',HEAD='#e3e9f8',GROUP='#d3ddf3',CALC='#eeeeef',LINE='#b4bace',ROW=17.2;
function sheet(c,title,{school,year,section,subject,teacher,principal,logo,page,pages}){
  const text=(value,x,y,{size=10,bold=false,color='#111',align='center',max}={})=>{c.font=(bold?'bold ':'')+size+'px Arial';c.fillStyle=color;c.textAlign=align;c.fillText(String(value??''),x,y,max);};
  const fit=(cx,cy,size)=>{const k=size/Math.max(logo.naturalWidth,logo.naturalHeight),w=logo.naturalWidth*k,h=logo.naturalHeight*k;c.drawImage(logo,cx-w/2,cy-h/2,w,h);};
  const cell=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h);c.strokeStyle=LINE;c.lineWidth=.6;c.strokeRect(x,y,w,h);};
  const box=(x,y,w,h,r=4.5)=>{c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();
    c.fillStyle='#fff';c.fill();c.strokeStyle='#7d8bb5';c.lineWidth=.8;c.stroke();};
  // Words wrapped to a width, centred; turned on their side for narrow columns.
  const label=(value,x,y,w,h,{turn=false,size=8.5}={})=>{
    c.save();c.translate(x+w/2,y+h/2);if(turn)c.rotate(-Math.PI/2);
    const across=turn?h:w,down=turn?w:h,lines=[];c.font='bold '+size+'px Arial';
    for(const word of String(value).split(' ')){const last=lines.at(-1);if(last&&c.measureText(last+' '+word).width<=across-3)lines[lines.length-1]=last+' '+word;else lines.push(word);}
    const gap=Math.min(size+1,(down-2)/lines.length);
    lines.forEach((line,i)=>text(line,0,(i-(lines.length-1)/2)*gap,{size:Math.min(size,gap),bold:true,color:INK,max:across-2}));c.restore();};
  // A mark in its box, an average on grey, or a name on its tint.
  const mark=(x,y,w,value,{computed=false,boxed=!computed,low=false}={})=>{
    cell(x,y,w,ROW,computed?CALC:'#fff');if(boxed)box(x+2.5,y+1.7,w-5,ROW-3.4);
    text(value??'',x+w/2,y+ROW/2,{size:9.5,bold:computed,color:low?'#b42318':computed?'#14214d':'#111',max:w-6});};
  const person=(right,y,serial,nameWidth,number,name)=>{
    cell(right-serial,y,serial,ROW,'#fff');text(number,right-serial/2,y+ROW/2,{size:9.5});
    cell(right-serial-nameWidth,y,nameWidth,ROW,NAME);text(name,right-serial-6,y+ROW/2,{size:9.5,color:'#14214d',align:'right',max:nameWidth-10});};
  c.direction='rtl';c.textBaseline='middle';c.fillStyle='#fff';c.fillRect(0,0,W,H);
  for(const [i,v] of ['جمهورية العراق','وزارة التربية',school].entries())text(v,W-28,24+i*15,{bold:true,color:INK,align:'right',max:230});
  for(const [i,v] of ['العام الدراسي: '+String(year).replace('-','–'),'الصف والشعبة: '+section,'المادة: '+subject].entries())text(v,230,24+i*15,{align:'right',max:200});
  if(logo)fit(W/2,37,50);
  text(title,W/2,74,{size:15,bold:true,color:INK});
  c.fillStyle=INK;c.fillRect(28,86,W-56,2);c.fillStyle=GOLD;c.fillRect(28,90,W-56,1);
  const foot=()=>{
    if(logo){c.save();c.globalAlpha=.07;fit(W/2,H/2+20,280);c.restore();}
    // Signatures at the foot of every page.
    for(const [at,role,name] of [[W-170,'مدرس المادة',teacher],[170,'مدير المدرسة',principal]]){
      text(role+': '+(name||'....................'),at,H-48,{size:11.5,bold:true,color:INK,max:300});text('التوقيع: ..................',at,H-27,{color:'#555'});}
    text('صفحة '+page+' من '+pages,W/2,H-20,{size:9,color:'#555'});
  };
  return {text,cell,label,mark,person,foot};
}

export function drawPage(c,{columns,rows},info){
  const p=sheet(c,'سجل الوسيط',info),total=columns.reduce((n,x)=>n+x[1],0),k=(W-56)/total,groupH=13,head=43;
  // Each term's columns sit under its name.
  let y=96,x=W-28,term=1,spanRight=0;
  for(const [label,width] of columns){const w=width*k;x-=w;
    const inTerm=label.startsWith('الشهر')||label.startsWith('معدل الفصل'),top=inTerm?y+groupH:y,height=inTerm?head-groupH:head;
    if(inTerm&&!spanRight)spanRight=x+w;
    p.cell(x,top,w,height,HEAD);p.label(label,x,top,w,height);
    if(label.startsWith('معدل الفصل')){p.cell(x,y,spanRight-x,groupH,GROUP);p.text(term===1?'الفصل الأول':'الفصل الثاني',(spanRight+x)/2,y+groupH/2,{size:9,bold:true,color:INK});term++;spanRight=0;}}
  y+=head;
  rows.forEach(values=>{let right=W-28;p.person(right,y,columns[0][1]*k,columns[1][1]*k,values[0],values[1]);right-=(columns[0][1]+columns[1][1])*k;
    values.slice(2).forEach((v,i)=>{const [,width,kind]=columns[i+2],w=width*k;right-=w;
      p.mark(right,y,w,v,{computed:kind==='calc'||kind==='final',boxed:!['calc','final','note'].includes(kind),low:typeof v==='number'&&v<50});});y+=ROW;});
  p.foot();
}

async function renderPages(table,register,draw){
  const core=await pdfCore(),canvas=document.createElement('canvas');
  canvas.width=Math.round(W*SCALE);canvas.height=Math.round(H*SCALE);
  const c=canvas.getContext('2d');if(!c)throw Error('تعذر الرسم على هذا الجهاز');
  const logo=await loadLogo(register.logo),pages=Math.max(1,Math.ceil(table.rows.length/PER_PAGE)),images=[];
  try{
    for(let i=0;i<pages;i++){
      c.setTransform(SCALE,0,0,SCALE,0,0);draw(c,{columns:table.columns,rows:table.rows.slice(i*PER_PAGE,(i+1)*PER_PAGE)},{...register,logo,page:i+1,pages});
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92));if(!blob)throw Error('تعذر إنشاء الصفحة');
      images.push({bytes:new Uint8Array(await blob.arrayBuffer()),width:canvas.width,height:canvas.height});
    }
    return core.pdfFromJpegs(images,{landscape:true});
  }finally{canvas.width=canvas.height=1;}
}

// The teacher's own record: every month's parts under its name, in the same identity.
export function recordTable({students,marks,rules={},config}){
  const columns=recordColumns(config,rules);
  return {columns,rows:students.map((s,i)=>[i+1,named(s.full_name,s),...columns.map(c=>s.study_type==='dropped'?'':s.study_type==='external'&&isDaily(c)?'انتساب':recordValue(c,marks[s.id]||{},rules))])};
}

export function drawRecordPage(c,{columns,rows},info){
  const paper=columns.some(col=>col.top),tint={month:'#fff0c7',annual:'#c9d5f2'};
  const p=sheet(c,'سجل المدرس',info),serial=20,name=columns.length>28?100:columns.length>20?110:150,w=(W-56-serial-name)/columns.length,groupH=paper?13:14,head=paper?66:56,topH=paper?groupH:0;
  let y=paper?94:96;const right=W-28;
  p.cell(right-serial,y,serial,head,HEAD);p.label('ت',right-serial,y,serial,head,{size:10});
  p.cell(right-serial-name,y,name,head,HEAD);p.label('اسم الطالب',right-serial-name,y,name,head,{size:10});
  let x=right-serial-name;
  columns.forEach((col,i)=>{x-=w;
    const short=col.kind==='part'&&col.part.id==='exam'?'درجة الشهر':col.label,fill=paper&&tint[col.kind]||HEAD;
    // One heading over every neighbouring column that shares it.
    const span=(key,at)=>{if(!col[key]||columns[i-1]?.[key]===col[key]&&columns[i-1]?.top===col.top)return;let n=1;while(columns[i+n]?.[key]===col[key]&&columns[i+n]?.top===col.top)n++;
      p.cell(x+w-n*w,at,n*w,groupH,GROUP);p.text(col[key],x+w-n*w/2,at+groupH/2,{size:8,bold:true,color:INK,max:n*w-3});};
    const used=(col.top?topH:0)+(col.group?groupH:0);
    p.cell(x,y+used,w,head-used,fill);p.label(short,x,y+used,w,head-used,{turn:true,size:col.group?7.5:8.5});
    span('top',y);span('group',y+topH);});
  y+=head;
  for(const values of rows){
    p.person(right,y,serial,name,values[0],values[1]);let at=right-serial-name;
    columns.forEach((col,i)=>{at-=w;const v=values[i+2],computed=!['part','field'].includes(col.kind),max=col.kind==='part'?col.part.max:col.kind==='sub'?col.max:100;
      p.mark(at,y,w,v,{computed,low:typeof v==='number'&&v<50&&max===100});});
    y+=ROW;
  }
  p.foot();
}

export const renderRegister=register=>renderPages(registerTable(register),register,drawPage);
export const renderRecord=register=>renderPages(recordTable(register),register,drawRecordPage);
