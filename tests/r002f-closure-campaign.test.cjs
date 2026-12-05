'use strict';
// Offline behavioural controls for the browser campaign; these launch no browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const Module = require('node:module');
const cp = require('node:child_process');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const driverPath = path.resolve(__dirname, '../tools/qa/r002f_closure_campaign.cjs');
const api = require(driverPath);
const run = (cells,options,implementation=api) => implementation.runQueue(cells,{inspectInputs:async()=>({source:'offline-fixture',runtime:'test-runtime-v1'}),...options});
const diagnostics = result => result.cells.filter(c=>c.kind==='diagnostic');
const temporary = () => fs.mkdtempSync(path.join(os.tmpdir(), 'r002f-campaign-'));
function observeProcessLoss(caseId, t) {
  const {SALAH_EVIDENCE_DIR, SALAH_EVIDENCE_TOKEN} = process.env;
  if (!SALAH_EVIDENCE_DIR && !SALAH_EVIDENCE_TOKEN) return false;
  assert.ok(SALAH_EVIDENCE_DIR && SALAH_EVIDENCE_TOKEN, 'qualification channel is incomplete');
  if (process.argv[2] === '--r002f-adverse-child=' + caseId) return false;
  const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
  const bridge = path.resolve(__dirname, '../tools/cp9/mutation_child_evidence.py');
  const req = {case:caseId,node:process.execPath,ownerSha256:sha(fs.readFileSync(__filename))};
  const child = cp.spawnSync(process.env.SALAH_PYTHON || process.env.PYTHON || 'python', [bridge,'r002f-process-loss'], {
    encoding:'utf8',input:JSON.stringify(req),timeout:20000,maxBuffer:2*1024*1024,
  });
  assert.ifError(child.error);
  assert.equal(child.signal,null);
  assert.equal(child.status,0,child.stdout+child.stderr);
  const result=JSON.parse(child.stdout);
  assert.equal(result.case,caseId);
  assert.equal(result.adverseObserved,true);
  assert.equal(sha(fs.readFileSync(result.receipt.path)),result.receipt.sha256);
  t.diagnostic(JSON.stringify({case:caseId,receipt:result.receipt,retainedRawIssues:result.rawRuntimeIssues.map(item=>item.code)}));
  return true;
}
const get = url => new Promise((resolve, reject) => http.get(url, response => {
  const chunks = []; response.on('data', b => chunks.push(b));
  response.on('end', () => resolve({status:response.statusCode, body:Buffer.concat(chunks).toString()}));
}).on('error', reject));
const mutant = (from, to) => {
  const source = fs.readFileSync(driverPath, 'utf8');
  assert.equal(source.split(from).length, 2, 'one exact mutation site');
  const m = new Module(driverPath + '.mutant', module); m.filename = driverPath;
  m.paths = module.paths; m._compile(source.replace(from, to), driverPath); return m.exports;
};

test('manifest binds 90 unique cells, three engines, exact RED and final policy fixtures', () => {
  const plan = api.makePlan();
  assert.equal(plan.length, 90); assert.equal(new Set(plan.map(c => c.id)).size, 90);
  for (const engine of api.ENGINES) {
    const red = plan.filter(c => c.kind === 'red' && c.engine === engine);
    assert.deepEqual(red.map(c => c.phaseSeconds), [1,25]);
    assert.ok(red.every(c => c.subject === 'red' && c.minVideoFps === 4 && c.afterSeconds === 60 && c.beforeSeconds === 5));
    assert.deepEqual(plan.filter(c => c.kind === 'policy' && c.engine === engine && c.motion === 'full').map(c => c.phaseSeconds), [1,10,25]);
    assert.deepEqual(plan.filter(c => c.kind === 'layout' && c.engine === engine).map(c => c.dpr), [1,1.37,2]);
    assert.equal(plan.filter(c => c.kind === 'sun' && c.engine === engine).length, 8);
    const noTimetable=plan.find(c=>c.id==='NOTIMETABLE-'+engine);
    assert.equal(noTimetable.afterSeconds,120);assert.deepEqual(noTimetable.rows,['R2F-13']);assert.equal(noTimetable.fixture,'rain63-healthy-aladhan503');
    assert.equal(plan.find(c=>c.id===`POLICY-${engine}-P1-full`).fixture,'floor900-rain61-zero-lag');
  }
  assert.ok(plan.every(c => c.rows.length && c.timeoutSeconds > 0 && c.fixture));
  assert.equal(api.PINS.red, '5b84647686c28a3ce557fba2c2e6a801d0c0cb73');
  assert.notEqual(api.PINS.red, api.PINS.main);
});

test('rain fixture is 61/63, cloud95, floor-to-step, with separate real source and receipt ages', () => {
  const now = Date.parse('2026-09-08T09:00:03Z');
  for (const code of [61,63]) {
    const f = api.weatherFixture(now, {code});
    assert.equal(f.current.weather_code, code); assert.equal(f.current.cloud_cover,95);
    assert.ok(f.current.precipitation >= .05); assert.equal(f.current.interval,900);
    assert.equal(f.current.time, '2026-09-08T12:00');
  }
  assert.throws(() => api.weatherFixture(now, {code:95, requiredRain:true}), /61 or 63/);
});

function assertIsolation(impl) {
  const origin = 'http://127.0.0.1:4123';
  assert.equal(impl.classifyRequest(origin + '/index.html', origin), 'local');
  for (const u of ['http://127.0.0.1:4123.evil.test/index.html', 'http://127.0.0.1:41234/index.html', 'http://localhost:4123/index.html', 'https://example.test/?api.open-meteo.com', 'http://api.open-meteo.com/v1/forecast', 'https://api.open-meteo.com.evil.test/v1/forecast', 'https://user:pass@api.open-meteo.com/v1/forecast']) {
    assert.equal(impl.classifyRequest(u, origin), 'deny', u);
  }
  assert.equal(impl.classifyRequest('https://api.open-meteo.com/v1/forecast?latitude=24.47', origin), 'weather');
  assert.equal(impl.classifyRequest('https://api.aladhan.com/v1/timings/08-09-2026', origin), 'prayer');
}
test('request classifier rejects lookalikes, credentials, alternate port and unrecognised endpoints', () => assertIsolation(api));
test('seeded loose-origin comparison is killed by an actual classification assertion', () => {
  const m = mutant("u.origin === origin", "u.href.startsWith(origin)");
  assert.throws(() => assertIsolation(m), assert.AssertionError);
});

test('pre-navigation router fulfils fixtures and never continues an external request, even after fixture failure', async () => {
  let routeHandler; const order = [], calls = [];
  const context = {route:async (pattern, callback) => {order.push('route');routeHandler=callback;}};
  const ledger = api.newNetworkLedger();
  await api.installIsolation(context, 'http://127.0.0.1:1', ledger, async kind => {
    if (kind === 'prayer') throw Error('fixture unavailable'); return {ok:true};
  });
  order.push('navigation');
  for (const url of ['http://127.0.0.1:1/index.html','https://api.open-meteo.com/v1/forecast','https://api.aladhan.com/v1/timings/08-09-2026','https://example.test/a']) {
    await routeHandler({request:()=>({url:()=>url}),continue:async()=>calls.push(['continue',url]),fulfill:async r=>calls.push(['fulfill',r.status]),abort:async()=>calls.push(['abort',url])});
  }
  assert.deepEqual(order, ['route','navigation']);
  assert.equal(calls.filter(c=>c[0]==='continue').length,1);
  assert.equal(ledger.externalContinued,0); assert.equal(ledger.fixtureErrors.length,1);
  assert.equal(calls.filter(c=>c[0]==='abort').length,2);
  assert.equal(api.assertZeroEscape(ledger), true);
  ledger.externalContinued=1; assert.throws(()=>api.assertZeroEscape(ledger), /escaped/);
});

test('loopback static server streams local bytes and denies traversal and symlinks out of root', async () => {
  const root=temporary(), elsewhere=temporary();fs.writeFileSync(path.join(root,'index.html'),'real product bytes');fs.writeFileSync(path.join(elsewhere,'secret'),'not served');
  let symlink=false;try{fs.symlinkSync(elsewhere,path.join(root,'escape'),'dir');symlink=true;}catch(e){if(e.code!=='EPERM')throw e;}
  const server=await api.serve(root);
  try {
    assert.equal((await get(server.origin+'/index.html')).body,'real product bytes');
    assert.equal((await get(server.origin+'/%2e%2e%2fsecret')).status,403);
    if(symlink)assert.equal((await get(server.origin+'/escape/secret')).status,403);
    assert.equal((await get(server.origin+'/.git/config')).status,403);
    assert.equal((await get(server.origin+'/__r002f_blank')).status,200);
  } finally {await server.close();fs.rmSync(root,{recursive:true,force:true});fs.rmSync(elsewhere,{recursive:true,force:true});}
});

test('diagnose executes all engines even when the first fails and consolidates results', async () => {
  const out=temporary(),seen=[];
  try {
    const plan=api.makePlan().filter(c=>c.kind==='diagnostic');
    const r=await run(plan,{out,identity:'fixture',diagnose:true,execute:async c=>{seen.push(c.engine);if(c.engine==='chromium')throw Error('control failure');return {status:'PASS',observations:{bounded:true}};}});
    assert.deepEqual(seen,api.ENGINES);assert.deepEqual(diagnostics(r).map(c=>c.status),['FAIL','PASS','PASS']);assert.equal(r.exitCode,1);
    assert.equal(JSON.parse(fs.readFileSync(path.join(out,'campaign.json'))).cells.length,90);
  } finally {fs.rmSync(out,{recursive:true,force:true});}
});

test('timeout is NOT RUN, writes interrupted attempt and rerun alone preserves other engine results', async () => {
  const out=temporary(),plan=api.makePlan().filter(c=>c.kind==='diagnostic');let calls=0;
  try {
    const fast=plan;
    await run(fast,{out,identity:'fixture',diagnose:true,operationTimeoutMs:20,execute:async c=>{if(c.engine==='firefox')return new Promise(()=>{});return {status:'PASS'};}});
    let report=JSON.parse(fs.readFileSync(path.join(out,'campaign.json')));
    assert.equal(report.cells.find(c=>c.engine==='firefox').status,'NOT RUN');
    await run([fast[1]],{out,identity:'fixture',resume:true,execute:async()=>{calls++;return {status:'PASS'};}});
    report=JSON.parse(fs.readFileSync(path.join(out,'campaign.json')));
    assert.equal(calls,1);assert.equal(report.cells.length,90);assert.ok(diagnostics(report).every(c=>c.status==='PASS'));
    const attempts=fs.readdirSync(path.join(out,fast[1].id)).filter(x=>x.startsWith('attempt-'));
    assert.ok(attempts.length>=2,'timed-out receipt is retained separately');
  } finally {fs.rmSync(out,{recursive:true,force:true});}
});

test('resume rejects stale identities and cell definitions rather than borrowing earlier PASS', async () => {
  const out=temporary(),c=api.makePlan()[0];
  try {
    await run([c],{out,identity:'old',execute:async()=>({status:'PASS'})});
    await assert.rejects(run([c],{out,identity:'new',resume:true,execute:async()=>({status:'PASS'})}), /identity/);
    await assert.rejects(run([{...c,dpr:2}],{out,identity:'old',resume:true,execute:async()=>({status:'PASS'})}), /definition/);
  } finally {fs.rmSync(out,{recursive:true,force:true});}
});

test('plausible CLI mistakes are rejected while equals syntax and single-cell rerun are accepted', () => {
  assert.equal(api.parseArgs(['--plan','--cell=RED-firefox-P25']).cell,'RED-firefox-P25');
  assert.equal(api.parseArgs(['--run','--config','campaign.json','--out=receipt','--resume']).resume,true);
  for(const argv of [['--wat'],['--config'],['--cell=missing'],['--plan','--run'],['--diagnose','--cell','RED-firefox-P25']])assert.throws(()=>api.parseArgs(argv));
});

const goodVideo={durationSeconds:70,fps:25,frames:1750,sizeBytes:1000};
function assertCadence(impl) {
  assert.equal(impl.validateVideo(goodVideo,{beforeSeconds:5,afterSeconds:60,minVideoFps:4}).ok,true);
  assert.equal(impl.validateVideo({...goodVideo,fps:3.99},{beforeSeconds:5,afterSeconds:60,minVideoFps:4}).ok,false);
  assert.equal(impl.validateVideo({...goodVideo,durationSeconds:64.9},{beforeSeconds:5,afterSeconds:60,minVideoFps:4}).ok,false);
  assert.equal(impl.validateVideo({...goodVideo,frames:0},{beforeSeconds:5,afterSeconds:60,minVideoFps:4}).ok,false);
}
test('actual encoded continuous clip, duration and frame count are required; JSON samples do not suffice',()=>assertCadence(api));
test('seeded weakened FPS floor is killed',()=>assert.throws(()=>assertCadence(mutant('video.fps >= requiredFps','video.fps >= 3')),assert.AssertionError));

test('synthetic visibility and nonpersisted pageshow cannot satisfy native lifecycle evidence',()=>{
  const events=[{kind:'visibilitychange',state:'hidden',trusted:true},{kind:'visibilitychange',state:'visible',trusted:true}];
  assert.equal(api.lifecycleEvidence(events,'visibility').ok,true);
  assert.equal(api.lifecycleEvidence(events.map(e=>({...e,trusted:false})),'visibility').ok,false);
  assert.equal(api.lifecycleEvidence([{kind:'pagehide',trusted:true,persisted:false},{kind:'pageshow',trusted:true,persisted:false}],'bfcache').ok,false);
  assert.equal(api.lifecycleEvidence([{kind:'pagehide',trusted:true,persisted:true},{kind:'pageshow',trusted:true,persisted:true}],'bfcache').ok,true);
});
test('seeded synthetic-event acceptance is killed',()=>{
  const m=mutant('event.trusted === true','true');
  assert.equal(m.lifecycleEvidence([{kind:'visibilitychange',state:'hidden',trusted:false},{kind:'visibilitychange',state:'visible',trusted:false}],'visibility').ok,true);
  assert.equal(api.lifecycleEvidence([{kind:'visibilitychange',state:'hidden',trusted:false},{kind:'visibilitychange',state:'visible',trusted:false}],'visibility').ok,false);
});

test('first presented surface needs a visible marker; stale DOM differs from held pre-hide surface',()=>{
  assert.equal(api.classifyPresentedFrame({marker:'PRE_HIDE',factsStale:true}),'BROWSER_HELD_PREHIDE');
  assert.equal(api.classifyPresentedFrame({marker:'RESTORE_EXIT',factsStale:true}),'STALE_DOM_PAINT');
  assert.equal(api.classifyPresentedFrame({marker:null,factsStale:true}),'UNVERIFIED');
  assert.equal(api.classifyPresentedFrame({marker:'RESTORE_EXIT',factsStale:false}),'CURRENT_POST_SCRIPT');
});

test('browser capture cannot grant visual, owner or complete-order acceptance',()=>{
  const row=api.acceptanceRows({rows:['R2F-14'],status:'CAPTURED',observations:{layout:true},artifacts:['video.webm']})[0];
  assert.equal(row.status,'NOT RUN');assert.equal(row.physical,'NOT RUN');assert.equal(row.experiential,'NOT RUN');
  assert.equal(api.acceptanceRows({rows:['R2F-03'],status:'FAIL',reason:'stale weather'})[0].status,'FAIL');
});

test('no snapshot of missing preconditions can be accepted as a discriminating control',()=>{
  const ready={rainHeader:true,cloudPixels:500,loopStarted:true,selected:true};
  assert.equal(api.readyForWetCell(ready),true);
  for(const change of [{rainHeader:false},{cloudPixels:0},{loopStarted:false},{selected:false}])assert.equal(api.readyForWetCell({...ready,...change}),false);
  assert.equal(api.mainControlDiscriminates([{marker:'RESTORE_EXIT',factsStale:true,elapsedMs:600,faultHits:1}]),true);
  assert.equal(api.mainControlDiscriminates([{marker:'RESTORE_EXIT',factsStale:false,elapsedMs:600,faultHits:1}]),false);
  assert.equal(api.mainControlDiscriminates([{marker:'PRE_HIDE',factsStale:true,elapsedMs:600,faultHits:1}]),false);
});

