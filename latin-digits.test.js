const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process');

test('every Arabic date and number format asks for 0-9 digits',()=>{
  const files=execFileSync('git',['ls-files','*.js','*.mjs'],{encoding:'utf8'}).split('\n').filter(f=>f&&!f.startsWith('android/')&&!/\.test\./.test(f));
  const bare=files.filter(f=>/(['"`])ar-[A-Z]{2}\1/.test(fs.readFileSync(f,'utf8')));
  assert.deepEqual(bare,[]);
  const text=new Intl.DateTimeFormat('ar-IQ-u-nu-latn',{day:'numeric',month:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date('2026-10-04T00:00:00Z'));
  assert.match(text,/2026/);assert.doesNotMatch(text,/[٠-٩]/);
});
