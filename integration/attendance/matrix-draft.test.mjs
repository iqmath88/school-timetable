import test from 'node:test';
import assert from 'node:assert/strict';
import {draftKey,state,createStore,legacyDrafts} from './matrix-draft.mjs';
const fake=(data={})=>({data,getItem:k=>data[k]??null,setItem:(k,v)=>{data[k]=String(v);},removeItem:k=>{delete data[k];},key:i=>Object.keys(data)[i]??null,get length(){return Object.keys(data).length;}});
const me={userId:'u1',school:'s',year:'2026-2027'};
test('a draft key separates account, school, year, section and period',()=>{
  const keys=[draftKey(me,'A'),draftKey({...me,userId:'u2'},'A'),draftKey({...me,school:'t'},'A'),draftKey({...me,year:'2027-2028'},'A'),draftKey(me,'B'),draftKey(me,'A',3)];
  assert.equal(new Set(keys).size,keys.length);
  assert.throws(()=>draftKey({...me,userId:null},'A'));
});
test('three-way comparison never treats a newer server value as clean',()=>{
  assert.equal(state({mark:'absent',base:''},''),'clean');
  assert.equal(state({mark:'absent',base:''},'absent'),'saved');
  assert.equal(state({mark:'absent',base:''},'excused'),'conflict');
  assert.equal(state({mark:'present',base:'absent'},''),'conflict');
});
test('two tabs keep each other\'s cells',()=>{
  const storage=fake(),a=createStore(storage,'k'),b=createStore(storage,'k');
  a.set({x:{mark:'absent',base:''}});b.set({y:{mark:'excused',base:''}});
  assert.deepEqual(Object.keys(a.all()).sort(),['x','y']);
  a.set({x:null,y:null});assert.deepEqual(storage.data,{});
});
test('a full or blocked storage keeps the draft in memory and reports it',()=>{
  const store=createStore({getItem:()=>null,setItem:()=>{throw Error('quota');},removeItem(){}},'k');
  assert.equal(store.set({x:{mark:'absent',base:''}}),false);
  assert.equal(store.all().x.mark,'absent');
});
test('old drafts are read with their original base and only for their section',()=>{
  const storage=fake({'nippur-matrix-draft:A:month:2026-10-01':JSON.stringify({edits:{'s|2026-10-04':'absent'},base:{'s|2026-10-04':'excused'}}),'nippur-matrix-draft:B:week:2026-10-04':JSON.stringify({edits:{'z|2026-10-04':'absent'}})});
  const old=legacyDrafts(storage,'A');
  assert.deepEqual(old.cells,{'s|2026-10-04':{mark:'absent',base:'excused'}});
  old.remove();assert.equal(storage.length,1);
});