test('derived report labels cannot relabel authoritative attempts and are regenerated from the manifest',async()=>{
  const out=temporary(),cell=api.makePlan()[0];
  try{
    await run([cell],{out,identity:'same',execute:async()=>({status:'PASS'})});
    const file=path.join(out,'campaign.json'),r=JSON.parse(fs.readFileSync(file));
    r.cells[0].rows=['R2F-18'];fs.writeFileSync(file,JSON.stringify(r));
    const resumed=await run([cell],{out,identity:'same',resume:true,execute:async()=>{throw Error('successful attempt should reuse');}});
    assert.deepEqual(resumed.cells[0].rows,cell.rows);assert.equal(resumed.cells[0].status,'PASS');assert.equal(resumed.cells[0].reuseValidation.currentInputsChecked,true);
  }finally{fs.rmSync(out,{recursive:true,force:true});}
});

test('resume rehashes artifacts and refuses altered, absent, or escaped evidence',async()=>{
  const out=temporary(),cell=api.makePlan()[0];
  const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
  try{
    await run([cell],{out,identity:'same',execute:async(c,attempt)=>{fs.writeFileSync(path.join(attempt,'control.bin'),'captured');return {status:'PASS',artifacts:[{file:'control.bin',sha256:digest('captured')}]};}});
    let report=JSON.parse(fs.readFileSync(path.join(out,'campaign.json'))),record=report.cells[0];
    await api.verifyArtifacts(out,record);
    fs.writeFileSync(path.join(out,record.attempt,'control.bin'),'changed');
    const refused=await run([cell],{out,identity:'same',resume:true,execute:async()=>({status:'PASS'})});
    assert.equal(refused.cells[0].status,'FAIL');assert.match(refused.cells[0].reason,/hash mismatch/);assert.equal(refused.cells[0].attempts,2);
    fs.unlinkSync(path.join(out,record.attempt,'control.bin'));
    await assert.rejects(api.verifyArtifacts(out,record),/missing/);
    fs.writeFileSync(path.join(out,'unrelated.bin'),'captured');
    await assert.rejects(api.verifyArtifacts(out,{...record,attempt:'..',artifacts:[{file:path.basename(out)+'/unrelated.bin',sha256:digest('captured')}]}),/outside|attempt/);
  }finally{fs.rmSync(out,{recursive:true,force:true});}
});

test('real Git input controls reject wrong commits and dirty generated bytes and retain entry hashes',async()=>{
  const root=temporary();
  const g=(...args)=>cp.execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  try{
    g('init');fs.writeFileSync(path.join(root,'index.html'),'exact generated fixture');g('add','index.html');
    g('-c','user.name=R002F fixture','-c','user.email=fixture','-c','commit.gpgsign=false','commit','-m','input fixture');
    const commit=g('rev-parse','HEAD'),config={subjects:{fixture:{root,commit}}};
    const result=await api.verifyInputs(config,['fixture']);assert.equal(result.fixture.commit,commit);assert.equal(result.fixture.entries['index.html'].bytes,23);
    assert.match(result.fixture.entries['index.html'].sha256,/^[a-f0-9]{64}$/);
    await assert.rejects(api.verifyInputs({subjects:{fixture:{root,commit:'0'.repeat(40)}}},['fixture']),/wrong commit/);
    fs.writeFileSync(path.join(root,'index.html'),'wrong generated bytes');
    await assert.rejects(api.verifyInputs(config,['fixture']),/tracked modifications/);
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});

test('seeded timeout-to-PASS defect is killed by the emitted cell verdict',async()=>{
  const m=mutant("stage:'deadline',outcome:{status:'NOT RUN',reason:'cell timeout; no pass may be inferred',timedOut:true}","stage:'deadline',outcome:{status:'PASS',reason:'cell timeout; no pass may be inferred',timedOut:true}");
  const out=temporary();
  try{
    const r=await run([api.makePlan()[0]],{out,identity:'mutant',operationTimeoutMs:1,execute:()=>new Promise(()=>{})},m);
    assert.throws(()=>assert.equal(r.cells[0].status,'NOT RUN'),assert.AssertionError);
  }finally{fs.rmSync(out,{recursive:true,force:true});}
});

function rebindChangedPending(attempt,change){
  const file=path.join(attempt,'pending.json'),pending=JSON.parse(fs.readFileSync(file));change(pending);
  const bytes=JSON.stringify(pending);fs.writeFileSync(file,bytes);
  const terminal=path.join(attempt,'terminal'),receipt=JSON.parse(fs.readFileSync(path.join(terminal,'receipt.json')));
  receipt.pendingDigest=crypto.createHash('sha256').update(bytes).digest('hex');
  const terminalBytes=JSON.stringify(receipt);fs.writeFileSync(path.join(terminal,'receipt.json'),terminalBytes);
  fs.writeFileSync(path.join(terminal,'receipt.sha256'),crypto.createHash('sha256').update(terminalBytes).digest('hex'));
}
async function alteredAttemptLabelsAreRejected(implementation){
  const out=temporary(),cell=api.makePlan()[0];
  try{
    const r=await run([cell],{out,identity:'mutant',execute:async()=>({status:'PASS'})},implementation);
    rebindChangedPending(path.join(out,r.cells[0].attempt),p=>{p.cell.rows=['R2F-18'];});
    await assert.rejects(run([cell],{out,identity:'mutant',resume:true,execute:async()=>({status:'PASS'})},implementation),/definition|acceptance/);
  }finally{fs.rmSync(out,{recursive:true,force:true});}
}
test('immutable attempt rejects changed acceptance fields even beside a plausible declared definition digest',()=>alteredAttemptLabelsAreRejected(api));
test('seeded shared receipt-label trust defect is killed by actual changed-attempt admission',async()=>{
  const m=mutant('stable(pending.cell)!==stable(cell)||','');
  await assert.rejects(alteredAttemptLabelsAreRejected(m),assert.AssertionError);
});

function pngFixture(rgba,{level=6,comment=''}={}){
  const crc=data=>{let n=0xffffffff;for(const b of data){n^=b;for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);}return (n^0xffffffff)>>>0;};
  const chunk=(type,data)=>{const body=Buffer.concat([Buffer.from(type),data]),length=Buffer.alloc(4),sum=Buffer.alloc(4);length.writeUInt32BE(data.length);sum.writeUInt32BE(crc(body));return Buffer.concat([length,body,sum]);};
  const header=Buffer.alloc(13);header.writeUInt32BE(rgba.length/4,0);header.writeUInt32BE(1,4);header[8]=8;header[9]=6;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),...(comment?[chunk('tEXt',Buffer.from('test\0'+comment))]:[]),chunk('IDAT',zlib.deflateSync(Buffer.from([0,...rgba]),{level})),chunk('IEND',Buffer.alloc(0))]);
}
function assertPixels(impl){
  const first=pngFixture([10,20,30,255,40,50,60,255]),alternate=pngFixture([10,20,30,255,40,50,60,255],{level:9,comment:'equivalent encoding'}),changed=pngFixture([10,20,30,255,40,51,60,255]);
  assert.notDeepEqual(first,alternate);assert.equal(impl.pixelDiff(first,alternate).changedPixels,0);
  assert.deepEqual(impl.pixelDiff(first,changed),{width:2,height:1,changedPixels:1,maxChannelDelta:1});
  assert.throws(()=>impl.pngPixels(first.subarray(0,50)),/truncated|length|PNG/);
}
test('steady-state comparison uses decoded pixels, permits alternate PNG encoding, and catches one changed channel',()=>assertPixels(api));
test('seeded ignored-pixel defect is killed',()=>assert.throws(()=>assertPixels(mutant('if(delta)changed++;','if(false)changed++;')),assert.AssertionError));

test('fresh timeout/failure attempt owns no observations, artifacts or success fields from the preceding PASS',async()=>{
  const out=temporary(),cell=api.makePlan()[0];
  try{
    await run([cell],{out,identity:'fresh',inspectInputs:async()=>({source:'same'}),execute:async(c,attempt)=>{fs.writeFileSync(path.join(attempt,'old.bin'),'old');return {status:'PASS',observations:{diagnostic:{passed:true}},artifacts:[{file:'old.bin',sha256:crypto.createHash('sha256').update('old').digest('hex')}]};}});
    const timeout=await run([cell],{out,identity:'fresh',inspectInputs:async()=>({source:'same'}),resume:true,force:true,operationTimeoutMs:10,execute:()=>new Promise(()=>{})});
    assert.equal(timeout.cells[0].status,'NOT RUN');assert.equal(Object.hasOwn(timeout.cells[0],'observations'),false);assert.deepEqual(timeout.cells[0].artifacts||[],[]);
    const pass=await run([cell],{out,identity:'fresh',inspectInputs:async()=>({source:'same'}),resume:true,force:true,execute:async()=>({status:'PASS'})});
    assert.equal(Object.hasOwn(pass.cells[0],'timedOut'),false);
    const failed=await run([cell],{out,identity:'fresh',inspectInputs:async()=>({source:'same'}),resume:true,force:true,execute:async()=>{throw Error('later required control failed');}});
    assert.equal(failed.cells[0].status,'FAIL');assert.equal(Object.hasOwn(failed.cells[0],'observations'),false);assert.deepEqual(failed.cells[0].artifacts||[],[]);
  }finally{fs.rmSync(out,{recursive:true,force:true});}
});

test('successful reuse validates actual current inputs before accepting the historical result',async()=>{
  const out=temporary(),cell=api.makePlan()[0];let bad=false,inspections=0,executions=0;
  const inspect=async()=>{inspections++;if(bad)throw Error('current generated entry changed');return {source:'original'};};
  try{
    await run([cell],{out,identity:'bound',inspectInputs:inspect,execute:async()=>{executions++;return {status:'PASS'};}});
    bad=true;const r=await run([cell],{out,identity:'bound',inspectInputs:inspect,resume:true,execute:async()=>{executions++;return {status:'PASS'};}});
    assert.equal(r.cells[0].status,'FAIL');assert.ok(inspections>=2);assert.equal(executions,1);
  }finally{fs.rmSync(out,{recursive:true,force:true});}
});

test('runtime or source fingerprint changes produce a fresh failure without reusing historical PASS',async()=>{
  const out=temporary(),cell=api.makePlan()[0];let runtime='v1',calls=0;
  const inspectInputs=async()=>({commit:'same',runtime});
  try{
    await run([cell],{out,identity:'runtime',inspectInputs,execute:async()=>{calls++;return {status:'PASS'};}});
    runtime='v2';const changed=await run([cell],{out,identity:'runtime',inspectInputs,resume:true,execute:async()=>{calls++;return {status:'PASS'};}});
    assert.equal(calls,1);assert.equal(changed.cells[0].status,'FAIL');assert.match(changed.cells[0].reason,/fingerprint/);
    assert.equal(changed.cells[0].attempts,2);
  }finally{fs.rmSync(out,{recursive:true,force:true});}
});

test('diagnose continues every engine after earlier input verification and artifact-admission failures',async()=>{
  const out=temporary(),seen=[],inspected=[];
  try{
    const report=await run(api.makePlan().filter(c=>c.kind==='diagnostic'),{out,identity:'all-engines',diagnose:true,
      inspectInputs:async c=>{inspected.push(c.engine);if(c.engine==='chromium')throw Error('wrong input');return {source:'same'};},
      execute:async(c,attempt)=>{seen.push(c.engine);if(c.engine==='firefox'){fs.writeFileSync(path.join(attempt,'bad.bin'),'x');return {status:'PASS',artifacts:[{file:'bad.bin',sha256:'0'.repeat(64)}]};}return {status:'PASS'};}});
    assert.deepEqual([...new Set(inspected)],api.ENGINES);assert.deepEqual(seen,['firefox','webkit']);
    assert.deepEqual(diagnostics(report).map(c=>c.status),['FAIL','FAIL','PASS']);assert.equal(report.cells.length,90);
  }finally{fs.rmSync(out,{recursive:true,force:true});}
});

test('a live output writer is refused while a subsequent valid resume preserves the finished attempt',async()=>{
  const out=temporary(),cell=api.makePlan()[0];let announce,release;
  const started=new Promise(resolve=>{announce=resolve;}),work=new Promise(resolve=>{release=resolve;});
  try{
    const first=run([cell],{out,identity:'locking',execute:async()=>{announce();await work;return {status:'PASS'};}});
    await started;await assert.rejects(run([cell],{out,identity:'locking',resume:true,execute:async()=>({status:'PASS'})}),/writer/);
    release();await first;
    const resumed=await run([cell],{out,identity:'locking',resume:true,execute:async()=>{throw Error('unexpected execution');}});
    assert.equal(resumed.cells[0].status,'PASS');assert.equal(resumed.cells[0].attempts,1);
  }finally{release?.();fs.rmSync(out,{recursive:true,force:true});}
});

test('real process interruption leaves a recoverable dead writer and immutable NOT RUN attempt',async t=>{
  if(observeProcessLoss('interrupted-writer',t))return;
  const out=temporary(),cell=api.makePlan()[0],started=path.join(out,'started');
  const script=`const fs=require('node:fs'),api=require(process.argv[1]);api.runQueue([api.makePlan()[0]],{out:process.argv[2],identity:'crash',inspectInputs:async()=>({source:'offline-fixture',runtime:'test-runtime-v1'}),execute:async()=>{fs.writeFileSync(process.argv[3],'started');return new Promise(()=>{});}}).catch(()=>process.exitCode=1);`;
  const child=cp.spawn(process.execPath,['-e',script,driverPath,out,started],{stdio:'ignore'});
  try{
    const limit=Date.now()+5000;while(!fs.existsSync(started)&&Date.now()<limit)await new Promise(resolve=>setTimeout(resolve,10));
    assert.ok(fs.existsSync(started),'the interrupted producer reached its real attempt');
    const closed=new Promise(resolve=>child.once('close',resolve));child.kill('SIGKILL');await closed;
    const report=await run([cell],{out,identity:'crash',resume:true,execute:async()=>({status:'PASS'})});
    assert.equal(report.cells[0].status,'PASS');assert.equal(report.cells[0].attempts,2);
    const prior=fs.readdirSync(path.join(out,cell.id)).find(name=>name.startsWith('attempt-000001-'));
    const receipt=JSON.parse(fs.readFileSync(path.join(out,cell.id,prior,'terminal','receipt.json')));
    assert.equal(receipt.outcome.status,'NOT RUN');assert.match(receipt.outcome.reason,/interrupted/);
    assert.equal(fs.readdirSync(out).filter(name=>name.startsWith('interrupted-lock-')).length,1);
  }finally{child.kill('SIGKILL');fs.rmSync(out,{recursive:true,force:true});}
});

test('sealed receipt corruption and result protocol acceptance escalation are rejected',async()=>{
  const out=temporary(),cell=api.makePlan()[0];
  try{
    const report=await run([cell],{out,identity:'sealed',execute:async()=>({status:'PASS'})});
    const file=path.join(out,report.cells[0].attempt,'terminal','receipt.json');fs.appendFileSync(file,' ');
    await assert.rejects(run([cell],{out,identity:'sealed',resume:true,execute:async()=>({status:'PASS'})}),/digest/);
  }finally{fs.rmSync(out,{recursive:true,force:true});}
  const other=temporary();try{
    const visual=api.makePlan().find(c=>c.kind==='return');
    const report=await run([visual],{out:other,identity:'status',execute:async()=>({status:'PASS'})});
    assert.equal(report.cells.find(c=>c.id===visual.id).status,'FAIL');assert.equal(report.wholeOrderAccepted,false);
  }finally{fs.rmSync(other,{recursive:true,force:true});}
});

test('PowerShell UTF-8 BOM configuration parses and producer/probe timeout remains NOT RUN',async()=>{
  const out=temporary(),file=path.join(out,'bom.json');
  try{
    fs.writeFileSync(file,'\ufeff{"subjects":{"candidate":{"commit":"example"}}}');
    assert.equal(api.readJSON(file).subjects.candidate.commit,'example');
    const timeout=Object.assign(Error('ffprobe timed out'),{code:'ETIMEDOUT'});
    assert.equal(api.timedOut(timeout),true);
    const report=await run([api.makePlan()[0]],{out:path.join(out,'attempt'),identity:'probe',execute:async()=>{throw timeout;}});
    assert.equal(report.cells[0].status,'NOT RUN');assert.match(report.cells[0].reason,/ffprobe/);
  }finally{fs.rmSync(out,{recursive:true,force:true});}
});

