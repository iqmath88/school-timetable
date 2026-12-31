// The school logo reaches the other printed outputs: report PDF, account slips and the timetable.
const {chromium,webkit}=require("playwright");const assert=require("node:assert/strict");const fs=require("node:fs");
(async()=>{for(const engine of (process.env.ENGINES?[chromium]:[chromium,webkit])){const browser=await engine.launch();try{
const p=await browser.newPage({serviceWorkers:"block"});const errors=[];p.on("pageerror",e=>errors.push(e.message));
await p.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:8765/")?r.continue():r.abort());
await p.goto("http://127.0.0.1:8765/index.html");await p.waitForFunction(()=>window.NippurLogo&&window.__nippurBoot?.phase==="ready");
assert.equal(await p.evaluate(()=>window.NippurLogo.printCss()),"");
const out=await p.evaluate(async()=>{
  const c=document.createElement("canvas");c.width=c.height=300;const g=c.getContext("2d");g.fillStyle="#0f766e";g.beginPath();g.arc(150,150,140,0,7);g.fill();
  const logo=c.toDataURL("image/png");window.NippurLogo.data=()=>logo;
  const bytes=async blob=>Array.from(new Uint8Array(await blob.arrayBuffer()));
  const load=src=>new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=no;document.head.append(s);});
  if(!window.NippurPdfCore)await load("report-pdf-core.js");if(!window.NippurReportPdf)await load("report-pdf-renderer.js");
  const report=await window.NippurReportPdf.renderReport({title:"كشف تجريبي",school:"مدرسة تجريبية",year:"2026-2027",subtitle:"معاينة",columns:[{label:"اسم الطالب",weight:2},{label:"الدرجة",weight:1}],rows:[["طالب تجريبي","90"]]});
  const {slipsPdf}=await import("/integration/accounts/slips.mjs");
  const slips=await slipsPdf([{name:"مدرس تجريبي",username:"t000",password:"example-only"}]);
  return {css:window.NippurLogo.printCss(),report:await bytes(report),slips:await bytes(new Blob([slips]))};
});
assert.match(out.css,/opacity:\.08/);
for(const key of ["report","slips"]){assert.equal(Buffer.from(out[key].slice(0,8)).toString(),"%PDF-1.4");if(process.env.PREVIEW)fs.writeFileSync(process.env.PREVIEW+"/"+key+".pdf",Buffer.from(out[key]));}
assert.deepEqual(errors,[]);console.log(engine.name()+" logo on outputs passed");
}finally{await browser.close();}}})().catch(e=>{console.error(e.message);process.exit(1)});
