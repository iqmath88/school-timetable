import test from 'node:test';
import assert from 'node:assert/strict';
import {handle,vapidHeader} from './handler.mjs';

const T='10000000-0000-0000-0000-000000000001';
function fake(role){
  const db={nippur_push_keys:[],profiles:[{id:'me',role,is_active:true},{id:'u1',role:'teacher',is_active:true},{id:'u2',role:'teacher',is_active:false}],
    teachers:[{id:T,user_id:'u1'},{id:'t2',user_id:'u2'}],
    nippur_push_subscriptions:[{endpoint:'https://web.push.apple.com/a',user_id:'u1'},{endpoint:'https://fcm.googleapis.com/gone',user_id:'u1'},{endpoint:'https://evil.example/x',user_id:'u1'},{endpoint:'https://fcm.googleapis.com/off',user_id:'u2'}]};
  const query=table=>{let rows=db[table],deleting=false;const q={select:()=>q,eq:(k,v)=>{rows=rows.filter(r=>r[k]===v);return q;},in:(k,v)=>{rows=rows.filter(r=>v.includes(r[k]));return q;},not:(k)=>{rows=rows.filter(r=>r[k]!=null);return q;},
    maybeSingle:async()=>({data:rows[0]||null}),insert:async row=>{db[table].push(row);return {};},delete:()=>{deleting=true;return q;},
    then:(ok,bad)=>{if(deleting)db[table]=db[table].filter(r=>!rows.includes(r));return Promise.resolve({data:rows,error:null}).then(ok,bad);}};return q;};
  return {db,auth:{getUser:async()=>({data:{user:{id:'me'}}})},from:query};
}
const call=(body)=>new Request('http://x',{method:'POST',headers:{Authorization:'Bearer t'},body:JSON.stringify(body)});

test('notify reaches active teachers on known push services only, and drops dead phones',async()=>{
  const admin=fake('admin'),sent=[];
  const out=await (await handle(call({action:'notify',teacher_ids:null}),admin,async(url,init)=>{sent.push([url,init]);return {ok:!url.endsWith('gone'),status:url.endsWith('gone')?410:201};})).json();
  assert.deepEqual(sent.map(s=>s[0]).sort(),['https://fcm.googleapis.com/gone','https://web.push.apple.com/a']);
  assert.deepEqual(out,{ok:true,devices:3,sent:1});
  assert.ok(!admin.db.nippur_push_subscriptions.some(s=>s.endpoint.endsWith('gone')));
  assert.equal(sent[0][1].body,undefined,'no content leaves the server');
});
test('a teacher may read the public key but may not ring others',async()=>{
  const admin=fake('teacher');
  const key=await (await handle(call({action:'key'}),admin)).json();
  assert.equal(Buffer.from(key.public_key,'base64url').length,65);
  assert.equal((await (await handle(call({action:'key'}),admin)).json()).public_key,key.public_key);
  assert.equal((await handle(call({action:'notify',teacher_ids:null}),admin)).status,403);
});
test('the signature is a valid VAPID token',async()=>{
  const admin=fake('admin');await handle(call({action:'key'}),admin);
  const key=admin.db.nippur_push_keys[0],header=await vapidHeader('https://web.push.apple.com/abc',key,0);
  const [,token]=header.match(/^vapid t=([^,]+), k=/),[h,c,s]=token.split('.');
  assert.equal(JSON.parse(Buffer.from(c,'base64url')).aud,'https://web.push.apple.com');
  const pub=await crypto.subtle.importKey('raw',Buffer.from(key.public_key,'base64url'),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  assert.ok(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pub,Buffer.from(s,'base64url'),Buffer.from(h+'.'+c)));
});
