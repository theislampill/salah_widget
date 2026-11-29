'use strict';
// Synthetic argument/admission controls only. No executable is launched.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {parseOptions,admit}=require('./capability-smoke.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex');
function fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'r0040-capability-admission-'));
  t.after(()=>fs.rmSync(dir,{recursive:true}));
  const executable=path.join(dir,'never-executed-synthetic-binary');
  fs.writeFileSync(executable,'synthetic bytes, not an executable');
  const playwrightRoot=path.join(dir,'playwright');fs.mkdirSync(playwrightRoot);
  fs.writeFileSync(path.join(playwrightRoot,'package.json'),JSON.stringify({name:'playwright',version:'synthetic-test'}));
  const lock=path.join(dir,'synthetic-owner-format');fs.mkdirSync(lock);
  const ownerFile=path.join(lock,'owner.txt');
  fs.writeFileSync(ownerFile,`R0040 synthetic-admission-only / PID ${process.ppid} / 2000-01-01T00:00:00Z`);
  const out=path.join(dir,'fresh-output');
  return {executable,playwrightRoot,ownerFile,out,expectedExecutableSha256:sha(fs.readFileSync(executable))};
}
function argv(o){return ['--playwright-root',o.playwrightRoot,'--executable',o.executable,
  '--expected-executable-sha256',o.expectedExecutableSha256,'--out',o.out,'--owner-file',o.ownerFile];}

test('explicit argument vector round-trips without runtime side effects',t=>{
  const o=fixture(t);assert.deepEqual(parseOptions(argv(o)),o);assert(!fs.existsSync(o.out));
});
test('missing, unknown and duplicate named arguments are refused',t=>{
  const a=argv(fixture(t));
  assert.throws(()=>parseOptions(a.slice(0,-2)),/five named/);
  const unknown=a.slice();unknown[0]='--unreviewed';assert.throws(()=>parseOptions(unknown),/Unknown/);
  const duplicate=a.slice();duplicate[8]='--out';assert.throws(()=>parseOptions(duplicate),/duplicate/);
});
test('relative paths and malformed hash identities are refused',t=>{
  const a=argv(fixture(t));
  for(const i of [1,3,7,9]){const q=a.slice();q[i]='relative-path';assert.throws(()=>parseOptions(q),/absolute/);}
  for(const h of ['','a'.repeat(63),'G'.repeat(64),'A'.repeat(64)]){const q=a.slice();q[5]=h;assert.throws(()=>parseOptions(q));}
});
test('wrong executable hash refuses before creating output',t=>{
  const o=fixture(t);o.expectedExecutableSha256='0'.repeat(64);
  assert.throws(()=>admit(o),/SHA-256 differs/);assert(!fs.existsSync(o.out));
});
test('existing output and its bytes remain untouched',t=>{
  const o=fixture(t);fs.mkdirSync(o.out);const file=path.join(o.out,'receipt.json');const bytes=Buffer.from('prior evidence\r\n');
  fs.writeFileSync(file,bytes);assert.throws(()=>admit(o),/fresh/);assert.deepEqual(fs.readFileSync(file),bytes);
});
test('matching synthetic inputs return explicit identities without creating output',t=>{
  const o=fixture(t),r=admit(o);
  assert.equal(r.executableSha256,o.expectedExecutableSha256);assert.equal(r.playwrightVersion,'synthetic-test');
  assert.equal(r.ownerSha256,sha(fs.readFileSync(o.ownerFile)));assert(!fs.existsSync(o.out));
});
test('owner must name the direct live supervising parent and expected package',t=>{
  const o=fixture(t);fs.writeFileSync(o.ownerFile,`R0040 synthetic-admission-only / PID ${process.ppid+1} / 2000-01-01T00:00:00Z`);
  assert.throws(()=>admit(o),/supervising parent/);
  fs.writeFileSync(path.join(o.playwrightRoot,'package.json'),JSON.stringify({name:'unrelated',version:'0'}));
  assert.throws(()=>admit(o),/Playwright package/);assert(!fs.existsSync(o.out));
});