function nativeTrace({start=api.BOUNDARY-5500,end=api.BOUNDARY+16100,phase=1,noTimetable=false}={}){
  const frames=[];
  for(let utc=start;utc<=end;utc+=100){const gap=!noTimetable&&utc>api.BOUNDARY&&utc<api.BOUNDARY+1000;
    frames.push({rt:utc-start+1000,utc,sequence:frames.length+1,temperature:gap?'':'24°',condition:gap?'Weather unavailable':'Rain',aria:gap?'Weather unavailable':'Rain, 24 degrees',selected:!gap,cloudPixels:noTimetable?0:500,cloudAlpha:noTimetable?0:25,timetable:!noTimetable,precip:gap||noTimetable?'off':'on',lightning:'off'});
  }
  return {nativeFrameClock:true,dropped:0,frames,fixtureJumps:[],polls:[{utc:api.BOUNDARY+phase*1000,rt:1000+api.BOUNDARY+phase*1000-start}]};
}
test('native frame cadence requires span, increasing elapsed times, <=250 ms gaps and header/alpha on each acquisition',()=>{
  const cell=api.makePlan().find(c=>c.id==='POLICY-chromium-P1-full'),good=nativeTrace();
  assert.equal(api.validateBoundaryCapture(good,cell).ok,true);
  const four={...good,frames:[good.frames[0],good.frames[30],good.frames[150],good.frames.at(-1)]};
  assert.equal(api.validateBoundaryCapture(four,cell).ok,false);
  assert.equal(api.validateVideo({durationSeconds:70,fps:25,frames:1750,sizeBytes:1000},cell).ok,true,'encoded FPS alone does not rescue missing native acquisition');
  const missing=structuredClone(good);delete missing.frames[40].cloudAlpha;assert.equal(api.validateBoundaryCapture(missing,cell).ok,false);
  const header=structuredClone(good);delete header.frames[40].temperature;assert.equal(api.validateBoundaryCapture(header,cell).ok,false);
  const backwards=structuredClone(good);backwards.frames[40].rt=backwards.frames[39].rt;assert.equal(api.validateBoundaryCapture(backwards,cell).ok,false);
  assert.equal(api.validateBoundaryCapture({...good,frames:good.frames.slice(20)},cell).ok,false);
  assert.equal(api.validateBoundaryCapture({...good,polls:[{utc:api.BOUNDARY+25000}]},cell).ok,false);
  assert.equal(api.validateBoundaryCapture({...good,fixtureJumps:[{nativeRt:2000}]},cell).ok,false);
});
test('seeded native cadence and observed-phase omissions are killed independently',()=>{
  const cell=api.makePlan().find(c=>c.id==='POLICY-chromium-P1-full'),trace=nativeTrace();
  const gaps={...trace,frames:[trace.frames[0],trace.frames[30],trace.frames[150],trace.frames.at(-1)]};
  const loose=mutant('if(gap>maximumGapMs)','if(false)');assert.throws(()=>assert.equal(loose.validateBoundaryCapture(gaps,cell).ok,false),assert.AssertionError);
  const phase=mutant('Math.abs(observed-cell.phaseSeconds*1000)<=250','true');
  assert.throws(()=>assert.equal(phase.validateBoundaryCapture({...trace,polls:[{utc:api.BOUNDARY+25000}]},cell).ok,false),assert.AssertionError);
});

function boundarySession(trace){
  const cell=api.makePlan().find(c=>c.id==='POLICY-chromium-P1-full');
  return {cell,results:{events:[],limitations:[],requestFixtures:[{fixtureUtc:api.BOUNDARY+1}]},ready:async()=>{},detail:async()=>({seed:1,motion:{population:1}}),shot:async()=>{},crop:async()=>{},stopTrace:async()=>trace,
    page:{waitForFunction:async()=>{},evaluate:async(fn,arg)=>{
      const source=String(fn);if(source.includes('polls[0]'))return {rt:100,utc:api.BOUNDARY-60000};if(arg?.p)return {fixtureUtc:api.BOUNDARY-59000,nativeRt:101};
      if(source.includes('__r002f.basic'))return {utc:api.BOUNDARY+120000};if(source.includes('Date.now'))return api.BOUNDARY+120000;return undefined;
    }}};
}
test('actual boundary handler refuses incomplete native acquisition and mislabeled phase instead of CAPTURED',async()=>{
  assert.equal((await api.HANDLERS.policy(boundarySession(nativeTrace()))).status,'CAPTURED');
  const sparse=nativeTrace();sparse.frames=[sparse.frames[0],sparse.frames[30],sparse.frames[150],sparse.frames.at(-1)];
  await assert.rejects(api.HANDLERS.policy(boundarySession(sparse)),error=>error.name==='NotRun'&&/acquisition/.test(error.message));
  await assert.rejects(api.HANDLERS.policy(boundarySession(nativeTrace({phase:25}))),error=>error.name==='NotRun'&&/phase/.test(error.message));
});

test('no-timetable readiness is distinct from wet-deck readiness and the actual two-minute handler preserves header/deck evidence',async()=>{
  const start=api.BOUNDARY+3000,trace=nativeTrace({start,end:start+120100,noTimetable:true}),shots=[];
  const ready={rainHeader:true,temperature:'24°',selected:true,timetable:false,cloudPixels:0,loopStarted:false};
  assert.equal(api.readyWithoutTimetable(ready),true);assert.equal(api.readyForWetCell(ready),false);
  const session={cell:api.makePlan().find(c=>c.id==='NOTIMETABLE-firefox'),results:{network:{requests:[{kind:'prayer',fixtureStatus:503}]}},readyNoTimetable:async()=>ready,detail:async()=>ready,
    shot:async name=>shots.push(name),crop:async name=>shots.push(name),stopTrace:async()=>trace,
    page:{waitForFunction:async()=>{},evaluate:async fn=>String(fn).includes('frames[0].utc')?start:String(fn).includes('Date.now')?start+130000:undefined}};
  assert.equal((await api.HANDLERS.notimetable(session)).status,'CAPTURED');assert.equal(shots.length,15);assert.ok(shots.includes('no-timetable-120-deck'));
  trace.frames[500].timetable=true;await assert.rejects(api.HANDLERS.notimetable(session),/healthy wet header/);trace.frames[500].timetable=false;
  session.results.network.requests[0].fixtureStatus=200;await assert.rejects(api.HANDLERS.notimetable(session),error=>error.name==='NotRun'&&/Aladhan/.test(error.message));
});

test('retrieval-age disclosure requires exact metadata and informational wording, including old/no-track/live cases',()=>{
  const available={previewTrack:{state:'available',range:'inside',retrievedAt:1,retrievalAgeMs:14401000},information:'hourly forecast track inside; track retrieved yesterday; track retrieval age 14401 s (informational; not a validity bound)'};
  assert.equal(api.validatePreviewDisclosure(available,'inside',{minimumAgeMs:14400000}),true);
  assert.equal(api.validatePreviewDisclosure({...available,information:'weather age unknown'},'inside'),false);
  assert.equal(api.validatePreviewDisclosure({...available,previewTrack:null},'inside'),false);
  const missing={previewTrack:{state:'unavailable',range:'no-track',retrievedAt:null,retrievalAgeMs:null},information:'hourly forecast track unavailable; track retrieval age unavailable'};
  assert.equal(api.validatePreviewDisclosure(missing,'no-track'),true);
  assert.equal(api.validatePreviewDisclosure({previewTrack:null,information:'Current weather'},'omitted'),true);
  assert.equal(api.validatePreviewDisclosure(available,'omitted'),false);
});

async function actualPreviewCollector(implementation=api){
  // Extract the expression from the shipped browser collector itself, then run
  // that exact expression against the authored native runtime. This connection
  // is what a fabricated metadata object cannot qualify.
  const match=/\bpreviewTrack:read\('([^']+)'\)/.exec(implementation.browserPreload.toString());
  assert.ok(match,'the actual browser preview collector expression is present');
  const F=require('./weather-renewal-fixture.cjs');
  const source=fs.readFileSync(process.env.R2F_CLOSURE_SOURCE||require('./weather-no-timetable-fixture.cjs').sourcePath,'utf8');
  const scene=await F.scene({source,phaseMs:25000,code:63,precipitation:1.5}),h=scene.h;
  scene.L.frame();await F.flush();
  const read=()=>({previewTrack:JSON.parse(JSON.stringify(h.run(match[1]))),information:h.select('#weather-information').textContent});
  const check=(range,options)=>{
    const detail=read();assert.equal(implementation.validatePreviewDisclosure(detail,range,options),true,'actual collector/disclosure must qualify '+range);
    const expected=h.run('qaState().wxTruth.previewTrack||null');
    assert.deepEqual(detail.previewTrack,JSON.parse(JSON.stringify(expected)),'collector binds to the current public factual diagnostic');return detail;
  };
  check('omitted');
  h.run('weatherTrack={...weatherTrack,retrievedAt:Date.now()-12000};window.__campaignInside=weatherTrack.ep[1];SalahClock.set({rate:0,utcMs:__campaignInside})');
  assert.equal(check('inside').previewTrack.retrievalAgeMs,12000);
  for(const [range,expression]of [['before-first','weatherTrack.ep[0]-1'],['after-last','weatherTrack.ep.at(-1)+1']]){
    h.run('SalahClock.set({rate:0,utcMs:'+expression+'})');check(range);assert.equal(h.run('_lastWeatherHeader.conditionState'),'unavailable');
  }
  h.run('weatherTrack.retrievedAt=Date.now()-3*24*3600000;SalahClock.set({rate:0,utcMs:__campaignInside})');
  assert.equal(check('inside',{minimumAgeMs:3*24*3600000}).previewTrack.retrievalAgeMs,3*24*3600000);
  assert.equal(h.run('qaState().weatherCandidate.conditionState'),'preview-rain','old usable track remains a preview');
  h.run('weatherTrack=null;SalahClock.set({rate:0,utcMs:__campaignInside})');check('no-track');
  h.run('SalahClock.set({live:true})');check('omitted');
  h.run('SIM.wx=63;SIM.precip="1.5";startWeather(true);SalahClock.set({rate:0,utcMs:Date.now()})');check('omitted');
  assert.equal(h.run('qaState().weatherCandidate.record.src'),'sim');
}
test('actual browser collector qualifies native inside/outside/old/no-track metadata and live/SIM omission',()=>actualPreviewCollector());
test('restoring the legacy preview collector is killed by the actual native-source integration control',async()=>{
  const legacy=mutant("previewTrack:read('qaState().wxTruth.previewTrack||null')","previewTrack:read('weatherDecision().previewTrack||null')");
  await assert.rejects(actualPreviewCollector(legacy),error=>error instanceof assert.AssertionError&&/actual collector\/disclosure must qualify inside/.test(error.message));
});

function handlerModule(session){
  const m=new Module(driverPath+'.stage-control',module);m.filename=driverPath;m.paths=module.paths;
  // Only browser/session acquisition and waiting are doubled. The shipped
  // handler, capture admission and finalization code execute unchanged.
  const source=fs.readFileSync(driverPath,'utf8').replace('const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));','const delay=()=>Promise.resolve();');
  m._compile(source+'\nmodule.exports.bindSession=s=>{openSession=async()=>s;};',driverPath);m.exports.bindSession(session);return m.exports;
}
test('observed handler FAIL survives later ffprobe timeout with both stage reasons retained',async()=>{
  const out=temporary(),cell=api.makePlan()[0];
  const session={page:{evaluate:async()=>false},server:{origin:'http://127.0.0.1:1'},results:{artifacts:[],network:{fixtureErrors:[]}},finish:async()=>{throw Object.assign(Error('ffprobe timed out'),{code:'ETIMEDOUT'});}};
  try{
    const instrument=handlerModule(session),report=await run([cell],{out,identity:'stages',execute:(c,attempt)=>instrument.executeBrowserCell(c,{},attempt,{})});
    assert.equal(report.cells[0].status,'FAIL');assert.match(report.cells[0].reason,/loopback positive control failed/);assert.match(report.cells[0].reason,/ffprobe timed out/);
  }finally{fs.rmSync(out,{recursive:true,force:true});}
});
test('startup crashes before or during pending publication preserve staging and permit a fresh resume',async()=>{
  for(const mode of ['after-mkdir','during-write']){
    const out=temporary(),cell=api.makePlan()[0];
    const script=`const fs=require('node:fs'),path=require('node:path'),api=require(process.argv[1]);const mkdir=fs.mkdirSync,write=fs.writeFileSync;
      fs.mkdirSync=function(p,...a){const r=mkdir.call(this,p,...a);if(process.argv[3]==='after-mkdir'&&/^(?:attempt-|\\.pending-)/.test(path.basename(p)))process.exit(77);return r;};
      fs.writeFileSync=function(p,data,...a){if(process.argv[3]==='during-write'&&path.basename(p)==='pending.json'){write.call(this,p,'{truncated');process.exit(78);}return write.call(this,p,data,...a);};
      api.runQueue([api.makePlan()[0]],{out:process.argv[2],identity:'startup',inspectInputs:async()=>({source:'same'}),execute:async()=>({status:'PASS'})}).catch(()=>process.exitCode=1);`;
    try{
      const crashed=cp.spawnSync(process.execPath,['-e',script,driverPath,out,mode],{encoding:'utf8',timeout:5000});assert.equal(crashed.status,mode==='after-mkdir'?77:78);
      const resumed=await run([cell],{out,identity:'startup',inspectInputs:async()=>({source:'same'}),resume:true,execute:async()=>({status:'PASS'})});
      assert.equal(resumed.cells[0].status,'PASS');
      assert.ok(fs.readdirSync(path.join(out,cell.id)).some(name=>name.startsWith('incomplete-pending-')),'incomplete publication retained outside authoritative attempt population');
      assert.equal(resumed.incompletePublications.length,1);
      const again=await run([cell],{out,identity:'startup',inspectInputs:async()=>({source:'same'}),resume:true,execute:async()=>{throw Error('completed attempt should reuse');}});
      assert.equal(again.incompletePublications.length,1,'later reports retain incomplete publication custody');
    }finally{fs.rmSync(out,{recursive:true,force:true});}
  }
});
test('ordinary navigation lifecycle cannot be CAPTURED with events but zero post-return acquisitions',async()=>{
  const out=temporary(),trace={nativeFrameClock:true,dropped:0,frames:[],events:[{kind:'pagehide',trusted:true,persisted:false},{kind:'pageshow',trusted:true,persisted:false}]};
  const session={cell:api.makePlan().find(c=>c.id==='LIFECYCLE-firefox-pagehide'),out,server:{origin:'http://127.0.0.1:1'},results:{events:[],observations:[],artifacts:[],limitations:[]},ready:async()=>{},shot:async()=>{},stopTrace:async()=>trace,detail:async()=>{},page:{evaluate:async()=>({rt:1,scriptId:'returned'}),goto:async()=>{},goBack:async()=>{},waitForFunction:async()=>{},locator:()=>({})}};
  try{await assert.rejects(handlerModule(session).HANDLERS.lifecycle(session),error=>error.name==='NotRun'&&/post-return|capture|frame/.test(error.message));}
  finally{fs.rmSync(out,{recursive:true,force:true});}
});

test('actual explicit-SIM readiness accepts the native preview lane and rejects ordinary live/hourly preview',async()=>{
  const F=require('./weather-renewal-fixture.cjs'),source=fs.readFileSync(process.env.R2F_CLOSURE_SOURCE||require('./weather-no-timetable-fixture.cjs').sourcePath,'utf8');
  const scene=await F.scene({source,phaseMs:25000,code:63,precipitation:1.5}),h=scene.h;scene.L.frame();await F.flush();
  const ready=implementation=>h.run('('+implementation.explicitSimReady.toString()+')()');
  assert.equal(ready(api),false);h.run('SalahClock.set({rate:0,utcMs:weatherTrack.ep[1]})');assert.equal(ready(api),false);
  h.run('SIM.wx=63;SIM.temp="24";SIM.precip="1.5";SIM.cloud="95";startWeather(true);SalahClock.set({rate:0,utcMs:Date.now()})');
  assert.equal(ready(api),true);assert.equal(h.run('weatherDecision().lane'),'preview');assert.equal(h.run('selectedWeather().src'),'sim');
  const wrong=mutant("q.wxTruth?.lane==='preview'","q.wxTruth?.lane==='simulation-fixture'");
  assert.throws(()=>assert.equal(ready(wrong),true),assert.AssertionError);
});

