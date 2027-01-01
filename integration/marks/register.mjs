// One subject's mark register on paper: A4 landscape, drawn on a canvas so Arabic prints as shown.
import {subjectResult} from './marks-core.mjs';
import {recordColumns,recordValue} from './record.mjs';
import {pdfCore,loadLogo} from './cards.mjs';
const W=841.89,H=595.28,SCALE=2.2,INK='#0f2a75',GOLD='#b08a2e',PER_PAGE=22;

// The administration's register: month marks, term averages, the year and its notes.
export function registerTable({students,marks,level,settings,rules={}}){
  const results=students.map(s=>({student:s,m:marks[s.id]||{},r:subjectResult(marks[s.id]||{},{level,settings,rules})}));
  const columns=[['ت',22],['اسم الطالب',140],['معدل الشهر الأول',36,'month'],['معدل الشهر الثاني',36,'month'],...(rules[1]?[['معدل الشهر الثالث',36,'month']]:[]),['معدل الفصل الأول',38,'calc'],['نصف السنة',36],
    ['معدل الشهر الأول',36,'month'],['معدل الشهر الثاني',36,'month'],...(rules[2]?[['معدل الشهر الثالث',36,'month']]:[]),['معدل الفصل الثاني',38,'calc'],['السعي السنوي',38,'calc'],['امتحان آخر السنة',40],['الدرجة النهائية',40,'final'],['الملاحظات',78,'note']];
  const rows=results.map(({student,m,r},i)=>[i+1,student.full_name,m.m11,m.m12,...(rules[1]?[m.m13]:[]),r.term1,m.mid,m.m21,m.m22,...(rules[2]?[m.m23]:[]),r.term2,r.annual,
    r.exempt?'معفو':m.final_exam,r.final,m.detail?.note||'']);
  return {columns,rows};
}

export function drawPage(c,{columns,rows},{school,year,section,subject,teacher,principal,logo,page,pages}){
  const text=(value,x,y,{size=10,bold=false,color='#111',align='center',max}={})=>{c.font=(bold?'bold ':'')+size+'px Arial';c.fillStyle=color;c.textAlign=align;c.fillText(String(value??''),x,y,max);};
  const fit=(cx,cy,size)=>{const k=size/Math.max(logo.naturalWidth,logo.naturalHeight),w=logo.naturalWidth*k,h=logo.naturalHeight*k;c.drawImage(logo,cx-w/2,cy-h/2,w,h);};
  c.direction='rtl';c.textBaseline='middle';c.fillStyle='#fff';c.fillRect(0,0,W,H);
  for(const [i,v] of ['جمهورية العراق','وزارة التربية',school].entries())text(v,W-28,24+i*15,{bold:true,color:INK,align:'right',max:230});
  for(const [i,v] of ['العام الدراسي: '+String(year).replace('-','–'),'الصف والشعبة: '+section,'المادة: '+subject].entries())text(v,230,24+i*15,{align:'right',max:200});
  if(logo)fit(W/2,37,50);
  text('سجل الوسيط',W/2,74,{size:15,bold:true,color:INK});
  c.fillStyle=INK;c.fillRect(28,86,W-56,2);c.fillStyle=GOLD;c.fillRect(28,90,W-56,1);
  const total=columns.reduce((n,x)=>n+x[1],0),k=(W-56)/total,groupH=13,head=43,rowH=17.8;
  // Same look as the on-screen table: pale header, tinted names, grey averages and a rounded box for every mark.
  const cell=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h);c.strokeStyle='#b4bace';c.lineWidth=.6;c.strokeRect(x,y,w,h);};
  const box=(x,y,w,h,r=4.5)=>{c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();
    c.fillStyle='#fff';c.fill();c.strokeStyle='#7d8bb5';c.lineWidth=.8;c.stroke();};
  let y=96,x=W-28;
  // Each term's columns sit under its name.
  const termOf=label=>/الأول$|الثاني$|الثالث$/.test(label)&&label.startsWith('معدل الشهر');
  let term=1,spanRight=0,spanLeft=0;
  for(const [label,width] of columns){const w=width*k;x-=w;
    const inTerm=termOf(label)||label.startsWith('معدل الفصل'),top=inTerm?y+groupH:y,height=inTerm?head-groupH:head;
    if(inTerm&&!spanRight)spanRight=x+w;
    cell(x,top,w,height,'#e3e9f8');
    const words=label.split(' '),lines=[];c.font='bold 8.5px Arial';
    for(const word of words){const last=lines.at(-1);if(last&&c.measureText(last+' '+word).width<=w-3)lines[lines.length-1]=last+' '+word;else lines.push(word);}
    lines.forEach((line,i)=>text(line,x+w/2,top+height/2+(i-(lines.length-1)/2)*9.5,{size:8.5,bold:true,color:INK,max:w-2}));
    if(label.startsWith('معدل الفصل')){spanLeft=x;cell(spanLeft,y,spanRight-spanLeft,groupH,'#d3ddf3');text(term===1?'الفصل الأول':'الفصل الثاني',(spanRight+spanLeft)/2,y+groupH/2,{size:9,bold:true,color:INK});term++;spanRight=0;}}
  y+=head;
  rows.forEach((values,i)=>{let right=W-28;values.forEach((v,j)=>{const [,width,kind]=columns[j],w=width*k;right-=w;
    const computed=kind==='calc'||kind==='final';
    cell(right,y,w,rowH,j===1?'#eef1fb':computed?'#eeeeef':'#fff');
    if(j>1&&!computed&&kind!=='note')box(right+3.5,y+1.8,w-7,rowH-3.6);
    const low=j>1&&typeof v==='number'&&v<50;
    
    text(v??'',j===1?right+w-6:right+w/2,y+rowH/2,{size:10,bold:computed,align:j===1?'right':'center',color:low?'#b42318':j===1||computed?'#14214d':'#111',max:w-8});});y+=rowH;});
  if(logo){c.save();c.globalAlpha=.07;fit(W/2,H/2+20,280);c.restore();}
  // Signatures at the foot of every page.
  for(const [at,role,name] of [[W-170,'مدرس المادة',teacher],[170,'مدير المدرسة',principal]]){
    text(role+': '+(name||'....................'),at,H-48,{size:11.5,bold:true,color:INK,max:300});text('التوقيع: ..................',at,H-27,{color:'#555'});}
  text('صفحة '+page+' من '+pages,W/2,H-20,{size:9,color:'#555'});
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

