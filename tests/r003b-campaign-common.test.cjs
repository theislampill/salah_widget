'use strict';
// Synthetic orchestration controls only: these tests launch no browser and make no native acceptance claim.
// Each test exercises a production boundary that can otherwise hide a required failure.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const vm = require('node:vm');
const { execFileSync, spawn, spawnSync } = require('node:child_process');
const { createRepository, makeTar, createFakePlaywright } = require('./r003b-campaign-fixture.cjs');
let api = {};
try { api = require('../tools/qa/r003b_campaign_common.cjs'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
function required(name) { assert.equal(typeof api[name], 'function', name + ' must implement the campaign boundary'); return api[name]; }
const scratch = async t => { const d = await fsp.mkdtemp(path.join(os.tmpdir(), 'r003b-common-test-')); t.after(() => fsp.rm(d,{recursive:true,force:true})); return d; };
function stopTest(id, title, run) {
  test(title, async t => {
    const {SALAH_EVIDENCE_DIR, SALAH_EVIDENCE_TOKEN, R003B_STOP_SPECIMEN} = process.env;
    if (R003B_STOP_SPECIMEN) {
      assert.equal(R003B_STOP_SPECIMEN, process.argv[2], 'specimen scope does not match the selected case');
      assert.equal(R003B_STOP_SPECIMEN, id);
      assert.ok(SALAH_EVIDENCE_DIR && SALAH_EVIDENCE_TOKEN, 'specimen lacks its independent runtime channel');
      return run(t);
    }
    if (!SALAH_EVIDENCE_DIR && !SALAH_EVIDENCE_TOKEN) return run(t);
    assert.ok(SALAH_EVIDENCE_DIR && SALAH_EVIDENCE_TOKEN, 'qualification channel is incomplete');
    const bridge = path.resolve(__dirname, '../tools/cp9/r003b_stop_fixture.py');
    const request = {id, node:process.execPath, ownerSha256:api.sha256(fs.readFileSync(__filename))};
    const child = spawnSync(process.env.SALAH_PYTHON || process.env.PYTHON || 'python', [bridge], {
      encoding:'utf8', input:JSON.stringify(request), timeout:45000, maxBuffer:2*1024*1024,
    });
    assert.ifError(child.error);
    assert.equal(child.signal, null);
    assert.equal(child.status, 0, child.stdout + child.stderr);
    const result = JSON.parse(child.stdout);
    assert.equal(result.id, id);
    assert.equal(result.observed, true);
    assert.equal(api.sha256(fs.readFileSync(result.receipt.path)), result.receipt.sha256);
    t.diagnostic(JSON.stringify({control:id, receipt:result.receipt, rawIssues:result.rawIssues}));
  });
}
function recordWorkerStops(out, report) {
  const receipt = process.env.R003B_STOP_WORKERS;
  if (!receipt || !report) return report;
  for (const attempt of report.attempts) {
    if (['TIMEOUT', 'CAMPAIGN_TIMEOUT', 'INTERRUPTED'].includes(attempt.status) && attempt.process) {
      const manifest = path.join(out, attempt.artifactDirectory, 'worker-input.json');
      fs.appendFileSync(receipt, JSON.stringify({manifest, status:attempt.status, process:attempt.process}) + '\n');
    }
  }
  return report;
}
const fixtureInterrupt = `if (process.platform === 'win32' && process.channel) {
  process.once('message', message => {
    if (message === 'r003b-fixture-interrupt') process.emit('SIGINT', 'SIGINT');
  });
  process.channel.unref();
}`;
const controllerStdio = ['ignore', 'pipe', 'pipe'];
const interruptibleStdio = process.platform === 'win32' ? [...controllerStdio, 'ipc'] : controllerStdio;
function interruptController(child) {
  // A Windows child.kill('SIGINT') terminates the parent without entering its handler.
  return process.platform === 'win32' ? child.send('r003b-fixture-interrupt') : child.kill('SIGINT');
}
function fixtureCheckpoint(out) {
  // These controls all wait for the first Chromium attempt. Reading the live
  // report instead can block the supervisor's atomic replacement on Windows.
  return path.join(out,'attempts','00001-chromium-control','checkpoint-ready.json');
}
const row = (id, verdict, reason='synthetic control observation') => ({id,verdict,reason});
const cells = [
  {id:'chromium-control',engine:'chromium',dpr:1,rowIds:['R-1'],diagnostic:true,timeoutMs:500},
  {id:'firefox-control',engine:'firefox',dpr:1,rowIds:['R-1'],diagnostic:true,timeoutMs:500},
  {id:'webkit-control',engine:'webkit',dpr:1,rowIds:['R-1'],diagnostic:true,timeoutMs:500}
];

test('combined retains an observed optic failure before screenshot, later control or cleanup failure',async()=>{
  const Module=require('node:module'),root=path.resolve(__dirname,'../tools/qa'),q=require('../tools/qa/r003b_s2_registration.cjs');
  const observation=(role,mutant=false)=>{const value={body:{x:20,y:120},optics:Object.fromEntries(q.OPTICS.map(k=>[k,{x:20,y:120,opacity:1,effectiveOpacity:1,display:'block',visibility:'visible',displayed:true}])),hidden:['.atmo>.sun','.sunhaze','.anticrep'].map(selector=>({selector,display:'none'}))};if(role==='candidate')value.optics.sunhalo.x+=2;if(mutant)for(const o of Object.values(value.optics)){o.x=161.5;o.y=264;}return value;};
  for(const failure of ['screenshot','mutant','cleanup']){
    const recorded=[],scene={id:'forced-halo-1230',optic:'halo',hash:'#test',weather:{},weatherId:'synthetic'};
    const stubs={'./r003b_s1_capture.cjs':{initObservation(){},waitForStage:async()=>{}},'./r003b_s1_compare.cjs':{},'./r003b_s2_registration.cjs':{...q,collectGateC:async(subject,options={})=>{if(failure==='mutant'&&options.mutant)throw Error('seeded mutant failure');return observation(subject.role,!!options.mutant);}}};
    const file=path.join(root,'r003b_combined_campaign.cjs'),m=new Module(file,module);m.filename=file;m.paths=Module._nodeModulePaths(root);const original=m.require.bind(m);m.require=name=>stubs[name]||original(name);m._compile(fs.readFileSync(file,'utf8'),file);
    await assert.rejects(m.exports.runCell({cell:{id:'combined-gate-c',engine:'chromium',instant:0,rowIds:['S2-08'],scene},outputDir:root,recordRows:rows=>recorded.push(...rows.filter(r=>r.verdict==='FAIL')),writeJSON:async()=>{},openSubject:async role=>({role,frame:{evaluate:async()=>{}},page:{screenshot:async()=>{if(failure==='screenshot'&&role==='candidate')throw Error('seeded screenshot failure');}},close:async()=>{if(failure==='cleanup'&&role==='candidate')throw Error('seeded cleanup failure');}})}),/seeded/);
    assert.ok(recorded.some(r=>r.id==='S2-08'&&r.verdict==='FAIL'),failure+' must not erase the measured2px violation');
  }
});

test('operator syntax preserves equal-form values and rejects unknown, duplicate or contradictory selection', () => {
  const parse = required('parseOptions');
  assert.deepEqual(parse(['--list']), {list:true});
  const o = parse(['--candidate=main^{commit}','--baseline','refs/heads/main','--out=C:\\captured evidence','--cell=firefox-control','--headed']);
  assert.equal(o.candidate,'main^{commit}'); assert.equal(o.baseline,'refs/heads/main'); assert.equal(o.out,'C:\\captured evidence'); assert.equal(o.cell,'firefox-control'); assert.equal(o.headed,true);
  assert.throws(()=>parse(['--cell']),/requires a value/);
  assert.throws(()=>parse(['--cell=a','--cell=b']),/duplicate/);
  assert.throws(()=>parse(['--unknown']),/unknown/);
  assert.throws(()=>parse(['--diagnose','--cell=a']),/cannot combine/);
  assert.throws(()=>parse(['--timeout-ms=NaN']),/positive/);
});

test('every engine and every declared row remains in the validated cell population', () => {
  const validate = required('validateCampaign');
  const c = {id:'synthetic',version:'1',requiredRows:['R-1']};
  assert.equal(validate(c,cells).cells.length,3);
  assert.throws(()=>validate(c,cells.slice(0,2)),/webkit/);
  assert.throws(()=>validate({...c,requiredRows:['R-1','R-2']},cells),/R-2/);
  assert.throws(()=>validate(c,[...cells,{...cells[0]}]),/duplicate/);
  assert.throws(()=>validate(c,cells.map(x=>({...x,diagnostic:false}))),/diagnostic/);
});

test('required cells cannot disappear behind another cell PASS or an empty collector result', () => {
  const normalize = required('normalizeResult'), aggregate = required('aggregateReport');
  const n = normalize(cells[0],{rows:[],measurements:{synthetic:true}});
  assert.equal(n.rows[0].verdict,'NOT RUN');
  const report = aggregate({cells,requiredRows:['R-1'],attempts:[{cellId:cells[0].id,rows:[row('R-1','PASS')]}]});
  assert.equal(report.rows[0].verdict,'NOT RUN'); assert.equal(report.cells.length,3);
  assert.equal(report.cells[1].verdict,'NOT RUN');
  const failed = aggregate({cells,requiredRows:['R-1'],attempts:[{cellId:cells[0].id,rows:[row('R-1','FAIL')]},{cellId:cells[0].id,rows:[row('R-1','PASS')]}]});
  assert.equal(failed.rows[0].verdict,'FAIL'); assert.equal(failed.cells[0].verdict,'FAIL');
  assert.equal(failed.cells[0].attemptCount,2);
  assert.throws(()=>normalize(cells[0],{rows:[row('R-9','PASS')]}),/unexpected row/);
  assert.throws(()=>normalize(cells[0],{rows:[row('R-1','PASS'),row('R-1','PASS')]}),/duplicate/);
});

test('immutable subject identity resolves valid git revision syntax and refuses mismatched trees', async t => {
  const d=await scratch(t), repo=createRepository(d); const resolve=required('resolveSubject');
  const id=await resolve(repo.root,repo.base+'^{commit}');
  assert.equal(id.commit,repo.base); assert.equal(id.tree,repo.baseTree);
  assert.throws(()=>execFileSync('git',['-C',repo.root,'rev-parse','no-such-revision'],{stdio:'pipe'}));
  await assert.rejects(resolve(repo.root,repo.base,{expectedTree:repo.candidateTree}),/tree identity/);
  await assert.rejects(resolve(repo.root,'--help'),/revision/);
});

test('archive uses exact committed runtime bytes, excludes docs, and cleanup never owns its parent', async t => {
  const d=await scratch(t), repo=createRepository(d), resolve=required('resolveSubject'), archive=required('archiveSubject');
  fs.writeFileSync(path.join(repo.root,'index.html'),'DIRTY WORKTREE');
  const subject=await archive(repo.root,await resolve(repo.root,repo.base),{parent:d});
  assert.equal(fs.readFileSync(path.join(subject.root,'index.html'),'utf8'),'<html>baseline runtime</html>');
  assert.equal(fs.existsSync(path.join(subject.root,'docs','history.bin')),false);
  assert.ok(subject.identity.selectedPaths.includes('index.html'));
  assert.match(subject.identity.runtimeDigest,/^[a-f0-9]{64}$/);
  const marker=path.join(d,'keep.txt');fs.writeFileSync(marker,'owner file');
  await subject.close();assert.equal(fs.existsSync(subject.root),false);assert.equal(fs.readFileSync(marker,'utf8'),'owner file');
});

test('archive extraction rejects traversal, symlinks and files outside the committed selection', async t => {
  const d=await scratch(t), extract=required('safeExtractTar');
  for(const [name,type,allowed] of [['../escape','0',['../escape']],['symlink','2',['symlink']],['extra.txt','0',['index.html']]]){
    const file=path.join(d,'bad.tar');fs.writeFileSync(file,makeTar([{name,type,data:'bad'}]));
    await assert.rejects(extract(file,path.join(d,'unpack'+Math.random()),allowed),/unsafe|unsupported|selected/);
  }
  assert.equal(fs.existsSync(path.join(d,'escape')),false);
});

test('loopback streams large entries and refuses traversal or symlink readback', async t => {
  const d=await scratch(t), serve=required('createLoopbackServer');
  fs.writeFileSync(path.join(d,'index.html'),Buffer.alloc(2*1024*1024,120));
  const server=await serve(d);t.after(()=>server.close());
  const response=await fetch(server.origin+'/index.html'); assert.equal(response.status,200);assert.equal((await response.arrayBuffer()).byteLength,2*1024*1024);
  const status=await new Promise((resolve,reject)=>http.get(server.origin+'/%2e%2e%2foutside',(res)=>{res.resume();resolve(res.statusCode);}).on('error',reject));
  assert.equal(status,403);
});

test('network policy admits only the exact fixture origin and never remote or lookalike origins', () => {
  const classify=required('classifyRequest'), origin='http://127.0.0.1:31001';
  for(const u of ['https://example.invalid/x',origin+'.attacker.invalid/x','http://127.0.0.1:31002/x','file:///index.html','ws://127.0.0.1:31001']) assert.equal(classify(u,origin).action,'abort',u);
  assert.equal(classify(origin+'/index.html',origin).action,'continue');
  assert.equal(classify('data:image/png;base64,eA==',origin).action,'continue');
});

test('fixture clock changes only Date and in-page provider replies use canonical prayer fields', async () => {
  const init=required('installFixture'); const originalPerformance={now:()=>42}; const originalRaf=()=>7;
  const ordinary=JSON.parse(fs.readFileSync(path.join(__dirname,'r0002-ordinary.json'),'utf8'));
  const requests=[];const sandbox={Date,Response,URL,Promise,JSON,Object,Reflect,Math,Number,String,Array,Intl,performance:originalPerformance,requestAnimationFrame:originalRaf,navigator:{geolocation:{}},fetch:async input=>{requests.push(String(input));throw new Error('network forbidden in synthetic fixture');}};
  sandbox.window=sandbox;sandbox.globalThis=sandbox;
  vm.runInNewContext('('+init.toString()+')('+JSON.stringify({ordinary,instant:'2026-09-07T19:15:00Z',timezone:'America/New_York',weather:{code:2,cloud:40,cloudHigh:40},clockMode:'fixed'})+')',sandbox);
  assert.equal(sandbox.Date.now(),1788808500000); // Independently calculated 2026-09-07 19:15 UTC.
  assert.equal(sandbox.performance,originalPerformance); assert.equal(sandbox.requestAnimationFrame,originalRaf);
  sandbox.__r003bFixtureClock.advance(1800000);assert.equal(sandbox.Date.now(),Date.parse('2026-09-07T19:45:00Z'));
  const prayer=await (await sandbox.fetch('https://api.aladhan.com/v1/timings/07-09-2026')).json();assert.equal(prayer.data.timings.Fajr,'05:00');assert.equal(prayer.data.meta.timezone,'America/New_York');
  const weather=await (await sandbox.fetch('https://api.open-meteo.com/v1/forecast')).json();assert.equal(weather.current.cloud_cover_high,40);assert.equal(weather.hourly.time.length,72);assert.equal(requests.length,0);
});

test('browser boundary installs routes and fixtures before navigation, blocks remote attempts and records zero allowed', async t => {
  const d=await scratch(t), create=required('createIsolatedSubject');
  fs.writeFileSync(path.join(d,'index.html'),'<html>synthetic route boundary</html>');
  const PW=createFakePlaywright();
  const subject=await create({PW,subject:{root:d,identity:{commit:'a'.repeat(40),tree:'b'.repeat(40)}},cell:cells[0],options:{headless:true},overrides:{host:false},ordinary:{timings:{Fajr:'05:00'},date:{gregorian:{}},meta:{timezone:'UTC'}}});
  await subject.page.requestSynthetic('https://provider.invalid/private');
  assert.equal(subject.network.externalAllowed,0);assert.equal(subject.network.blocked.length,1);assert.equal(subject.network.requests.find(x=>x.url.includes('provider.invalid')).action,'abort');
  await subject.close();assert.equal(PW.state.ordered.join(','),'launch,context,route,websocket,init,page,navigate,context-close,browser-close');
});

async function exerciseDriver(t, behavior='pass') {
  const d=await scratch(t), repo=createRepository(d);
  const driver=path.join(repo.root,'driver.cjs'), common=path.resolve(__dirname,'../tools/qa/r003b_campaign_common.cjs');
  fs.writeFileSync(driver,`'use strict';\n${fixtureInterrupt}\nconst {runCampaign}=require(${JSON.stringify(common)});\nconst fs=require('node:fs'),path=require('node:path');\nconst cells=${JSON.stringify(cells.map(c=>({...c,timeoutMs:1500})))};\nconst campaign={id:'synthetic-controller-test',version:'1',requiredRows:['R-1'],driver:__filename,registrationFiles:['driver.cjs'],evidenceKind:'synthetic-unit-control'};\nrunCampaign({campaign,cells,argv:process.argv.slice(2),runCell:async({cell,options,writeJSON,outputDir})=>{\n const behavior=${JSON.stringify(behavior)};\n if((behavior==='timeout'||behavior==='interruptible-timeout')&&cell.engine==='chromium'){\n  if(behavior==='interruptible-timeout')await writeJSON('checkpoint-ready.json',{workerPid:process.pid});\n  setInterval(()=>{},1000);await new Promise(()=>{});\n }\n if(behavior==='crash'&&cell.engine==='chromium')process.exit(19);\n if(behavior==='fail'&&cell.engine==='chromium')return {rows:[{id:'R-1',verdict:'FAIL',reason:'seeded native-collector surrogate'}]};\n if(behavior==='missing-evidence')return {rows:[{id:'R-1',verdict:'PASS',reason:'bad collector references missing capture',evidence:['missing.png']}]};\n if(behavior==='resume-once'&&cell.engine==='chromium'&&!fs.existsSync(path.join(options.out,'permit.txt'))){setInterval(()=>{},1000);await new Promise(()=>{});}\n await writeJSON('synthetic.json',{synthetic:true});fs.writeFileSync(path.join(outputDir,'unlisted.raw'),'synthetic raw evidence');\n return {rows:[{id:'R-1',verdict:'PASS',reason:'synthetic orchestration observation; never native acceptance',evidence:['synthetic.json']}],measurements:{synthetic:true}};\n}}).then(result=>{process.exitCode=result.exitCode}).catch(e=>{console.error(e.message);process.exitCode=2});\n`);
  const out=path.join(d,'results');
  const args=[driver,'--repo',repo.root,'--baseline',repo.base,'--candidate',repo.candidate,'--out',out];
  const run=(extra, onOutput)=>new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,[...args,...extra],{stdio:controllerStdio});
    let stdout='',stderr='';
    child.stdout.on('data',b=>{stdout+=b;onOutput?.(stdout);});
    child.stderr.on('data',b=>stderr+=b);
    child.on('error',reject);
    child.on('close',(code,signal)=>resolve({code,signal,stdout,stderr,report:fs.existsSync(path.join(out,'report.json'))?recordWorkerStops(out,JSON.parse(fs.readFileSync(path.join(out,'report.json'),'utf8'))):null}));
  });
  return {d,repo,driver,out,args,run,testContext:t};
}

