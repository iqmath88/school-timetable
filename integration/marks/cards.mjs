// Result cards: one A4 portrait page per student, drawn on a canvas so Arabic prints as shown.
import {studentResult,resultText,mean,PASS} from './marks-core.mjs';
import {named} from '../students/study.mjs';
const W=595.28,H=841.89,SCALE=2.5,INK='#0f2a75',GOLD='#b08a2e';
export async function pdfCore(){
  if(!globalThis.NippurPdfCore)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=new URL('../../report-pdf-core.js',import.meta.url).href;s.onload=resolve;s.onerror=()=>reject(Error('تعذر تحميل محرك PDF'));document.head.append(s);});
  return globalThis.NippurPdfCore;
}
// A logo that cannot be read leaves the card without one rather than failing the export.
export function loadLogo(source){
  if(!source)return Promise.resolve(null);
  return new Promise(resolve=>{const image=new Image();image.onload=()=>resolve(image.naturalWidth?image:null);image.onerror=()=>resolve(null);image.src=source;});
}
// The columns of the card: the year on the first round, then one group for each later round sat.
export function cardTable(result){
  const word={pass:'ناجح',retake:'مكمل',fail:'راسب',incomplete:''};
  const later=Math.max(1,...result.rows.map(r=>r.round));
  const columns=[['المادة',104],['معدل الفصل الأول',52,'calc'],['نصف السنة',46],['معدل الفصل الثاني',52,'calc'],['السعي السنوي',50,'calc'],['درجة الامتحان النهائي',54],['الدرجة النهائية',52,'final']];
  if(later>=2)columns.push(['درجة امتحان الدور الثاني',56],['الدرجة النهائية',52,'final']);
  if(later>=3)columns.push(['درجة امتحان الدور الثالث',56],['الدرجة النهائية',52,'final']);
  if(later>=2)columns.push(['النتيجة',44]);
  const rows=result.rows.map(r=>{
    const m=r.marks,star=v=>r.decision?v+' *':v;
    const values=[r.subject.name,r.term1,m.mid,r.term2,r.annual,r.exempt?'معفو':m.final_exam,r.exempt?r.final:r.round===1?(r.final===null?null:star(r.final)):r.first];
    for(let round=2;round<=later;round++){
      const mark=round===2?m.second_round:m.third_round;
      if(r.round<round)values.push(null,null);
      else values.push(mark,r.round===round?star(r.final):mean(r.annual,mark));
    }
    if(later>=2)values.push(word[r.state]);
    return values;
  });
  return {columns,rows,decisions:result.rows.filter(r=>r.decision).map(r=>r.subject.name+' (+'+r.decision+')')};
}
export function drawCard(c,{student,section,marks},{settings,year,school,principal,logo}){
  const dropped=student.study_type==='dropped';
  const result=studentResult(section.subjects,dropped?{}:marks,{level:section.level,settings,rules:section.rules});
  const {columns,rows,decisions}=cardTable(result);
  const text=(value,x,y,{size=11,bold=false,color='#111',align='center',max,family='Arial'}={})=>{c.font=(bold?'bold ':'')+size+'px '+family;c.fillStyle=color;c.textAlign=align;c.fillText(String(value??''),x,y,max);};
  // Rounded tiles with a soft shade, a light top and a fine edge. arcTo works on older tablets too.
  const round=(x,y,w,h,r)=>{r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();};
  const box=(x,y,w,h,fill,line='#c3cbe4',r=6,shadow=true)=>{
    const [from,to]=Array.isArray(fill)?fill:[fill,fill],shade=c.createLinearGradient(0,y,0,y+h);shade.addColorStop(0,from);shade.addColorStop(1,to);
    c.save();if(shadow){c.shadowColor='rgba(15,42,117,.20)';c.shadowBlur=5;c.shadowOffsetY=2.5;}round(x,y,w,h,r);c.fillStyle=shade;c.fill();c.restore();
    round(x,y,w,h,r);c.strokeStyle=line;c.lineWidth=.7;c.stroke();
    round(x+1.2,y+1.2,w-2.4,Math.max(3,h*.42),Math.max(1,r-1.2));c.fillStyle='rgba(255,255,255,'+(from>'#8'?'.45':'.10')+')';c.fill();};
  const fit=(image,cx,cy,size)=>{const k=size/Math.max(image.naturalWidth,image.naturalHeight),w=image.naturalWidth*k,h=image.naturalHeight*k;c.drawImage(image,cx-w/2,cy-h/2,w,h);};
  c.direction='rtl';c.textBaseline='middle';c.fillStyle='#fff';c.fillRect(0,0,W,H);
  c.strokeStyle=INK;c.lineWidth=2.5;c.strokeRect(14,14,W-28,H-28);c.strokeStyle=GOLD;c.lineWidth=.9;c.strokeRect(19,19,W-38,H-38);
  // Head: the state on the right, the school's logo in the middle, the class on the left.
  for(const [i,v] of ['جمهورية العراق','وزارة التربية',school].entries())text(v,W-32,40+i*18,{size:11.5,bold:true,color:INK,align:'right',max:200});
  for(const [i,v] of ['العام الدراسي: '+String(year).replace('-','–'),'الصف: '+section.stage,'الشعبة: '+section.name].entries())text(v,190,40+i*18,{size:11.5,align:'right',max:160});
  if(logo)fit(logo,W/2,66,74);
  text('بطاقة درجات الطالب',W/2,120,{size:20,bold:true,color:INK,family:'"El Messiri",Arial'});
  c.fillStyle=INK;c.fillRect(32,136,W-64,2.4);c.fillStyle=GOLD;c.fillRect(32,141,W-64,1.2);
  box(32,149,W-64,32,['#ffffff','#e3e9fb'],'#8f9cd0',10);
  text('اسم الطالب: '+named(student.full_name,student),W-44,165,{size:14,bold:true,color:INK,align:'right',max:390});
  text('رقم الطالب: '+(student.student_code||'—'),130,165,{size:10.5,align:'right',max:95});
  const total=columns.reduce((n,x)=>n+x[1],0),k=(W-64)/total,head=54;
  const signY=H-104,resultH=52,under=12+(decisions.length?18:0)+resultH+28;
  let y=192;const rowH=Math.min(56,(signY-under-y-head)/Math.max(1,rows.length)),grow=Math.min(1,Math.max(0,(rowH-24)/22)),top=y;
  const header=(label,x,w,height)=>{const words=label.split(' '),lines=[];c.font='bold 10px Arial';
    for(const word of words){const last=lines.at(-1);if(last&&c.measureText(last+' '+word).width<=w-5)lines[lines.length-1]=last+' '+word;else lines.push(word);}
    lines.forEach((line,i)=>text(line,x+w/2,y+height/2+(i-(lines.length-1)/2)*12.5,{size:10,bold:true,color:'#fff',max:w-3}));};
  let x=W-32;for(const [label,width] of columns){const w=width*k;x-=w;box(x+1.3,y,w-2.6,head-2.6,['#2a48a8','#0b1f5c'],'#c9b477',7);header(label,x,w,head);}
  y+=head;
  rows.forEach((values,i)=>{let right=W-32;values.forEach((v,j)=>{const [,width,kind]=columns[j],w=width*k;right-=w;
    const number=parseInt(v,10),low=v==='راسب'||v==='مكمل'||(j>0&&number<PASS);
    const [fill,edge]=low?[['#fff5f4','#fbdcd8'],'#e8a49c']:kind==='final'?[['#fdf6dc','#efdc9c'],'#cfae52']:kind==='calc'?[['#fafbff','#e8edfb'],'#c3cbe4']:j===0?[['#f3f6ff','#dbe3fa'],'#aab6de']:[['#ffffff',i%2?'#f1f4fb':'#f6f8fd'],'#cdd4ea'];
    box(right+1.3,y+1.3,w-2.6,rowH-2.6,fill,edge,Math.min(8,rowH/3));
    text(v??'',right+w/2,y+rowH/2,{size:Math.min(rowH*.55,j===0?11+2*grow:11.5+3.5*grow),bold:j===0||kind==='final',color:low?'#b42318':j===0?INK:'#111',max:w-4});});y+=rowH;});
  if(logo){c.save();c.globalAlpha=.08;fit(logo,W/2,(top+y)/2,360);c.restore();}
  y+=12;
  if(decisions.length){text('(*) بضمنها درجات القرار: '+decisions.join('، '),W-34,y+4,{size:9.5,color:'#555',align:'right',max:W-70});y+=16;}
  const tone=result.state==='pass'?['#e8f5ec','#13713a']:result.state==='incomplete'?['#f3f4f6','#374151']:['#fdecea','#b42318'];
  box(32,y,W-64,resultH,['#ffffff',tone[0]],tone[1],14);text('النتيجة: '+(dropped?'منقطع':resultText(result)),W/2,y+resultH/2,{size:18,bold:true,color:tone[1],max:W-90});
  for(const [i,[role,name]] of [['مرشد الصف',''],['ولي أمر الطالب',''],['مدير المدرسة',principal]].entries()){
    const at=W-32-(W-64)*(i+.5)/3;text(role,at,signY,{size:12,bold:true,color:INK});if(name)text(name,at,signY+18,{size:11,max:170});text('التوقيع: ..................',at,signY+46,{size:10,color:'#555'});}
  return result;
}
export async function renderCards(cards,options){
  const core=await pdfCore(),canvas=document.createElement('canvas');
  canvas.width=Math.round(W*SCALE);canvas.height=Math.round(H*SCALE);
  const c=canvas.getContext('2d');if(!c)throw Error('تعذر الرسم على هذا الجهاز');
  const images=[],logo=await loadLogo(options.logo);
  try{
    for(const [i,card] of cards.entries()){
      options.progress?.(i+1);c.setTransform(SCALE,0,0,SCALE,0,0);drawCard(c,card,{...options,logo});
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9));if(!blob)throw Error('تعذر إنشاء الصفحة');
      images.push({bytes:new Uint8Array(await blob.arrayBuffer()),width:canvas.width,height:canvas.height});
    }
    return core.pdfFromJpegs(images,{landscape:false});
  }finally{canvas.width=canvas.height=1;}
}