test('healthy or incomplete handlers plus finalization timeout stay NOT RUN; later failure preserves all stage reasons',async()=>{
  for(const mode of ['healthy-timeout','incomplete-timeout','failed-failure']){
    const out=temporary(),cell=api.makePlan()[0];let activeAttempt;
    const session={out:null,server:{origin:'http://127.0.0.1:1'},results:{artifacts:[],network:{fixtureErrors:[]}},page:{evaluate:async()=>mode!=='failed-failure'},
      ready:async()=>{if(mode==='incomplete-timeout')throw Object.assign(Error('wet precondition missing'),{name:'NotRun'});},
      capture:async()=>{const name='diagnostic-native-clock-trace.json',bytes=JSON.stringify(nativeTrace({start:api.BOUNDARY-5000,end:api.BOUNDARY-2900}));fs.writeFileSync(path.join(activeAttempt,name),bytes);session.results.artifacts.push({file:name,sha256:crypto.createHash('sha256').update(bytes).digest('hex')});},
      finish:async()=>{throw Object.assign(Error('later finalization control'),mode==='failed-failure'?{}:{code:'ETIMEDOUT'});}};
    try{
      const instrument=handlerModule(session),r=await run([cell],{out,identity:mode,execute:(c,attempt)=>{activeAttempt=attempt;session.out=attempt;return instrument.executeBrowserCell(c,{},attempt,{});}});
      assert.equal(r.cells[0].status,mode==='failed-failure'?'FAIL':'NOT RUN');assert.match(r.cells[0].reason,/later finalization control/);
      const handler=api.readHandlerOutcome(cell,path.join(out,r.cells[0].attempt));assert.equal(handler.status,mode==='healthy-timeout'?'PASS':mode==='incomplete-timeout'?'NOT RUN':'FAIL');
      if(mode==='incomplete-timeout')assert.match(r.cells[0].reason,/wet precondition missing/);
      if(mode==='failed-failure')assert.match(r.cells[0].reason,/loopback positive control failed/);
    }finally{fs.rmSync(out,{recursive:true,force:true});}
  }
});

test('an outer timeout retains an already sealed handler failure instead of erasing it',async()=>{
  const out=temporary(),cell=api.makePlan()[0];
  try{
    const r=await run([cell],{out,identity:'durable-fail',operationTimeoutMs:10,execute:(c,attempt)=>{api.publishHandlerOutcome(c,attempt,{status:'FAIL',reason:'required handler assertion',observations:{failureObserved:true}});return new Promise(()=>{});}});
    assert.equal(r.cells[0].status,'FAIL');assert.match(r.cells[0].reason,/required handler assertion/);assert.match(r.cells[0].reason,/timeout/);assert.equal(r.cells[0].observations.failureObserved,true);
  }finally{fs.rmSync(out,{recursive:true,force:true});}
});

test('managed timeout waits for actual process close and log flush before sealing or starting the next cell',async t=>{
  if(process.platform==='win32'&&observeProcessLoss('managed-timeout',t))return;
  const windows=process.platform==='win32',closeLog=windows?/before forced shutdown/:/late shutdown log/;
  const scopedStop=windows&&process.argv[2]==='--r002f-adverse-child=managed-timeout';
  const out=temporary(),cells=api.makePlan().filter(c=>c.kind==='diagnostic');
  const expectedExit=windows?1:7;
  let firstAttempt,managed,nextStarted=false;
  const spawnSync=cp.spawnSync;
  const script=`const fs=require('node:fs'),path=require('node:path'),api=require(process.argv[1]);const cell=api.makePlan()[0],attempt=process.argv[2];api.publishHandlerOutcome(cell,attempt,{status:'FAIL',reason:'durable producer handler failure'});console.log('handler finished');if(process.platform==='win32')console.error('before forced shutdown');process.on('SIGTERM',()=>setTimeout(()=>{console.error('late shutdown log');process.exit(7);},80));setTimeout(()=>process.exit(98),2400);`;
  try{
    if(scopedStop){
      const prefix='--r002f-system-stop=',option=process.argv[3];
      assert.ok(option?.startsWith(prefix));
      const executable=option.slice(prefix.length);
      assert.ok(path.isAbsolute(executable));
      cp.spawnSync=(command,args,options)=>{
        if(command!=='taskkill')return spawnSync(command,args,options);
        assert.deepEqual(args,['/PID',String(managed.pid),'/T','/F']);
        return spawnSync(executable,args,options);
      };
    }
    const report=await run(cells,{out,identity:'managed',diagnose:true,operationTimeoutMs:windows?700:350,shutdownTimeoutMs:windows?750:undefined,execute:(c,attempt,signal)=>{
      if(c.engine==='chromium'){firstAttempt=attempt;managed=api.startManagedProducer(c,attempt,{args:['-e',script,driverPath,attempt],identity:'managed',signal,stopSignal:'SIGTERM'});return managed;}
      assert.throws(()=>process.kill(managed.pid,0),error=>error.code==='ESRCH');
      assert.equal(readJSONLocal(path.join(firstAttempt,'producer-exit.json')).exitCode,expectedExit);
      assert.ok(fs.existsSync(path.join(firstAttempt,'terminal','receipt.json')));
      assert.match(fs.readFileSync(path.join(firstAttempt,'producer.stderr.log'),'utf8'),closeLog);
      nextStarted=true;return Promise.resolve({status:'PASS'});
    }});
    assert.equal(nextStarted,true);assert.equal(report.cells[0].status,'FAIL');assert.match(report.cells[0].reason,/durable producer handler failure/);assert.equal(report.cells[0].timedOut,true);assert.equal(report.cells[0].producerExit,expectedExit);assert.equal(report.cells[0].signal,null);
    await api.verifyArtifacts(out,report.cells[0]);
    const observed=readJSONLocal(path.join(firstAttempt,'producer-exit.json'));
    assert.equal(observed.exitCode,expectedExit);assert.equal(observed.deadlineAborted,true);
    assert.deepEqual(diagnostics(report).map(c=>c.status),['FAIL','PASS','PASS']);
    if(windows){
      const launch=readJSONLocal(path.join(firstAttempt,'producer-start.json'));
      assert.equal(observed.pid,managed.pid);assert.equal(observed.pid,launch.pid);
      assert.equal(observed.attemptId,path.basename(firstAttempt));assert.equal(observed.pendingDigest,launch.pendingDigest);
      t.diagnostic(JSON.stringify({case:'managed-timeout-stop',pid:observed.pid,attemptId:observed.attemptId,
        exitCode:observed.exitCode,signal:observed.signal,deadlineAborted:observed.deadlineAborted}));
    }
  }finally{
    // A refused forced stop may outlast the queue's observation window.
    // The fixture child has its own failure deadline, and this promise follows close.
    if(managed)await managed.completion.catch(()=>{});
    if(scopedStop)cp.spawnSync=spawnSync;
    fs.rmSync(out,{recursive:true,force:true});
  }
});
const readJSONLocal=file=>JSON.parse(fs.readFileSync(file,'utf8'));

test('unobserved managed shutdown stops the queue and blocks resume while the recorded producer is live',async()=>{
  const out=temporary(),cells=api.makePlan().filter(c=>c.kind==='diagnostic');let child,attempt,closed,executions=0;
  const stopFixture=()=>{if(child?.connected)child.send('stop',()=>{});};
  try{
    await assert.rejects(run(cells,{out,identity:'unverified-stop',diagnose:true,operationTimeoutMs:20,shutdownTimeoutMs:20,execute:(c,directory)=>{
      executions++;attempt=directory;
      const fixture="setTimeout(()=>process.exit(98),5000);process.on('message',message=>{if(message==='stop')process.exit(0);});";
      child=cp.spawn(process.execPath,['-e',fixture],{stdio:['ignore','ignore','ignore','ipc']});
      closed=new Promise(resolve=>child.once('close',(code,signal)=>resolve({code,signal})));
      const pending=readJSONLocal(path.join(attempt,'pending.json'));fs.writeFileSync(path.join(attempt,'producer-start.json'),JSON.stringify({pid:child.pid,attemptId:pending.attemptId,campaignIdentity:'unverified-stop'}));
      return {kind:'managed-process',completion:closed.then(()=>({status:'NOT RUN',reason:'stopped'})),stop:()=>{}};
    }}),/shutdown was not observed/);
    assert.equal(executions,1);assert.equal(fs.existsSync(path.join(attempt,'terminal')),false);assert.equal(readJSONLocal(path.join(out,'campaign.json')).cells[0].status,'NOT RUN');
    await assert.rejects(run([cells[0]],{out,identity:'unverified-stop',resume:true,execute:async()=>({status:'PASS'})}),/live or unverified producer/);
    stopFixture();assert.deepEqual(await closed,{code:0,signal:null});
    const resumed=await run([cells[0]],{out,identity:'unverified-stop',resume:true,execute:async()=>({status:'PASS'})});assert.equal(resumed.cells[0].status,'PASS');assert.equal(resumed.cells[0].attempts,2);
  }finally{stopFixture();if(closed)await closed;fs.rmSync(out,{recursive:true,force:true});}
});

test('lifecycle acquisition requires three actual post-return seconds from the returned document and native marker',async()=>{
  const trace=nativeTrace({start:api.BOUNDARY,end:api.BOUNDARY+3300});
  trace.frames=trace.frames.map(f=>({...f,scriptId:'new-document',restore:1,marker:'RESTORE_EXIT'}));
  Object.assign(trace,{captureId:'healthy-route',captureStartNativeAt:1000,captureEndNativeAt:5000});
  trace.events=[{kind:'pagehide',trusted:true,persisted:false,scriptId:'old-document',nativeAt:1100,captureId:'healthy-route'},{kind:'pageshow',trusted:true,persisted:false,scriptId:'new-document',nativeAt:1200,captureId:'healthy-route'},{kind:'restore-listeners-returned',trusted:true,scriptId:'new-document',nativeAt:1300,captureId:'healthy-route'}];
  const returned={rt:1000,scriptId:'new-document'};assert.equal(api.validateLifecycleCapture(trace,'pagehide',returned).ok,true);
  for(const variant of [{...trace,frames:[]},{...trace,frames:trace.frames.slice(0,5)},{...trace,frames:trace.frames.map(f=>({...f,scriptId:'old-document'}))},{...trace,events:trace.events.filter(e=>e.kind!=='restore-listeners-returned')}])assert.equal(api.validateLifecycleCapture(variant,'pagehide',returned).ok,false);
  const out=temporary(),session={cell:api.makePlan().find(c=>c.id==='LIFECYCLE-firefox-pagehide'),out,server:{origin:'http://127.0.0.1:1'},results:{events:[],observations:[],artifacts:[],limitations:[]},ready:async()=>{},shot:async()=>{},stopTrace:async()=>trace,detail:async()=>{},page:{evaluate:async()=>returned,goto:async()=>{},goBack:async()=>{},waitForFunction:async()=>{},locator:()=>({})}};
  try{assert.equal((await handlerModule(session).HANDLERS.lifecycle(session)).status,'CAPTURED');}
  finally{fs.rmSync(out,{recursive:true,force:true});}
});

test('interrupted recovery preserves completed or partial producer results, observed exit and log custody through the shared evidence path',async()=>{
  for(const prefix of ['terminal','producer','before-exit'])for(const status of ['FAIL','PASS']){
    const out=temporary(),identity='completed-'+prefix+'-'+status;
    const producer=`const fs=require('node:fs'),path=require('node:path'),api=require(process.argv[1]),attempt=process.argv[2],status=process.argv[3];api.publishHandlerOutcome(api.makePlan()[0],attempt,{status:'PASS',reason:'handler completed'});fs.writeFileSync(path.join(attempt,'result.json'),JSON.stringify({status,reason:status==='FAIL'?'required finalization evidence failed':'capture completed'}));process.stdout.write('captured stdout\\n',()=>process.stderr.write('captured stderr\\n',()=>process.exit(status==='FAIL'?1:0)));`;
    const controller=`const fs=require('node:fs'),path=require('node:path'),api=require(process.argv[1]),prefix=process.argv[3],identity=process.argv[4];const rename=fs.renameSync;fs.renameSync=function(a,b){if(path.basename(b)===(prefix==='before-exit'?'producer-exit.json':prefix))process.exit(77);return rename.call(this,a,b);};api.runQueue([api.makePlan()[0]],{out:process.argv[2],identity,inspectInputs:async()=>({source:'same'}),execute:(cell,attempt,signal)=>api.startManagedProducer(cell,attempt,{args:['-e',${JSON.stringify(producer)},process.argv[1],attempt,process.argv[5]],identity,signal})}).catch(e=>{console.error(e);process.exitCode=1;});`;
    try{
      const crashed=cp.spawnSync(process.execPath,['-e',controller,driverPath,out,prefix,identity,status],{encoding:'utf8',timeout:10000});assert.equal(crashed.status,77,crashed.stderr);
      const cell=api.makePlan()[0],attemptName=fs.readdirSync(path.join(out,cell.id)).find(name=>name.startsWith('attempt-'));
      const observed=await api.readAttemptEvidence(cell,path.join(out,cell.id,attemptName));
      assert.equal(observed.status,status==='FAIL'?'FAIL':prefix==='terminal'?'PASS':'NOT RUN','normal and recovery use the same evidence-derived status');
      const recovered=await run([api.makePlan()[1]],{out,identity,resume:true,inspectInputs:async()=>({source:'same'}),execute:async()=>({status:'PASS'})});
      const old=recovered.cells[0];assert.equal(old.status,status==='FAIL'?'FAIL':'NOT RUN');
      if(status==='FAIL')assert.match(old.reason,/required finalization evidence failed/);
      if(prefix==='before-exit')assert.equal(Object.hasOwn(old,'producerExit'),false,'an uncommitted exit must not be invented');
      else{assert.equal(old.producerExit,status==='FAIL'?1:0);assert.equal(old.signal,null);}
      assert.ok(old.artifacts.some(a=>a.file==='result.json'));assert.ok(old.artifacts.some(a=>a.file==='producer.stdout.log'));assert.ok(old.artifacts.some(a=>a.file==='producer.stderr.log'));
      await api.verifyArtifacts(out,old);
      assert.equal(old.artifacts.some(a=>a.file==='producer/receipt.json'),prefix==='terminal','only committed producer completion certifies flush custody');
    }finally{fs.rmSync(out,{recursive:true,force:true});}
  }
});

test('valid NOT RUN exit2 stays incomplete through actual managed completion and interrupted recovery',async()=>{
  for(const interrupted of [false,true])for(const payloadStatus of ['NOT RUN','PASS']){
    const out=temporary(),identity='exit2-'+interrupted+'-'+payloadStatus,cell=api.makePlan()[0];
    const payload={status:payloadStatus,reason:payloadStatus==='NOT RUN'?'native visibility was not observed':'bounded control completed'};
    const producer=`const fs=require('node:fs'),path=require('node:path'),api=require(process.argv[1]),attempt=process.argv[2],result=${JSON.stringify(payload)};api.publishHandlerOutcome(api.makePlan()[0],attempt,result);fs.writeFileSync(path.join(attempt,'result.json'),JSON.stringify(result));process.exit(2);`;
    try{
      let report;
      if(interrupted){
        const script=`const fs=require('node:fs'),path=require('node:path'),api=require(process.argv[1]),identity=process.argv[3],rename=fs.renameSync;fs.renameSync=function(a,b){if(path.basename(b)==='terminal')process.exit(77);return rename.call(this,a,b);};api.runQueue([api.makePlan()[0]],{out:process.argv[2],identity,inspectInputs:async()=>({source:'same'}),execute:(cell,attempt,signal)=>api.startManagedProducer(cell,attempt,{args:['-e',${JSON.stringify(producer)},process.argv[1],attempt],identity,signal})}).catch(e=>{console.error(e);process.exitCode=1;});`;
        const crashed=cp.spawnSync(process.execPath,['-e',script,driverPath,out,identity],{encoding:'utf8',timeout:10000});assert.equal(crashed.status,77,crashed.stderr);
        report=await run([api.makePlan()[1]],{out,identity,resume:true,inspectInputs:async()=>({source:'same'}),execute:async()=>({status:'PASS'})});
      }else report=await run([cell],{out,identity,execute:(c,attempt,signal)=>api.startManagedProducer(c,attempt,{args:['-e',producer,driverPath,attempt],identity,signal})});
      assert.equal(report.cells[0].status,payloadStatus==='NOT RUN'?'NOT RUN':'FAIL');assert.equal(report.cells[0].producerExit,2);
      assert.match(report.cells[0].reason,payloadStatus==='NOT RUN'?/native visibility was not observed/:/disagrees with PASS/);await api.verifyArtifacts(out,report.cells[0]);
    }finally{fs.rmSync(out,{recursive:true,force:true});}
  }
});