test('list requires no browser package and emits the complete exact cell population', async t => {
  required('runCampaign');const x=await exerciseDriver(t);const output=execFileSync(process.execPath,[x.driver,'--list'],{encoding:'utf8'});const list=JSON.parse(output);assert.equal(list.cells.length,3);assert.deepEqual(list.engines,['chromium','firefox','webkit']);
});

test('diagnose attempts every engine after an earlier failure and reports one consolidated result', async t => {
  required('runCampaign');const x=await exerciseDriver(t,'fail'),run=await x.run(['--diagnose']);
  assert.equal(run.code,1,run.stderr);assert.equal(run.report.attempts.length,3);assert.equal(run.report.rows[0].verdict,'FAIL');assert.deepEqual(run.report.cells.map(c=>c.verdict),['FAIL','PASS','PASS']);assert.equal(run.report.evidenceKind,'synthetic-unit-control');
});

test('exact-cell execution cannot promote an incomplete campaign to PASS', async t => {
  required('runCampaign');const x=await exerciseDriver(t),run=await x.run(['--cell=firefox-control']);
  assert.equal(run.code,2,run.stderr);assert.equal(run.report.attempts.length,1);assert.deepEqual(run.report.cells.map(c=>c.verdict),['NOT RUN','PASS','NOT RUN']);assert.equal(run.report.rows[0].verdict,'NOT RUN');
});

stopTest('worker-timeout', 'timeout, crash and missing captures are retained as unsuccessful attempts', async t => {
  // The missing-file control must reach its injected error; worker startup is
  // not the criterion being measured. The intentional timeout stays at 700 ms.
  required('runCampaign');for(const behavior of ['timeout','crash','missing-evidence']){const timeoutMs=behavior==='missing-evidence'?3000:700,x=await exerciseDriver(t,behavior),run=await x.run(['--diagnose','--timeout-ms='+timeoutMs]);assert.notEqual(run.code,0,run.stderr);assert.equal(run.report.attempts.length,3);assert.equal(run.report.cells[0].verdict,'NOT RUN');assert.match(run.report.attempts[0].rows[0].reason,behavior==='timeout'?/timeout/i:behavior==='crash'?/crash|exit/i:/missing.*evidence|missing.*capture/i);if(behavior==='missing-evidence')assert.equal(run.report.attempts[0].status,'COMPLETED');if(behavior==='timeout')assert.equal(run.report.attempts[0].status,'TIMEOUT');t.diagnostic(behavior+' synthetic control: deadline='+timeoutMs+'ms, status='+run.report.attempts[0].status+', reason='+run.report.attempts[0].rows[0].reason);}
});

stopTest('resume-timeout', 'resume preserves prior timeout attempts and rejects changed source or tree binding', async t => {
  required('runCampaign');const x=await exerciseDriver(t,'resume-once');const first=await x.run(['--diagnose','--timeout-ms=700']);assert.equal(first.report.cells[0].verdict,'NOT RUN');fs.writeFileSync(path.join(x.out,'permit.txt'),'synthetic test control');
  const resumed=await x.run(['--resume','--cell=chromium-control','--timeout-ms=1500']);assert.equal(resumed.code,0,resumed.stderr);assert.equal(resumed.report.attempts.length,4);assert.equal(resumed.report.attempts[0].rows[0].verdict,'NOT RUN');assert.equal(resumed.report.rows[0].verdict,'PASS');
  fs.appendFileSync(x.driver,'\n// harness has changed\n');const stale=await x.run(['--resume','--cell=chromium-control']);assert.notEqual(stale.code,0);assert.match(stale.stderr,/binding|stale|mismatch/i);assert.equal(stale.report.attempts.length,4);
});

stopTest('interrupt-worker', 'interruption leaves an explicit unfinished attempt and all unstarted cells visible', async t => {
  required('runCampaign');const x=await exerciseDriver(t,'interruptible-timeout');
  const run=await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,[...x.args,'--diagnose','--timeout-ms=10000'],{stdio:interruptibleStdio});
    let stderr='';child.stderr.on('data',b=>stderr+=b);
    const timer=setInterval(()=>{
      if(fs.existsSync(fixtureCheckpoint(x.out))){
        clearInterval(timer);
        interruptController(child);
      }
    },25);
    child.on('error',error=>{clearInterval(timer);reject(error);});
    child.on('close',code=>{clearInterval(timer);resolve({code,stderr});});
  });
  const report=recordWorkerStops(x.out,JSON.parse(fs.readFileSync(path.join(x.out,'report.json'),'utf8')));
  assert.notEqual(run.code,0,run.stderr);
  assert.equal(report.runs[0].stopped,'SIGINT');
  assert.equal(report.attempts.length,1);
  assert.equal(report.attempts[0].status,'INTERRUPTED');
  assert.ok(report.cells.every(c=>c.verdict==='NOT RUN'));
});

test('lossless capture options accept Windows executable paths and refuse sub-30fps acquisition',()=>{
 const parse=required('parseOptions');const p=parse(['--capture-ffmpeg=C:\\Program Files\\ffmpeg.exe','--capture-ffprobe','C:\\Tools\\ffprobe.exe','--capture-fps=60']);assert.equal(p['capture-fps'],60);assert.equal(p['capture-ffmpeg'],'C:\\Program Files\\ffmpeg.exe');assert.throws(()=>parse(['--capture-fps=25']),/30/);
});

test('missing engine stays as a required NOT RUN cell after other synthetic engines complete',async t=>{
 required('runCampaign');const x=await exerciseDriver(t);const pw=path.join(x.repo.root,'synthetic-playwright.cjs');
 fs.writeFileSync(pw,`const {createFakePlaywright}=require(${JSON.stringify(path.join(__dirname,'r003b-campaign-fixture.cjs'))});module.exports=createFakePlaywright();delete module.exports.webkit;`);
 let code=fs.readFileSync(x.driver,'utf8').replace('cell,options,writeJSON','cell,options,writeJSON,openSubject').replace("const behavior=", "await openSubject('candidate',{host:false}); const behavior=");fs.writeFileSync(x.driver,code);
 const run=await x.run(['--diagnose','--playwright',pw]);assert.equal(run.code,2,run.stderr);assert.deepEqual(run.report.cells.map(c=>c.verdict),['PASS','PASS','NOT RUN']);assert.match(run.report.attempts[2].rows[0].reason,/engine unavailable.*webkit/);
});

stopTest('campaign-deadline', 'campaign lifetime cuts off a live worker and preserves unstarted cells',async t=>{
 required('runCampaign');const x=await exerciseDriver(t,'timeout');const run=await x.run(['--diagnose','--timeout-ms=20000','--campaign-timeout-ms=1200']);assert.equal(run.code,2,run.stderr);assert.ok(run.report.attempts.length<=1);assert.ok(run.report.cells.every(c=>c.verdict==='NOT RUN'));assert.equal(run.report.runs[0].stopped,'campaign-timeout');
});

test('resume refuses changed product refs without altering preserved evidence',async t=>{
 required('runCampaign');const x=await exerciseDriver(t);const first=await x.run(['--diagnose']);assert.equal(first.code,0,first.stderr);x.args[x.args.indexOf('--candidate')+1]=x.repo.base;const stale=await x.run(['--resume','--cell=chromium-control']);assert.notEqual(stale.code,0);assert.match(stale.stderr,/binding mismatch/);assert.equal(stale.report.attempts.length,3);
});

test('seeded wrong-verdict and missing-required-cell controller defects are killed',()=>{
 const Module=require('node:module'),file=path.resolve(__dirname,'../tools/qa/r003b_campaign_common.cjs'),source=fs.readFileSync(file,'utf8');
 const load=text=>{const compiled=new Module(file,module);compiled.filename=file;compiled.paths=Module._nodeModulePaths(path.dirname(file));compiled._compile(text,file);return compiled.exports;};
 const assertVerdict=module=>{const report=module.aggregateReport({cells,requiredRows:['R-1'],attempts:[{cellId:cells[0].id,rows:[row('R-1','PASS')]}]});assert.equal(report.cells.length,3);assert.equal(report.rows[0].verdict,'NOT RUN');};
 assertVerdict(api);
 const allPass=source.replace("function combine(values) { return VERDICTS.find(v=>values.includes(v))||'NOT RUN'; }","function combine(values) { return 'PASS'; }");assert.notEqual(allPass,source);assert.throws(()=>assertVerdict(load(allPass)),assert.AssertionError);
 const omitted=source.replace('const cellResults=cells.map(cell=>{','const cellResults=cells.filter(cell=>attempts.some(a=>a.cellId===cell.id)).map(cell=>{');assert.notEqual(omitted,source);assert.throws(()=>assertVerdict(load(omitted)),assert.AssertionError);
});

test('host side panel records body and all optic centres on the same native frame clock',()=>{
 const init=required('hostPanelInit');let pending;const panel={textContent:''},optics={};for(const [i,name]of ['sunbody','sunhalo','sundogs','sunpillar','godray'].entries())optics['.'+name]={getBoundingClientRect:()=>({x:10+i,y:20+i,width:i?4:0,height:i?6:0})};
 const child={performance:{now:()=>1234.5},document:{querySelector:s=>optics[s]}};const context={document:{querySelector:s=>s==='iframe'?{contentWindow:child}:panel},requestAnimationFrame:f=>{pending=f;},JSON,window:null};context.window=context;vm.runInNewContext('('+init.toString()+')()',context);pending(2000);const sample=context.__r003bFrames[0];assert.equal(sample.nativeTime,1234.5);assert.equal(sample.hostTime,2000);assert.equal(sample.index,0);assert.equal(sample.body.x,10);assert.deepEqual(Object.keys(sample.optics),['sunhalo','sundogs','sunpillar','godray']);assert.equal(sample.optics.godray.y,27);assert.match(panel.textContent,/sunhalo/);
});

test('weather shorthand is Celsius and converts values when product requests Fahrenheit',async()=>{
 const init=required('installFixture'),ordinary=JSON.parse(fs.readFileSync(path.join(__dirname,'r0002-ordinary.json'),'utf8'));const context={Date,Response,URL,Promise,JSON,Object,Reflect,Math,Number,String,Array,Intl,performance:{now:()=>1},navigator:{},fetch:()=>{throw Error('unexpected network');}};context.window=context;context.globalThis=context;
 vm.runInNewContext('('+init.toString()+')('+JSON.stringify({ordinary,instant:'2026-09-07T19:15:00Z',timezone:'UTC',weather:{temperature:24,dewPoint:14}})+')',context);
 const result=await(await context.fetch('https://api.open-meteo.com/v1/forecast?temperature_unit=fahrenheit')).json();assert.equal(result.current.temperature_2m,75.2);assert.equal(result.current.dew_point_2m,57.2);assert.equal(result.hourly.temperature_2m[0],75.2);assert.equal(result.current_units.temperature_2m,'°F');
});

