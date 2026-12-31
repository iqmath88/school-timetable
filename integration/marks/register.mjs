// One subject's mark register on paper: A4 landscape, drawn on a canvas so Arabic prints as shown.
import {subjectResult} from './marks-core.mjs';
import {pdfCore,loadLogo} from './cards.mjs';
const W=841.89,H=595.28,SCALE=2.2,INK='#0f2a75',GOLD='#b08a2e',PER_PAGE=22;

// The columns follow the subject: a third month only where the teacher set one, later rounds only when used.
export function registerTable({students,marks,level,settings,rules={}}){
  const results=students.map(s=>({student:s,m:marks[s.id]||{},r:subjectResult(marks[s.id]||{},{level,settings,rules})}));
  const third=results.some(x=>x.m.third_round!=null);
  const columns=[['ت',22],['اسم الطالب',150],['ف1 ش1',34],['ف1 ش2',34],...(rules[1]?[['ف1 ش3',34]]:[]),['معدل ف1',36,'calc'],['نصف السنة',34],
    ['ف2 ش1',34],['ف2 ش2',34],...(rules[2]?[['ف2 ش3',34]]:[]),['معدل ف2',36,'calc'],['السعي السنوي',36,'calc'],['الامتحان النهائي',40],['الدرجة النهائية',40,'final'],
    ['الدور الثاني',36],...(third?[['الدور الثالث',36]]:[])];
  const rows=results.map(({student,m,r},i)=>[i+1,student.full_name,m.m11,m.m12,...(rules[1]?[m.m13]:[]),r.term1,m.mid,m.m21,m.m22,...(rules[2]?[m.m23]:[]),r.term2,r.annual,
    r.exempt?'معفو':m.final_exam,r.final,m.second_round,...(third?[m.third_round]:[])]);
  return {columns,rows};
}

export function drawPage(c,{columns,rows},{school,year,section,subject,teacher,principal,logo,page,pages}){
  const text=(value,x,y,{size=10,bold=false,color='#111',align='center',max}={})=>{c.font=(bold?'bold ':'')+size+'px Arial';c.fillStyle=color;c.textAlign=align;c.fillText(String(value??''),x,y,max);};
  const fit=(cx,cy,size)=>{const k=size/Math.max(logo.naturalWidth,logo.naturalHeight),w=logo.naturalWidth*k,h=logo.naturalHeight*k;c.drawImage(logo,cx-w/2,cy-h/2,w,h);};
  c.direction='rtl';c.textBaseline='middle';c.fillStyle='#fff';c.fillRect(0,0,W,H);
  for(const [i,v] of ['جمهورية العراق','وزارة التربية',school].entries())text(v,W-28,24+i*15,{bold:true,color:INK,align:'right',max:230});
  for(const [i,v] of ['العام الدراسي: '+String(year).replace('-','–'),'الصف والشعبة: '+section,'المادة: '+subject].entries())text(v,230,24+i*15,{align:'right',max:200});
  if(logo)fit(W/2,37,50);
  text('سجل درجات المادة',W/2,74,{size:15,bold:true,color:INK});
  c.fillStyle=INK;c.fillRect(28,86,W-56,2);c.fillStyle=GOLD;c.fillRect(28,90,W-56,1);
  const total=columns.reduce((n,x)=>n+x[1],0),k=(W-56)/total,head=30,rowH=18.4;
  // Same look as the on-screen table: pale header, tinted names, grey averages and a rounded box for every mark.
  const cell=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h);c.strokeStyle='#b4bace';c.lineWidth=.6;c.strokeRect(x,y,w,h);};
  const box=(x,y,w,h,r=4.5)=>{c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();
    c.fillStyle='#fff';c.fill();c.strokeStyle='#7d8bb5';c.lineWidth=.8;c.stroke();};
  let y=96,x=W-28;
  for(const [label,width] of columns){const w=width*k;x-=w;cell(x,y,w,head,'#e3e9f8');
    const words=label.split(' '),lines=[];c.font='bold 9px Arial';
    for(const word of words){const last=lines.at(-1);if(last&&c.measureText(last+' '+word).width<=w-4)lines[lines.length-1]=last+' '+word;else lines.push(word);}
    lines.forEach((line,i)=>text(line,x+w/2,y+head/2+(i-(lines.length-1)/2)*11,{size:9,bold:true,color:INK,max:w-2}));}
  y+=head;
  rows.forEach((values,i)=>{let right=W-28;values.forEach((v,j)=>{const [,width,kind]=columns[j],w=width*k;right-=w;
    const computed=kind==='calc'||kind==='final';
    cell(right,y,w,rowH,j===1?'#eef1fb':computed?'#eeeeef':'#fff');
    if(j>1&&!computed)box(right+3.5,y+1.8,w-7,rowH-3.6);
    const low=j>1&&typeof v==='number'&&v<50;
    text(v??'',j===1?right+w-6:right+w/2,y+rowH/2,{size:10,bold:computed,align:j===1?'right':'center',color:low?'#b42318':j===1||computed?'#14214d':'#111',max:w-8});});y+=rowH;});
  if(logo){c.save();c.globalAlpha=.07;fit(W/2,H/2+20,280);c.restore();}
  // Signatures at the foot of every page.
  for(const [at,role,name] of [[W-170,'مدرس المادة',teacher],[170,'مدير المدرسة',principal]]){
    text(role+': '+(name||'....................'),at,H-48,{size:11.5,bold:true,color:INK,max:300});text('التوقيع: ..................',at,H-27,{color:'#555'});}
  text('صفحة '+page+' من '+pages,W/2,H-20,{size:9,color:'#555'});
}

export async function renderRegister(register){
  const core=await pdfCore(),canvas=document.createElement('canvas');
  canvas.width=Math.round(W*SCALE);canvas.height=Math.round(H*SCALE);
  const c=canvas.getContext('2d');if(!c)throw Error('تعذر الرسم على هذا الجهاز');
  const table=registerTable(register),logo=await loadLogo(register.logo),pages=Math.max(1,Math.ceil(table.rows.length/PER_PAGE)),images=[];
  try{
    for(let i=0;i<pages;i++){
      c.setTransform(SCALE,0,0,SCALE,0,0);drawPage(c,{columns:table.columns,rows:table.rows.slice(i*PER_PAGE,(i+1)*PER_PAGE)},{...register,logo,page:i+1,pages});
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92));if(!blob)throw Error('تعذر إنشاء الصفحة');
      images.push({bytes:new Uint8Array(await blob.arrayBuffer()),width:canvas.width,height:canvas.height});
    }
    return core.pdfFromJpegs(images,{landscape:true});
  }finally{canvas.width=canvas.height=1;}
}
