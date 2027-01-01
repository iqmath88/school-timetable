import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {missingMarks,reminderText,send,markRead,removeMessage,listMessages,listReads,loadProgress} from './messages-data.mjs';

const data={month:'m12',teachers:[{id:'t1',full_name:'ألف',user_id:'u'},{id:'t2',full_name:'باء',user_id:null}],
  assignments:[{teacher_id:'t1',section_id:'s1',subject_id:'m'},{teacher_id:'t2',section_id:'s1',subject_id:'p'},{teacher_id:'t1',section_id:'empty',subject_id:'m'}],
  students:[{id:'a',section_id:'s1'},{id:'b',section_id:'s1'}],
  marks:[{student_id:'a',subject_id:'m',m12:0},{student_id:'a',subject_id:'p',m12:70},{student_id:'b',subject_id:'p',m12:80}],
  sections:[{id:'s1',name:'أ',grades:{name:'الخامس'}}],subjects:[{id:'m',name:'رياضيات'},{id:'p',name:'فيزياء'}]};
test('only teachers with missing marks are listed; zero is a mark',()=>{
  const found=missingMarks(data);
  assert.deepEqual(found.map(t=>[t.id,t.account,t.items.length,t.items[0].missing,t.items[0].total]),[['t1',true,1,1,2]]);
  assert.match(reminderText('m12',found[0].items),/الشهر الثاني — الفصل الأول[\s\S]*رياضيات — الخامس أ \(بقي 1 من 2\)/);
  assert.ok(reminderText('m12',Array(80).fill(found[0].items[0])).length<=1000);
});
test('sending is checked before it leaves',async()=>{
  const calls=[],request=async(...a)=>{calls.push(a);return [];};
  await assert.rejects(send(request,'  ',null));await assert.rejects(send(request,'نص',[]));
  await send(request,'نص',null);assert.deepEqual(calls[0][2],[{teacher_id:null,body:'نص'}]);
});
test('both sign-in routes allow the paths of the messages',async()=>{
  const asked=[],request=async path=>{asked.push(path);return [];};
  await listMessages(request);await listReads(request);await markRead(request,[1]);await send(request,'x',null);await removeMessage(request,1);
  const inbox=asked.length;await loadProgress(request);asked.push('/rest/v1/teachers?select=id,full_name,user_id&order=full_name&limit=1000');
  for(const [file,paths] of [['../../cloud.js',asked.slice(0,inbox)],['../../student-affairs-masar.js',asked]]){
    const found=fs.readFileSync(new URL(file,import.meta.url),'utf8').match(/!\/(\^\\\/rest\\\/v1\\\/\(academic_years.*?)\/\.test\(path\)/);
    assert.ok(found,file);const allowed=new RegExp(found[1]);for(const path of paths)assert.ok(allowed.test(path),file+' refuses '+path);
  }
});