function combinedModule(){let combined={};try{combined=require('../tools/qa/r003b_combined_campaign.cjs');}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}assert.equal(typeof combined.makeCells,'function','combined driver must enumerate its required native cells');return combined;}

test('combined campaign retains every phase, forced optic/time and natural scene in every engine',()=>{
 const combined=combinedModule(),population=combined.makeCells();assert.equal(population.length,48);
 for(const engine of ['chromium','firefox','webkit']){const subset=population.filter(c=>c.engine===engine);assert.equal(subset.length,16);for(const phase of ['crescent','half','gibbous','full','new'])assert.ok(subset.some(c=>c.scene.moonPhase===phase&&c.rowIds.includes('S1-07')));for(const optic of ['halo','sundogs','pillar'])for(const time of ['05:50','12:30','18:55'])assert.ok(subset.some(c=>c.scene.optic===optic&&c.scene.time===time&&c.rowIds.includes('S2-08')));assert.ok(subset.some(c=>c.scene.id==='natural-cirrus'&&c.rowIds.includes('S1-07')&&c.rowIds.includes('S2-08')));assert.ok(subset.some(c=>c.scene.id==='crepuscular'&&c.rowIds.includes('S2-08')));assert.ok(subset.some(c=>c.diagnostic));}
 assert.ok(population.every(c=>c.dpr===1&&Number.isFinite(c.timeoutMs)));
});

const combinedGeometry='.real-sky-canvas{inset:-1px;width:calc(100% + 2px);height:calc(100% + 2px)}.real-sky-preview{inset:-1px;width:calc(100% + 2px);height:calc(100% + 2px)}';
const combinedTransitions='.c{transition:--sunvx 2.4s ease,--sunvy 2.4s ease}.atmo .sunbody{transition:transform 2.4s ease}.atmo .suncorner{transition:transform 2.4s ease}';
function combinedSourceFixture({geometry=combinedGeometry,transitions=combinedTransitions}={}){
 const native='<head><style>'+transitions+'</style></head><script>c.style.setProperty("--sunlift",sunLift);c.style.setProperty("--sunx2",sunX2);c.style.setProperty("--sunvx",sunX2);c.style.setProperty("--sunvy",sunLift);</script>';
 return {builder:"css='''"+geometry+"'''\nG.add('real-sky/native-sky.css',css)\n",generatedCSS:geometry,native,entryNative:native.replace('</head>','<link rel="stylesheet" href="real-sky/native-sky.css"></head>')};
}
const addScopeStyle=(html,css,media='')=>html.replace('</head>','<style'+(media?' media="'+media+'"':'')+'>'+css+'</style></head>');

test('combined subject scope refuses either single slice and a stale generated canvas rule',()=>{
 const combined=combinedModule(),input=combinedSourceFixture();assert.equal(typeof combined.assertCombinedScope,'function');
 assert.equal(combined.assertCombinedScope(input).slices.join(','),'S1,S2');
 assert.throws(()=>combined.assertCombinedScope({...input,native:input.native.replace('setProperty("--sunvy",sunLift)','setProperty("--sunvy",(sunLiftPx/530*100)+"%")')}),/S2/);
 assert.throws(()=>combined.assertCombinedScope({...input,builder:input.builder.replaceAll('inset:-1px','inset:0')}),/S1/);
 assert.throws(()=>combined.assertCombinedScope({...input,generatedCSS:input.generatedCSS.replaceAll('inset:-1px','inset:0')}),/generated/);
 assert.throws(()=>combined.assertCombinedScope({...input,native:input.native.replaceAll('--sunvy 2.4s ease','--sunvy 1.1s linear')}),/S2/);
});

test('combined source admission accepts semantic transition order, time units and CSS defaults',()=>{
 const check=combinedModule().assertCombinedScope;
 for(const declaration of ['PROPERTY ease 2.4s','2400ms PROPERTY','ease 2.4s PROPERTY 0ms','2.4s 0s ease PROPERTY','PROPERTY 2.4s cubic-bezier(.25,.1,.25,1)']){
   const transitions=combinedTransitions.replace(/(--sunv[xy]|transform) 2\.4s ease/g,(_,property)=>declaration.replace('PROPERTY',property));
   assert.equal(check(combinedSourceFixture({transitions})).s2Option,'B',declaration);
 }
 const grouped='.c{transition-property:--sunvx,--sunvy;transition-duration:2400ms;transition-timing-function:ease;transition-delay:0s}.atmo .sunbody,.atmo .suncorner{transition:2.4s transform}';
 assert.equal(check(combinedSourceFixture({transitions:grouped})).s2Option,'B');
});

test('combined source admission resolves later grouped geometry and inset longhands in every sheet',()=>{
 const check=combinedModule().assertCombinedScope,input=combinedSourceFixture();
 for(const override of ['.real-sky-canvas,.real-sky-preview{inset:0;width:100%;height:100%}', '.real-sky-canvas{inset:-1px;bottom:0}', '.real-sky-preview{width:calc(100% + 2px);width:100%}']){
   assert.throws(()=>check({...input,generatedCSS:input.generatedCSS+override}),/S1|geometry/,override);
   assert.throws(()=>check({...input,entryNative:addScopeStyle(input.entryNative,override)}),/S1|geometry/,override);
 }
 assert.throws(()=>check({...input,entryNative:input.native}),/S1|geometry/,'missing served geometry must not be supplied by the checker');
 const geometry='.real-sky-canvas,.real-sky-preview{inset:0;width:100%;height:100%}'+combinedGeometry;
 assert.equal(check(combinedSourceFixture({geometry})).slices.length,2,'later direct declarations win');
});

test('combined source admission applies duplicate declarations, importance and transition longhand cascade',()=>{
 const check=combinedModule().assertCombinedScope,input=combinedSourceFixture();
 const importantGeometry=combinedGeometry.replace(/:(-1px|calc\(100% \+ 2px\))/g,':$1!important');
 assert.equal(check(combinedSourceFixture({geometry:importantGeometry+'.real-sky-canvas,.real-sky-preview{inset:0;width:100%;height:100%}'})).slices.length,2);
 assert.throws(()=>check({...input,generatedCSS:'.real-sky-canvas{inset:0!important}'+input.generatedCSS}),/S1|geometry/);
 for(const override of ['.c{transition:--sunvx 2.4s ease,--sunvy 2.4s ease;transition:all 1s linear}', '.c{transition-duration:1s}', '.c{transition-delay:1ms}', '.atmo .sunbody,.atmo .suncorner{transition-timing-function:linear!important}', '.c{transition:all 2.4s,--sunvy 1s}', '.c{all:initial}']){
   assert.throws(()=>check({...input,native:addScopeStyle(input.native,override)}),/S2/,override);
   assert.throws(()=>check({...input,entryNative:addScopeStyle(input.entryNative,override)}),/S2/,override);
 }
 const transitions=combinedTransitions.replaceAll('ease}', 'ease!important}')+'.c{transition:all 1s linear}.atmo .sunbody,.atmo .suncorner{transition-duration:1s}';
 assert.equal(check(combinedSourceFixture({transitions})).s2Option,'B','earlier important shorthand beats later normal longhand');
 const reset='.c{transition:all 1s linear;transition-property:--sunvx,--sunvy;transition-duration:2400ms;transition-timing-function:ease;transition-delay:0s}.atmo .sunbody,.atmo .suncorner{transition:transform 1s;transition:transform 2.4s}';
 assert.equal(check(combinedSourceFixture({transitions:reset})).s2Option,'B','later equivalent longhands and duplicate declarations restore the effective value');
});

test('combined source admission selects normal and reduced media without swallowing later styles',()=>{
 const check=combinedModule().assertCombinedScope,input=combinedSourceFixture();
 for(const media of ['(prefers-reduced-motion:reduce)','(prefers-reduced-motion:no-preference)','screen and (prefers-reduced-motion:reduce)']){
   assert.throws(()=>check({...input,native:addScopeStyle(input.native,'@media '+media+'{.c{transition-duration:1s}}')}),/S2/,media);
   assert.throws(()=>check({...input,entryNative:addScopeStyle(input.entryNative,'.c{transition-duration:1s}',media)}),/S2/,media+' attribute');
   assert.throws(()=>check({...input,generatedCSS:input.generatedCSS+'@media '+media+'{.real-sky-canvas,.real-sky-preview{inset:0}}'}),/S1|geometry/,media+' geometry');
 }
 assert.equal(check({...input,native:addScopeStyle(input.native,'@media print{.c{transition:none}}'),entryNative:addScopeStyle(input.entryNative,'.real-sky-canvas{inset:0}','print')}).s2Option,'B');
 assert.equal(check({...input,native:addScopeStyle(input.native,'@media (prefers-reduced-motion:reduce){.c{transition:--sunvx ease 2400ms,--sunvy 2.4s}}')}).s2Option,'B');
 assert.throws(()=>check({...input,native:addScopeStyle(input.native,'@supports (display:grid){.c{transition-duration:1s}}')}),/unsupported|S2/,'unknown applicable grammar fails closed');
});

test('combined source admission extracts the builder CSS literal rather than Python decoy braces',()=>{
 const check=combinedModule().assertCombinedScope,input=combinedSourceFixture(),badGeometry=combinedGeometry.replaceAll('inset:-1px','inset:0');
 const decoy='"""css=\'\'\''+combinedGeometry+'\'\'\'"""\n# css=\'\'\''+combinedGeometry+'\'\'\'\n';
 assert.throws(()=>check({...input,builder:decoy+input.builder.replace(combinedGeometry,badGeometry)}),/S1|geometry/);
 assert.equal(check({...input,builder:'noise="'+badGeometry+'"\n'+input.builder}).slices.length,2);
 assert.throws(()=>check({...input,builder:input.builder.replace("\nG.add", "\ncss+='''.real-sky-canvas,.real-sky-preview{inset:0}'''\nG.add")}),/S1|geometry/);
 assert.throws(()=>check({...input,builder:input.builder.replace("\nG.add", "\nif physical:css+='''.real-sky-preview{bottom:0}'''\nG.add")}),/S1|geometry/);
 assert.throws(()=>check({...input,builder:input.builder.replace("css='''"+combinedGeometry+"'''",'css=unverified_source()')}),/S1|builder|literal/);
 assert.equal(check({...input,entryNative:addScopeStyle(input.entryNative,'/* .real-sky-canvas{inset:0} */ .unrelated{content:".c{transition:none}"}')+'<script>const ignored="<style>.c{transition:none}</style>";</script>'}).s2Option,'B');
});

test('combined source admission refuses malformed values that resemble the required declarations',()=>{
 const check=combinedModule().assertCombinedScope;
 assert.throws(()=>check(combinedSourceFixture({geometry:combinedGeometry.replaceAll('100% + 2px','100%+2px')})),/S1|geometry/,'calc binary plus requires surrounding whitespace');
 for(const invalid of ['initial 1s,--sunvx 2.4s,--sunvy 2.4s','none 1s,--sunvx 2.4s,--sunvy 2.4s','--sunvx 2.4s cubic-bezier(.25,.1,.25,0x1),--sunvy 2.4s']){
   assert.throws(()=>check(combinedSourceFixture({transitions:combinedTransitions.replace('--sunvx 2.4s ease,--sunvy 2.4s ease',invalid)})),/unsupported|S2/,invalid);
 }
 const input=combinedSourceFixture();assert.throws(()=>check({...input,native:addScopeStyle(input.native,'.c{transition-property:none,--sunvx,--sunvy;transition-duration:2.4s}')}),/unsupported|S2/);
});

test('resume refuses missing retained artifacts and binds the host runtime environment',async t=>{
 required('runCampaign');const x=await exerciseDriver(t),first=await x.run(['--diagnose']);assert.equal(first.code,0,first.stderr);assert.equal(first.report.binding.environment.platform,process.platform);assert.equal(first.report.binding.environment.node,process.version);
 fs.unlinkSync(path.join(x.out,first.report.attempts[0].artifactDirectory,'unlisted.raw'));const resumed=await x.run(['--resume','--cell=firefox-control']);assert.notEqual(resumed.code,0);assert.match(resumed.stderr,/artifact.*missing|missing.*artifact/i);assert.equal(resumed.report.attempts.length,3);
});

test('unambiguous equals-form paths beginning with dashes remain valid operator input',()=>{
 const parse=required('parseOptions');assert.equal(parse(['--out=--evidence'])['out'],'--evidence');assert.throws(()=>parse(['--out','--evidence']),/requires a value/);
});

test('capture rates above240 are accepted when they meet the filed minimum30fps',()=>{
 const parse=required('parseOptions');assert.equal(parse(['--capture-fps=360'])['capture-fps'],360);
});

