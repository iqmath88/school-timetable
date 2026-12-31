// The header backup button: the administrator gets the full backup there and then; without that
// session only this device's timetable can be saved, and the screen says so.
import {mountFullBackup} from './full-backup.mjs';
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n;};

export async function openBackup({deviceOnly}){
  if(document.querySelector('[data-backup-dialog]'))return;
  const box=el('div'),status=el('p',{textContent:'جارٍ التحقق من الحساب…'}),full=el('details');status.setAttribute('role','status');
  const layer=el('div',{dir:'rtl'});layer.dataset.backupDialog='';
  layer.style.cssText='position:fixed;inset:0;z-index:8500;background:#0a1f4db3;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:24px 12px';
  box.setAttribute('role','dialog');box.setAttribute('aria-label','النسخ الاحتياطي');
  box.style.cssText='background:#fff;color:#14214d;border-radius:18px;padding:18px;width:min(640px,100%);box-shadow:0 20px 50px #0006';
  let session=null;
  const close=el('button',{type:'button',textContent:'إغلاق',onclick:()=>{session?.close();layer.remove();}});
  box.append(el('h3',{textContent:'النسخ الاحتياطي'}),status,full,el('div',{},close));layer.append(box);document.body.append(layer);
  const onlyDevice=text=>{status.textContent=text;full.replaceWith(el('button',{type:'button',textContent:'حفظ نسخة هذا الجهاز فقط (الجدول والإعدادات)',onclick:deviceOnly}));};
  try{
    await window.NippurStudentLoader?.ensure();
    session=await window.NippurCloudAccount?.studentSession?.();
    if(!session)return onlyDevice('للنسخة الكاملة (الطلبة والغياب والدرجات) ادخل أولاً بحساب الإدارة من زر الحساب أعلى الصفحة.');
    mountFullBackup(full,session.api);status.remove();
    full.querySelector('button').click();
  }catch(e){onlyDevice('تعذر تجهيز النسخة الكاملة: '+e.message);}
}