const producerTruthTable=[
  {status:'PASS',declaredExit:0,verdicts:['PASS','FAIL','FAIL']},
  {status:'CAPTURED',declaredExit:0,verdicts:['CAPTURED','FAIL','FAIL']},
  {status:'FAIL',declaredExit:1,verdicts:['FAIL','FAIL','FAIL']},
  {status:'NOT RUN',declaredExit:2,verdicts:['FAIL','FAIL','NOT RUN']}
];
test('declared child exit contract and all twelve status/exit pairs execute through the shared reader',async()=>{
  for(const expected of producerTruthTable)for(const code of [0,1,2]){
    assert.equal(api.producerExitCode(expected.status),expected.declaredExit,'CLI consumes the declared child protocol');
    const exit={exitCode:code,signal:null,deadlineAborted:false,spawnError:null,stopError:null},classification=api.classifyProducerExit(exit,{status:expected.status});
    assert.equal(classification.compatible,code===expected.declaredExit);assert.equal(classification.status,expected.verdicts[code]);
    const out=temporary(),identity='table-'+expected.status+'-'+code,cell=api.makePlan()[0];
    const producer=`const fs=require('node:fs'),path=require('node:path'),api=require(process.argv[1]),attempt=process.argv[2],status=process.argv[3];const result={status,...(status==='FAIL'?{reason:'required control failed'}:{})};api.publishHandlerOutcome(api.makePlan()[0],attempt,result);fs.writeFileSync(path.join(attempt,'result.json'),JSON.stringify(result));process.exit(Number(process.argv[4]));`;
    try{
      const report=await run([cell],{out,identity,execute:(c,attempt,signal)=>api.startManagedProducer(c,attempt,{args:['-e',producer,driverPath,attempt,expected.status,String(code)],identity,signal})});
      const row=report.cells[0];assert.equal(row.status,expected.verdicts[code]);assert.equal(row.producerExit,code);
      assert.equal((await api.readAttemptEvidence(cell,path.join(out,row.attempt))).status,expected.verdicts[code]);
      if(code!==expected.declaredExit)assert.match(row.reason,/disagrees with/);
      if(expected.status==='FAIL')assert.match(row.reason,/required control failed/,'required failure dominates every exit');
      if(expected.status==='CAPTURED'&&code===0)assert.equal(report.exitCode,2,'outer campaign CAPTURED exit differs from successful child exit0');
    }finally{fs.rmSync(out,{recursive:true,force:true});}
  }
});
test('deadline cancellation, unobserved exit and process errors are distinct from ordinary exit compatibility',()=>{
  const ordinary={exitCode:0,signal:null,deadlineAborted:false,spawnError:null,stopError:null};
  assert.equal(api.classifyProducerExit(null,{status:'PASS'}).mode,'unobserved');
  assert.equal(api.classifyProducerExit(ordinary,null).status,'FAIL');
  for(const payload of [null,{status:'PASS'},{status:'CAPTURED'},{status:'FAIL'},{status:'NOT RUN'}]){
    const cancelled=api.classifyProducerExit({...ordinary,exitCode:null,signal:'SIGKILL',deadlineAborted:true},payload);
    assert.equal(cancelled.status,'NOT RUN');assert.equal(cancelled.compatible,null);
    if(payload?.status==='FAIL')assert.equal(api.combineStages(api.makePlan()[0],[{stage:'capture',outcome:{status:'FAIL',reason:'required failure'}},{stage:'cancellation',outcome:{status:cancelled.status}}]).status,'FAIL');
  }
  assert.equal(api.classifyProducerExit({...ordinary,signal:'SIGTERM'},{status:'PASS'}).status,'FAIL');
  assert.equal(api.classifyProducerExit({...ordinary,deadlineAborted:true,stopError:'process termination failed'},null).status,'FAIL');
  const changed=mutant("FAIL:1,'NOT RUN':2","FAIL:1,'NOT RUN':1");assert.throws(()=>assert.equal(changed.producerExitCode('NOT RUN'),2),assert.AssertionError);
});
test('actual unplanned signal and missing payload cannot be accepted as successful producer completion',async t=>{
  if(observeProcessLoss('unplanned-producer-loss',t))return;
  for(const mode of ['signal','missing']){
    const out=temporary(),identity='abnormal-'+mode,cell=api.makePlan()[0];
    const producer=`const fs=require('node:fs'),path=require('node:path'),api=require(process.argv[1]),attempt=process.argv[2];api.publishHandlerOutcome(api.makePlan()[0],attempt,{status:'PASS'});if(process.argv[3]==='signal'){fs.writeFileSync(path.join(attempt,'result.json'),JSON.stringify({status:'PASS'}));process.kill(process.pid,'SIGKILL');}else process.exit(0);`;
    try{
      const report=await run([cell],{out,identity,execute:(c,attempt,signal)=>api.startManagedProducer(c,attempt,{args:['-e',producer,driverPath,attempt,mode],identity,signal})});
      const row=report.cells[0];
      assert.equal(row.status,'FAIL');
      if(mode==='missing'){
        assert.equal(row.producerExit,0);assert.equal(row.signal,null);
        assert.match(row.reason,/without a complete cell receipt/);
      }else if(process.platform==='win32'){
        // The actual Windows forced exit carries an ordinary code and no POSIX signal.
        assert.equal(row.producerExit,1);assert.equal(row.signal,null);
        assert.match(row.reason,/producer exit 1 disagrees with PASS/);
      }else{
        assert.equal(row.producerExit,null);assert.equal(row.signal,'SIGKILL');
        assert.match(row.reason,/unplanned signal/);
      }
      await api.verifyArtifacts(out,row);
    }finally{fs.rmSync(out,{recursive:true,force:true});}
  }
});

// Presentation expansion: these controls invoke the same handler/collector used
// by the native campaign. Offline fixtures are not browser acceptance.
function noPresentationSession(cell){
 const trace={nativeFrameClock:true,dropped:0,frames:[],events:[],decodeHits:1,prepareHits:1};
 return {cell,results:{artifacts:[],observations:[]},page:{evaluate:async()=>({}),waitForFunction:async()=>{},emulateMedia:async()=>{}},
 ready:async()=>{},shot:async()=>{},crop:async()=>{},renew:async()=>{},detail:async()=>({profile:{columns:[1,2]},cloudVisual:{published:{serial:1}}}),
 stopTrace:async()=>trace,capture:async()=>trace};
}
test('presentation: actual LIMIT/PARTICLES handlers refuse absent successful-display component evidence',async()=>{
 for(const id of ['LIMIT-chromium-decode6500','LIMIT-chromium-held-stars','PARTICLES-chromium-full']){
  const cell=api.makePlan().find(c=>c.id===id),s=noPresentationSession(cell),implementation=handlerModule(s);
  await assert.rejects(implementation.HANDLERS[cell.kind](s),error=>error.name==='NotRun'&&/component|presentation/i.test(error.message),id);
 }
});
function componentTrace(){
 const encode=values=>[...values.map(v=>{const l=-Math.expm1(-24*Math.max(0,v));return Math.round(255*(l<=.0031308?12.92*l:1.055*l**(1/2.4)-.055));}),255];
 const components=Array.from({length:71},(_,i)=>{
  const rt=i*200,weight=Math.min(1,rt/3000),held=rt<6600,gain=rt<2000?1:rt<5000?(5000-rt)/3000:rt<6600?0:Math.min(1,(rt-6600)/3000),point=values=>[{x:1,y:1,values}];
  return {schema:'r002f-committed-components/1',rt,utc:1700000000000+rt,visibility:'visible',acquisitionMs:.2,
   displayed:{recordId:i+1,frameId:i+1,at:rt,successfulCommitObserved:true,commitSerial:i+1,epoch:1,revision:2,stellarIdentity:'controlled-registered-fixture',stellarKind:'controlled-fixture',stellarUtcMs:1700000000000+rt,gasOriginUtcMs:1700000000000,gasTargetUtcMs:1700000001000,weight,exposure:24,
    gasConvergenceTarget:{binding:'successful-commit',endpointId:23,kind:'interpolator-endpoint',utcMs:1700000001000,exposure:24,linearPoints:point([1,.2,.3]),encodedPoints:point(encode([1,.2,.3]))},gasEncoded:{source:'derived-from-committed-linear',points:point(encode([weight,.2,.3]))},
    gasIntent:{epoch:1,revision:2,serial:3,sequence:i+1,fromUtcMs:1700000000000,toUtcMs:1700000001000,elapsedMs:Math.min(3000,rt),weight,preparedAtMs:rt},gasProgress:{serial:3,committedWeight:weight,committedElapsedMs:Math.min(3000,rt),committedAtMs:rt,pendingWeight:null,completed:weight===1},
    sourceSelection:{ids:['bright','faint'],fainterRegisteredObserved:true},sources:[{id:'bright',vmag:1,x:10+i*.01,y:20,stellar:point([.1+i*.0001,.2,.3])},{id:'faint',vmag:6,x:30+i*.01,y:40,stellar:point([.001+i*.00001,.002,.003])}],
    planes:{gas:{id:10,points:point([weight,.2,.3])},stellar:{id:11,points:point([.1,.2,.3])},diffuse:{id:12,points:point([.01,.02,.03])},encoded:{id:13,points:point([Math.round(weight*255),20,30,255])}}},
   pair:{id:i+100,resourceId:rt<5000?50:held?51:52,cloudId:rt<5000?150:held?i+200:152,capturedAt:rt<5000?0:held?rt:6600,deadline:held?5000:null,heldAt:held?0:null,gain,mode:held?'withdrawing':'recovering',base:{maxCloudAlpha:.8,meanCloudAlpha:.5},sun:{present:true,matchesCommittedGain:true,clear:gain===0}},
   diffuse:{rawId:12,rawPresent:true,utcMs:1700000000000+rt,gain:1,returning:false,restoringOmission:false,latestProducer:{rawId:12,utcMs:1700000000000+rt,points:point([.01,.02,.03])}},
   consumers:{moon:{visible:true,current:true,inputObserved:true,partialCoverage:{x:2,y:3,alpha:128},cloudGain:gain,diffuseGain:1,pixels:[{x:2,y:3,rgba:[20,30,40,128]}]},scintillation:{active:true,reason:null,applications:i+1,pixels:[{x:10,y:20,rgba:[40+i,50,60,255]}]}},
   pending:{phase:weight<1?'easing':'steady',preparationFailure:null},timing:{worker:{mode:'worker'},lightJoin:{calls:i+1}},instrument:{errors:[]},capabilities:{cpu:{supported:false,reason:'portable API unavailable'},longTasks:{supported:false,reason:'entry type unavailable'}}};
 });
 return {nativeFrameClock:true,dropped:0,captureId:'component-control',captureStartNativeAt:100000,captureEndNativeAt:114000,captureStartRt:0,captureEndRt:14000,components,frames:components.map(s=>({rt:s.rt,utc:s.utc,cloudAlpha:1,cloudPixels:1})),events:[],injectionHits:{'decode-delay':1,'decode-failure':1,'prepare-delay':1,'prepare-failure':1,'atmosphere-delay':1},particlePreColumns:[1,2],particlePostColumns:[2,1],presentationMarkers:[]};
}
const componentSpec=extra=>({id:'offline-control',minComponentFps:4,...extra});
const captured=(trace,spec={},implementation=api)=>assert.equal(implementation.validatePresentationTrace(trace,componentSpec(spec)).status,'CAPTURED');
const refused=(trace,spec={},pattern=null,implementation=api)=>{const r=implementation.validatePresentationTrace(trace,componentSpec(spec));assert.notEqual(r.status,'CAPTURED');if(pattern)assert.match(r.reason,pattern);return r;};

function rawBrightObserverControl(implementation){
 let clock=100,lazyReads=0;const rgba=new Uint8ClampedArray(36).fill(64),stellar=new Float64Array(27).fill(.01);
 for(let p=3;p<rgba.length;p+=4)rgba[p]=255;
 const sources=[{id:'actual-bright',vmag:1,x:1,y:1},{id:'actual-faint',vmag:6,x:2,y:2}],raster={width:3,height:3,stellarLinear:stellar,effectiveExposure:24};
 for(const name of ['skyBackgroundLinear','backgroundLinear','linear'])Object.defineProperty(raster,name,{get(){lazyReads++;throw Error('observer materialized lazy '+name);},enumerable:true});
 const frame={raster,rgba,atmosphereRGBA:rgba},endpoint={utcMs:1700000000000,exposure:24,gasRGBA:rgba},actualStellar={identity:'actual-bright-identity',utcMs:1700000000100,quality:'bright-catalogue-preview; registered diffuse and fainter catalogue pending',kind:'bright-preview',linear:stellar,sources,atmosphere:{aerosolTau550:.2}};
 const metadata=new WeakMap([[frame,{epoch:1,revision:2,stellarUtcMs:actualStellar.utcMs,stellarAtmosphere:actualStellar.atmosphere}]]),w={performance:{now:()=>clock},Date:{now:()=>1700000000000+clock},document:{visibilityState:'visible',querySelector:()=>null}};
 const probe=implementation.createPresentationProbe(w),owner=w.SalahSkyDisplay={metadata,state:{epoch:1,revision:2},record:null,target:{frame,endpoint},commit(lane,value){this.record={lane,frame:value,endpoint,stellar:actualStellar,stellarUtcMs:actualStellar.utcMs,atmosphere:{aerosolTau550:.1},at:clock};return true;}};
 owner.commit('preview',frame);const first=probe.sample();
 assert.equal(lazyReads,0,'bounded observer must not materialize any full lazy gas plane');
 assert.equal(first.displayed.stellarIdentity,actualStellar.identity);assert.equal(first.displayed.stellarKind,'bright-preview');
 assert.deepEqual(first.displayed.sources.map(s=>s.id),sources.map(s=>s.id));assert.equal(first.displayed.stellarQuality,actualStellar.quality);assert.equal(first.displayed.sourceSelection.fainterRegisteredObserved,false,'a pending registered-catalogue label is not an actual registered producer');
 assert.deepEqual(first.displayed.planes.encoded.points[0].values,[64,64,64,255],'raw bright publishes frame.rgba');
 metadata.set(frame,{epoch:99,revision:100,stellarUtcMs:1700000999999,stellarAtmosphere:{aerosolTau550:9},weight:.9,gasTargetUtcMs:1700000999999});clock+=20;
 const after=probe.sample();assert.equal(after.displayed.epoch,1);assert.equal(after.displayed.revision,2);assert.equal(after.displayed.stellarUtcMs,actualStellar.utcMs);assert.equal(after.displayed.gasTargetUtcMs,endpoint.utcMs);
 assert.deepEqual(after.displayed.planes.gas,first.displayed.planes.gas);assert.equal(lazyReads,0);
}
test('presentation D: raw bright readback uses committed provenance without materializing a lazy plane',()=>rawBrightObserverControl(api));
test('presentation D: provenance, committed metadata and lazy-read mutants are rejected by observed assertions',()=>{
 for(const [from,to] of [["const stellar=record.stellar??null,sources=","const stellar=null,sources="],["meta=witness?.meta,state=","meta=frame&&(owner?.metadata?.get(frame)??frame.nativeDisplay),state="],["const sampledGas=gasPoints(endpoint,width,height,locations)","const sampledGas=(raster.skyBackgroundLinear,gasPoints(endpoint,width,height,locations))"]])assert.throws(()=>rawBrightObserverControl(mutant(from,to)),assert.AssertionError);
});

