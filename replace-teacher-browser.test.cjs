const assert=require('node:assert/strict');const {chromium,webkit}=require('playwright');
(async()=>{for(const engine of [chromium,webkit]){const browser=await engine.launch();try{
const page=await browser.newPage({viewport:{width:768,height:1024}});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
await page.goto('http://127.0.0.1:8765/privacy.html');
await page.evaluate(async()=>{
  const {mountReplaceTeacher}=await import('/integration/timetable/replace-teacher.mjs');
  const L=(id,assignment,teacher,section,period)=>({id,assignment,teacher,subject:'sub',section,day:1,period,locked:false});
  const data=()=>({teachers:new Map([['old','مدرس قديم'],['m','مدرس بديل'],['y','مدرس ثالث']]),subjects:new Map([['sub','رياضيات']]),sections:new Map([['a','شعبة أ'],['b','شعبة ب'],['c','شعبة ج']]),days:[{day:1,periods:3}],
    assignments:[{id:'A',teacher:'old',subject:'sub',section:'a'},{id:'B',teacher:'old',subject:'sub',section:'b'}],
    lessons:[L('a1','A','old','a',1),L('b1','B','old','b',2),L('b2','X','y','b',3),L('c1','C','m','c',2)]});
  window.calls=[];const host=document.createElement('div');document.body.append(host);
  mountReplaceTeacher(host,{api:{replacementData:async()=>data(),replaceTeacher:async(...a)=>{window.calls.push(a);}},getLocal:()=>null,saveLocal:()=>false});
});
await page.getByText('استبدال مدرس',{exact:true}).click();
await page.getByLabel('المدرس المنتقل').selectOption('old');
await page.getByLabel('البديل لمادة رياضيات شعبة أ').selectOption('m');
await page.getByLabel('البديل لمادة رياضيات شعبة ب').selectOption('m');
await page.getByText('الحصص المتعارضة: 1').waitFor();
const confirm=page.getByRole('button',{name:'تأكيد الاستبدال'});assert.ok(await confirm.isDisabled());
await page.getByLabel('حل التعارض').selectOption({label:'الأحد — الحصة 3 — تبديل مع رياضيات (مدرس ثالث)'});
await page.getByText('✅ لا يوجد تعارض').waitFor();
await confirm.click();await page.getByText(/تم الاستبدال في الجدول المركزي/).waitFor();
const [old,moves,slots]=await page.evaluate(()=>window.calls[0]);
assert.equal(old,'old');assert.deepEqual(moves,[{assignment_id:'A',teacher_id:'m'},{assignment_id:'B',teacher_id:'m'}]);
assert.deepEqual(slots.map(s=>[s.timetable_id,s.from_period,s.period]).sort(),[['b1',2,3],['b2',3,2]]);
assert.deepEqual(errors,[]);console.log(engine.name()+' teacher replacement passed');
}finally{await browser.close();}}})().catch(e=>{console.error(e);process.exit(1);});