// The teacher's own record, laid out like the school's paper sheet.
const TONE={part:'#dfe8f6',exam:'#fff2cc',mean:'#8ea9db',month:'#e2efda',term:'#fce4d6',annual:'#f4b084'};
export function recordTable({students,marks,rules={},config}){
  const columns=recordColumns(config,rules);
  return {columns,rows:students.map((s,i)=>[i+1,s.full_name,...columns.map(c=>recordValue(c,marks[s.id]||{},rules))])};
}

export function drawRecordPage(c,{columns,rows},{school,year,stage,sectionName,section,subject,teacher,principal,logo,page,pages}){
  const text=(value,x,y,{size=10,bold=false,color='#111',align='center',max}={})=>{c.font=(bold?'bold ':'')+size+'px Arial';c.fillStyle=color;c.textAlign=align;c.fillText(String(value??''),x,y,max);};
  const cell=(x,y,w,h,fill='#fff')=>{c.fillStyle=fill;c.fillRect(x,y,w,h);c.strokeStyle='#222';c.lineWidth=.6;c.strokeRect(x,y,w,h);};
  const panel=(y,h)=>{c.fillStyle='#dfeaf6';c.fillRect(22,y,W-44,h);c.strokeStyle='#2f4d77';c.lineWidth=1;c.strokeRect(22,y,W-44,h);};
  c.direction='rtl';c.textBaseline='middle';c.fillStyle='#fff';c.fillRect(0,0,W,H);
  panel(16,52);
  const pair=(label,value,x,y)=>text(label+': '+(value||'....................'),x,y,{size:11.5,bold:true,align:'right',max:250});
  pair('اسم المدرسة',school,W-36,31);pair('اسم مدرس المادة',teacher,W-36,53);
  pair('المادة',subject,W/2+75,31);pair('الصف',stage||section,W/2+75,53);
  pair('العام الدراسي',String(year).replace('-','–'),230,31);pair('الشعبة',sectionName,230,53);
  if(logo){const k=40/Math.max(logo.naturalWidth,logo.naturalHeight);c.drawImage(logo,34,22,logo.naturalWidth*k,logo.naturalHeight*k);}
  const left=22,right=W-22,serial=20,name=columns.length>20?108:150,w=(right-left-serial-name)/columns.length,top=74,groupH=28,subH=50,head=groupH+subH;
  const vertical=(label,x,y,width,height)=>{
    c.save();c.translate(x+width/2,y+height/2);c.rotate(-Math.PI/2);
    const words=label.split(' '),lines=[];c.font='bold 8px Arial';
    for(const word of words){const last=lines.at(-1);if(last&&c.measureText(last+' '+word).width<=height-4)lines[lines.length-1]=last+' '+word;else lines.push(word);}
    const gap=Math.min(9,(width-2)/lines.length);
    lines.forEach((line,i)=>text(line,0,(i-(lines.length-1)/2)*gap,{size:Math.min(8,gap),bold:true,max:height-3}));c.restore();};
  cell(right-serial,top,serial,head,'#dfe8f6');text('ت',right-serial/2,top+head/2,{bold:true});
  cell(right-serial-name,top,name,head,'#e2efda');text('اسم الطالب الثلاثي',right-serial-name/2,top+head/2,{size:11,bold:true,max:name-4});
  // Daily marks sit under one heading for their month; every other column stands the full height.
  let x=right-serial-name;
  for(let i=0;i<columns.length;i++){
    const col=columns[i];x-=w;
    if(col.kind==='part'&&col.part.id!=='exam'){
      if(columns[i-1]?.group!==col.group||columns[i-1]?.kind!=='part'){
        let n=1;while(columns[i+n]?.kind==='part'&&columns[i+n].part.id!=='exam'&&columns[i+n].group===col.group)n++;
        const width=n*w;cell(x+w-width,top,width,groupH,'#b4c6e7');
        const month=col.month,which=['','الأول','الثاني','الثالث'][month[2]];
        text('درجات الشهر',x+w-width/2,top+9,{size:7,bold:true,max:width-2});text(which,x+w-width/2,top+20,{size:7,bold:true,max:width-2});
      }
      cell(x,top+groupH,w,subH,TONE.part);vertical(col.label,x,top+groupH,w,subH);
    }else{
      const number=col.group?['','الأول','الثاني','الثالث'][(col.month||col.field)[2]]:'';
      const label=col.kind==='month'||col.tone==='month'?'معدل الشهر '+number:col.part?.id==='exam'?'درجة الشهر '+number:col.label;
      cell(x,top,w,head,TONE[col.tone]||'#fff');vertical(label,x,top,w,head);
    }
  }
  const rowH=17.5;let y=top+head;
  for(const values of rows){
    let at=right-serial;cell(at,y,serial,rowH,'#dfe8f6');text(values[0],at+serial/2,y+rowH/2,{size:9,bold:true});
    at-=name;cell(at,y,name,rowH,'#e2efda');text(values[1],at+name-4,y+rowH/2,{size:9.5,bold:true,align:'right',max:name-6});
    columns.forEach((col,i)=>{at-=w;cell(at,y,w,rowH,TONE[col.tone]||'#fff');const v=values[i+2];
      text(v??'',at+w/2,y+rowH/2,{size:9,bold:col.kind!=='part',color:typeof v==='number'&&v<50&&(col.kind!=='part'||col.part.max===100)?'#b42318':'#111',max:w-2});});
    y+=rowH;
  }
  panel(H-60,44);
  pair('توقيع مدرس المادة','..................',W-36,H-38);
  text('توقيع الإدارة'+(principal?' — مدير المدرسة: '+principal:'')+': ..................',W/2+20,H-38,{size:11.5,bold:true,max:330});
  text('رقم الصفحة: '+page+' من '+pages,36,H-38,{size:11.5,bold:true,align:'left'});
}

export const renderRegister=register=>renderPages(registerTable(register),register,drawPage);
export const renderRecord=register=>renderPages(recordTable(register),register,drawRecordPage);