test('presentation D: weight one cannot replace exact committed target gas and encoding',async()=>{
 const {encodeNativeFrame}=await import(require('node:url').pathToFileURL(path.join(process.env.R2FA2_ROOT||path.join(__dirname,'..'),'real-sky/native-encoding.mjs')).href);
 const trace=componentTrace(),point=values=>[{x:1,y:1,values}],encode=values=>Array.from(encodeNativeFrame(Float64Array.from(values),24));
 for(const s of trace.components){const d=s.displayed;d.exposure=24;d.gasConvergenceTarget={binding:'successful-commit',endpointId:23,kind:'interpolator-endpoint',utcMs:1700000001000,exposure:24,linearPoints:point([1,.2,.3]),encodedPoints:point(encode([1,.2,.3]))};d.gasEncoded={source:'derived-from-committed-linear',points:point(encode(d.planes.gas.points[0].values))};}
 captured(trace,{gas:true});const corrupt=structuredClone(trace);for(const s of corrupt.components.filter(s=>s.displayed.weight===1)){s.displayed.planes.gas.points[0].values[0]=.5;s.displayed.gasEncoded.points[0].values=encode([.5,.2,.3]);}
 const rejectWrongTarget=implementation=>assert.equal(implementation.validatePresentationTrace(corrupt,componentSpec({gas:true})).status,'FAIL','a false terminal weight must not qualify wrong actual gas');rejectWrongTarget(api);assert.throws(()=>rejectWrongTarget(mutant('if(observed&&(d.exposure!==t.exposure','if(false&&observed&&(d.exposure!==t.exposure')),assert.AssertionError);
 const absent=structuredClone(trace);for(const s of absent.components)delete s.displayed.gasConvergenceTarget;
 assert.equal(api.validatePresentationTrace(absent,componentSpec({gas:true})).status,'NOT RUN','missing exact target observations are not convergence evidence');
 const encoding=structuredClone(trace);encoding.components.at(-1).displayed.gasEncoded.points[0].values[0]^=1;
 assert.equal(api.validatePresentationTrace(encoding,componentSpec({gas:true})).status,'FAIL','changed encoded gas is a different terminal observation');
});

test('presentation: actual displayed owner collector preserves successful writes, refuses pending/failed credit and bounded readback is pure',async()=>{
 const {pathToFileURL}=require('node:url'),root=path.resolve(process.env.R2FA2_ROOT||path.join(__dirname,'..'));
 const [{NativeDisplayedSky},{nativeJob}]=await Promise.all(['native-displayed-state.mjs','native-contract.mjs'].map(name=>import(pathToFileURL(path.join(root,'real-sky',name)).href)));
 async function control(implementation){
  let clock=100,adoptingReads=0;const w={performance:{now:()=>clock},Date:{now:()=>1700000000000+clock},document:{visibilityState:'visible',querySelector:()=>null},SalahMoonRuntime:{observe:()=>({current:false}),surface(){adoptingReads++;throw Error('adopting read forbidden');},get state(){adoptingReads++;throw Error('adopting read forbidden');}}};
  const probe=implementation.createPresentationProbe(w),owner=w.SalahSkyDisplay=new NativeDisplayedSky(w),state={utcMs:w.Date.now(),lat:24.47,lon:39.61,heightM:0,generation:0,sceneIdentity:'campaign-collector',weather:{vis:20000,temp:24,src:'current'},units:'c',lp:0,reducedMotion:false,timeScale:1,paused:false,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0}},job=nativeJob(state,true),linear=new Float64Array(27).fill(.01),frame={raster:{width:3,height:3,skyBackgroundLinear:linear,stellarLinear:linear,diffusePhysicalLinear:linear,diffuseUtcMs:state.utcMs,effectiveExposure:24,atmosphere:job.options.atmosphere,encodedRGBA:new Uint8ClampedArray(36).fill(20)},sources:[{id:'one',vmag:1,x:1,y:1},{id:'faint',vmag:6,x:2,y:2}],catalogue:{id:'controlled-renderer'},job};
  try{
   const before=probe.sample();assert.equal(before.displayed,null);const shown=owner.offer('refined',frame,job,state,clock);assert.equal(shown,frame);
   let moonRenders=0;w.SalahMoonDetail={compose(){moonRenders++;},get state(){return {renders:moonRenders,visible:true};}};w.SalahMoonDetail.compose(shown,()=>{},null);
   assert.equal(probe.sample().displayed,null,'an offered target is not a display');assert(owner.commit('refined',shown,job,null,state,clock));const a=probe.sample();
   assert.equal(a.displayed.successfulCommitObserved,true);assert.equal(a.consumers.moon.inputObserved,true);assert.equal(a.displayed.stellarUtcMs,owner.record.stellarUtcMs);assert.equal(a.displayed.atmosphere.aerosolTau550,job.options.atmosphere.aerosolTau550,'collector retains the actual gas optical input');assert.equal(a.displayed.stellarAtmosphere.aerosolTau550,job.options.atmosphere.aerosolTau550,'collector retains the actual stellar optical input');assert.equal(a.displayed.gasOriginUtcMs,owner.record.endpoint.utcMs);assert.deepEqual(a.displayed.planes.stellar.points[0].values,[.01,.01,.01]);assert(a.displayed.sourceSelection.fainterRegisteredObserved);
   const saved=owner.record,commits=a.instrument.successfulCommits;clock+=20;assert.equal(owner.commit('refined',shown,job,null,{...state,paused:true},clock),false);
   const b=probe.sample();assert.equal(owner.record,saved);assert.equal(b.instrument.successfulCommits,commits,'refused commit cannot become a successful witness');assert.equal(b.instrument.refusedCommits,1);assert.equal(adoptingReads,0);
   assert.equal(b.displayed.recordId,a.displayed.recordId);assert.equal(b.displayed.planes.gas.id,a.displayed.planes.gas.id);assert.equal(b.pending.targetFrameId,a.displayed.frameId);assert.equal(linear[0],.01,'probe never attenuates source arrays');assert(owner.commit('refined',shown,job,null,state,clock));assert.equal(probe.sample().consumers.moon.inputObserved,false,'an older skipped Moon write cannot claim a new gain input');
   const mask={image:{},mask:'fixture-mask'},previousRGBA=new Uint8ClampedArray([1,2,3,128]),freshRGBA=new Uint8ClampedArray([4,5,6,128]);owner.pairRecord={resource:mask,cloudRGBA:previousRGBA,capturedAt:clock,gain:1};const fresh=owner.pairForCapture({cloudRGBA:freshRGBA,native:{maxCloudAlpha:.5,meanCloudAlpha:.5}},state,clock+1);assert(fresh);assert.equal(fresh.resource,mask,'actual owner reuses decoded alpha for a fresh cloud capture');assert.equal(fresh.cloudRGBA,freshRGBA);assert.notEqual(fresh.cloudRGBA,previousRGBA);assert.equal(fresh.capturedAt,clock+1);
  }finally{owner.dispose();}
 }
 await control(api);
 const m=mutant("if(result===true&&this.record?.frame===args[1])","if(this.record?.frame===args[1])");await assert.rejects(control(m),assert.AssertionError);
 const t=componentTrace();captured(t);t.components[2].displayed.successfulCommitObserved=false;refused(t,{},/witnessed successful/);t.components[2].displayed.successfulCommitObserved=true;t.components[2].displayed.epoch=null;assert.equal(refused(t,{},/provenance/).status,'FAIL');
});

test('presentation: original pair deadlines, exact withdrawal and shared Sun/Moon gains discriminate renewed or mismatched receipts',()=>{
 const spec={pair:true,decode:true};captured(componentTrace(),spec);
 const repeated=componentTrace(),second=componentTrace(),offset=14200;for(const sample of second.components){sample.rt+=offset;sample.utc+=offset;sample.displayed.at+=offset;sample.displayed.recordId+=1000;sample.displayed.frameId+=1000;sample.pair.cloudId+=1000;sample.pair.capturedAt+=offset;if(sample.pair.deadline!==null)sample.pair.deadline+=offset;}for(const frame of second.frames){frame.rt+=offset;frame.utc+=offset;}repeated.components.push(...second.components);repeated.frames.push(...second.frames);repeated.captureEndRt+=offset;repeated.captureEndNativeAt+=offset;captured(repeated,spec);const captureKeyCheck=implementation=>captured(repeated,spec,implementation);assert.throws(()=>captureKeyCheck(mutant("const key=s.pair.resourceId+':'+s.pair.cloudId","const key=s.pair.resourceId")),assert.AssertionError);
 const missingIdentity=componentTrace();delete missingIdentity.components[1].pair.cloudId;refused(missingIdentity,spec,/capture identity/);const refreshedAge=componentTrace();refreshedAge.components[1].pair.capturedAt=200;refused(refreshedAge,spec,/original capture/);
 const altered=componentTrace();for(const s of altered.components.filter(x=>x.rt<5000))s.pair.deadline+=1000;
 const check=implementation=>assert.equal(implementation.validatePresentationTrace(altered,componentSpec(spec)).status,'FAIL');check(api);
 const m=mutant("!eq(s.pair.deadline,deadline)||s.pair.deadline>s.pair.capturedAt+5000","false");assert.throws(()=>check(m),assert.AssertionError);
 const sun=componentTrace();sun.components[12].pair.sun.matchesCommittedGain=false;refused(sun,spec,/Sun mask/);
 const moon=componentTrace();moon.components[12].consumers.moon.cloudGain=.99;refused(moon,spec,/Moon composition/);
 const renewed=componentTrace();renewed.components[12].pair.deadline=5200;refused(renewed,spec,/deadline was renewed/);
 const cut=componentTrace();for(const s of cut.components)if(s.rt<5000){s.pair.gain=1;s.consumers.moon.cloudGain=1;}refused(cut,spec,/intermediate/);
 const reduced=componentTrace();for(const s of reduced.components){s.pair.gain=s.rt<5000||s.rt>=6600?1:0;s.consumers.moon.cloudGain=s.pair.gain;}captured(reduced,{...spec,reduced:true});
 const recovery=componentTrace();for(const s of recovery.components)if(s.rt>=6600){s.pair.gain=.2;s.consumers.moon.cloudGain=.2;}refused(recovery,spec,/completion/);
});

test('presentation: real worker selectors and stellar/gas samples reject timestamp-only or step-only progression',async()=>{
 const {nativeJob}=await import(require('node:url').pathToFileURL(path.join(process.env.R2FA2_ROOT||path.join(__dirname,'..'),'real-sky/native-contract.mjs')).href);
 const job=nativeJob({utcMs:1700000000000,lat:24.47,lon:39.61,heightM:0,generation:0,sceneIdentity:'selector',weather:{vis:20000,temp:22},units:'c',reducedMotion:false,timeScale:1,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0}},true),settings={prepareDelayMs:3500,atmosphereDelayMs:3500};
 assert.deepEqual(api.workerInjection({kind:'render',job},settings),{kind:'atmosphere-delay',delayMs:3500});assert.deepEqual(api.workerInjection({kind:'prepare'},settings),{kind:'prepare-delay',delayMs:3500});
 for(const message of [{kind:'render',scene:{}},{kind:'render',job:{native:{identity:'moon'},options:{view:{width:512,height:512}}}},{kind:'boot'},{kind:'cancel'},{kind:'render',job:{...job,native:{}}}])assert.equal(api.workerInjection(message,settings),null);
 assert.equal(api.workerInjection({kind:'prepare'},{...settings,prepareUnavailable:true}).kind,'prepare-failure');
 // Execute the actual serialized preload. Only DOM, worker transport and timer
 // scheduling are controlled; no browser or native timing is claimed here.
 const vm=require('node:vm'),sent=[],scheduled=[];let frameCallback=null;
 const origin='http://127.0.0.1:8765',decodeSites=api.solarDecodeSites(path.join(__dirname,'..'));
 class Style{setProperty(){}getPropertyValue(){return '';}}
 class Image{decode(){return Promise.resolve('native-decode');}}
 class Worker{postMessage(message){sent.push(message);}}
 const context={Date,Math,URL,location:{origin},performance:{now:()=>100,timeOrigin:100000},structuredClone,CSSStyleDeclaration:Style,HTMLImageElement:Image,Worker,
  document:{visibilityState:'visible',body:null,addEventListener(){},querySelector:()=>null},sessionStorage:{getItem:()=>null},
  requestAnimationFrame(fn){frameCallback=fn;},setTimeout(fn,ms){scheduled.push({fn,ms});},addEventListener(){}};
 context.window=context;vm.createContext(context);
 vm.runInContext('('+api.browserPreload.toString()+')('+JSON.stringify({utcMs:1700000000000,cellId:'offline-preload-control',decodeSites,solarDecodeMatcherSource:api.isSolarDecodeCall.toString(),componentReaderSource:api.createPresentationProbe.toString(),workerSelectorSource:api.workerInjection.toString()})+')',context);
 Object.assign(context.__r002f.state,settings);const transport=new context.Worker();transport.postMessage({kind:'render',job});transport.postMessage({kind:'render',scene:{moon:true}});transport.postMessage({kind:'prepare'});
 assert.equal(sent.length,1);assert.equal(sent[0].scene.moon,true);assert.equal(context.__r002f.state.injectionHits['atmosphere-delay'],1);assert.equal(context.__r002f.state.injectionHits['prepare-delay'],1);assert.equal(scheduled.filter(x=>x.ms===3500).length,2);
 context.__r002f.start();frameCallback();assert.equal(context.__r002f.state.components.length,1,'the native-frame observer executes the actual component reader');assert.equal(context.__r002f.state.frames.length,1);assert.equal(context.__r002f.stop().nativeFrameClock,true);
 const ownerDecode=(pathname,line,src='data:image/png;base64,fixture')=>vm.runInContext(
   '(new class NativeSolarMaskPublication{publish(){const image=new HTMLImageElement();image.src='+JSON.stringify(src)+';return image.decode();}}).publish()',
   context,{filename:origin+pathname,lineOffset:line-1});
 const [preview,refined]=decodeSites;
 context.__r002f.state.decodeFailureUntil=1000;
 await assert.rejects(ownerDecode(preview.pathname,preview.line),/named solar decode failure/);
 assert.equal(context.__r002f.state.injectionHits['decode-failure'],1);
 assert.equal(await ownerDecode(preview.pathname,preview.line+1),'native-decode','nearby method is unchanged');
 assert.equal(await ownerDecode(preview.pathname,preview.line,'https://fixture.test/moon.png'),'native-decode','non-PNG-data decode is unchanged');
 const unselected=new context.HTMLImageElement();unselected.src='data:image/png;base64,unrelated';assert.equal(await unselected.decode(),'native-decode');
 assert.equal(context.__r002f.state.injectionHits['decode-failure'],1,'unrelated data PNG is unchanged');
 Object.assign(context.__r002f.state,{decodeFailureUntil:0,decodeUntil:6600});
 let settled=false;
 const delayed=ownerDecode(refined.pathname,refined.line).then(value=>{settled=true;return value;});
 await Promise.resolve();
 assert.equal(settled,false);
 assert.equal(context.__r002f.state.injectionHits['decode-delay'],1);
 const delayTimer=scheduled.find(x=>x.ms===6500);assert.ok(delayTimer);
 delayTimer.fn();assert.equal(await delayed,'native-decode');
 context.__r002f.state.decodeUntil=0;
 assert.equal(await ownerDecode(refined.pathname,refined.line),'native-decode','disarmed window is unchanged');
 // An ordinary Back-style new document keeps the same capture authority,
 // using native global coordinates instead of comparing two local rt clocks.
 const storage=new Map(),makeDocument=(origin,rt)=>{const listeners={},timers=[],c={Date,Math,performance:{timeOrigin:origin,now:()=>rt},structuredClone,CSSStyleDeclaration:class{setProperty(){}getPropertyValue(){return '';}},HTMLImageElement:class{decode(){return Promise.resolve();}},Worker:class{postMessage(){}},document:{visibilityState:'visible',body:null,addEventListener(k,fn){listeners[k]=fn;},querySelector:()=>null},sessionStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},requestAnimationFrame(){},setTimeout(fn){timers.push(fn);},addEventListener(k,fn){listeners[k]=fn;}};c.window=c;vm.createContext(c);vm.runInContext('('+api.browserPreload.toString()+')('+JSON.stringify({utcMs:1700000000000,cellId:'offline-lifecycle-preload'})+')',c);return {c,listeners,timers};};
 const oldDoc=makeDocument(100000,100);oldDoc.c.__r002f.start();const captureId=oldDoc.c.__r002f.state.captureId;oldDoc.listeners.pagehide({isTrusted:true,persisted:false});
 const returnedDoc=makeDocument(100200,25);assert.notEqual(returnedDoc.c.__r002f.state.scriptId,oldDoc.c.__r002f.state.scriptId);assert.equal(returnedDoc.c.__r002f.state.captureId,captureId);returnedDoc.listeners.pageshow({isTrusted:true,persisted:false});returnedDoc.c.__r002f.resumeCapture();const navigation=returnedDoc.c.__r002f.stop();assert.equal(navigation.captureStartNativeAt,100100);assert.equal(navigation.captureEndNativeAt,100225);assert.equal(api.lifecycleEvidenceForCapture(navigation,'pagehide',returnedDoc.c.__r002f.state.scriptId).ok,true);assert.equal(storage.has('r002f-capture-window'),false);
 const broaden=mutant("message.job?.native?.identity&&view?.width===325&&view?.height===530&&","true&&");assert.notEqual(broaden.workerInjection({kind:'render',scene:{}},settings),null,'seeded broad selector reaches an unrelated worker');
 const spec={stellar:true,gas:true,prepare:true};captured(componentTrace(),spec);
 const timestampOnly=componentTrace();const original=structuredClone(timestampOnly.components[0].displayed.sources);for(const s of timestampOnly.components)s.displayed.sources=structuredClone(original);
 const stellarCheck=implementation=>assert.notEqual(implementation.validatePresentationTrace(timestampOnly,componentSpec(spec)).status,'CAPTURED');stellarCheck(api);assert.throws(()=>stellarCheck(mutant('need(first&&available.some','need(true||first&&available.some')),assert.AssertionError);
 const staticGas=componentTrace();for(const s of staticGas.components.filter(x=>x.displayed.weight<1)){s.displayed.planes.gas.points=[{x:1,y:1,values:[0,0,0]}];s.displayed.planes.encoded.points=[{x:1,y:1,values:[0,0,0,255]}];}
 const gasCheck=implementation=>assert.notEqual(implementation.validatePresentationTrace(staticGas,componentSpec(spec)).status,'CAPTURED');gasCheck(api);assert.throws(()=>gasCheck(mutant('need(a&&intermediate.some','need(true||a&&intermediate.some')),assert.AssertionError);
 const step=componentTrace();for(const s of step.components){s.displayed.weight=s.rt<3500?0:1;s.displayed.gasIntent.weight=s.displayed.weight;s.displayed.gasProgress.committedWeight=s.displayed.weight;}refused(step,spec,/nontrivial/);
 const failed=componentTrace();failed.components[8].displayed.gasProgress.committedWeight=.99;refused(failed,spec,/committed gas progress/);
 const late=componentTrace();late.components.at(-1).displayed.weight=.8;late.components.at(-1).displayed.gasIntent.weight=.8;late.components.at(-1).displayed.gasProgress.committedWeight=.8;refused(late,spec,/regressed/);
});

