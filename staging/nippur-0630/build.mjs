import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const source=resolve(here,'../nippur-0620');
export function validate({projectRef,url,key,confirmation}){
 if(!/^[a-z0-9]{20}$/.test(projectRef||'')||confirmation!=='isolated-synthetic-only')throw Error('Explicit isolated project reference and confirmation required');
 const origin='https://'+projectRef+'.supabase.co';
 if(url!==origin&&url!==origin+'/')throw Error('Endpoint must match the approved project reference exactly');
 if(typeof key!=='string'||key.length>2000)throw Error('Public key required');
 if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)){
  try{const parts=key.split('.');if(parts.length!==3)throw Error();const payload=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8'));if(payload.role!=='anon'||payload.ref!==projectRef)throw Error();}catch{throw Error('Only the matching publishable or anon key is accepted');}
 }
 return {origin,key,projectRef};
}
export async function build(config,out){
 const {origin,key,projectRef}=validate(config);
 const [rawClient,rawUI,rawHTML,css]=await Promise.all(['client.mjs','ui.mjs','index.html','style.css'].map(f=>readFile(resolve(source,f),'utf8')));
 function replace(s,a,b){if(!s.includes(a))throw Error('Source changed; review the integration before building');return s.replace(a,b);}
 let client=replace(rawClient,"if(origin.protocol!=='http:'||origin.hostname!=='127.0.0.1'||!['54321','64321'].includes(origin.port)||origin.pathname!=='/'||origin.username||origin.password||origin.search||origin.hash) throw Error('Local staging endpoint required');","if(origin.href!=="+JSON.stringify(origin+"/")+") throw Error('Only the approved staging origin is allowed');");
 client=replace(client,"Authorization:'Bearer '+(token||key)","...(token?{Authorization:'Bearer '+token}:{})");
 let ui=replace(rawUI,"import {createStagingClient} from './client.mjs';","import {createStagingClient} from './client.mjs';\nimport {config} from './config.mjs';");
 ui=replace(ui,"url:'http://127.0.0.1:54321',key:value('key').trim()","url:config.origin,key:config.key");
 ui=ui.replaceAll("'key',","").replaceAll("$('key').value='';","");
 let html=replace(rawHTML,"connect-src http://127.0.0.1:54321","connect-src "+origin);
 html=replace(html,'<label>المفتاح العام المحلي<input id="key" required autocomplete="off"></label>','');
 html=html.replace('بيئة محلية معزولة','بيئة سحابية تجريبية معزولة').replace('0.9.62.0','0.9.63.0');
 await mkdir(out); // refuses to overwrite an existing output directory
 for(const [name,body] of Object.entries({'client.mjs':client,'ui.mjs':ui,'index.html':html,'style.css':css,'config.mjs':'export const config=Object.freeze('+JSON.stringify({origin,key,projectRef})+');\n','vercel.json':JSON.stringify({headers:[{source:'/(.*)',headers:[{key:'Content-Security-Policy',value:"default-src 'self'; connect-src "+origin+"; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'; style-src 'self'"},{key:'Cache-Control',value:'no-store'},{key:'Referrer-Policy',value:'no-referrer'},{key:'X-Content-Type-Options',value:'nosniff'}]}]},null,2)}))await writeFile(resolve(out,name),body,{flag:'wx'});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 if(!process.argv[2])throw Error('Specify a new output directory');
 await build({projectRef:process.env.NIPPUR_STAGE_REF,url:process.env.NIPPUR_STAGE_URL,key:process.env.NIPPUR_STAGE_PUBLIC_KEY,confirmation:process.env.NIPPUR_STAGE_CONFIRM},resolve(process.argv[2]));
}
