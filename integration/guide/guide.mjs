// The user guide: works without internet, searchable, printable. Teachers see the teacher's part only.
import {TEACHER,ADMIN} from './content.mjs';

const el=(tag,props={},...children)=>{const node=Object.assign(document.createElement(tag),props);node.append(...children);return node;};
// Search ignores the differences people do not type: hamza, ta marbuta, vowel marks, the article.
export const plain=v=>String(v).replace(/[\u064b-\u0652\u0640«»؟?]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').toLowerCase().split(/\s+/).map(w=>w.replace(/^(و?ال)(?=..)/,'')).join(' ').trim();
export function search(groups,query){
  const words=plain(query).split(' ').filter(Boolean);
  return groups.map(([name,topics])=>[name,topics.filter(([q,steps,note='',extra=''])=>{const text=plain([name,q,...steps,note,extra].join(' '));return words.every(w=>text.includes(w));})]).filter(g=>g[1].length);
}
const CSS=`.user-guide{position:fixed;inset:0;z-index:9500;overflow:auto;background:#eef2ff;color:#14214d;padding:12px;line-height:1.8;text-align:right}
.user-guide .box{max-width:760px;margin:0 auto}.user-guide .head{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#0f2a75;color:#fff;border-radius:18px;padding:12px 16px;border-bottom:4px solid #d9a93f}
.user-guide .head h2{flex:1;margin:0;color:#fff!important;font-size:1.35rem}.user-guide button{min-height:44px;padding:4px 18px;border-radius:12px;font:inherit;border:1px solid #c9d3f5;background:#fff!important;color:#0f2a75!important}
.user-guide nav{display:flex;gap:8px;margin:10px 0}.user-guide nav button{flex:1}.user-guide nav button[aria-pressed="true"]{background:#0f2a75!important;color:#fff!important;border-color:#d9a93f}
.user-guide input{box-sizing:border-box;width:100%;min-height:48px;margin:10px 0;border:1px solid #7d8bb5;border-radius:14px;background:#fff;color:#111;font:inherit;font-size:16px;padding:4px 14px}
.user-guide h3{margin:16px 4px 6px;color:#0f2a75}.user-guide details{background:#fff;border:1px solid #c9d3f5;border-radius:14px;margin:6px 0;padding:0 14px}
.user-guide summary{min-height:48px;padding:8px 0;cursor:pointer;font-weight:700}.user-guide ol{margin:0 0 8px;padding-inline-start:22px}.user-guide .tip{background:#fff3d0;border-radius:10px;padding:6px 10px;margin:0 0 12px}
@media print{@page{margin:14mm}body>*:not(.user-guide){display:none!important}html,body{background:#fff!important;overflow:visible!important;height:auto!important}
.user-guide{position:static;overflow:visible;background:#fff;padding:0;font-size:11pt}.user-guide .head{background:#fff;color:#000;border-radius:0}.user-guide .head h2{color:#000!important}
.user-guide button,.user-guide nav,.user-guide input{display:none!important}.user-guide h3{break-after:avoid}.user-guide details{break-inside:avoid;border-color:#999}.user-guide summary{min-height:0;list-style:none}}`;

export function openGuide(admin=false){
  document.querySelector('.user-guide')?.remove();
  let groups=admin?ADMIN:TEACHER;
  const title=el('h2'),list=el('div'),input=el('input',{type:'search',placeholder:'ابحث: غياب، درجات، إشعار…'});input.setAttribute('aria-label','بحث في الدليل');
  const draw=()=>{
    title.textContent='دليل الاستخدام — '+(groups===ADMIN?'الإدارة':'المدرس');
    const found=search(groups,input.value),typed=!!input.value.trim();
    list.replaceChildren(...(found.length?found.flatMap(([name,topics])=>[el('h3',{textContent:name}),...topics.map(([q,steps,note])=>
      el('details',{open:typed&&found.reduce((n,g)=>n+g[1].length,0)<=3},el('summary',{textContent:q}),el('ol',{},...steps.map(textContent=>el('li',{textContent}))),...(note?[el('p',{className:'tip',textContent:note})]:[])))]):[el('p',{textContent:'لا يوجد جواب بهذه الكلمات. جرب كلمة أخرى أو راجع الإدارة.'})]));
  };
  const tabs=admin?[['دليل الإدارة',ADMIN],['دليل المدرس',TEACHER]].map(([textContent,data])=>{const b=el('button',{type:'button',textContent,onclick:()=>{groups=data;for(const other of tabs)other.setAttribute('aria-pressed',String(other===b));draw();}});b.setAttribute('aria-pressed',String(data===groups));return b;}):[];
  // Paper shows every answer, then the screen goes back to how it was.
  const print=()=>{const closed=[...list.querySelectorAll('details:not([open])')];closed.forEach(d=>d.open=true);window.addEventListener('afterprint',()=>closed.forEach(d=>d.open=false),{once:true});window.print();};
  const guide=el('div',{className:'user-guide',dir:'rtl'},el('style',{textContent:CSS}),el('div',{className:'box'},
    el('div',{className:'head'},title,el('button',{type:'button',textContent:'طباعة',onclick:print}),el('button',{type:'button',textContent:'إغلاق',onclick:()=>guide.remove()})),
    ...(tabs.length?[el('nav',{},...tabs)]:[]),input,list));
  input.oninput=draw;document.body.append(guide);draw();
  return guide;
}
