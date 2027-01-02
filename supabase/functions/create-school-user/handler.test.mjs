import test from 'node:test';import assert from 'node:assert/strict';
import {handle} from './handler.mjs';
const T='11111111-1111-1111-1111-111111111111',U='22222222-2222-2222-2222-222222222222';
function server({callerRole='admin',active=true,linkFails=false}={}){
  const db={profiles:[{id:'boss',role:callerRole,is_active:active,username:'boss'}],teachers:[{id:T,full_name:'مدرس تجريبي',user_id:null}]},users=new Map([['boss',{email:'boss@example.invalid'}]]),calls=[];
  const from=t=>{let rows=db[t],op='select',patch;const q={
    select(){return q;},eq(k,v){rows=rows.filter(r=>r[k]===v);if(op==='delete')db[t]=db[t].filter(r=>!rows.includes(r));return q;},is(k,v){rows=rows.filter(r=>r[k]===v);return q;},
    maybeSingle:async()=>({data:rows[0]?{...rows[0]}:null}),insert:async row=>{db[t].push(row);return {};},delete(){op='delete';return q;},update(p){op='update';patch=p;return q;},
    then(done){if(op==='update'){if(linkFails)return done({data:[]});rows.forEach(r=>Object.assign(r,patch));return done({data:rows});}done({data:rows});}};return q;};
  const admin={from,auth:{getUser:async token=>token==='good'?{data:{user:{id:'boss'}}}:{error:{}},admin:{
    createUser:async a=>{users.set(U,a);calls.push('create');return {data:{user:{id:U}}};},deleteUser:async id=>{users.delete(id);calls.push('delete');return {};},
    getUserById:async id=>({data:{user:users.get(id)}}),updateUserById:async(id,p)=>{Object.assign(users.get(id),p);calls.push('reset');return {};}}}};
  return {db,users,calls,admin};
}
const send=async(s,body,token='good')=>{const r=await handle(new Request('http://x',{method:'POST',headers:token?{Authorization:'Bearer '+token}:{},body:JSON.stringify(body)}),s.admin);return {status:r.status,...await r.json()};};
const teacher={username:'t101',password:'abcde12345x',role:'teacher',teacher_id:T};
test('only an active administrator',async()=>{
  assert.equal((await send(server(),teacher,'')).status,401);assert.equal((await send(server(),teacher,'bad')).status,401);
  assert.equal((await send(server({callerRole:'teacher'}),teacher)).status,403);assert.equal((await send(server({active:false}),teacher)).status,403);
});
test('a teacher account is linked to the existing teacher',async()=>{
  const s=server(),r=await send(s,teacher);assert.equal(r.ok,true);assert.equal(s.db.teachers.length,1);assert.equal(s.db.teachers[0].user_id,U);
  assert.equal(s.users.get(U).email,'t101@masar.local');assert.deepEqual(Object.keys(s.db.profiles[1]).sort(),['full_name','id','is_active','role','username']);
  assert.equal((await send(s,{...teacher,username:'t102'})).error,'لهذا المدرس حساب سابق');
});
test('bad input creates nothing',async()=>{
  for(const bad of [{password:'short'},{username:'أحمد'},{role:'owner'},{teacher_id:'x'},{username:'boss'}]){const s=server();assert.equal((await send(s,{...teacher,...bad})).ok,false,JSON.stringify(bad));assert.deepEqual(s.calls,[]);}
});
test('a failed link removes the half-made account',async()=>{
  const s=server({linkFails:true});assert.equal((await send(s,teacher)).ok,false);assert.deepEqual(s.calls,['create','delete']);assert.equal(s.db.profiles.length,1);
});
test('new password only for school-made accounts',async()=>{
  const s=server();await send(s,teacher);
  assert.equal((await send(s,{action:'reset_password',user_id:U,password:'newpassword99'})).ok,true);assert.equal(s.users.get(U).password,'newpassword99');
  assert.equal(s.users.get(U).user_metadata.password_changed,false);
  s.users.set(T,{email:'owner@example.invalid'});assert.equal((await send(s,{action:'reset_password',user_id:T,password:'newpassword99'})).ok,false);
});