async function failureDriver(t,behavior){
 const x=await exerciseDriver(t),common=path.resolve(__dirname,'../tools/qa/r003b_campaign_common.cjs');
 const fixture=path.resolve(__dirname,'r003b-campaign-fixture.cjs'),fake=path.join(x.repo.root,'fake-playwright.cjs');
 fs.writeFileSync(fake,`module.exports=require(${JSON.stringify(fixture)}).createFakePlaywright();`);
 const population=cells.map(c=>({...c,rowIds:['R-FAIL','R-PENDING'],timeoutMs:2000}));
 fs.writeFileSync(x.driver,`'use strict';
const fs=require('node:fs'),path=require('node:path');
 ${fixtureInterrupt}
 const childProcess=require('node:child_process');
 const spawn=childProcess.spawn;
 const preserveOrphan=${behavior==='late-fail-after-parent'}&&process.platform==='win32'&&
   !process.argv.includes('--resume')&&!process.argv.includes('--_r003b-worker');
 // Admit a surviving synthetic worker only for the late-failure stimulus.
 if(preserveOrphan)childProcess.spawn=(file,args,options)=>spawn(file,args,
   file===process.execPath&&args[0]===__filename&&args[1]==='--_r003b-worker'?{...options,detached:true}:options);
 let runCampaign;
 try { ({runCampaign}=require(${JSON.stringify(common)})); }
 finally { if(preserveOrphan)childProcess.spawn=spawn; }
const cells=${JSON.stringify(population)};
const campaign={id:'failure-authority-control',version:'1',driver:__filename,requiredRows:['R-FAIL','R-PENDING'],registrationFiles:['driver.cjs','fake-playwright.cjs'],evidenceKind:'synthetic-unit-control'};
runCampaign({campaign,cells,runCell:async({cell,options,outputDir,writeJSON,openSubject,recordRows})=>{
 const behavior=${JSON.stringify(behavior)};
 const failed={id:'R-FAIL',verdict:'FAIL',reason:'Observed required synthetic failure before later work'};
 const pending={id:'R-PENDING',verdict:'PASS',reason:'Synthetic second row'};
 if(fs.existsSync(path.join(options.out,'permit.txt')))return {rows:[{...failed,verdict:'PASS'},pending]};
 if(behavior==='late-fail-after-parent'){
   await writeJSON('checkpoint-ready.json',{workerPid:process.pid});
   while(!fs.existsSync(path.join(options.out,'release-late-failure.txt')))await new Promise(resolve=>setTimeout(resolve,20));
   recordRows([failed]);await writeJSON('late-failure.json',{at:Date.now()});
   setInterval(()=>{},1000);await new Promise(()=>{});
 }
 if(behavior.startsWith('checkpoint-')){
   recordRows([failed]);
   await writeJSON('checkpoint-ready.json',{workerPid:process.pid});
   if(behavior==='checkpoint-crash')process.exit(19);
   if(behavior==='checkpoint-throw')throw Error('later collector failure');
   if(behavior==='checkpoint-timeout'){setInterval(()=>{},1000);await new Promise(()=>{});}
   if(behavior==='checkpoint-overwrite'){failed.verdict='PASS';recordRows([failed]);return {rows:[failed,pending]};}
 }
 if(behavior==='provisional-pass-timeout'){recordRows([{...failed,verdict:'PASS'},pending]);await writeJSON('checkpoint-ready.json',{workerPid:process.pid});setInterval(()=>{},1000);await new Promise(()=>{});}
 if(behavior.startsWith('cleanup-')){
   const subject=await openSubject('candidate',{host:false}),close=subject.close;
   subject.close=async()=>{await close();if(behavior==='cleanup-throw')throw Error('synthetic cleanup failure');setInterval(()=>{},1000);await new Promise(()=>{});};
 }
 if(behavior==='missing-evidence')pending.evidence=['missing.png'];
 if(behavior==='invalid-sibling')pending.id='UNEXPECTED';
 return {rows:[failed,pending]};
}}).then(result=>{process.exitCode=result.exitCode;}).catch(error=>{console.error(error.message);process.exitCode=2;});
`);
 x.args.push('--playwright',fake);return x;
}
function assertRetainedFailure(run,status){
 assert.equal(run.code,1,run.stderr);const attempt=run.report.attempts[0];
 if(status)assert.equal(attempt.status,status);
 assert.equal(attempt.rows.find(r=>r.id==='R-FAIL').verdict,'FAIL');
 assert.match(attempt.rows.find(r=>r.id==='R-FAIL').reason,/Observed required/);
 assert.equal(attempt.rows.find(r=>r.id==='R-PENDING').verdict,'NOT RUN');
 assert.equal(run.report.rows.find(r=>r.id==='R-FAIL').verdict,'FAIL');
 assert.equal(run.report.cells.length,3);
}

test('observed FAIL survives missing artifacts, malformed sibling rows and cleanup failure',async t=>{
 for(const behavior of ['missing-evidence','invalid-sibling','cleanup-throw']){
   const x=await failureDriver(t,behavior),run=await x.run(['--cell=chromium-control']);assertRetainedFailure(run,'COMPLETED');
 }
});

stopTest('retain-worker-fail', 'recorded and returned FAIL survives timeout or crash; provisional PASS does not',async t=>{
 for(const [behavior,status]of [['checkpoint-timeout','TIMEOUT'],['checkpoint-crash','CRASHED'],['checkpoint-throw','COMPLETED'],['cleanup-timeout','TIMEOUT']]){
   const x=await failureDriver(t,behavior),run=await x.run(['--cell=chromium-control','--timeout-ms=900']);assertRetainedFailure(run,status);
 }
 const x=await failureDriver(t,'provisional-pass-timeout'),run=await x.run(['--cell=chromium-control','--timeout-ms=900']);assert.equal(run.code,2,run.stderr);assert.ok(run.report.attempts[0].rows.every(r=>r.verdict==='NOT RUN'));
});

test('recordRows snapshots FAIL and cannot be revoked by mutable input or a later PASS',async t=>{
 const x=await failureDriver(t,'checkpoint-overwrite'),run=await x.run(['--cell=chromium-control']);assert.equal(run.code,1,run.stderr);assert.equal(run.report.attempts[0].rows.find(r=>r.id==='R-FAIL').verdict,'FAIL');assert.equal(run.report.attempts[0].rows.find(r=>r.id==='R-PENDING').verdict,'PASS');
});

async function stopAfterCheckpoint(x,signal,{killWorker=true,timeoutMs=20000}={}){
  const stdio=signal==='SIGINT'?interruptibleStdio:controllerStdio;
  const child=spawn(process.execPath,[...x.args,'--cell=chromium-control','--timeout-ms='+timeoutMs],{stdio,env:{...process.env,TMPDIR:x.d,TEMP:x.d,TMP:x.d}});
 let stderr='',workerPid;child.stderr.on('data',b=>stderr+=b);const exited=new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',code=>resolve(code));});
  const ready=fixtureCheckpoint(x.out);
 const deadline=Date.now()+7000;
  while(Date.now()<deadline&&child.exitCode===null&&child.signalCode===null){
    if(fs.existsSync(ready)){workerPid=JSON.parse(fs.readFileSync(ready,'utf8')).workerPid;break;}
   await new Promise(resolve=>setTimeout(resolve,20));
 }
 if(!workerPid){child.kill('SIGKILL');await exited;assert.fail('synthetic worker never checkpointed: '+stderr);}
  if(signal==='SIGINT')interruptController(child);else child.kill(signal);
  const code=await exited;
 if(signal==='SIGKILL'&&killWorker)try{process.kill(process.platform==='win32'?workerPid:-workerPid,'SIGKILL');}catch(error){if(error.code!=='ESRCH')throw error;}
 if(signal==='SIGKILL' && process.env.R003B_STOP_SPECIMEN) {
   x.testContext.after(async () => {
     // The killed controller cannot report its worker's completion. Verify that
     // the exact worker named by its live checkpoint is no longer running.
     const deadline = Date.now() + 5000;
     while (workerIsRunning(workerPid) && Date.now() < deadline) {
       await new Promise(resolve => setTimeout(resolve, 30));
     }
     assert.equal(workerIsRunning(workerPid), false, 'orphan fixture worker still running');
     fs.writeFileSync(process.env.R003B_STOP_ORPHAN, JSON.stringify({
       controller:child.pid, worker:workerPid, out:x.out, signal:child.signalCode, workerStopped:true,
     }), {flag:'wx'});
   });
 }
 return {code,stderr,workerPid,report:recordWorkerStops(x.out,JSON.parse(fs.readFileSync(path.join(x.out,'report.json'),'utf8')))};
}

stopTest('interrupt-checkpoint', 'interruption preserves checkpointed FAIL while unobserved rows stay NOT RUN',async t=>{
  const x=await failureDriver(t,'checkpoint-timeout'),run=await stopAfterCheckpoint(x,'SIGINT');
  assertRetainedFailure(run,'INTERRUPTED');
  assert.equal(run.report.runs[0].stopped,'SIGINT');
});

stopTest('hard-parent', 'hard parent interruption recovers a bound failure checkpoint on resume',async t=>{
 const x=await failureDriver(t,'checkpoint-timeout'),stopped=await stopAfterCheckpoint(x,'SIGKILL');assert.equal(stopped.report.attempts[0].status,'RUNNING');
 fs.writeFileSync(path.join(x.out,'permit.txt'),'synthetic successful retry');
 const run=await x.run(['--resume','--cell=chromium-control']);assertRetainedFailure(run,'INTERRUPTED');assert.equal(run.report.attempts.length,2);assert.equal(run.report.attempts[1].verdict,'PASS');assert.equal(run.report.verdict,'FAIL');
});

function workerIsRunning(pid){
  try{
    process.kill(pid,0);
    return process.platform!=='linux'||!fs.readFileSync('/proc/'+pid+'/stat','utf8').match(/\) Z /);
  }catch(error){
    if(['ESRCH','ENOENT'].includes(error.code))return false;
    throw error;
  }
}

stopTest('orphan-deadline', 'worker fallback lifetime remains bounded after its parent is killed',async t=>{
  const x=await failureDriver(t,'checkpoint-timeout'),stopped=await stopAfterCheckpoint(x,'SIGKILL',{killWorker:false,timeoutMs:900});
  try{
    const deadline=Date.now()+5000;
    while(workerIsRunning(stopped.workerPid)&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,30));
    assert.equal(workerIsRunning(stopped.workerPid),false,'lost supervisor must not leave a live worker indefinitely');
  }finally{
    if(workerIsRunning(stopped.workerPid))try{process.kill(process.platform==='win32'?stopped.workerPid:-stopped.workerPid,'SIGKILL');}catch(error){if(error.code!=='ESRCH')throw error;}
  }
});

stopTest('orphan-resume', 'quick resume waits for the orphan final checkpoint before a healthy retry',async t=>{
 const x=await failureDriver(t,'late-fail-after-parent'),stopped=await stopAfterCheckpoint(x,'SIGKILL',{killWorker:false,timeoutMs:1500});
 const directory=path.join(x.out,stopped.report.attempts[0].artifactDirectory);
  let resumed;
  try{
    assert.ok(workerIsRunning(stopped.workerPid),'orphan must survive supervisor exit');
    fs.writeFileSync(path.join(x.out,'permit.txt'),'healthy retries');
    let acknowledgeRecovery;
    const waiting=new Promise(resolve=>{acknowledgeRecovery=resolve;});
    const recoveryLine=JSON.stringify({cell:'chromium-control',recovery:'waiting for the previous observation stream to become terminal'});
    resumed=x.run(['--resume','--diagnose','--timeout-ms=1500'],stdout=>{
      if(stdout.includes(recoveryLine+'\n'))acknowledgeRecovery(true);
    });
    assert.equal(await Promise.race([waiting,resumed.then(()=>false)]),true,'resume must acknowledge the old attempt before stimulus');
    assert.ok(workerIsRunning(stopped.workerPid),'old writer must still be alive when recovery starts');
    fs.writeFileSync(path.join(x.out,'release-late-failure.txt'),'release old worker only');
    const late = path.join(directory, 'late-failure.json');
    if(process.platform==='win32'){
      // This case tests late FAIL recovery. After the old writer's real
      // checkpoint, use the test's owned PID to end it. The separate fallback
      // control still exercises the worker's own deadline and stop path.
      const deadline = Date.now() + 2000;
      while(!fs.existsSync(late) && workerIsRunning(stopped.workerPid) && Date.now()<deadline){
        await new Promise(resolve=>setTimeout(resolve,20));
      }
      assert.ok(fs.existsSync(late) && workerIsRunning(stopped.workerPid),'old writer must checkpoint before its deliberate stop');
      process.kill(stopped.workerPid,'SIGKILL');
    }
    const run=await resumed;
    const lateFailure=late;
    assert.ok(fs.existsSync(lateFailure),'old worker must really observe FAIL after resume begins');
    assertRetainedFailure(run,'INTERRUPTED');
    const [first,...retries]=run.report.attempts;
    assert.equal(retries.length,3);
    assert.ok(retries.every(a=>a.verdict==='PASS'));
    assert.equal(first.observationStream.state,'TERMINAL');
    assert.ok(first.failureObservations.sequence>=2);
    assert.ok(Date.parse(first.endedAt)>=JSON.parse(fs.readFileSync(lateFailure,'utf8')).at);
    assert.ok(retries.every(a=>Date.parse(a.startedAt)>=Date.parse(first.observationStream.terminal.sealedAt)));
  }finally{
    const outcome=await resumed?.catch(()=>null);
    if(outcome?.report?.attempts[0]?.observationStream?.state!=='TERMINAL'){
      // A stored PID can already belong to another process. Wait for this
      // attempt's owned writer lease to close under its existing deadline.
      const input=JSON.parse(fs.readFileSync(path.join(directory,'worker-input.json'),'utf8'));
      const settled=await required('settleObservationStream')(input);
      assert.equal(settled.observationStream.state,'TERMINAL','aborted orphan fixture must release its observation lease');
    }
  }
});

test('an unverified prior observation stream blocks PASS even after a completed healthy retry',()=>{
 const attempts=cells.map((c,i)=>{
   const id=String(i),tokenDigest=api.sha256('synthetic-token-'+i),identity={bindingDigest:'synthetic-binding',attemptId:id,cellId:c.id,tokenDigest};
   const terminal={schema:'r003b-observation-terminal/1',...identity,checkpoint:null,proof:{kind:'exclusive-kernel-lease',id:api.sha256(api.stable(api.kernelLeaseAddress('observations',api.stable(identity))))}};terminal.digest=api.sha256(api.stable(terminal));
   return {id,cellId:c.id,status:'COMPLETED',failureCustody:{tokenDigest},observationStream:{state:'TERMINAL',terminal},rows:[row('R-1','PASS')]};
 });
 assert.equal(api.aggregateReport({cells,requiredRows:['R-1'],attempts}).verdict,'PASS');
 assert.equal(api.aggregateReport({cells,requiredRows:['R-1'],attempts:attempts.map(a=>({...a,observationStream:{state:'TERMINAL'}}))}).verdict,'NOT RUN');
 const open={id:'older',cellId:cells[0].id,status:'RUNNING',observationStream:{state:'UNVERIFIED'},rows:[row('R-1','NOT RUN')]};
 assert.equal(api.aggregateReport({cells,requiredRows:['R-1'],attempts:[open,...attempts]}).verdict,'NOT RUN');
 assert.equal(api.aggregateReport({cells,requiredRows:['R-1'],attempts:[{...open,rows:[row('R-1','FAIL')]},...attempts]}).verdict,'FAIL');
});

test('a stale PID file cannot claim output ownership from an unrelated live process',async t=>{
 const x=await exerciseDriver(t),first=await x.run(['--diagnose']);assert.equal(first.code,0,first.stderr);
 fs.writeFileSync(path.join(x.out,'.r003b-lock.json'),JSON.stringify({pid:process.pid,token:'obsolete-process-file'}));
 const run=await x.run(['--resume','--cell=chromium-control']);assert.equal(run.code,0,run.stderr);assert.equal(run.report.attempts.length,4);assert.equal(process.kill(process.pid,0),true);
});