function diffuseTrace(){
 const t=componentTrace();t.events=[{kind:'visibilitychange',state:'hidden',trusted:true,rt:0,nativeAt:100000,captureId:t.captureId},{kind:'visibilitychange',state:'visible',trusted:true,rt:100,nativeAt:100100,captureId:t.captureId}];
 for(const s of t.components){const gain=Math.min(1,Math.max(0,(s.rt-200)/3000));s.diffuse.gain=gain;s.diffuse.returning=gain<1;s.consumers.moon.diffuseGain=gain;}
 t.components[0].diffuse.rawPresent=false;t.components[0].diffuse.restoringOmission=true;return t;
}
test('presentation: actual restoring omission, current raw diffuse and completion fences cannot be replaced by cold or stale evidence',()=>{
 const spec={diffuse:true,visibility:true};captured(diffuseTrace(),spec);
 const oldVisibility=diffuseTrace();for(const e of oldVisibility.events){e.rt-=10000;e.nativeAt-=10000;e.captureId='previous-trial';}
 const oldNavigation=nativeTrace({start:api.BOUNDARY,end:api.BOUNDARY+3300});Object.assign(oldNavigation,{captureId:'current-route',captureStartNativeAt:51000,captureEndNativeAt:55000});oldNavigation.frames=oldNavigation.frames.map(f=>({...f,scriptId:'new-document',restore:1,marker:'RESTORE_EXIT'}));oldNavigation.events=[{kind:'pagehide',trusted:true,persisted:false,scriptId:'old-document',nativeAt:50000,captureId:'previous-route'},{kind:'pageshow',trusted:true,persisted:false,scriptId:'new-document',nativeAt:50500,captureId:'previous-route'},{kind:'restore-listeners-returned',trusted:true,scriptId:'new-document',nativeAt:51100,captureId:'current-route'}];
 assert.deepEqual([api.validatePresentationTrace(oldVisibility,componentSpec(spec)).status,api.validateLifecycleCapture(oldNavigation,'pagehide',{rt:1000,scriptId:'new-document'}).ok],['NOT RUN',false],'earlier visibility/pagehide sequences cannot qualify a current native capture');
 for(const boundary of ['before','after','other-capture']){const t=diffuseTrace();for(const e of t.events){if(boundary==='before')e.nativeAt=99999;else if(boundary==='after')e.nativeAt=114001;else e.captureId='other';}refused(t,spec,/genuine hide/);}
 const cross=structuredClone(oldNavigation);cross.events[0]={...cross.events[0],captureId:cross.captureId,nativeAt:51200};cross.events[1]={...cross.events[1],captureId:cross.captureId,nativeAt:51400,scriptId:'blank-destination'};assert.equal(api.validateLifecycleCapture(cross,'pagehide',{rt:1000,scriptId:'new-document'}).ok,false,'the outbound destination pageshow is not the returned document');
 const scopedCheck=implementation=>assert.equal(implementation.validatePresentationTrace(oldVisibility,componentSpec(spec)).status,'NOT RUN');assert.throws(()=>scopedCheck(mutant('e.captureId===id&&Number.isFinite(e.nativeAt)&&e.nativeAt>=start&&e.nativeAt<=end','true')),assert.AssertionError);
 const absent=diffuseTrace();absent.components[0].diffuse.restoringOmission=false;refused(absent,spec,/committed restoring diffuse omission/);
 const stale=diffuseTrace();stale.components[5].diffuse.utcMs-=5000;refused(stale,spec,/current raw producer/);
 const raw=diffuseTrace();raw.components[5].displayed.planes.diffuse.points[0].values[0]=9;refused(raw,spec,/current raw producer/);
 const revived=diffuseTrace();revived.components.at(-1).diffuse.gain=.3;revived.components.at(-1).diffuse.returning=false;revived.components.at(-1).consumers.moon.diffuseGain=.3;
 const check=implementation=>assert.equal(implementation.validatePresentationTrace(revived,componentSpec(spec)).status,'FAIL');check(api);assert.throws(()=>check(mutant('if(i&&s.diffuse.gain<returning[i-1].diffuse.gain&&!spec.interrupted)','if(false&&i&&s.diffuse.gain<returning[i-1].diffuse.gain&&!spec.interrupted)')),assert.AssertionError);
 const cold=componentTrace();refused(cold,{cold:true},/fresh nested context/);cold.freshContext=true;captured(cold,{cold:true});refused(diffuseTrace(),{cold:true},/cold control|restoration/);
 const interrupted=diffuseTrace();refused(interrupted,{...spec,interrupted:true},/interruption/);interrupted.presentationMarkers.push({kind:'interrupt-at-committed-gain',gain:.4,rt:1400});captured(interrupted,{...spec,interrupted:true});
 const reduced=diffuseTrace();for(const s of reduced.components.slice(1)){s.diffuse.gain=1;s.diffuse.returning=false;s.consumers.moon.diffuseGain=1;}captured(reduced,{...spec,reduced:true});
});

test('presentation: partial lunar edge and active patch observations are required with actual reduced-motion withdrawal kept distinct',()=>{
 const spec={diffuse:true,visibility:true,nightConsumers:true};captured(diffuseTrace(),spec);
 const noEdge=diffuseTrace();for(const s of noEdge.components)s.consumers.moon.partialCoverage=null;refused(noEdge,spec,/partial lunar edge/);
 const noPatch=diffuseTrace();for(const s of noPatch.components)s.consumers.scintillation.active=false;refused(noPatch,spec,/active scintillation/);
 const unobserved=diffuseTrace();for(const s of unobserved.components)s.consumers.moon.inputObserved=false;refused(unobserved,spec,/partial lunar edge/);
 const wrongGain=diffuseTrace();wrongGain.components[8].consumers.moon.diffuseGain=.99;assert.equal(refused(wrongGain,spec,/Moon composition/).status,'FAIL');
 const reduced=diffuseTrace();for(const s of reduced.components){s.consumers.scintillation.active=false;s.consumers.scintillation.reason='reduced-motion';}captured(reduced,{...spec,reduced:true});refused(reduced,spec,/active scintillation/);
 const fabricated=diffuseTrace();for(const s of fabricated.components){s.consumers.scintillation.active=false;s.consumers.scintillation.reason='no-detectable-star';}refused(fabricated,{...spec,reduced:true},/actual reduced-motion/);
});

test('presentation: cadence, overhead and CPU capability disclose incomplete native observations instead of accepting encoded FPS',()=>{
 captured(componentTrace());const t=componentTrace();t.components[10].rt+=100;refused(t,{},/sampling cadence/);
 const pixels=componentTrace();pixels.frames[10].rt+=100;refused(pixels,{},/pixel\/header/);
 const overhead=componentTrace();overhead.components[1].acquisitionMs=-1;assert.equal(refused(overhead,{},/overhead/).status,'FAIL');
 const cpu=componentTrace();cpu.components[2].capabilities.cpu={supported:true};assert.equal(refused(cpu,{},/CPU capability/).status,'FAIL');
 const hidden=diffuseTrace();hidden.components.splice(1,1);hidden.frames.splice(1,1);hidden.events[0].rt=100;hidden.events[0].nativeAt=100100;hidden.events[1].rt=350;hidden.events[1].nativeAt=100350;captured(hidden,{visibility:true});refused(hidden,{},/cadence/);
 const native=componentTrace();native.nativeFrameClock=false;refused(native,{},/native frame clock/);
 const hit=componentTrace();hit.injectionHits['atmosphere-delay']=0;refused(hit,{atmosphere:true},/injection/);
 const good=api.validatePresentationTrace(componentTrace(),componentSpec({}));assert.equal(good.metrics.maxNativeComponentGapMs,200);assert.equal(good.metrics.maxNativeFrameGapMs,200);assert.equal(good.metrics.observerMaxMs,.2);assert.match(good.acceptance,/NOT RUN/);
});

test('presentation: immutable recipes account for all 27 added segments and missing/failing segments retain honest verdict dominance',async()=>{
 const exported=cp.spawnSync(process.execPath,[driverPath,'--plan'],{encoding:'utf8'});assert.equal(exported.status,0);const declared=JSON.parse(exported.stdout);assert.equal(declared.total,90);assert.equal(declared.addedPresentationSegments,27);assert.equal(declared.presentationSegmentCount,42);assert.equal(declared.browserExecution,false);assert.match(declared.estimate,/110–180/);assert(declared.cells.every(c=>c.status==='NOT RUN'&&(c.presentationSegments??[]).every(x=>x.status==='NOT RUN')));
 const plan=api.makePlan(),affected=plan.filter(c=>c.presentationSegments?.length);assert.equal(plan.length,90);assert.equal(affected.length,15);assert.equal(affected.reduce((n,c)=>n+c.presentationSegments.length-1,0),27);
 for(const c of affected){assert.deepEqual(c.presentationSegments,api.presentationSegments(c));assert(c.presentationSegments.every(x=>x.nativeClock&&Number.isFinite(x.fixtureUtcMs)));assert(c.timeoutSeconds>=420);}
 assert.deepEqual(api.PINS,{red:'5b84647686c28a3ce557fba2c2e6a801d0c0cb73',main:'7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3',pr182:'1ca9cc10358a4545bb4f4be401ff5ec913d98544',pr186:'2794a648b9543fbc316b6d6776f287d80f4b8f01'});
 const profileExpression=/const profile=read\('([^']+)'\);/.exec(api.browserPreload.toString());assert(profileExpression,'actual particle profile collector expression');
 const F=require('./weather-renewal-fixture.cjs'),scene=await F.scene({source:fs.readFileSync(process.env.R2F_CLOSURE_SOURCE||require('./weather-no-timetable-fixture.cjs').sourcePath,'utf8'),phaseMs:25000,code:63,precipitation:1.5});scene.L.frame();await F.flush();
 const profile=scene.h.run(profileExpression[1]);assert(profile.columns.length>0,'actual completed profile supplies columns');assert.equal(profile.origin.state,scene.h.run('_weatherParticleProfile.origin.state'));assert.equal(profile.origin.validAt,scene.h.run('_weatherParticleProfile.origin.record.currentValidAt'));
 const cell=affected[0],s={cell,results:{}};await api.recordPresentationSegment(s,cell.presentationSegments[0],async()=>componentTrace());assert.equal(s.results.presentationSegments[0].status,'CAPTURED');assert.throws(()=>api.requirePresentationSegments(s),e=>e.name==='NotRun');assert.equal(s.results.presentationSegments.length,3);assert(s.results.presentationSegments.every(x=>x.acceptance.startsWith('NOT RUN')));
 s.results.presentationSegments[0].status='FAIL';s.results.presentationSegments[0].reason='observed required contribution failure';assert.throws(()=>api.requirePresentationSegments(s),/observed required contribution failure/);
 const saved=temporary(),failedSession={cell,out:saved,results:{artifacts:[]}};
 try{const bad=componentTrace();bad.components[9].pair.sun.matchesCommittedGain=false;await assert.rejects(api.recordPresentationSegment(failedSession,cell.presentationSegments[0],async()=>bad),/Sun mask/);const receipt=JSON.parse(fs.readFileSync(path.join(saved,'segment-decode-6500-receipt.json'),'utf8'));assert.equal(receipt.status,'FAIL');assert.match(receipt.reason,/Sun mask/);assert.equal(failedSession.results.presentationSegments.length,3);assert.equal(failedSession.results.presentationSegments[1].status,'NOT RUN');assert.equal(failedSession.results.artifacts.length,1);}finally{fs.rmSync(saved,{recursive:true,force:true});}
 const missingCrop={cell,results:{}},nightSpec=componentSpec({id:'night-pending',pair:true,nightConsumers:true});await api.recordPresentationSegment(missingCrop,nightSpec,async()=>componentTrace());assert.equal(missingCrop.results.presentationSegments[0].status,'NOT RUN');assert.match(missingCrop.results.presentationSegments[0].reason,/crop interval/);
 const withCrop={cell,results:{}};await api.recordPresentationSegment(withCrop,nightSpec,async()=>{withCrop.results.componentCrops=[{moon:true,patch:true,beforeGains:{cloud:.4},afterGains:{cloud:.5}}];return componentTrace();});assert.equal(withCrop.results.presentationSegments[0].status,'CAPTURED');
 const ready={cell,results:{presentationSegments:cell.presentationSegments.map(spec=>({id:spec.id,status:'CAPTURED',acceptance:'NOT RUN'}))}};assert.equal(api.requirePresentationSegments(ready).status,'CAPTURED');assert(api.acceptanceRows({...cell,status:'CAPTURED'}).every(x=>x.physical==='NOT RUN'&&x.experiential==='NOT RUN'));
});

