// The hand-out sheet: one cut-out slip per account. It holds passwords, so it is built on this device and kept nowhere.
import {pdfCore,loadLogo} from '../marks/cards.mjs';
const W=595.28,H=841.89,SCALE=2,PER_PAGE=10,INK='#142b70';
export const SITE='iqmath88.github.io/school-timetable';
export function drawSlips(c,slips,logo=null){
  c.fillStyle='#fff';c.fillRect(0,0,W,H);c.textBaseline='middle';
  const w=W/2,h=H/(PER_PAGE/2);
  slips.forEach((s,i)=>{
    const x=i%2?0:w,y=Math.floor(i/2)*h,cx=x+w/2;
    c.setLineDash([4,3]);c.strokeStyle='#888';c.lineWidth=.6;c.strokeRect(x,y,w,h);c.setLineDash([]);
    const text=(value,at,{size=11,bold=false,color='#111',ltr=false,font='Arial'}={})=>{c.direction=ltr?'ltr':'rtl';c.textAlign='center';c.font=(bold?'bold ':'')+size+'px '+font;c.fillStyle=color;c.fillText(value,cx,y+at,w-20);};
    if(logo){const k=34/Math.max(logo.naturalWidth,logo.naturalHeight);c.drawImage(logo,x+w-42,y+8,logo.naturalWidth*k,logo.naturalHeight*k);}
    text('تطبيق نيبور — حساب الدخول',20,{size:10,color:'#555'});
    text(s.name,42,{size:14,bold:true,color:INK});
    text('اسم المستخدم',62,{size:9,color:'#555'});text(s.username,77,{size:16,bold:true,ltr:true,font:'monospace'});
    text('كلمة المرور',96,{size:9,color:'#555'});text(s.password,113,{size:17,bold:true,ltr:true,font:'monospace'});
    text(SITE,136,{size:10,ltr:true});text('خاصة بك، لا تشاركها مع أحد',153,{size:9,color:'#b42318'});
  });
}
export async function slipsPdf(slips){
  const core=await pdfCore(),canvas=document.createElement('canvas');canvas.width=Math.round(W*SCALE);canvas.height=Math.round(H*SCALE);
  const c=canvas.getContext('2d');if(!c)throw Error('تعذر الرسم على هذا الجهاز');
  const images=[],logo=await loadLogo(globalThis.NippurLogo?.data());
  try{
    for(let i=0;i<slips.length;i+=PER_PAGE){
      c.setTransform(SCALE,0,0,SCALE,0,0);drawSlips(c,slips.slice(i,i+PER_PAGE),logo);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92));if(!blob)throw Error('تعذر إنشاء الصفحة');
      images.push({bytes:new Uint8Array(await blob.arrayBuffer()),width:canvas.width,height:canvas.height});
    }
    return core.pdfFromJpegs(images);
  }finally{canvas.width=canvas.height=1;}
}
