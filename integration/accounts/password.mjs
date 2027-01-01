// The administration's own password, changed from the side menu. The current one is checked first.
const el=(tag,props={},...children)=>{const node=Object.assign(document.createElement(tag),props);node.append(...children);return node;};
const CSS=`.own-password{position:fixed;inset:0;z-index:9400;overflow:auto;background:#0b1440cc;padding:16px;text-align:right}
.own-password form{max-width:420px;margin:24px auto;background:#fff;color:#14214d;border-radius:18px;border-top:5px solid #d9a93f;padding:18px}
.own-password h2{margin:0 0 8px;color:#0f2a75!important;font-size:1.3rem}.own-password label{display:block;margin:10px 0;font-weight:700}
.own-password input{display:block;box-sizing:border-box;width:100%;min-height:46px;font:inherit;font-size:16px;border:1px solid #7d8bb5;border-radius:10px;background:#fff;color:#111;padding:4px 10px}
.own-password button{width:100%;min-height:46px;margin:6px 0;border-radius:12px;font:inherit;border:1px solid #7d8bb5;background:#fff!important;color:#0f2a75!important}
.own-password button[type="submit"]{background:#0f2a75!important;color:#fff!important}`;

export function openPasswordChange(account=window.NippurCloudAccount){
  document.querySelector('.own-password')?.remove();
  const inputs=[],field=(text,autocomplete)=>{const input=el('input',{type:'password',autocomplete,maxLength:72,dir:'ltr'});inputs.push(input);return el('label',{},el('span',{textContent:text}),input);};
  const fields=[field('كلمة المرور الحالية','current-password'),field('الكلمة الجديدة (10 أحرف أو أكثر)','new-password'),field('أعد كتابة الجديدة','new-password')];
  const [now,next,again]=inputs,status=el('p'),save=el('button',{type:'submit',textContent:'حفظ كلمة المرور'});status.setAttribute('role','status');
  const show=el('button',{type:'button',textContent:'إظهار الرمز',onclick:()=>{const hidden=now.type==='password';for(const i of inputs)i.type=hidden?'text':'password';show.textContent=hidden?'إخفاء الرمز':'إظهار الرمز';}});
  const form=el('form',{},el('h2',{textContent:'تغيير كلمة المرور'}),...fields,show,save,el('button',{type:'button',textContent:'إغلاق',onclick:()=>box.remove()}),status);
  form.onsubmit=async event=>{
    event.preventDefault();
    if(!account?.summary?.().signedIn){status.textContent='سجّل الدخول أولاً ثم غيّر كلمة المرور.';return;}
    if(!now.value||!next.value){status.textContent='املأ الحقول';return;}
    if(next.value!==again.value){status.textContent='الكلمتان الجديدتان غير متطابقتين';return;}
    save.disabled=true;status.textContent='جارٍ التغيير…';
    try{await account.changePassword(now.value,next.value);for(const i of inputs)i.value='';status.textContent='تغيرت كلمة المرور. استخدم الجديدة من الآن.';}
    catch(e){status.textContent='لم تتغير: '+e.message;}
    finally{save.disabled=false;}
  };
  const box=el('div',{className:'own-password',dir:'rtl'},el('style',{textContent:CSS}),form);
  document.body.append(box);now.focus();
  return box;
}
