import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join} from 'node:path';import {pathToFileURL} from 'node:url';
import {validate,build} from './build.mjs';
const projectRef='abcdefghijklmnopqrst',origin='https://'+projectRef+'.supabase.co',key='sb_publishable_TEST_ONLY',config={projectRef,url:origin,key,confirmation:'isolated-synthetic-only'};
for(const change of [{url:'https://evil.example'},{url:origin+'.evil.example'},{url:origin+'/rest'},{url:'http://'+projectRef+'.supabase.co'},{key:'sb_secret_TEST'},{key:'bad'},{confirmation:''},{projectRef:'bad'}])assert.throws(()=>validate({...config,...change}));
const jwt=(role,ref)=>'e30.'+Buffer.from(JSON.stringify({role,ref})).toString('base64url')+'.test';
assert.throws(()=>validate({...config,key:jwt('service_role',projectRef)}));
assert.throws(()=>validate({...config,key:jwt('anon','zzzzzzzzzzzzzzzzzzzz')}));
assert.equal(validate({...config,key:jwt('anon',projectRef)}).origin,origin);
const temp=await mkdtemp(join(tmpdir(),'nippur-hosted-'));try{
 const out=join(temp,'output');await build(config,out);await assert.rejects(()=>build(config,out));
 const html=await readFile(join(out,'index.html'),'utf8'),ui=await readFile(join(out,'ui.mjs'),'utf8'),headers=await readFile(join(out,'vercel.json'),'utf8');
 assert.ok(html.includes('connect-src '+origin)&&!html.includes('id="key"')&&!html.includes('127.0.0.1'));assert.ok(headers.includes('frame-ancestors')&&headers.includes('no-store'));assert.ok(ui.includes('url:config.origin,key:config.key')&&!ui.includes("$('key')"));
 const {createStagingClient}=await import(pathToFileURL(join(out,'client.mjs')));
 const calls=[];const fetcher=async(u,o)=>{calls.push([u,o]);return {ok:true,json:async()=>u.includes('/token?')?{access_token:'test-token'}:u.endsWith('/user')?{id:'test-user'}:[]};};
 assert.throws(()=>createStagingClient({url:'https://zzzzzzzzzzzzzzzzzzzz.supabase.co',key,fetcher}));
 const c=createStagingClient({url:origin,key,fetcher});await c.signIn('synthetic@example.com','fake');await c.list('schools');await c.signOut();assert.equal(c.session(),null);
 assert.ok(calls.every(([u])=>u.startsWith(origin+'/')));assert.equal(calls[0][1].headers.Authorization,undefined);assert.equal(calls[2][1].headers.Authorization,'Bearer test-token');await assert.rejects(()=>c.list('schools'));
 console.log('PASS: hosted build, exact origin, public keys only, CSP, session boundary, no overwrite');
}finally{await rm(temp,{recursive:true,force:true});}