stopTest('busy-holder', 'busy unknown ownership stays nonterminal without killing its holder and resumes after release',async t=>{
 const x=await failureDriver(t,'provisional-pass-timeout'),stopped=await stopAfterCheckpoint(x,'SIGKILL');
 const attempt=stopped.report.attempts[0],identity={bindingDigest:stopped.report.bindingDigest,attemptId:attempt.id,cellId:attempt.cellId,tokenDigest:attempt.failureCustody.tokenDigest};
 const endpoint=required('kernelLeaseAddress')('observations',api.stable(identity));let holder;
 // SIGKILL returns before the old process's last kernel handle necessarily
 // closes. Wait for that setup barrier before installing the unrelated holder.
 const admissionDeadline=Date.now()+5000;
 while(!holder&&Date.now()<admissionDeadline){
   const candidate=require('node:net').createServer(socket=>socket.destroy());
   const result=await new Promise((resolve,reject)=>{candidate.once('error',error=>['EADDRINUSE','EACCES'].includes(error.code)?resolve(false):reject(error));candidate.listen(typeof endpoint==='string'?{path:endpoint}:endpoint,()=>resolve(true));});
   if(result)holder=candidate;else await new Promise(resolve=>setTimeout(resolve,25));
 }
 assert.ok(holder,'old killed worker must release the endpoint before unrelated-holder setup');
 fs.writeFileSync(path.join(x.out,'permit.txt'),'healthy retry');
 try{
   const blocked=await x.run(['--resume','--diagnose','--campaign-timeout-ms=600']);assert.equal(blocked.code,2,blocked.stderr);assert.equal(blocked.report.attempts.length,1);assert.equal(blocked.report.attempts[0].status,'RUNNING');assert.equal(blocked.report.attempts[0].observationStream.state,'UNVERIFIED');assert.ok(blocked.report.rows.every(r=>r.verdict==='NOT RUN'));assert.equal(holder.listening,true);
 }finally{await new Promise(resolve=>holder.close(resolve));}
 const resumed=await x.run(['--resume','--diagnose']);assert.equal(resumed.code,0,resumed.stderr);assert.equal(resumed.report.attempts.length,4);assert.equal(resumed.report.attempts[0].observationStream.state,'TERMINAL');
});

test('output kernel ownership cannot be stolen even when its PID file is stale',async t=>{
 const x=await exerciseDriver(t),first=await x.run(['--diagnose']);assert.equal(first.code,0,first.stderr);
 const real=fs.realpathSync(x.out),endpoint=api.kernelLeaseAddress('output',process.platform==='win32'?real.toLowerCase():real),holder=require('node:net').createServer(socket=>socket.destroy());
 await new Promise((resolve,reject)=>{holder.once('error',reject);holder.listen(typeof endpoint==='string'?{path:endpoint}:endpoint,resolve);});
 fs.writeFileSync(path.join(x.out,'.r003b-lock.json'),JSON.stringify({pid:2147483647,token:'not-authority'}));const before=fs.readFileSync(path.join(x.out,'report.json'));
 try{const refused=await x.run(['--resume','--cell=chromium-control']);assert.notEqual(refused.code,0);assert.match(refused.stderr,/owned by another live controller/);assert.equal(holder.listening,true);assert.deepEqual(fs.readFileSync(path.join(x.out,'report.json')),before);}
 finally{await new Promise(resolve=>holder.close(resolve));}
});

test('terminal seal prevents a delayed worker from opening a new observation stream',async t=>{
 const x=await exerciseDriver(t),outputDir=path.join(x.d,'not-yet-started');fs.mkdirSync(outputDir);
 const common=path.resolve(__dirname,'../tools/qa/r003b_campaign_common.cjs'),guard=path.join(path.dirname(common),'v1_net_guard.cjs');
 const files=[x.driver,common,guard,path.join(x.repo.root,'tests/r0002-ordinary.json')].map(file=>({path:file.startsWith(x.repo.root+path.sep)?path.relative(x.repo.root,file).split(path.sep).join('/'):'framework/'+path.basename(file),bytes:fs.statSync(file).size,sha256:api.sha256(fs.readFileSync(file))})).sort((a,b)=>a.path.localeCompare(b.path));
 const manifest={schema:'r003b-worker/1',token:'synthetic-delayed-start',bindingDigest:'synthetic-sealed-stream',attemptId:'sealed-before-start',workerDeadline:Date.now()+4000,cell:{...cells[0],timeoutMs:1500},options:{repo:x.repo.root},harness:{gitCommit:x.repo.candidate,files},subjects:{},ordinary:{},evidenceKind:'synthetic-unit-control',outputDir,resultFile:path.join(outputDir,'worker-result.json')};
 const settled=await required('settleObservationStream')(manifest);assert.equal(settled.observationStream.state,'TERMINAL');assert.equal(settled.checkpoint,null);
 const input=path.join(outputDir,'worker-input.json');fs.writeFileSync(input,JSON.stringify(manifest));
 assert.throws(()=>execFileSync(process.execPath,[x.driver,'--_r003b-worker',input],{cwd:x.repo.root,env:{...process.env,R003B_WORKER_TOKEN:manifest.token},encoding:'utf8',stdio:'pipe',timeout:3000}),error=>{assert.match(error.stderr,/terminal.*delayed worker refused/);return true;});
 assert.equal(fs.existsSync(path.join(outputDir,'worker-observations.json')),false);assert.equal(fs.existsSync(path.join(outputDir,'synthetic.json')),false);
});

test('completed attempts retain their terminal proof and reject its deletion on resume',async t=>{
 const x=await exerciseDriver(t),first=await x.run(['--diagnose']);assert.equal(first.code,0,first.stderr);assert.ok(first.report.attempts.every(a=>a.observationStream.state==='TERMINAL'));
 const before=fs.readFileSync(path.join(x.out,'report.json'));fs.unlinkSync(path.join(x.out,first.report.attempts[0].artifactDirectory,'worker-terminal.json'));
 const refused=await x.run(['--resume','--cell=chromium-control']);assert.notEqual(refused.code,0);assert.match(refused.stderr,/terminal seal missing/);assert.deepEqual(fs.readFileSync(path.join(x.out,'report.json')),before);
});

test('kernel namespace uses bound inputs, local Linux transport and a valid Windows pipe path',()=>{
 const address=required('kernelLeaseAddress'),linux=address('observations','one','linux'),windows=address('observations','one','win32');
 assert.match(linux.host,/^127\./);assert.ok(linux.port>=16384&&linux.port<=65535);assert.match(windows,/^\\\\\.\\pipe\\r003b-observations-[a-f0-9]{64}$/);assert.notDeepEqual(address('observations','two','linux'),linux);assert.notEqual(address('output','one','win32'),windows);
});

test('a Windows-style access-denied busy lease is treated as unavailable ownership',async()=>{
 const Module=require('node:module'),{EventEmitter}=require('node:events'),file=path.resolve(__dirname,'../tools/qa/r003b_campaign_common.cjs');
 const compiled=new Module(file,module);compiled.filename=file;compiled.paths=Module._nodeModulePaths(path.dirname(file));const realRequire=compiled.require.bind(compiled);
 compiled.require=name=>name==='node:net'?{createServer(){const server=new EventEmitter();server.listen=()=>{queueMicrotask(()=>server.emit('error',Object.assign(new Error('existing pipe instance'),{code:'EACCES'})));};return server;}}:realRequire(name);
 compiled._compile(fs.readFileSync(file,'utf8'),file);
 assert.equal(await compiled.exports.acquireObservationLease({cell:cells[0],token:'synthetic',bindingDigest:'synthetic',attemptId:'one'}),null);
});

stopTest('stale-checkpoint', 'resume refuses stale or corrupt failure checkpoints before altering prior report',async t=>{
 const x=await failureDriver(t,'checkpoint-timeout'),stopped=await stopAfterCheckpoint(x,'SIGKILL');
 const reportFile=path.join(x.out,'report.json'),before=fs.readFileSync(reportFile),file=path.join(x.out,stopped.report.attempts[0].artifactDirectory,'worker-observations.json'),original=fs.readFileSync(file);
 for(const field of ['bindingDigest','token','cellId','attemptId']){
   const value=JSON.parse(original);value[field]='foreign-'+field;const {digest:unused,...bound}=value;value.digest=api.sha256(api.stable(bound));fs.writeFileSync(file,JSON.stringify(value));
   const run=await x.run(['--resume','--cell=chromium-control']);assert.notEqual(run.code,0);assert.match(run.stderr,/checkpoint.*binding|integrity/i);assert.deepEqual(fs.readFileSync(reportFile),before);
 }
 fs.writeFileSync(file,original);
});

test('subject fixture is immutable, source independent and bound to effective browser settings',async t=>{
 const d=await scratch(t),create=required('createIsolatedSubject'),PW=createFakePlaywright();fs.writeFileSync(path.join(d,'index.html'),'fixture');
 const applied={init:[]},launch=PW.chromium.launch;PW.chromium.launch=async launchOptions=>{applied.launch=launchOptions;const browser=await launch(launchOptions),newContext=browser.newContext;browser.newContext=async contextOptions=>{applied.context=contextOptions;const context=await newContext(contextOptions),addInitScript=context.addInitScript;context.addInitScript=async(...args)=>{applied.init.push(args);return addInitScript(...args);};return context;};return browser;};
 const weather={temperature:3,cloudHigh:42},overrides={host:false,timezone:'UTC',instant:1788808500000,clockMode:'fixed',weather,hash:'#lat=1&lon=2&tz=UTC',reducedMotion:'reduce',viewport:{width:500,height:700}};
 const ordinary={timings:{Fajr:'05:00'}};
 const first=await create({PW,subject:{root:d,identity:{commit:'baseline'}},cell:cells[0],overrides,ordinary});
 try{
   const f=first.fixture;assert.equal(f.schema,'r003b-subject-fixture/1');assert.equal(f.instant,'2026-09-07T19:15:00.000Z');assert.equal(f.epochMs,1788808500000);assert.equal(f.clockMode,'fixed');assert.equal(f.timezone,'UTC');assert.equal(f.weather.temperature,3);assert.equal(f.weather.dewPoint,14);assert.equal(f.prayerDigest,api.sha256(api.stable(ordinary)));assert.equal(f.reducedMotion,'reduce');assert.deepEqual(f.viewport,{width:500,height:700});assert.equal(f.dpr,1);assert.equal(f.hash,new URL(first.url).hash);assert.equal(f.entry,'index.html');assert.equal(f.host,null);assert.ok(!('identity'in f));assert.throws(()=>{f.weather.temperature=99;},TypeError);
   assert.deepEqual(applied.context.viewport,f.viewport);assert.equal(applied.context.deviceScaleFactor,f.dpr);assert.equal(applied.context.timezoneId,f.timezone);assert.equal(applied.context.reducedMotion,f.reducedMotion);assert.equal(applied.launch.headless,f.headless);assert.deepEqual(applied.init[0][1].configuration,f);assert.deepEqual(applied.init[0][1].weather,f.weather);assert.equal(applied.init[0][1].instant,f.epochMs);assert.equal(new URL(first.frame.url()).hash,f.hash);
   const second=await create({PW:createFakePlaywright(),subject:{root:d,identity:{commit:'candidate'}},cell:cells[0],overrides,ordinary});try{assert.equal(second.fixture.digest,f.digest);}finally{await second.close();}
   const changed=await create({PW:createFakePlaywright(),subject:{root:d,identity:{commit:'candidate'}},cell:cells[0],overrides:{...overrides,instant:1788808501000},ordinary});try{assert.notEqual(changed.fixture.digest,f.digest);}finally{await changed.close();}
   weather.temperature=99;assert.equal(f.weather.temperature,3);
 }finally{await first.close();}
 await assert.rejects(create({PW,subject:{root:d,identity:{}},cell:cells[0],overrides:{...overrides,timezoneId:'Europe/London'},ordinary}),/contradictory.*timezone/);
 await assert.rejects(create({PW,subject:{root:d,identity:{}},cell:cells[0],overrides:{...overrides,clockMode:'paused'},ordinary}),/clock mode/);
});

test('fixture binds the actual Firefox launch preferences and admits semantic timezone aliases',async t=>{
 const create=required('createIsolatedSubject'),ordinary={timings:{Fajr:'05:00'}},cell={...cells[1]},overrides={timezone:'UTC',timezoneId:'Etc/UTC',hash:'#lat=1&lon=2&tz=Etc%2FUTC',headless:false,host:false,firefoxUserPrefs:{'gfx.webrender.all':true}};
 const d=await scratch(t),PW=createFakePlaywright();fs.writeFileSync(path.join(d,'index.html'),'fixture');let applied;const launch=PW.firefox.launch;PW.firefox.launch=async value=>{applied=value;return launch(value);};
 const subject=await create({PW,subject:{root:d,identity:{}},cell,overrides,ordinary});
 try{
  const first=subject.fixture;assert.equal(first.timezone,'UTC');assert.equal(first.hash,'#lat=1&lon=2&tz=Etc%2FUTC');assert.equal(first.launch.firefoxUserPrefs['gfx.webrender.all'],true);
  assert.deepEqual(applied.firefoxUserPrefs,first.launch.firefoxUserPrefs);assert.deepEqual(applied.args,first.launch.args);assert.equal(applied.headless,first.launch.headless);
  const other=await create({PW:createFakePlaywright(),subject:{root:d,identity:{}},cell,overrides:{...overrides,firefoxUserPrefs:{'gfx.webrender.software':true}},ordinary});
  try{assert.notEqual(first.digest,other.fixture.digest,'different rendering backends cannot share fixture custody');assert.equal(other.fixture.launch.firefoxUserPrefs['gfx.webrender.software'],true);}finally{await other.close();}
 }finally{await subject.close();}
 await assert.rejects(create({PW,subject:{root:d,identity:{}},cell,overrides:{...overrides,timezoneId:'Europe/London'},ordinary}),/contradictory.*timezone/);
});

test('subject admission refuses a different actual navigation or nonfinite fixture input',async t=>{
 const d=await scratch(t),create=required('createIsolatedSubject'),PW=createFakePlaywright();fs.writeFileSync(path.join(d,'index.html'),'fixture');
 const beforeNavigate=({page})=>{const goto=page.goto;page.goto=url=>goto(url+'&simTime=01:00');};
 await assert.rejects(create({PW,subject:{root:d,identity:{}},cell:cells[0],overrides:{host:false,beforeNavigate},ordinary:{}}),/navigation.*bound fixture/);
 await assert.rejects(create({PW,subject:{root:d,identity:{}},cell:cells[0],overrides:{host:false,weather:{temperature:Infinity}},ordinary:{}}),/non-finite fixture/);
});

