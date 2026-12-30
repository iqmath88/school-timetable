// Editable title, header and footer of the printed warning reports, kept on this device.
const KEY='nippur-warning-layout-v1';
const FIELDS=[
  ['العنوان',[['title','عنوان الكشف'],['subtitle','السطر تحت العنوان']]],
  ['رأس الصفحة',[['country','السطر الأول'],['authority','السطر الثاني'],['school','السطر الثالث'],['year','العام الدراسي']]],
  ['التذييل',[['footer','نص أسفل الصفحة'],['issued','تاريخ الإصدار (فارغ = تاريخ اليوم)'],
    ['role1','التوقيع الأول: الصفة'],['name1','التوقيع الأول: الاسم'],['role2','التوقيع الثاني: الصفة'],['name2','التوقيع الثاني: الاسم'],['role3','التوقيع الثالث: الصفة'],['name3','التوقيع الثالث: الاسم']]]
];
export function readStored(storage){
  try{const v=JSON.parse(storage.getItem(KEY)||'{}');return Object.fromEntries(Object.entries(v).filter(([,x])=>typeof x==='string'&&x.length<=200));}catch{return {};}
}
// Turns the field values into renderer options. An emptied signature role hides that signature.
export function toOptions(v,today){
  return {title:v.title,country:v.country,authority:v.authority,school:v.school,year:v.year,footer:v.footer,
    printed:'تاريخ الإصدار: '+(v.issued||today),
    signatureProvider:()=>[1,2,3].filter(i=>v['role'+i]).map(i=>v['name'+i]?v['name'+i]+'\n'+v['role'+i]:v['role'+i])};
}
export function mountReportLayout(host,defaults,storage=localStorage){
  const box=document.createElement('details');box.className='report-layout-settings';
  const summary=document.createElement('summary');summary.textContent='تعديل عنوان ورأس وتذييل الكشف';box.append(summary);
  const inputs={},followed={},stored=readStored(storage);
  for(const [group,fields] of FIELDS){
    const set=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=group;set.append(legend);
    for(const [key,label] of fields){
      const l=document.createElement('label');l.style.cssText='display:block;margin:8px 0';l.textContent=label+' ';
      const input=document.createElement('input');input.maxLength=200;input.value=stored[key]??defaults()[key]??'';if(!(key in stored))followed[key]=input.value;
      l.append(input);set.append(l);inputs[key]=input;
    }
    box.append(set);
  }
  const status=document.createElement('p');status.setAttribute('role','status');
  // A field the user never changed keeps following its source, such as the principal name setting.
  const values=()=>{const base=defaults();return Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,(followed[k]===i.value?base[k]??'':i.value).trim()]));};
  const button=(text,click)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=click;box.append(b);};
  button('حفظ على هذا الجهاز',()=>{
    const base=defaults(),changed=Object.fromEntries(Object.entries(values()).filter(([k,x])=>x!==(base[k]??'')));
    try{storage.setItem(KEY,JSON.stringify(changed));status.textContent='تم الحفظ';}catch{status.textContent='تعذر الحفظ على الجهاز';}
  });
  button('استعادة الافتراضي',()=>{
    const base=defaults();for(const [k,i] of Object.entries(inputs))i.value=followed[k]=base[k]??'';
    try{storage.removeItem(KEY);status.textContent='تمت استعادة الافتراضي';}catch{status.textContent='تعذر الحفظ على الجهاز';}
  });
  box.append(status);host.append(box);
  return {values};
}
