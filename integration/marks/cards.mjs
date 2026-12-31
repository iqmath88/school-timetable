// Result cards: one A4 landscape page per student, drawn on a canvas so Arabic prints as shown.
import {studentResult,resultText} from './marks-core.mjs';
const W=841.89,H=595.28,SCALE=2,INK='#142b70',GOLD='#b08a2e';
export async function pdfCore(){
  if(!globalThis.NippurPdfCore)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=new URL('../../report-pdf-core.js',import.meta.url).href;s.onload=resolve;s.onerror=()=>reject(Error('تعذر تحميل محرك PDF'));document.head.append(s);});
  return globalThis.NippurPdfCore;
}
export function drawCard(c,{student,section,marks},{settings,year,school,principal}){
  const result=studentResult(section.subjects,marks,{level:section.level,settings});
  const text=(value,x,y,{size=11,bold=false,color='#111',align='center',max}={})=>{c.font=(bold?'bold ':'')+size+'px Arial';c.fillStyle=color;c.textAlign=align;c.fillText(String(value??''),x,y,max);};
  const box=(x,y,w,h,fill,line='#9aa3bd')=>{if(fill){c.fillStyle=fill;c.fillRect(x,y,w,h);}c.strokeStyle=line;c.lineWidth=.6;c.strokeRect(x,y,w,h);};
  c.direction='rtl';c.textBaseline='middle';c.fillStyle='#fff';c.fillRect(0,0,W,H);
  c.strokeStyle=INK;c.lineWidth=2.5;c.strokeRect(16,16,W-32,H-32);c.strokeStyle=GOLD;c.lineWidth=.9;c.strokeRect(21,21,W-42,H-42);
  for(const [i,v] of ['جمهورية العراق','وزارة التربية',school].entries())text(v,W-40,42+i*17,{size:12,bold:i===2,align:'right',max:230});
  text('بطاقة نتيجة الطالب',W/2,52,{size:22,bold:true,color:INK});
  text('العام الدراسي '+String(year).replace('-','–'),W/2,76,{size:11,color:'#555'});
  for(const [i,v] of ['الصف: '+section.stage,'الشعبة: '+section.name,'رقم الطالب: '+(student.student_code||'—')].entries())text(v,240,42+i*17,{size:12,align:'right',max:200});
  box(34,92,W-68,28,'#eef1fb',INK);text('اسم الطالب: '+student.full_name,W/2,106,{size:15,bold:true,color:INK,max:W-90});
  const third=!!settings.third_round;
  const columns=[['المادة',130],['ش1',40],['ش2',40],['معدل الفصل الأول',62,'calc'],['نصف السنة',50],['ش1',40],['ش2',40],['معدل الفصل الثاني',62,'calc'],['السعي السنوي',52,'calc'],['الامتحان النهائي',52],['الدرجة النهائية',52,'calc'],['الدور الثاني',46],...(third?[['الدور الثالث',46]]:[]),['النتيجة',48]];
  const total=columns.reduce((n,x)=>n+x[1],0),k=(W-68)/total;
  let y=128;const head=34,rowH=Math.min(24,(430-y-head)/Math.max(1,result.rows.length));
  const row=(values,top,height,{header=false,stripe=false}={})=>{let x=W-34;values.forEach((v,i)=>{const [label,width,kind]=columns[i],w=width*k;x-=w;
    box(x,top,w,height,header?INK:kind==='calc'?'#f3ecd8':stripe?'#f7f8fc':'#fff');
    const size=header?9:11,color=header?'#fff':v==='راسب'||v==='مكمل'||(typeof v==='number'&&v<50)?'#b42318':'#111';
    const words=String(v??'').split(' ');c.font=size+'px Arial';
    if(header&&words.length>1&&c.measureText(label).width>w-4){const half=Math.ceil(words.length/2);text(words.slice(0,half).join(' '),x+w/2,top+height/2-7,{size,bold:true,color,max:w-3});text(words.slice(half).join(' '),x+w/2,top+height/2+7,{size,bold:true,color,max:w-3});}
    else text(v,x+w/2,top+height/2,{size:i===0&&!header?11.5:size,bold:header||kind==='calc'||i===0,color,max:w-4});});};
  row(columns.map(x=>x[0]),y,head,{header:true});y+=head;
  const word={pass:'ناجح',retake:'مكمل',fail:'راسب',incomplete:''};
  result.rows.forEach((r,i)=>{const m=r.marks;
    row([r.subject.name,m.m11,m.m12,r.term1,m.mid,m.m21,m.m22,r.term2,r.annual,r.exempt?'معفو':m.final_exam,r.final,m.second_round,...(third?[m.third_round]:[]),word[r.state]],y,rowH,{stripe:i%2});y+=rowH;});
  y+=14;box(34,y,W-68,32,result.state==='pass'?'#e8f5ec':result.state==='incomplete'?'#f3f4f6':'#fdecea',INK);
  text('النتيجة: '+resultText(result),W/2,y+16,{size:14,bold:true,color:INK,max:W-90});
  const signY=H-74;
  for(const [i,[role,name]] of [['مرشد الصف',''],['ولي أمر الطالب',''],['مدير المدرسة',principal]].entries()){
    const x=W-40-(W-80)*(i+.5)/3;text(role,x,signY,{size:12,bold:true});if(name)text(name,x,signY+16,{size:11,max:220});text('التوقيع: ....................',x,signY+36,{size:10,color:'#555'});}
  return result;
}
export async function renderCards(cards,options){
  const core=await pdfCore(),canvas=document.createElement('canvas');
  canvas.width=Math.round(W*SCALE);canvas.height=Math.round(H*SCALE);
  const c=canvas.getContext('2d');if(!c)throw Error('تعذر الرسم على هذا الجهاز');
  const images=[];
  try{
    for(const [i,card] of cards.entries()){
      options.progress?.(i+1);c.setTransform(SCALE,0,0,SCALE,0,0);drawCard(c,card,options);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9));if(!blob)throw Error('تعذر إنشاء الصفحة');
      images.push({bytes:new Uint8Array(await blob.arrayBuffer()),width:canvas.width,height:canvas.height});
    }
    return core.pdfFromJpegs(images,{landscape:true});
  }finally{canvas.width=canvas.height=1;}
}