test('combined driver records failures before artifact writes and passes required stimulus plus collector checkpoints',async()=>{
 const Module=require('node:module'),file=path.resolve(__dirname,'../tools/qa/r003b_combined_campaign.cjs'),observed=[],collectorCallbacks=[],gateArguments=[];
 const recordRows=rows=>observed.push(...rows),scene={id:'forced-halo-1230',optic:'halo',hash:'#test',weather:{},weatherId:'synthetic',requiredFeatures:['sun','horizon']};
 const stubs={
   './r003b_s1_capture.cjs':{initObservation(){},waitForStage:async()=>{},collectS1Registration:async args=>{collectorCallbacks.push(args.recordRows);return {};},collectRegistrationMutant:async()=>({})},
   './r003b_s1_compare.cjs':{observeRegistrationFailures:({recordRows})=>recordRows([row('S1-07','FAIL','synthetic partial registration failure')]),compareRegistration:()=>({rows:[row('S1-07','FAIL','synthetic registration failure')],measurements:{}})},
   './r003b_s2_registration.cjs':{collectGateC:async()=>({synthetic:true}),requiredOpticsForScene:value=>{assert.equal(value,scene);return ['sunhalo'];},assessGateC:value=>{gateArguments.push(value);return {verdict:'FAIL',reason:'synthetic optical failure'};}}
 };
 const compiled=new Module(file,module);compiled.filename=file;compiled.paths=Module._nodeModulePaths(path.dirname(file));const originalRequire=compiled.require.bind(compiled);compiled.require=name=>stubs[name]||originalRequire(name);compiled._compile(fs.readFileSync(file,'utf8'),file);
 const context={outputDir:'/synthetic-only',recordRows,writeJSON:async()=>{throw Error('synthetic artifact write failure');},openSubject:async()=>({frame:{evaluate:async()=>{}},page:{screenshot:async()=>{}},close:async()=>{}})};
 await assert.rejects(compiled.exports.runCell({...context,cell:{id:'combined',engine:'chromium',instant:0,rowIds:['S1-07','S2-08'],scene}}),/artifact write failure/);
 assert.ok(observed.some(value=>value.id==='S1-07'&&value.verdict==='FAIL'));assert.equal(collectorCallbacks.length,3);assert.ok(collectorCallbacks.every(callback=>callback===recordRows));
 observed.length=0;
 await assert.rejects(compiled.exports.runCell({...context,cell:{id:'combined',engine:'chromium',instant:0,rowIds:['S2-08'],scene}}),/artifact write failure/);
 assert.equal(observed[0].id,'S2-08');assert.equal(observed[0].verdict,'FAIL');assert.deepEqual(gateArguments[0].requiredOptics,['sunhalo']);
});

test('combined registration mutant receives the live failure checkpoint before later persistence and cleanup',async()=>{
 const Module=require('node:module'),file=path.resolve(__dirname,'../tools/qa/r003b_combined_campaign.cjs'),observed=[],events=[];
 const recordRows=rows=>{events.push('checkpoint');observed.push(...rows);};
 const stubs={
  './r003b_s1_capture.cjs':{initObservation(){},waitForStage:async()=>{},collectS1Registration:async()=>({}),collectRegistrationMutant:async args=>{assert.equal(args.recordRows,recordRows);args.recordRows([row('S1-07','FAIL','synthetic undetected required 3px control')]);events.push('persistence failure');throw Error('seeded mutant archive write failure');}},
  './r003b_s1_compare.cjs':{observeRegistrationFailures(){}}
 };
 const compiled=new Module(file,module);compiled.filename=file;compiled.paths=Module._nodeModulePaths(path.dirname(file));const originalRequire=compiled.require.bind(compiled);compiled.require=name=>stubs[name]||originalRequire(name);compiled._compile(fs.readFileSync(file,'utf8'),file);
 const scene={id:'synthetic',hash:'#test',weather:{},weatherId:'synthetic',requiredFeatures:['sun','horizon']};
 await assert.rejects(compiled.exports.runCell({cell:{id:'combined',engine:'chromium',instant:0,rowIds:['S1-07'],scene},outputDir:'/synthetic-only',recordRows,writeJSON:async()=>{},openSubject:async role=>({frame:{evaluate:async()=>{}},close:async()=>{if(role==='candidate')events.push('cleanup');}})}),/seeded mutant archive write failure/);
 assert.equal(observed.length,1);assert.equal(observed[0].verdict,'FAIL');assert.deepEqual(events,['checkpoint','persistence failure','cleanup']);
});

test('viewing supplement lists every real-time mode, A2 role and exact simulated target',()=>{
 const plan=required('makeViewingPlan')();assert.equal(plan.rowId,'X29');assert.equal(plan.timeoutMs,1800000);assert.deepEqual(plan.watchSlotsMs,[0,10000,20000]);assert.deepEqual(plan.deltaOffsetsMs,[0,300000,900000,3600000,86400000]);assert.equal(plan.inventory.length,36);
 for(const mode of ['normal','reduced','motionfull'])for(const scene of ['day','fajr','night'])for(const role of ['baseline','control','candidate']){
  const item=plan.inventory.find(x=>x.kind==='watch'&&x.mode===mode&&x.scene===scene&&x.role===role);assert.ok(item);const opts=required('viewingOverrides')(item);
  assert.equal(opts.clockMode,'running');assert.equal(opts.reducedMotion,mode==='normal'?'no-preference':'reduce');const hash=new URLSearchParams(opts.hash.slice(1));assert.equal(hash.get('motion'),mode==='motionfull'?'full':null);for(const key of ['simTime','timeScale','simWx','simMoon'])assert.equal(hash.has(key),false,key);
 }
 for(const item of plan.inventory.filter(x=>x.kind==='delta')){const opts=api.viewingOverrides(item);assert.equal(opts.clockMode,'fixed');assert.equal(opts.weather.hourly.time.length,72);assert.equal(opts.weather.hourly.cloud_cover_low.length,72);assert.equal(opts.weather.hourly.precipitation[26],5);assert.deepEqual(item.targets,plan.deltaOffsetsMs.map(x=>plan.deltaT0+x));}
 assert.equal(plan.digest,api.sha256(api.stable(Object.fromEntries(Object.entries(plan).filter(([key])=>key!=='digest')))));
});

test('viewing publication requires a real write of the same accepted object at frozen UTC',async()=>{
 const observe=required('observeViewingPublications'),queue=[],frameA={utcMs:1},frameB={utcMs:1};let frame=frameA,state={presentationDraws:0};const calls=[];
 const context={putImageData(...args){calls.push(args);},clearRect(){}};const original=context.putImageData,ids=new WeakMap([[frameA,1],[frameB,2]]);
 const observation=observe({context,getFrame:()=>frame,getState:()=>state,identify:x=>ids.get(x),now:()=>12,enqueue:fn=>queue.push(fn)});
 assert.equal(observation.read(frameA).verdict,'NOT RUN');context.putImageData('actual-pixels',0,0);state.presentationDraws++;assert.equal(observation.read(frameA).verdict,'NOT RUN');queue.shift()();assert.equal(observation.read(frameA).verdict,'PASS');assert.equal(observation.read(frameA).frameId,1);
 frame=frameB;assert.equal(observation.read(frameB).verdict,'NOT RUN','same UTC and a new accepted object do not prove publication');
 context.putImageData('pending-old-write',0,0);frame=frameA;state.presentationDraws++;queue.shift()();assert.equal(observation.read(frameA).verdict,'NOT RUN','delayed write cannot borrow a later object');
 context.putImageData('confirmed-pixels',0,0);state.presentationDraws++;queue.shift()();assert.equal(observation.read(frameA).verdict,'PASS');context.clearRect(0,0,1,1);assert.equal(observation.read(frameA).verdict,'NOT RUN');assert.equal(observation.dispose().restored,true);assert.equal(context.putImageData,original);assert.equal(calls.length,3);
});

test('viewing pixel deltas require raw dimensions and distinguish zero from a known changed pixel',()=>{
 const delta=required('viewingPixelDelta'),base={width:2,height:2,data:Buffer.alloc(16,255)},changed={...base,data:Buffer.from(base.data)};changed.data[4]=128;
 const zero=delta(base,base),positive=delta(base,changed);assert.equal(zero.changedPixels,0);assert.equal(positive.changedPixels,1);assert.equal(positive.maxCodeDelta,127);assert.equal(positive.image.data[4],127);assert.throws(()=>delta(base,{...base,width:1}),/dimensions/);
});

test('viewing target admission rejects metadata-only, stale, uncalibrated and changed publications',()=>{
 const admit=required('admitViewingPublication'),record={nativeNow:5,nativeUtcMs:100,acceptedUtcMs:100,displayedUtcMs:100,frameId:2,visible:true,acceptedInputIdentity:'synthetic-native-input',currentInputIdentity:'synthetic-native-input',publication:{verdict:'PASS',frameId:2,writeSequence:3,presentationDraws:4,at:4},calibration:{schema:'r003b-viewing-calibration/1',actualDetachedCanvas:true,knownRGBA:[17,101,233,255],checks:{beforeWriteRefused:true,pixelsMatch:true,sameTimeNewFrameRefused:true,delayedWrongFrameRefused:true,clearRefused:true,restored:true}}};
 assert.equal(admit(record,100).ready,true);
 for(const modified of [{...record,publication:null},{...record,displayedUtcMs:99},{...record,acceptedUtcMs:99},{...record,frameId:3},{...record,visible:false}])assert.equal(admit(modified,100).ready,false);
 assert.throws(()=>admit({...record,calibration:{...record.calibration,checks:{...record.calibration.checks,pixelsMatch:false}}},100),/calibration/);
 assert.equal(admit({...record,nativeUtcMs:101},null).ready,true,'a running native clock may be ahead of its still-current displayed job');
 assert.equal(admit({...record,nativeUtcMs:101},100).ready,false,'fixed target capture requires the exact native clock too');
});

async function syntheticViewing(t,{fault=null,scope='shared-watch-delta'}={}){
 const outputDir=await scratch(t),plan=required('makeViewingPlan')({scope}),png=require('../tools/qa/r003b_s1_analysis.cjs'),events=[],observed=[],opened=[],seeks=[];
 const identity=letter=>({commit:letter.repeat(40),tree:letter.repeat(40),runtimeDigest:letter.repeat(64)}),subjects={baseline:identity('a'),control:identity('a'),candidate:identity('b')};
 const calibration={schema:'r003b-viewing-calibration/1',actualDetachedCanvas:true,knownRGBA:[17,101,233,255],checks:Object.fromEntries(['beforeWriteRefused','pixelsMatch','sameTimeNewFrameRefused','delayedWrongFrameRefused','clearRefused','restored'].map(x=>[x,true]))};
 const save=(name,bytes)=>{fs.writeFileSync(path.join(outputDir,name),bytes);return {path:name,bytes:bytes.length,sha256:api.sha256(bytes)};};
 const native=s=>({lat:28.5383,lon:-81.3792,tz:'America/New_York',units:'c',reducedMotion:s.fixture.reducedMotion==='reduce'&&!s.fixture.hash.includes('motion=full'),timeScale:s.fixture.hash.includes('timeScale=0')?0:s.fixture.clockMode==='running'||s.target===Date.parse(s.fixture.instant)?1:0});
 const state=s=>({nativeNow:s.now,timeBefore:s.now,timeAfter:s.now,dateNow:Date.parse(s.fixture.instant)+(s.fixture.clockMode==='running'?s.now:0),nativeUtcMs:s.target,native:native(s),acceptedUtcMs:s.target,displayedUtcMs:s.target,frameId:s.frameId,acceptedInputIdentity:'synthetic-native-input',currentInputIdentity:'synthetic-native-input',publication:{verdict:'PASS',frameId:s.frameId,writeSequence:s.frameId,presentationDraws:s.frameId,at:s.now},visible:true,fixture:s.fixture,clockMode:s.fixture.clockMode,url:'/index.html'+s.fixture.hash,reducedMotion:s.fixture.reducedMotion==='reduce',motionfull:new URLSearchParams(s.fixture.hash.slice(1)).get('motion')==='full',calibration,cache:{prayerLoaded:true,currentEligible:true,forecastTrackLoaded:true,prayerStale:false,prayerDate:new Date(s.target-5*3600000).toISOString().slice(0,10).split('-').reverse().join('-')}});
 const context={cell:{...cells[0],rowIds:['S1-10','X29'],viewingSupplement:plan,timeoutMs:1800000},options:{headed:true},subjects,outputDir,signal:new AbortController().signal,recordRows:rows=>{events.push('checkpoint');observed.push(...rows);},writeJSON:async(name,value)=>{if(fault==='write'&&name==='viewing-supplement.json')throw Error('seeded final write failure');fs.writeFileSync(path.join(outputDir,name),JSON.stringify(value));},openSubject:async(role,opts)=>{
  const {initScripts,...supplied}=opts,fixture={schema:'r003b-subject-fixture/1',...supplied,instant:new Date(supplied.instant).toISOString(),host:{iframeWidth:325,iframeHeight:530,cardInset:0,...supplied.host},entry:'index.html',search:'',dpr:1,prayerDigest:'c'.repeat(64)};fixture.digest=api.sha256(api.stable(fixture));
  const subject={role,identity:subjects[role],fixture,item:plan.inventory[opened.length],engineVersion:'synthetic-engine',browser:{version:()=> 'synthetic-engine'},now:0,target:Date.parse(fixture.instant),frameId:1,network:{externalAllowed:0},close:async()=>{events.push('close');if(fault==='calibration-cleanup')throw Error('seeded cleanup error');}};
  opened.push({role,opts,subject});return subject;
 }};
 const adapters={
  read:async s=>{const value=state(s);if(fault==='calibration-cleanup')value.calibration={...calibration,checks:{...calibration.checks,pixelsMatch:false}};if(fault==='actual-mode')value.reducedMotion=!value.reducedMotion;return value;},
  waitReady:async s=>state(s),waitElapsed:async(s,start,offset)=>{s.now=start+offset;events.push('wait:'+offset);},
  waitStill:async s=>{events.push('still-ready:'+s.item.scene);},stimulus:async s=>syntheticStillReadback(s),
  seek:async(s,target)=>{seeks.push(target);s.target=fault==='stale-target'?target-1:target;s.frameId++;return {at:s.now,result:{utcMs:target,rate:0}};},
  timeline:async s=>({nativeClock:true,frames:Array.from({length:1201},(_,i)=>({now:i*1000/60,stage:'refined'}))}),
  capture:async args=>{
   const {subject:s,stem,meta}=args,before={fixture:s.fixture,effective:{url:'/index.html'+s.fixture.hash,native:native(s)},nativeNow:s.now,clock:s.target,renderedClock:s.target,stage:'refined',publication:'synthetic-'+s.frameId,hashes:{refined:'synthetic'},layers:{refined:{backing:[2,2]},cloud:{backing:[2,2]}}};
   const pending={},artifacts={};for(const kind of ['host','refined','cloud',...(s.item?.lunar?['moon']:[])]){const image={width:2,height:2,data:Buffer.alloc(16,255)};image.data[0]=Math.max(0,255-Math.floor(s.now/10000));const bytes=png.encodePng(image),name=stem+'-'+kind+'.png';pending[name]=bytes;artifacts[kind]={path:name,bytes:bytes.length,sha256:api.sha256(bytes)};}
   const record={schema:'r003b-s1-capture/1',identity:s.identity,fixture:s.fixture,meta:{...meta,version:'synthetic-engine',dpr:1,stage:'refined'},before,after:before,artifacts,synchronized:true,clockStable:true};
   const manifest=Buffer.from(api.stable(record)+'\n');record.binding={path:stem+'.json',bytes:manifest.length,sha256:api.sha256(manifest)};pending[record.binding.path]=manifest;Object.defineProperty(record,'_acquired',{value:pending,configurable:true});
   if(fault==='wrong-raw-hash')artifacts.refined.sha256='0'.repeat(64);
   if(fault!=='missing-callback')args.onCapture(record);
   events.push('archive');for(const [name,bytes]of Object.entries(pending))save(name,bytes);delete record._acquired;
   if(fault==='missing-raw')fs.unlinkSync(path.join(outputDir,artifacts.refined.path));return record;
  }
 };
 return {context,adapters,events,observed,opened,seeks,outputDir};
}