// Actual-D companions for the campaign collector. These are offline driver
// controls, not native frame/timing observations or another model campaign.
// The display transport deliberately stays pending: no worker reply is needed
// to observe the actual owner/renderer publication paths tested here.
async function campaignDModules(){
 const root=path.resolve(process.env.R2FA2_ROOT||path.join(__dirname,'..'));
 const at=name=>import(require('node:url').pathToFileURL(path.join(root,'real-sky',name)).href);
 const [owner,preview,stars,encoding,composition,engine]=await Promise.all([
  at('native-displayed-state.mjs'),at('native-preview.mjs'),at('native-star-preview.mjs'),
  at('native-encoding.mjs'),at('native-composition.mjs'),at('native-engine.mjs')]);
 return {root,...owner,...preview,...stars,...encoding,...composition,...engine};
}
const campaignDUtc=Date.parse('2026-09-07T20:30:00Z');
const campaignDClear={vis:20000,temp:24,src:'current'},campaignDWet={vis:3000,temp:22,src:'current'};
function campaignDState(at,weather=campaignDClear,extra={}){
 return {utcMs:campaignDUtc+at,lat:24.47,lon:39.61,heightM:0,generation:0,
  sceneIdentity:'campaign-actual-D',weather,units:'c',lp:0,reducedMotion:false,
  timeScale:1,paused:false,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},...extra};
}
function campaignDBright(m,at,weather=campaignDClear){
 const state=campaignDState(at,weather),background=m.renderNativeBackgroundPreview(state);
 if(!m.brightRenderer){
  const read=name=>fs.readFileSync(path.join(m.root,'vendor/real-sky/data',name),'utf8');
  m.brightRenderer=new m.NativeStarPreview({catalogueText:read('bright-stars.json'),
   manifestText:read('registered-starlight/runtime-manifest.json')});
 }
 const stars=m.brightRenderer.render(background.job,background.raster.physicalState);
 const gas=m.encodeNativeFrame(background.raster.skyBackgroundLinear,background.raster.effectiveExposure);
 const frame=m.joinNativeStarPreview(background,gas,stars),sample=m.nativeStarPreviewSample(frame);
 assert(sample&&sample.sources.length>2,'The actual bright renderer supplies identifiable source positions');
 return {state,job:background.job,frame,sample,stars};
}
function campaignDOwner(m,implementation=api){
 let clock=0;
 const w={performance:{now:()=>clock},Date:{now:()=>campaignDUtc+clock},
  document:{visibilityState:'visible',querySelector:()=>null},
  SalahCreateDisplayClient:()=>({setEndpoints(){},request(){return new Promise(()=>{});},invalidate(){},dispose(){}})};
 const probe=implementation.createPresentationProbe(w),owner=w.SalahSkyDisplay=new m.NativeDisplayedSky(w);
 return {owner,probe,setClock(at){clock=at;},
  offer(p,at=p.state.utcMs-campaignDUtc,state=p.state,lane='preview'){
   clock=at;return owner.offer(lane,p.frame,p.job,state,at,{stellarSample:p.sample??null});
  },
  commit(shown,p,at=p.state.utcMs-campaignDUtc,state=p.state,lane='preview'){
   clock=at;assert(shown,'The actual owner prepares an eligible presentation');
   assert(owner.commit(lane,shown,p.job,null,state,at),'The actual final publication succeeds');
  }};
}
function campaignDPoint(array,width,x,y,channels){
 const index=(y*width+x)*channels;return Array.from(array.subarray(index,index+channels));
}
function campaignDCheckEncoded(samples,rgba,width){
 assert(samples?.length===9,'The observer reads only the nine bounded locations');
 for(const p of samples)assert.deepEqual(p.values,campaignDPoint(rgba,width,p.x,p.y,4));
}
function campaignDCheckGas(samples,endpoint,width,m,linear=null){
 assert(samples?.length===9,'The observer reads only the nine bounded locations');
 for(const p of samples){
  const expected=linear??endpoint.gasLinear;
  const values=expected?campaignDPoint(expected,width,p.x,p.y,3):
   campaignDPoint(endpoint.gasRGBA,width,p.x,p.y,4).slice(0,3).map(code=>m.nativeInverseCode(code,endpoint.exposure));
  assert.deepEqual(p.values,values);
 }
}
function campaignDDisplayedWitness(value){
 const d=value.displayed;return {recordId:d.recordId,frameId:d.frameId,commitSerial:d.commitSerial,
  successfulCommitObserved:d.successfulCommitObserved,at:d.at,epoch:d.epoch,revision:d.revision,
  stellarIdentity:d.stellarIdentity,stellarUtcMs:d.stellarUtcMs,stellarKind:d.stellarKind,
  stellarQuality:d.stellarQuality,sources:d.sources,stellarAtmosphere:d.stellarAtmosphere,
  gasOriginUtcMs:d.gasOriginUtcMs,gasTargetUtcMs:d.gasTargetUtcMs,weight:d.weight,exposure:d.exposure,
  gasIntent:d.gasIntent,gasConvergenceTarget:d.gasConvergenceTarget,gasEncoded:d.gasEncoded,planes:d.planes};
}

test('presentation D actual bright: ordinary raw bytes and producer tuple are observed without lazy gas materialization',async()=>{
 const m=await campaignDModules(),p=campaignDBright(m,0),r=campaignDOwner(m);
 const before=Buffer.from(p.frame.rgba),getters={};let reads=0;
 for(const key of ['linear','backgroundLinear','skyBackgroundLinear']){
  const descriptor=Object.getOwnPropertyDescriptor(p.frame.raster,key);assert.equal(typeof descriptor.get,'function');
  const get=function(){reads++;return Reflect.apply(descriptor.get,this,[]);};getters[key]=get;
  Object.defineProperty(p.frame.raster,key,{...descriptor,get});
 }
 try{
  assert.equal(m.nativeStarPreviewSample(p.frame),p.sample);
  const shown=r.offer(p);assert.equal(shown,p.frame,'Ordinary display keeps the actual raw producer object');
  r.commit(shown,p);assert.equal(r.owner.record.stellar.sources,p.sample.sources);
  assert.equal(reads,0,'Actual ordinary admission needs no lazy full gas plane');
  const beforeObservation=r.owner.record,readback=r.probe.sample();
  assert.equal(readback.readbackError,undefined);assert.deepEqual(readback.instrument.errors,[]);
  assert.equal(readback.displayed.successfulCommitObserved,true);
  assert.equal(readback.displayed.stellarIdentity,p.sample.identity);
  assert.equal(readback.displayed.stellarUtcMs,p.sample.utcMs);
  assert.equal(readback.displayed.stellarQuality,p.sample.quality);
  assert.equal(readback.displayed.stellarKind,'bright-preview');
  assert(readback.displayed.sources.length>0,'Actual accessor positions reach bounded selection');
  for(const s of readback.displayed.sources){
   const actual=p.sample.sources.find(x=>x.id===s.id);assert(actual);assert.equal(s.x,actual.x);assert.equal(s.y,actual.y);
   for(const point of s.stellar)assert.deepEqual(point.values,campaignDPoint(p.sample.linear,325,point.x,point.y,3));
  }
  campaignDCheckEncoded(readback.displayed.planes.encoded.points,p.frame.rgba,325);
  campaignDCheckGas(readback.displayed.planes.gas.points,r.owner.record.endpoint,325,m);
  r.probe.sample();assert.equal(reads,0,'Repeated readback never invokes a real lazy gas getter');
  for(const [key,get] of Object.entries(getters))assert.equal(Object.getOwnPropertyDescriptor(p.frame.raster,key).get,get);
  assert.equal(r.owner.record,beforeObservation);assert(Buffer.from(p.frame.rgba).equals(before));
 }finally{r.owner.dispose();}
});

test('presentation D actual publication: later target and same-object metadata cannot replace the committed witness',async()=>{
 const m=await campaignDModules(),first=campaignDBright(m,0),wet=campaignDBright(m,1000,campaignDWet),
  next=campaignDBright(m,2000),r=campaignDOwner(m);
 try{
  r.commit(r.offer(first),first);r.commit(r.offer(wet),wet);
  const exiting=campaignDState(1100,campaignDWet,{advancing:true}),terminal=r.offer(wet,1100,exiting);
  assert.equal(terminal,wet.frame,'Terminal selection preserves the already produced raw bright object');
  assert.equal(terminal.nativeDisplay,undefined,'This actual raw terminal discloses intent through the owned metadata, not a raster tag');
  r.commit(terminal,wet,1100,exiting);
  const committed=r.owner.gasProgress.committed,record=r.owner.record,meta=r.owner.metadata.get(terminal),before=r.probe.sample();
  assert.equal(committed.kind,'terminal');assert.equal(before.displayed.gasIntent.kind,'terminal');
  assert.equal(before.displayed.gasIntent.sequence,committed.sequence);
  assert.equal(before.displayed.gasIntent.toUtcMs,committed.to.utcMs);
  assert.equal(before.displayed.gasConvergenceTarget.binding,'successful-commit');
  r.offer(next);assert.equal(r.owner.record,record,'A new target remains uncommitted');
  assert.notEqual(r.owner.target.endpoint,committed.to);
  const afterTarget=r.probe.sample();assert.deepEqual(campaignDDisplayedWitness(afterTarget),campaignDDisplayedWitness(before));
  const same=r.offer(wet,2100,campaignDState(2100,campaignDWet));assert.equal(same,terminal);
  assert.equal(r.owner.record,record);assert.notEqual(r.owner.metadata.get(terminal),meta);
  assert.notEqual(r.owner.metadata.get(terminal).revision,meta.revision,'The actual same-object offer replaces metadata before publication');
  assert.equal(r.owner.gasProgress,null,'The currently offered steady target has no committed terminal intent');
  const afterSameObject=r.probe.sample();
  assert.deepEqual(campaignDDisplayedWitness(afterSameObject),campaignDDisplayedWitness(before));
  assert.equal(afterSameObject.instrument.successfulCommits,before.instrument.successfulCommits);
  assert(afterSameObject.pending.revision>before.displayed.revision,'Pending revision is disclosed separately');
  assert.deepEqual(afterSameObject.instrument.errors,[]);
 }finally{r.owner.dispose();}
});

test('presentation D actual gas: raw terminal and interpolator endpoint have distinct exact numerical witnesses',async()=>{
 const m=await campaignDModules(),root=m.root,read=name=>fs.readFileSync(path.join(root,'vendor/real-sky',name),'utf8');
 const pack={catalogueText:read('data/bright-stars.json'),manifestText:read('data/registered-starlight/runtime-manifest.json'),
  assetTexts:{128:read('data/registered-starlight/V-nside128.json')}};
 const engine=new m.NativeSkyEngine(pack),{nativeJob}=await import(require('node:url').pathToFileURL(path.join(root,'real-sky/native-contract.mjs')).href);
 const render=async(at,weather)=>{
  const state=campaignDState(at,weather),job=nativeJob(state,true),actual=await engine.render(job);
  assert.equal(actual.status,'ready');
  // These are the authored encoder's existing raw/atmospheric views of the
  // actual renderer output. No numerical source, time or stellar field changes.
  const frame={...actual,job,utcMs:job.observer.utcMs,
   rgba:m.encodeNativeFrame(actual.raster.linear,actual.raster.effectiveExposure),
   atmosphereRGBA:m.encodeNativeFrame(actual.raster.skyBackgroundLinear,actual.raster.effectiveExposure)};
  return {state,job,frame};
 };
 let r;
 try{
  const first=await render(0,campaignDClear),wet=await render(1000,campaignDWet);
  r=campaignDOwner(m);r.commit(r.offer(first,0,first.state,'refined'),first,0,first.state,'refined');
  r.commit(r.offer(wet,1000,wet.state,'refined'),wet,1000,wet.state,'refined');
  const exitState=campaignDState(1100,campaignDWet,{advancing:true}),terminal=r.offer(wet,1100,exitState,'refined');
  assert.equal(terminal,wet.frame);r.commit(terminal,wet,1100,exitState,'refined');
  const raw=r.probe.sample(),rawIntent=r.owner.gasProgress.committed;
  assert.equal(raw.displayed.gasConvergenceTarget.kind,'raw-terminal-numerical');
  assert.equal(raw.displayed.gasConvergenceTarget.binding,'successful-commit');
  assert.equal(raw.displayed.gasIntent.kind,'terminal');assert.equal(raw.displayed.weight,1);
  campaignDCheckGas(raw.displayed.gasConvergenceTarget.linearPoints,rawIntent.to,325,m,wet.frame.raster.skyBackgroundLinear);
  campaignDCheckGas(raw.displayed.planes.gas.points,r.owner.record.endpoint,325,m,wet.frame.raster.skyBackgroundLinear);
  campaignDCheckEncoded(raw.displayed.gasEncoded.points,wet.frame.atmosphereRGBA,325);
  assert.deepEqual(raw.displayed.gasEncoded.points,raw.displayed.gasConvergenceTarget.encodedPoints);
  r.owner.dispose();r=null;
  r=campaignDOwner(m);r.commit(r.offer(first,0,first.state,'refined'),first,0,first.state,'refined');
  r.commit(r.offer(wet,1000,wet.state,'refined'),wet,1000,wet.state,'refined');
  for(const at of [2500,4000]){const state=campaignDState(at,campaignDWet);r.commit(r.offer(wet,at,state,'refined'),wet,at,state,'refined');}
  const interpolated=r.probe.sample(),intent=r.owner.gasProgress.committed;
  assert.equal(intent.kind,'ease');assert.equal(intent.weight,1);assert.equal(interpolated.displayed.weight,1);
  assert.equal(interpolated.displayed.gasConvergenceTarget.kind,'interpolator-endpoint');
  assert.equal(interpolated.displayed.gasConvergenceTarget.binding,'successful-commit');
  campaignDCheckGas(interpolated.displayed.gasConvergenceTarget.linearPoints,intent.to,325,m);
  campaignDCheckGas(interpolated.displayed.planes.gas.points,intent.to,325,m);
  assert.deepEqual(interpolated.displayed.planes.gas.points,interpolated.displayed.gasConvergenceTarget.linearPoints);
  assert.deepEqual(interpolated.displayed.gasEncoded.points,interpolated.displayed.gasConvergenceTarget.encodedPoints);
  assert.notDeepEqual(raw.displayed.gasConvergenceTarget.linearPoints,interpolated.displayed.gasConvergenceTarget.linearPoints,
   'Actual raw numerical gas and the encoded endpoint inverse are different values, even when their encoded view agrees');
  assert.deepEqual(raw.displayed.gasConvergenceTarget.encodedPoints,interpolated.displayed.gasConvergenceTarget.encodedPoints);
  assert.deepEqual(raw.instrument.errors,[]);assert.deepEqual(interpolated.instrument.errors,[]);
 }finally{r?.owner.dispose();engine.dispose();}
});

test('named solar decode accepts the exact generated owner across WebKit and V8 stack forms', () => {
 const root=path.join(__dirname,'..'),origin='http://127.0.0.1:8765';
 const sites=api.solarDecodeSites(root);
 assert.deepEqual(sites.map(site=>site.pathname),['/index.html','/real-sky/native-sky.js']);
 for(const {pathname,line} of sites){
  const src=fs.readFileSync(path.join(root,pathname.slice(1)),'utf8').split(/\r?\n/);
  assert.match(src[line-1],/^\s+image\.decode\(\)\.then\(/);
  const url=origin+pathname;
  const webkit='decode@'+origin+'/test.html:10:3\npublish@'+url+':'+line+':16\ncompose@'+url+':10:8';
  const v8='Error\n    at HTMLImageElement.decode ('+origin+'/test.html:10:3)\n    at NativeSolarMaskPublication.publish ('+url+':'+line+':10)\n    at compose ('+url+':10:8)';
  for(const stack of [webkit,v8])assert.equal(api.isSolarDecodeCall(stack,origin,sites),true,pathname);
  for(const near of [
   webkit.replace('publish@','unrelated@'),webkit.replace(':'+line+':16',':'+(line+1)+':16'),
   webkit.replace('publish@'+url,'publish@http://127.0.0.1:8766'+pathname),
   webkit.replace('publish@'+url,'publish@'+url+'.old'),
   webkit.replace('\npublish@','\nmoon@'+url+':100:8\npublish@'),
   webkit.replace('publish@','misleadingNativeSolarMaskPublication@'),
  ])assert.equal(api.isSolarDecodeCall(near,origin,sites),false,near);
 }
 for(const bad of [undefined,'','NativeSolarMaskPublication', 'publish@not-a-url:4:6']){
  assert.equal(api.isSolarDecodeCall(bad,origin,sites),false);
 }
 assert.equal(api.isSolarDecodeCall('decode@file:1:1\npublish@'+origin+sites[0].pathname+':'+sites[0].line+':16',origin,[]),false);
});
