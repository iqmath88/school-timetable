import test from 'node:test';import assert from 'node:assert/strict';
import {TABLES,readTable,buildBackup,deviceData,overdue} from './full-backup.mjs';
const rows=(n)=>Array.from({length:n},(_,i)=>({id:i}));
const api=data=>({backupRows:async(table,order,offset,limit)=>(data[table]||[]).slice(offset,offset+Math.min(limit,data.cap||limit))});
test('reads every page even when the server returns fewer than asked',async()=>{
  assert.equal((await readTable(api({students:rows(1234),cap:300}),'students','id')).length,1234);
});
test('a repeated row or a failed table stops the whole backup',async()=>{
  await assert.rejects(readTable({backupRows:async()=>[{id:1}]},'students','id'),/أعد المحاولة/);
  await assert.rejects(buildBackup({backupRows:async t=>{if(t==='nippur_attendance')throw Error('403');return [];}}),/403/);
});
test('the file lists every table with its count',async()=>{
  const b=await buildBackup(api({students:rows(3),nippur_attendance:rows(2)}));
  assert.deepEqual(Object.keys(b.tables),TABLES.map(t=>t[0]));
  assert.equal(b.counts.students,3);assert.equal(b.counts.nippur_attendance,2);
});
test('device data keeps drafts and the timetable, never sessions or keys',()=>{
  const m=new Map([['school-timetable-v01','{}'],['nippur-draft-v2:x','{"a":1}'],['masar-cloud-session','x'],['nippur-config','{"k":"sb_publishable_abc"}'],['masar-x','{"access_token":"t"}'],['other','1']]);
  assert.deepEqual(Object.keys(deviceData({keys:()=>[...m.keys()],getItem:k=>m.get(k)})),['school-timetable-v01','nippur-draft-v2:x']);
});
test('reminds after a week',()=>{const now=Date.parse('2026-12-30T00:00:00Z');
  assert.equal(overdue(null,now),true);assert.equal(overdue('2026-12-29T00:00:00Z',now),false);assert.equal(overdue('2026-12-20T00:00:00Z',now),true);});