function syntheticStillReadback(subject){
 const {item,fixture}=subject,target=Date.parse(item.instant),civil=new Date(target-5*3600000),geometry={epochMinute:Math.floor(target/60000),minute:civil.getUTCHours()*60+civil.getUTCMinutes(),context:'28.5383|-81.3792|America/New_York'},node={exists:true,display:'block',visibility:'visible',opacity:1,effectiveOpacity:1,rect:[0,0,20,20],intersection:400,visible:true};
 return {schema:'r003b-viewing-stimulus/1',fixtureDigest:fixture.digest,url:'/index.html'+fixture.hash,nativeNow:subject.now,frameId:subject.frameId,acceptedUtcMs:target,physical:{utcMs:target,sun:{altDeg:item.lunar?-13.42:item.solar==='day'?13.78:1,azDeg:item.solar==='setting'?250:110},moon:{altDeg:11.33,illuminatedFraction:.996}},solarElevationDeg:item.lunar?-13.4:item.solar==='day'?13.8:1,weather:{...fixture.weather,temp:fixture.weather.temperature,dew:fixture.weather.dewPoint,vis:fixture.weather.visibility},overrides:['timeScale',...(item.debugOptic?['debugOptic']:[])],permissions:Object.fromEntries(['--ray','--anticrep','--sundogs','--sunpillar','--mhalo','--mparhelia','--mcorona'].map(key=>[key,.5])),nodes:{...Object.fromEntries(['body','sundogs','pillar','godray','lunarHalo','paraselene','corona'].map(key=>[key,{...node}])),anticrep:{...node,display:'none',visible:false}},moon:{surface:{status:'v5-terrain',identity:'synthetic-current-Moon'},observation:{current:true,wouldPresent:true},physicalMoonVisible:true,calendarMoonVisible:true,lunarLight:{eligible:true,illumination:1,cloudLight:1,halo:.5,paraselenae:.5,corona:.5},lastConsumed:{status:'completed',fresh:true,observation:{fresh:true,expected:geometry,produced:{...geometry}}}}};
}

test('viewing acquisition completes the exact raw packet without converting acquisition into visual PASS',async t=>{
 const x=await syntheticViewing(t),result=await required('collectViewingSupplement')(x.context,x.adapters);
 assert.equal(result.row.id,'X29');assert.equal(result.row.verdict,'OWNER',result.row.reason);assert.equal(result.packet.acquisitionStatus,'COMPLETE');assert.equal(result.packet.visualVerdicts.physical,'OWNER');assert.equal(result.packet.entries.length,36);assert.equal(x.opened.length,36);assert.equal(x.seeks.length,36);
 assert.ok(x.seeks.every(target=>target>api.makeViewingPlan().deltaT0),'T0 is an observed initial load, never a redundant seek');assert.ok(result.packet.entries.filter(e=>e.kind==='delta').every(e=>e.clockEvents[0].kind==='initial-painted-load'&&e.clockEvents.slice(1).every(event=>event.kind==='public-clock-seek')));
 assert.ok(result.packet.entries.every(entry=>entry.acquisitionStatus==='COMPLETE'&&entry.observations.length===(entry.kind==='watch'?3:5)));assert.equal(x.opened.filter(x=>x.role==='control').length,12);
 assert.ok(result.packet.entries.every(entry=>entry.deltas.length===(entry.kind==='watch'?2:4)));assert.ok(result.packet.entries.flatMap(e=>e.deltas).every(d=>Object.keys(d.regions).join(',')==='host,refined,cloud'));
 assert.equal(result.packet.entries.find(e=>e.kind==='watch').observations[2].actualElapsedMs,20000);assert.ok(fs.existsSync(path.join(x.outputDir,'viewing-supplement.json')));assert.ok(!x.observed.some(r=>r.id==='S1-10'));
});

test('viewing S1 scope lists exactly nine applicable still scenes without expanding the independent S2 scope',()=>{
 const common=api.makeViewingPlan(),s1=api.makeViewingPlan({scope:'s1-canvas'}),names=['sunrise','sunset','moonlit-clouds','sundogs','pillar','crepuscular','lunar-halo','paraselene','lunar-corona'];
 assert.equal(common.acquisitionScope,'shared-watch-delta');assert.equal(common.inventory.length,36);assert.equal(common.timeoutMs,1800000);
 assert.equal(s1.acquisitionScope,'s1-canvas');assert.equal(s1.inventory.length,63);assert.equal(s1.timeoutMs,2700000);assert.equal(s1.inventory.filter(i=>i.kind==='still').length,27);
 for(const scene of names)for(const role of ['baseline','control','candidate']){const item=s1.inventory.find(i=>i.kind==='still'&&i.scene===scene&&i.role===role);assert.ok(item,scene+' '+role);assert.equal(item.mode,'normal');assert.equal(item.settleMs,6000);const opts=api.viewingOverrides(item),hash=new URLSearchParams(opts.hash.slice(1));assert.equal(opts.clockMode,'fixed');assert.equal(hash.get('timeScale'),'0');for(const key of ['simMoon','simMoonAlt','simMoonH','simWax'])assert.equal(hash.has(key),false);if(['crepuscular','lunar-corona'].includes(scene))assert.notEqual(hash.get('debugOptic'),scene);}
 assert.throws(()=>api.makeViewingPlan({scope:'invented-scope'}),/scope/);
 assert.deepEqual(s1.inventory.filter(i=>i.kind!=='still'),common.inventory,'original watch and delta recipes remain identical');
});

test('viewing still recipes use source-derived real low-Sun and bright low-Moon instants',async()=>{
 const {physicalSkyState}=await import('../real-sky/core/src/sky-state.mjs'),stills=api.makeViewingPlan({scope:'s1-canvas'}).inventory.filter(i=>i.kind==='still'&&i.role==='baseline');assert.equal(stills.length,9);
 for(const item of stills){const state=physicalSkyState({utcMs:Date.parse(item.instant),latDeg:28.5383,lonDeg:-81.3792,heightM:30});if(item.lunar){assert.ok(state.sun.altDeg<-12,item.scene);assert.ok(state.moon.altDeg>0&&state.moon.altDeg<14,item.scene);assert.ok(state.moon.illuminatedFraction>.99,item.scene);}if(['sunrise','sunset','sundogs','pillar'].includes(item.scene))assert.ok(state.sun.altDeg>0&&state.sun.altDeg<6,item.scene);}
});

test('viewing still native adapter reads the actual stimulus through the registered collector',async()=>{
 const adapters=api.viewingNativeAdapters(),read=required('readViewingStillState');assert.equal(typeof adapters.stimulus,'function');let fn;
 const answer=await adapters.stimulus({frame:{evaluate:async value=>{fn=value;return{schema:'synthetic-native-adapter-result'};}}});assert.equal(fn,read);assert.equal(answer.schema,'synthetic-native-adapter-result');
 assert.equal(typeof required('admitViewingStill'),'function');
});

test('viewing acquisition refuses wrong modes, stale targets, missing raw custody and omitted acquisition callbacks',async t=>{
 for(const fault of ['actual-mode','stale-target','missing-raw','missing-callback','wrong-raw-hash']){
  const x=await syntheticViewing(t,{fault}),result=await required('collectViewingSupplement')(x.context,x.adapters);
  assert.notEqual(result.packet.acquisitionStatus,'COMPLETE',fault);assert.notEqual(result.row.verdict,'OWNER',fault);assert.equal(result.packet.entries.length,36,fault+' retains required inventory');assert.ok(result.packet.entries.some(e=>e.acquisitionStatus==='NOT RUN'),fault+' retains unacquired cells');
  assert.match(result.row.reason,{'actual-mode':/clock\/media\/override/,'stale-target':/accepted-and-painted/,'missing-raw':/raw artifact is missing/,'missing-callback':/omitted.*observation/,'wrong-raw-hash':/raw artifact hash/}[fault],fault+' must reach its intended rejection');
 }
});

test('viewing calibration FAIL reaches the existing row checkpoint before cleanup and remains monotonic',async t=>{
 const x=await syntheticViewing(t,{fault:'calibration-cleanup'}),result=await required('collectViewingSupplement')(x.context,x.adapters);
 assert.equal(result.row.verdict,'FAIL');assert.equal(x.observed[0].id,'X29');assert.equal(x.observed[0].verdict,'FAIL');assert.ok(x.events.indexOf('checkpoint')<x.events.indexOf('close'));assert.match(result.row.reason,/calibration/);assert.ok(result.packet.entries[0].errors.some(x=>/cleanup/.test(x.reason)));
 const normalized=api.normalizeResult(x.context.cell,{rows:[row('S1-10','OWNER'),result.row]});assert.equal(normalized.rows[0].verdict,'OWNER');assert.equal(normalized.verdict,'FAIL');
 const aggregate=api.aggregateReport({cells:[x.context.cell],requiredRows:['S1-10','X29'],attempts:[{cellId:x.context.cell.id,rows:normalized.rows},{cellId:x.context.cell.id,rows:[row('S1-10','PASS'),row('X29','OWNER')]}]});assert.equal(aggregate.rows.find(x=>x.id==='X29').verdict,'FAIL');
});

test('viewing missing headed acquisition and interruption retain every unrun entry',async t=>{
 for(const mode of ['headless','aborted']){const x=await syntheticViewing(t);if(mode==='headless')x.context.options.headed=false;else x.context.signal=AbortSignal.abort();const result=await required('collectViewingSupplement')(x.context,x.adapters);assert.equal(result.row.verdict,'NOT RUN');assert.equal(result.packet.acquisitionStatus,'NOT RUN');assert.equal(result.packet.entries.length,36);assert.equal(x.opened.length,0);}
});

test('viewing plan exposes exact fixture inputs and its clock proof uses native read brackets',()=>{
 const plan=required('makeViewingPlan')(),clock=required('validateViewingClock');
 assert.equal(Object.keys(plan.fixtureRecipes).length,12);
 for(const item of plan.inventory){const {initScripts,...expected}=api.viewingOverrides(item);assert.deepEqual(plan.fixtureRecipes[item.fixtureKey],expected);}
 const at=plan.deltaT0,first={dateNow:at,timeBefore:1,timeAfter:1.5},last={dateNow:at+10000,timeBefore:10000,timeAfter:10002};
 assert.doesNotThrow(()=>clock(first,last,'running',at));
 assert.throws(()=>clock(first,{...last,dateNow:at+10010},'running',at),/native clock/);
 assert.doesNotThrow(()=>clock(first,{...last,dateNow:at},'fixed',at));
 assert.throws(()=>clock(first,{...last,dateNow:at+1},'fixed',at),/fixed Date/);
 assert.throws(()=>clock(first,{...last,timeBefore:10003},'running',at),/bracket/);
});

test('viewing native bootstrap calibrates actual write/readback and restores its canvas hooks',async()=>{
 const vm=require('node:vm');let created=0;
 class Canvas{constructor(){created++;this.classList={contains:name=>this.refined&&name==='real-sky-canvas'};this.context={pixels:new Uint8ClampedArray(16),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(image){this.pixels.set(image.data);},getImageData(){return{data:this.pixels.slice(0,4)};},clearRect(){this.pixels.fill(0);}};}getContext(){return this.context;}}
 const original=Canvas.prototype.getContext,scope={HTMLCanvasElement:Canvas,document:{createElement:()=>new Canvas()},performance:{now:()=>1},queueMicrotask,Promise,WeakMap};scope.window=scope;
 const realm=vm.createContext(scope),install=required('installViewingPublication');
 vm.runInContext('('+install.toString()+')('+JSON.stringify({observerSource:api.observeViewingPublications.toString(),identifierSource:'frame=>1',calibrationSource:api.calibrateViewingCanvas.toString()})+')',realm);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(created,1);assert.equal(scope.__r003bViewingCalibration.actualDetachedCanvas,true);assert.ok(Object.values(scope.__r003bViewingCalibration.checks).every(Boolean));
 const frame={utcMs:1},state={presentationDraws:0};scope.realSkyFrame=()=>frame;scope.realSkyState=()=>state;const canvas=new Canvas();canvas.refined=true;const context=canvas.getContext('2d');assert.equal(Canvas.prototype.getContext,original);
 assert.equal(scope.__r003bViewingPublication.read(frame).verdict,'NOT RUN');context.putImageData(context.createImageData(2,2),0,0);state.presentationDraws++;await new Promise(resolve=>setImmediate(resolve));assert.equal(scope.__r003bViewingPublication.read(frame).verdict,'PASS');assert.equal(scope.__r003bViewingPublication.dispose().restored,true);
});

test('viewing acquisition refuses mismatched A2 archives and cross-role browser versions',async t=>{
 for(const fault of ['control-archive','browser-version']){
  const x=await syntheticViewing(t);if(fault==='control-archive')x.context.subjects.control=x.context.subjects.candidate;
  else {const open=x.context.openSubject;x.context.openSubject=async(...args)=>{const subject=await open(...args);if(subject.role==='control')subject.engineVersion='different-browser';return subject;};}
  const result=await api.collectViewingSupplement(x.context,x.adapters);assert.equal(result.row.verdict,'FAIL',fault);assert.match(result.row.reason,fault==='control-archive'?/control.*baseline.*archive/:/browser version/);assert.ok(x.observed.some(row=>row.verdict==='FAIL'));assert.ok(result.packet.entries.some(entry=>entry.acquisitionStatus==='NOT RUN'));
 }
});

test('viewing acquisition records actual raw-capture time and refuses unready fixture data',async t=>{
 const x=await syntheticViewing(t),capture=x.adapters.capture;x.adapters.capture=async args=>{args.subject.now+=125;return capture(args);};const result=await api.collectViewingSupplement(x.context,x.adapters);
 assert.equal(result.row.verdict,'OWNER',result.row.reason);assert.deepEqual(result.packet.entries[0].cadence.actualSlotsMs,[125,10125,20125]);
 for(const key of ['prayerLoaded','currentEligible','forecastTrackLoaded']){
  const y=await syntheticViewing(t),read=y.adapters.read;y.adapters.read=async subject=>{const state=await read(subject);state.cache={...state.cache,[key]:false};return state;};
  const rejected=await api.collectViewingSupplement(y.context,y.adapters);assert.notEqual(rejected.packet.acquisitionStatus,'COMPLETE');assert.match(rejected.row.reason,/fixture data.*ready/);
 }
});

