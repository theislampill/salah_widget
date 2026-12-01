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

test('real process interruption leaves a recoverable dead writer and immutable NOT RUN attempt',async()=>{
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

test('managed timeout waits for actual process close and late logs before sealing or starting the next cell',{skip:process.platform==='win32'?'POSIX graceful-signal control; Windows campaign uses taskkill tree termination':false},async()=>{
  const out=temporary(),cells=api.makePlan().filter(c=>c.kind==='diagnostic');let firstAttempt,pid,nextStarted=false;
  const script=`const fs=require('node:fs'),path=require('node:path'),api=require(process.argv[1]);const cell=api.makePlan()[0],attempt=process.argv[2];api.publishHandlerOutcome(cell,attempt,{status:'FAIL',reason:'durable producer handler failure'});console.log('handler finished');process.on('SIGTERM',()=>setTimeout(()=>{console.error('late shutdown log');process.exit(7);},80));setInterval(()=>{},1000);`;
  try{
    const report=await run(cells,{out,identity:'managed',diagnose:true,operationTimeoutMs:350,execute:(c,attempt,signal)=>{
      if(c.engine==='chromium'){firstAttempt=attempt;const managed=api.startManagedProducer(c,attempt,{args:['-e',script,driverPath,attempt],identity:'managed',signal,stopSignal:'SIGTERM'});pid=managed.pid;return managed;}
      nextStarted=true;assert.throws(()=>process.kill(pid,0),error=>error.code==='ESRCH');assert.ok(fs.existsSync(path.join(firstAttempt,'terminal','receipt.json')));assert.match(fs.readFileSync(path.join(firstAttempt,'producer.stderr.log'),'utf8'),/late shutdown log/);return Promise.resolve({status:'PASS'});
    }});
    assert.equal(nextStarted,true);assert.equal(report.cells[0].status,'FAIL');assert.match(report.cells[0].reason,/durable producer handler failure/);assert.equal(report.cells[0].timedOut,true);assert.equal(report.cells[0].producerExit,7);assert.equal(report.cells[0].signal,null);
    await api.verifyArtifacts(out,report.cells[0]);assert.equal(readJSONLocal(path.join(firstAttempt,'producer-exit.json')).exitCode,7);
    assert.deepEqual(diagnostics(report).map(c=>c.status),['FAIL','PASS','PASS']);
  }finally{if(pid)try{process.kill(pid,'SIGKILL');}catch{}fs.rmSync(out,{recursive:true,force:true});}
});
const readJSONLocal=file=>JSON.parse(fs.readFileSync(file,'utf8'));

test('unobserved managed shutdown stops the queue and blocks resume while the recorded producer is live',async()=>{
  const out=temporary(),cells=api.makePlan().filter(c=>c.kind==='diagnostic');let child,attempt,closed,executions=0;
  try{
    await assert.rejects(run(cells,{out,identity:'unverified-stop',diagnose:true,operationTimeoutMs:20,shutdownTimeoutMs:20,execute:(c,directory)=>{
      executions++;attempt=directory;child=cp.spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'});closed=new Promise(resolve=>child.once('close',resolve));
      const pending=readJSONLocal(path.join(attempt,'pending.json'));fs.writeFileSync(path.join(attempt,'producer-start.json'),JSON.stringify({pid:child.pid,attemptId:pending.attemptId,campaignIdentity:'unverified-stop'}));
      return {kind:'managed-process',completion:closed.then(()=>({status:'NOT RUN',reason:'stopped'})),stop:()=>{}};
    }}),/shutdown was not observed/);
    assert.equal(executions,1);assert.equal(fs.existsSync(path.join(attempt,'terminal')),false);assert.equal(readJSONLocal(path.join(out,'campaign.json')).cells[0].status,'NOT RUN');
    await assert.rejects(run([cells[0]],{out,identity:'unverified-stop',resume:true,execute:async()=>({status:'PASS'})}),/live or unverified producer/);
    child.kill('SIGKILL');await closed;
    const resumed=await run([cells[0]],{out,identity:'unverified-stop',resume:true,execute:async()=>({status:'PASS'})});assert.equal(resumed.cells[0].status,'PASS');assert.equal(resumed.cells[0].attempts,2);
  }finally{child?.kill('SIGKILL');if(closed)await closed;fs.rmSync(out,{recursive:true,force:true});}
});

test('lifecycle acquisition requires three actual post-return seconds from the returned document and native marker',async()=>{
  const trace=nativeTrace({start:api.BOUNDARY,end:api.BOUNDARY+3300});
  trace.frames=trace.frames.map(f=>({...f,scriptId:'new-document',restore:1,marker:'RESTORE_EXIT'}));
  trace.events=[{kind:'pagehide',trusted:true,persisted:false,scriptId:'old-document'},{kind:'pageshow',trusted:true,persisted:false,scriptId:'new-document'},{kind:'restore-listeners-returned',trusted:true,scriptId:'new-document'}];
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
test('actual unplanned signal and missing payload cannot be accepted as successful producer completion',async()=>{
  for(const mode of ['signal','missing']){
    const out=temporary(),identity='abnormal-'+mode,cell=api.makePlan()[0];
    const producer=`const fs=require('node:fs'),path=require('node:path'),api=require(process.argv[1]),attempt=process.argv[2];api.publishHandlerOutcome(api.makePlan()[0],attempt,{status:'PASS'});if(process.argv[3]==='signal'){fs.writeFileSync(path.join(attempt,'result.json'),JSON.stringify({status:'PASS'}));process.kill(process.pid,'SIGKILL');}else process.exit(0);`;
    try{
      const report=await run([cell],{out,identity,execute:(c,attempt,signal)=>api.startManagedProducer(c,attempt,{args:['-e',producer,driverPath,attempt,mode],identity,signal})});
      assert.equal(report.cells[0].status,'FAIL');assert.match(report.cells[0].reason,mode==='signal'?/unplanned signal/:/without a complete cell receipt/);
    }finally{fs.rmSync(out,{recursive:true,force:true});}
  }
});
