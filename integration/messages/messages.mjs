// The two screens of the messages: the teacher's inbox and the administration's page.
import {MARK_MONTHS,listMessages,listReads,markRead,send,removeMessage,missingMarks,reminderText,loadProgress} from './messages-data.mjs';
import {ring} from '../push/push.mjs';

const el=(tag,props={},...children)=>{const node=Object.assign(document.createElement(tag),props);node.append(...children);return node;};
const when=iso=>new Date(iso).toLocaleString('ar-IQ-u-nu-latn',{timeZone:'Asia/Baghdad',dateStyle:'medium',timeStyle:'short'});
const CSS=`.messages article{border:1px solid #c9d3f5;border-radius:14px;padding:10px 14px;margin:8px 0;background:#ffffffc9;color:#14214d}
.messages article[data-new]{border:2px solid #d9a93f;background:#fff8e2}
.messages article p{white-space:pre-wrap;margin:4px 0;overflow-wrap:anywhere}.messages small{color:#4a557c}
.messages label{display:block;margin:8px 0;font-weight:700}.messages select,.messages textarea{box-sizing:border-box;display:block;width:100%;max-width:560px;min-height:44px;font:inherit;font-size:16px;border:1px solid #7d8bb5;border-radius:10px;background:#fff;color:#111;padding:6px 10px}
.messages textarea{min-height:110px}.messages button{min-height:44px;padding:4px 18px;border-radius:12px;font:inherit;margin:4px 0}
.messages li{margin:4px 0}`;

// onUnread receives the number of messages not yet seen; open() shows them and marks them read.
export function mountInbox(host,request,onUnread=()=>{}){
  const status=el('p'),list=el('div');status.setAttribute('role','status');
  host.replaceChildren(el('div',{className:'messages'},el('style',{textContent:CSS}),status,list));
  let unread=[];
  async function load(){
    status.textContent='جارٍ التحميل…';
    const [messages,reads]=await Promise.all([listMessages(request),listReads(request)]);
    const seen=new Set(reads.map(r=>r.message_id));unread=messages.filter(m=>!seen.has(m.id)).map(m=>m.id);
    list.replaceChildren(...messages.map(m=>{const card=el('article',{},el('small',{textContent:(m.teacher_id?'رسالة خاصة':'لجميع المدرسين')+' · '+when(m.created_at)}),el('p',{textContent:m.body}));if(!seen.has(m.id))card.dataset.new='';return card;}));
    status.textContent=messages.length?'':'لا توجد رسائل من الإدارة';onUnread(unread.length);
  }
  const ready=load().catch(()=>{status.textContent='تعذر تحميل الرسائل';});
  return {ready,async open(){await ready;const ids=unread;unread=[];try{await markRead(request,ids);onUnread(0);}catch{unread=ids;}},reload:load};
}

export function mountAdminMessages(host,request){
  const status=el('p'),sent=el('div');status.setAttribute('role','status');
  const to=el('select'),body=el('textarea',{maxLength:1000}),month=el('select',{},...MARK_MONTHS.map(([value,textContent])=>el('option',{value,textContent}))),pending=el('div');
  const field=(text,input)=>el('label',{},el('span',{textContent:text}),input);
  const run=async(button,work)=>{button.disabled=true;try{await work();}catch(e){status.textContent='تعذر التنفيذ: '+e.message;}finally{button.disabled=false;}};
  let names=new Map();
  async function refresh(){
    const [messages,reads,teachers]=await Promise.all([listMessages(request),listReads(request),request('/rest/v1/teachers?select=id,full_name,user_id&order=full_name&limit=1000')]);
    names=new Map(teachers.map(t=>[t.id,t]));
    const picked=to.value;
    to.replaceChildren(el('option',{value:'',textContent:'جميع المدرسين'}),...teachers.filter(t=>t.user_id).map(t=>el('option',{value:t.id,textContent:t.full_name})));to.value=picked;
    sent.replaceChildren(...messages.map(m=>{
      const by=reads.filter(r=>r.message_id===m.id).length,target=m.teacher_id?names.get(m.teacher_id)?.full_name||'مدرس':'جميع المدرسين';
      const drop=el('button',{type:'button',textContent:'حذف',onclick:()=>confirm('حذف هذه الرسالة من جميع المدرسين؟')&&run(drop,async()=>{await removeMessage(request,m.id);await refresh();status.textContent='حُذفت الرسالة';})});
      return el('article',{},el('small',{textContent:'إلى: '+target+' · '+when(m.created_at)+' · '+(m.teacher_id?(by?'قُرئت':'لم تُقرأ بعد'):'قرأها '+by)}),el('p',{textContent:m.body}),drop);
    }));
  }
  const sendButton=el('button',{type:'button',textContent:'إرسال الرسالة',onclick:()=>run(sendButton,async()=>{
    const targets=to.value?[to.value]:null;await send(request,body.value,targets);body.value='';await refresh();status.textContent='أُرسلت الرسالة';
    status.textContent='أُرسلت الرسالة — '+await ring(request,targets);
  })});
  const check=el('button',{type:'button',textContent:'من لم يُدخل درجاته؟',onclick:()=>run(check,async()=>{
    status.textContent='جارٍ الفحص…';pending.replaceChildren();
    const key=month.value,found=missingMarks({month:key,...await loadProgress(request)}),able=found.filter(t=>t.account);
    status.textContent=found.length?'مدرسون لم تكتمل درجاتهم: '+found.length:'درجات هذا الامتحان مكتملة عند الجميع';
    if(!found.length)return;
    const boxes=found.map(t=>{const box=el('input',{type:'checkbox',checked:t.account,disabled:!t.account});box.value=t.id;
      return {t,box,row:el('li',{},el('label',{},box,el('span',{textContent:' '+t.name+(t.account?'':' (بلا حساب)')+' — '+t.items.map(i=>i.text+': '+i.missing).join('، ')})))};});
    const remind=el('button',{type:'button',textContent:'أرسل التذكير للمحددين',onclick:()=>run(remind,async()=>{
      const chosen=boxes.filter(b=>b.box.checked&&b.t.account);
      if(!chosen.length)throw Error('حدد مدرساً له حساب');
      if(!confirm('إرسال تذكير إلى '+chosen.length+' من المدرسين؟'))return;
      for(const {t} of chosen)await send(request,reminderText(key,t.items),[t.id]);
      pending.replaceChildren();await refresh();status.textContent='أُرسل التذكير إلى '+chosen.length+' — '+await ring(request,chosen.map(b=>b.t.id));
    })});
    pending.replaceChildren(el('ul',{},...boxes.map(b=>b.row)),...(able.length?[remind]:[]));
  })});
  month.onchange=()=>pending.replaceChildren();
  host.replaceChildren(el('div',{className:'messages'},el('style',{textContent:CSS}),field('إلى',to),field('نص الرسالة',body),sendButton,
    el('h4',{textContent:'تذكير بالدرجات'}),field('الامتحان',month),check,pending,status,el('h4',{textContent:'الرسائل المرسلة'}),sent));
  return refresh().catch(e=>{status.textContent='تعذر تحميل الرسائل: '+e.message;});
}