test('viewing changed target requires a fresh painted object; initial correct T0 does not require a no-op seek',()=>{
 const good={nativeNow:8,nativeUtcMs:100,acceptedUtcMs:100,displayedUtcMs:100,frameId:2,visible:true,acceptedInputIdentity:'synthetic-native-input',currentInputIdentity:'synthetic-native-input',publication:{verdict:'PASS',frameId:2,writeSequence:3,presentationDraws:4,at:7},calibration:{schema:'r003b-viewing-calibration/1',actualDetachedCanvas:true,knownRGBA:[17,101,233,255],checks:{beforeWriteRefused:true,pixelsMatch:true,sameTimeNewFrameRefused:true,delayedWrongFrameRefused:true,clearRefused:true,restored:true}}},admit=api.admitViewingPublication,bound={at:6,writeSequence:2,frameId:1};
 assert.equal(admit(good,100,bound).ready,true);
 assert.equal(admit({...good,publication:{...good.publication,at:0}},100).ready,true,'initial correct T0 already has a calibrated actual paint witness');
 assert.equal(admit({...good,currentInputIdentity:'same-UTC-but-other-inputs'},100).ready,false);
 for(const modified of [{...good,frameId:1,publication:{...good.publication,frameId:1}},{...good,publication:{...good.publication,writeSequence:2}},{...good,publication:{...good.publication,at:5}}])assert.equal(admit(modified,100,bound).ready,false,'target metadata must not reuse the pre-request publication');
});

test('viewing acquisition refuses an actual native location different from its declared fixture',async t=>{
 const x=await syntheticViewing(t),read=x.adapters.read;x.adapters.read=async subject=>({...await read(subject),native:{lat:30,lon:-81.3792,tz:'America/New_York',units:'c',reducedMotion:false}});
 const result=await api.collectViewingSupplement(x.context,x.adapters);assert.equal(result.row.verdict,'FAIL');assert.match(result.row.reason,/native location\/mode/);assert.ok(x.observed.some(row=>row.verdict==='FAIL'));assert.equal(x.events.includes('archive'),false);
});

test('viewing archived native identity rejects same-UTC input changes while retaining accepted irrelevant-input rules',async()=>{
 const {nativeIdentity}=await import('../real-sky/native-contract.mjs'),snapshot={utcMs:100,lat:28.5383,lon:-81.3792,heightM:30,sceneIdentity:'synthetic-fixture',generation:0,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:{src:'model',temp:24,vis:24000,cloud:50},units:'c',timeScale:1,reducedMotion:false,lp:0,allowEstimates:true,tz:'America/New_York'},a=nativeIdentity(snapshot),changed=nativeIdentity({...snapshot,weather:{...snapshot.weather,temp:25}});
 assert.notEqual(a,changed);assert.equal(a,nativeIdentity({...snapshot,weather:{...snapshot.weather,cloud:100}}),'existing R0034 minimal accepted-input scope is unchanged');
 const state={nativeNow:1,nativeUtcMs:100,acceptedUtcMs:100,displayedUtcMs:100,frameId:1,visible:true,publication:{verdict:'PASS',frameId:1,writeSequence:1,presentationDraws:1,at:0},acceptedInputIdentity:a,currentInputIdentity:a,calibration:{schema:'r003b-viewing-calibration/1',actualDetachedCanvas:true,knownRGBA:[17,101,233,255],checks:{beforeWriteRefused:true,pixelsMatch:true,sameTimeNewFrameRefused:true,delayedWrongFrameRefused:true,clearRefused:true,restored:true}}};
 assert.equal(api.admitViewingPublication(state,100).ready,true);assert.equal(api.admitViewingPublication({...state,currentInputIdentity:changed},100).ready,false);
});

test('viewing interruption preserves acquired raw observations and final-write failure cannot erase an observed FAIL',async t=>{
 const x=await syntheticViewing(t),controller=new AbortController(),capture=x.adapters.capture;x.context.signal=controller.signal;x.adapters.capture=async args=>{const record=await capture(args);controller.abort();return record;};
 const partial=await api.collectViewingSupplement(x.context,x.adapters);assert.equal(partial.row.verdict,'NOT RUN');assert.equal(partial.packet.entries[0].observations.length,1);assert.equal(partial.packet.entries.length,36);assert.equal(x.opened.length,1);assert.ok(x.events.includes('close'));
 const y=await syntheticViewing(t,{fault:'calibration-cleanup'});y.context.writeJSON=async()=>{y.events.push('write-error');throw Error('seeded final archive failure');};
 await assert.rejects(()=>api.collectViewingSupplement(y.context,y.adapters),/seeded final archive/);assert.equal(y.observed[0].verdict,'FAIL');assert.ok(y.events.indexOf('checkpoint')<y.events.indexOf('close'));assert.ok(y.events.indexOf('checkpoint')<y.events.indexOf('write-error'));
});

test('viewing named still admission requires the actual permission, pixels context and current real Moon',async t=>{
 const x=await syntheticViewing(t,{scope:'s1-canvas'}),plan=x.context.cell.viewingSupplement;
 for(const item of plan.inventory.filter(i=>i.kind==='still'&&i.role==='baseline')){
  const subject=await x.context.openSubject('baseline',api.viewingOverrides(item));subject.item=item;subject.now=6000;const publication=await x.adapters.read(subject),good=syntheticStillReadback(subject),args={item,subject,publication};
  assert.equal(api.admitViewingStill(good,args).ready,true,item.scene);assert.equal(api.admitViewingStill(null,args).ready,false);
  const badWeather=structuredClone(good);badWeather.weather.cloudLow++;assert.equal(api.admitViewingStill(badWeather,args).ready,false);
  if(item.optic){const zero=structuredClone(good);zero.nodes[item.optic].effectiveOpacity=0;zero.nodes[item.optic].visible=false;assert.equal(api.admitViewingStill(zero,args).ready,false,item.scene+' zero visible contribution');const wrongPermission=structuredClone(good);wrongPermission.permissions[item.permission]=0;assert.equal(api.admitViewingStill(wrongPermission,args).ready,false,item.scene+' missing permission');}
  if(item.lunar)for(const mutate of [r=>r.moon.lunarLight.eligible=false,r=>r.moon.surface.status='phase-disc',r=>r.moon.observation.current=false,r=>r.moon.lastConsumed.observation.produced.epochMinute--,r=>r.physical.moon.altDeg=-1,r=>r.overrides.push('simMoon')]){const wrong=structuredClone(good);mutate(wrong);assert.equal(api.admitViewingStill(wrong,args).ready,false,item.scene+' rejects stale/ineligible/divergent Moon');}
  const visible=structuredClone(good);visible.nodes.anticrep={...visible.nodes.anticrep,visible:true,display:'block'};visible.moon=null;assert.throws(()=>api.admitViewingStill(visible,args),error=>error.viewingVerdict==='FAIL'&&/anticrep/.test(error.message));
 }
});

test('viewing scoped still collector retains all63 entries, exact raw bindings, A2 deltas and pending judgments',async t=>{
 const x=await syntheticViewing(t,{scope:'s1-canvas'}),result=await api.collectViewingSupplement(x.context,x.adapters),entries=result.packet.entries.filter(e=>e.kind==='still');
 assert.equal(result.row.verdict,'OWNER',result.row.reason);assert.equal(result.packet.acquisitionStatus,'COMPLETE');assert.equal(result.packet.entries.length,63);assert.equal(entries.length,27);assert.equal(x.opened.length,63);assert.equal(x.seeks.length,36,'stills are initial fixed loads, not extra public-clock seeks');assert.equal(result.packet.entries.flatMap(e=>e.observations).length,153);
 for(const entry of entries){assert.equal(entry.observations.length,1);const observation=entry.observations[0];assert.equal(observation.actualElapsedMs,6000);assert.equal(observation.capture.meta.viewingKind,'still');assert.equal(observation.capture.meta.viewingStimulusDigest,api.sha256(api.stable(observation.stimulusBefore)));assert.ok(observation.stimulusAfter);if(entry.lunar)assert.ok(observation.capture.artifacts.moon);if(entry.role!=='baseline')assert.deepEqual(Object.keys(entry.comparison.regions),['host','refined','cloud']);}
 assert.equal(result.packet.visualVerdicts.physical,'OWNER');assert.equal(result.packet.visualVerdicts.experiential,'OWNER');
});

test('viewing native still readback executes actual DOM visibility and permission observations',async t=>{
 const vm=require('node:vm'),x=await syntheticViewing(t,{scope:'s1-canvas'}),item=x.context.cell.viewingSupplement.inventory.find(i=>i.scene==='crepuscular'&&i.role==='baseline'),subject=await x.context.openSubject('baseline',api.viewingOverrides(item));subject.item=item;const seed=syntheticStillReadback(subject),rect={left:0,top:0,width:20,height:20,right:20,bottom:20},cardRect={left:0,top:0,width:325,height:530,right:325,bottom:530},style={display:'block',visibility:'visible',opacity:'1'},card={getBoundingClientRect:()=>cardRect,style:{...style,getPropertyValue:key=>String(seed.permissions[key])},parentElement:null},selectors={'.c':card};
 for(const name of ['.sunbody','.sundogs','.sunpillar','.godray','.mhalo','.mparhelia','.mcorona','.anticrep'])selectors[name]={getBoundingClientRect:()=>rect,style:{...style,display:name==='.anticrep'?'none':'block'},parentElement:card};
 const frame={utcMs:subject.target,raster:{physicalState:seed.physical}},realm={document:{querySelector:key=>selectors[key]},getComputedStyle:element=>element.style,performance:{now:()=>6000},location:{pathname:'/index.html',search:'',hash:subject.fixture.hash}};realm.window={qaState:()=>({sunEl:seed.solarElevationDeg,weatherCandidate:{record:seed.weather},cache:{overrides:seed.overrides},moonTruth:seed.moon}),realSkyFrame:()=>frame,__r003bViewingIdentify:()=>1,__r003bFixture:{configuration:subject.fixture}};
 vm.createContext(realm);const read=()=>vm.runInContext('('+api.readViewingStillState.toString()+')()',realm),observed=read();assert.equal(observed.nodes.godray.visible,true);assert.equal(observed.nodes.anticrep.visible,false);assert.equal(observed.permissions['--ray'],.5);assert.equal(api.admitViewingStill(observed,{item,subject,publication:{frameId:1}}).ready,true);
 selectors['.godray'].style.opacity='0';const absent=read();assert.equal(absent.nodes.godray.effectiveOpacity,0);assert.equal(api.admitViewingStill(absent,{item,subject,publication:{frameId:1}}).ready,false);
});

test('viewing native still wait reaches its intended ineligible observation and terminates within its bound',async t=>{
 const x=await syntheticViewing(t,{scope:'s1-canvas'}),item=x.context.cell.viewingSupplement.inventory.find(i=>i.scene==='crepuscular'&&i.role==='baseline'),subject=await x.context.openSubject('baseline',api.viewingOverrides(item));subject.item=item;const publication=await x.adapters.read(subject),missing=syntheticStillReadback(subject);missing.nodes.godray.visible=false;let reads=0;subject.frame={evaluate:async fn=>{reads++;return fn===api.readViewingState?publication:missing;}};
 const previous=globalThis.performance,times=[0,1,31000];globalThis.performance={now:()=>times.shift()??31000};t.after(()=>{globalThis.performance=previous;});
 await assert.rejects(()=>api.viewingNativeAdapters().waitStill(subject,{item}),error=>error.viewingVerdict==='INCONCLUSIVE'&&/visible optic/.test(error.message)&&error.viewingObservation?.stimulus.nodes.godray.visible===false);assert.equal(reads,2,'the inactive optic readback was actually reached before timeout');
});

test('viewing still missing post-readback cannot complete and hidden-layer FAIL survives cleanup',async t=>{
 for(const fault of ['missing-after','unbound-raw','visible-anticrep']){
  const x=await syntheticViewing(t,{scope:'s1-canvas'}),read=x.adapters.stimulus,capture=x.adapters.capture;let reads=0;
  x.adapters.stimulus=async subject=>{const value=await read(subject);if(subject.item.scene==='sunrise'){reads++;if(fault==='missing-after'&&reads===2)return null;if(fault==='visible-anticrep')value.nodes.anticrep={...value.nodes.anticrep,display:'block',visible:true};}return value;};
  if(fault==='unbound-raw')x.adapters.capture=async args=>capture(args.meta.viewingKind==='still'?{...args,meta:{...args.meta,viewingStimulusDigest:'0'.repeat(64)}}:args);
  if(fault==='visible-anticrep'){const open=x.context.openSubject;x.context.openSubject=async(...args)=>{const subject=await open(...args),close=subject.close;subject.close=async()=>{await close();if(subject.item.kind==='still')throw Error('controlled still cleanup failed');};return subject;};}
  const result=await api.collectViewingSupplement(x.context,x.adapters);assert.notEqual(result.packet.acquisitionStatus,'COMPLETE',fault);assert.equal(result.packet.entries.length,63);assert.ok(result.packet.entries.some(e=>e.kind==='still'&&e.acquisitionStatus==='NOT RUN'));
  assert.match(result.row.reason,{'missing-after':/readback is missing/,'unbound-raw':/bind.*stimulus/,'visible-anticrep':/anticrep/}[fault]);if(fault!=='missing-after')assert.equal(result.row.verdict,'FAIL');
  if(fault==='visible-anticrep'){const later=x.events.slice(x.events.indexOf('still-ready:sunrise'));assert.ok(later.indexOf('checkpoint')<later.indexOf('close'));assert.equal(later.includes('archive'),false);const entry=result.packet.entries.find(e=>e.id==='still-sunrise-baseline');assert.ok(entry.errors.some(e=>/cleanup/.test(e.reason)));assert.equal(entry.stimulusReads[0].readback.nodes.anticrep.visible,true,'the acquired failure readback remains reviewable');}
 }
});

test('viewing still admission binds consumed Moon civil minute and all declared optical weather inputs',async t=>{
 const x=await syntheticViewing(t,{scope:'s1-canvas'}),item=x.context.cell.viewingSupplement.inventory.find(i=>i.scene==='lunar-corona'&&i.role==='baseline'),subject=await x.context.openSubject('baseline',api.viewingOverrides(item));subject.item=item;const good=syntheticStillReadback(subject),args={item,subject,publication:await x.adapters.read(subject)};
 const stale=structuredClone(good);stale.moon.lastConsumed.observation.expected.minute++;stale.moon.lastConsumed.observation.produced.minute++;assert.equal(api.admitViewingStill(stale,args).ready,false,'a matching self-reported pair cannot relabel the target civil minute');
 for(const key of ['temp','rh','dew','wind','vis']){const wrong=structuredClone(good);wrong.weather[key]=(wrong.weather[key]??0)+1;assert.equal(api.admitViewingStill(wrong,args).ready,false,key+' must match the actually requested physical fixture');}
});
