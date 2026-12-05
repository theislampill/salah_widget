'use strict';
const {stopTest}=require('./r0040-stop-fixture.cjs');
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {spawnSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const modulePath = path.join(__dirname, '../tools/qa/r0040/campaign.cjs');
function api() { assert(fs.existsSync(modulePath), 'registered campaign driver must exist'); return require(modulePath); }
function temp(t) { const dir=fs.mkdtempSync(path.join(os.tmpdir(),'r40-campaign-')); t.after(()=>fs.rmSync(dir,{recursive:true,force:true})); return dir; }
const identity={commit:'a'.repeat(40),tree:'b'.repeat(40),productSha256:'c'.repeat(64),authoredSha256:'e'.repeat(64),instrumentSha256:'d'.repeat(64),configSha256:null};

function pointPins(root){
  const sha='a'.repeat(64);
  return {packageRoot:root,browsersRoot:root,packageSha256:sha,executableSha256:{chromium:sha,firefox:sha,webkit:sha}};
}

test('point observation selects only the unchanged G03 and G06 fixtures',()=>{
  const {parseArgs,planCells}=api();
  const options=parseArgs(['--campaign=observation','--engines=chromium','--list']);
  const rows=planCells(options);
  const phase1=planCells({campaign:'phase1',engines:['chromium']});
  assert.equal(rows.length,11);
  assert.equal(rows.filter(r=>r.acceptanceRows[0]==='R40-D5').length,9);
  assert.equal(rows.filter(r=>r.acceptanceRows[0]==='R40-D8').length,2);
  for(const {observationMethod,...row} of rows){
    assert.equal(observationMethod,'bounded-dom-cssom-v1');
    assert.deepEqual(row,phase1.find(original=>original.id===row.id));
  }
  assert.throws(()=>parseArgs(['--campaign=observation','--list','--diagnose']),/observation/i);
  assert.throws(()=>planCells({...options,cell:'chromium-ordinal-only-mutant'}),/unknown cell/);
});

test('point observation refuses a foreign or replaced programme lease',t=>{
  const {verifyObservationLease}=api(),root=temp(t);
  assert.equal(spawnSync('git',['init','-q'],{cwd:root}).status,0);
  const lock=path.join(root,'plans','codex-20261202','BROWSER.lock');
  fs.mkdirSync(path.dirname(lock),{recursive:true});
  const lease={owner:'R0040',pid:process.ppid,method:'bounded-dom-cssom-v1',nonce:'6a14ad8b-31d4-4e31-afc2-038073e7f310'};
  const config={schema:'r0040-native-observation-config-v1',reservationFile:lock,toolchain:pointPins(root)};
  const request={config,observationLease:lease};
  const writeRequest=packet=>{
    const raw=JSON.stringify(packet);
    fs.writeFileSync(path.join(root,'request.json'),raw);
    fs.writeFileSync(path.join(root,'job-launch.json'),JSON.stringify({schema:'r0040-point-job-v1',
      requestSha256:createHash('sha256').update(raw).digest('hex'), controllerPid:lease.pid,
      supervisorPid:process.ppid,workerPid:process.pid,assignedBeforeResume:true}));
  };
  // The real controller, supervisor and worker must be distinct; only PIDs
  // corresponding to this test process and its parent can attest the worker.
  lease.pid=process.ppid+1000000;
  writeRequest(request);
  fs.writeFileSync(lock,JSON.stringify(lease),{flag:'wx'});
  assert.doesNotThrow(()=>verifyObservationLease(request,root,root));
  assert.throws(()=>verifyObservationLease({config:{...config,reservationFile:path.join(root,'foreign.lock')},observationLease:lease},root,root),/programme BROWSER.lock/);
  assert.throws(()=>verifyObservationLease({config,observationLease:{...lease,pid:process.pid}},root,root),/lease/);
  fs.writeFileSync(lock,'replacement');
  assert.throws(()=>verifyObservationLease(request,root,root),/lease/);
  fs.writeFileSync(lock,JSON.stringify(lease));
  fs.writeFileSync(path.join(path.dirname(lock),'POPULATION.lock'),'other owner',{flag:'wx'});
  assert.throws(()=>verifyObservationLease(request,root,root),/competing.*lease/);
});

test('point lease release requires bound zero-process custody after the worker closes',t=>{
  const {readObservationTeardown,releaseObservationLock}=api(),dir=temp(t);
  const lock=path.join(dir,'BROWSER.lock'),leaseText='owned lease';
  fs.writeFileSync(lock,leaseText);
  const custody=new Set(['attempt']);
  assert.throws(()=>releaseObservationLock(lock,leaseText,custody),/unproved/);
  assert.equal(fs.readFileSync(lock,'utf8'),leaseText);
  const request=Buffer.from('{"attemptId":"attempt"}');
  const sha=createHash('sha256').update(request).digest('hex');
  fs.writeFileSync(path.join(dir,'request.json'),request);
  const common={schema:'r0040-point-job-v1',requestSha256:sha,controllerPid:process.pid,supervisorPid:123,workerPid:456,
    assignedBeforeResume:true};
  fs.writeFileSync(path.join(dir,'job-launch.json'),JSON.stringify(common));
  const file=path.join(dir,'job-teardown.json');
  const proven={...common,activeProcesses:0,workerExit:0,forced:false,cancelled:false,closed:true,error:null};
  for(const defect of [{activeProcesses:1},{requestSha256:'x'},{assignedBeforeResume:false},
    {supervisorPid:222},{workerPid:321},{workerExit:null},{closed:false},{error:'missing accounting'}]){
    fs.writeFileSync(file,JSON.stringify({...proven,...defect}));
    assert.throws(()=>readObservationTeardown(dir,sha,123),/custody|teardown/);
  }
  fs.writeFileSync(file,JSON.stringify(proven));
  assert.equal(readObservationTeardown(dir,sha,123).activeProcesses,0);
  custody.delete('attempt');
  fs.writeFileSync(lock,'foreign');
  assert.throws(()=>releaseObservationLock(lock,leaseText,custody),/changed/);
  fs.writeFileSync(lock,leaseText);
  releaseObservationLock(lock,leaseText,custody);
  assert.equal(fs.existsSync(lock),false);
});

if(process.platform==='win32'){
test('Windows console samples detach on refusal and stopped Job identities refuse PID reuse',
  t=>{
    const script=[
      'import hashlib, importlib.util, json, sys',
      'from pathlib import Path',
      'def load(name):',
      '    spec = importlib.util.spec_from_file_location(name, Path(sys.argv[1]) / (name + ".py"))',
      '    module = importlib.util.module_from_spec(spec)',
      '    spec.loader.exec_module(module)',
      '    return module',
      'observer = load("observe-owned-console")',
      'class Console:',
      '    attached = False',
      '    window = 100',
      '    def AttachConsole(self, pid):',
      '        assert not self.attached and pid == 4',
      '        self.attached = True',
      '        return True',
      '    def FreeConsole(self):',
      '        assert self.attached',
      '        self.attached = False',
      '        return True',
      '    def GetConsoleWindow(self): return self.window',
      '    def GetConsoleProcessList(self, pids, cap):',
      '        pids[0], pids[1] = 4, 5',
      '        return 2',
      '    def EnumWindows(self, callback, value): return True',
      '    def IsWindowVisible(self, window): return False',
      'observer.kernel = observer.user = console = Console()',
      'observer.image = lambda pid: "browser.exe" if pid == 5 else "node.exe"',
      'assert observer.sample_console(4, "browser.exe") == (100, False, {5}, [])',
      'assert not console.attached',
      'directory = Path(sys.argv[2])',
      'request = json.dumps({"observationLease": {"pid": 21}}).encode()',
      'digest = hashlib.sha256(request).hexdigest()',
      'launch = {"schema": "r0040-point-job-v1", "requestSha256": digest, "controllerPid": 21, "supervisorPid": 22, "workerPid": 23, "workerCreationFiletime": "13456789", "assignedBeforeResume": True}',
      '(directory / "request.json").write_bytes(request)',
      '(directory / "job-launch.json").write_text(json.dumps(launch))',
      'end = directory / "job-teardown.json"',
      'end.write_text("{")',
      'assert observer.read_teardown(end, launch) is None',
      'terminal = dict(launch, activeProcesses=0, closed=True, workerExit=0, forced=False, cancelled=False, error=None)',
      'end.write_text(json.dumps(dict(terminal, workerCreationFiletime="987654")))',
      'try: observer.read_teardown(end, launch)',
      'except RuntimeError: pass',
      'else: raise AssertionError("foreign terminal accepted")',
      'end.write_text(json.dumps(terminal))',
      'assert observer.read_teardown(end, launch)[0] == terminal',
      'end.unlink()',
      'observer.cancel(directory, None, None)',
      'observer.cancel(directory, dict(launch, workerCreationFiletime="987654"), 71)',
      'assert not (directory / "job-cancel").exists()',
      'observer.kernel.WaitForSingleObject = lambda handle, timeout: 258',
      'observer.cancel(directory, launch, 71)',
      'assert (directory / "job-cancel").is_file()',
      'console.window = 0',
      'try: observer.sample_console(4, "browser.exe")',
      'except RuntimeError as error: assert "lacks a console" in str(error)',
      'else: raise AssertionError("missing console was accepted")',
      'assert not console.attached',
      'job = load("observation-job")',
      'job.job_pids = lambda handle: [11, 12, 13]',
      'job._winapi.WaitForSingleObject = lambda handle, timeout: 258 if handle == 101 else 0',
      'old = {11: (101, {"pid": 11, "executable": "live.exe"}), 12: (102, {"pid": 12, "executable": "old.exe"})}',
      'stops = []',
      'job.record_stop(99, 125, "post-worker-drain", {"members": old, "errors": []}, stops)',
      'assert stops[0]["members"] == [{"pid": 11, "executable": "live.exe"}, {"pid": 12, "identity": "unverified"}, {"pid": 13, "identity": "unverified"}]',
      'assert not stops[0]["identityComplete"]',
    ].join('\n');
    const run=spawnSync('python',['-I','-B','-c',script,path.dirname(modulePath),temp(t)],{encoding:'utf8',windowsHide:true,timeout:5000});
    assert.equal(run.status,0,run.stderr);
  });

test('Windows point job proves normal exit and drains an inert surviving descendant',
  async t=>{
    const {executeCell,planCells}=api(),root=temp(t);
    const cell=planCells({campaign:'observation',engines:['chromium']})[0];
    const observationCustody=new Set();
    const consoleProbe=[
      'import ctypes as c, sys',
      'from ctypes import wintypes as w',
      'kernel, user = c.WinDLL("kernel32"), c.WinDLL("user32")',
      'kernel.GetConsoleWindow.restype = w.HWND',
      'user.IsWindowVisible.argtypes = [w.HWND]',
      'if len(sys.argv) == 2:',
      '    kernel.FreeConsole()',
      '    assert kernel.AttachConsole(int(sys.argv[1])), "worker has no attachable console"',
      'window = kernel.GetConsoleWindow()',
      'assert window and not user.IsWindowVisible(window), "expected an owned hidden console"',
      'print(window)',
    ].join('\n');
    for(const mode of ['healthy','orphan','crash','cancel']){
      const directory=path.join(root,mode);
      fs.mkdirSync(directory);
      const workerPath=path.join(directory,'inert-worker.cjs');
      fs.writeFileSync(workerPath,`const fs=require('node:fs'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const dir=path.dirname(process.argv[3]);
if(${JSON.stringify(mode)}==='healthy'){
  const args=['-I','-B','-c',${JSON.stringify(consoleProbe)}];
  const attached=spawnSync('python',[...args,String(process.pid)],{windowsHide:true,encoding:'utf8',timeout:4000});
  if(attached.status!==0)throw Error('hidden worker console: '+attached.stderr);
  // An implicit console child is safe to start only once the parent console is proven hidden.
  const inherited=spawnSync('python',args,{encoding:'utf8',timeout:4000});
  if(inherited.status!==0||inherited.stdout.trim()!==attached.stdout.trim())throw Error('hidden console inheritance: '+inherited.stderr);
}
if(${JSON.stringify(mode)}==='crash')process.exit(4);
if(${JSON.stringify(mode)}==='orphan'){
  const cleanEnv=Object.fromEntries(Object.entries(process.env).filter(([k])=>k!=='NODE_OPTIONS'&&!k.startsWith('SALAH_EVIDENCE_')));
  const child=spawn(process.execPath,['-e',"require('node:fs').writeFileSync(process.argv[1],String(process.pid));setInterval(()=>{},1000)",path.join(dir,'inert-ready')],{stdio:'ignore',windowsHide:true,detached:true,env:cleanEnv});
  const timer=setInterval(()=>{if(fs.existsSync(path.join(dir,'inert-ready'))){clearInterval(timer);child.unref();}},10);
  setTimeout(()=>{if(!fs.existsSync(path.join(dir,'inert-ready')))process.exit(6);},500).unref();
}
if(${JSON.stringify(mode)}==='cancel')setInterval(()=>{},1000);
fs.writeFileSync(path.join(dir,'terminal.json'),JSON.stringify({status:'PASS',scope:'source-control',rowResults:[]}));`);
      const controller=new AbortController();
      const savedEnv=mode==='cancel'?Object.fromEntries(Object.entries(process.env).filter(([k])=>k==='NODE_OPTIONS'||k.startsWith('SALAH_EVIDENCE_'))):null;
      if(savedEnv)for(const k of Object.keys(savedEnv))delete process.env[k];
      let result;
      try{
        const active=executeCell(cell,directory,{campaign:'observation',engines:['chromium'],observationCustody,signal:controller.signal},identity,{workerPath});
        if(mode==='cancel')controller.abort();
        result=await active;
      }finally{
        if(savedEnv)Object.assign(process.env,savedEnv);
      }
      assert.equal(result.status,mode==='healthy'?'PASS':'NOT RUN',mode+' '+JSON.stringify(result)+'\n'+
        fs.readFileSync(path.join(directory,'worker.log'),'utf8'));
      assert.equal(result.observationTeardown.activeProcesses,0);
      assert.equal(result.observationTeardown.forced,mode==='orphan'||mode==='cancel');
      assert.match(result.observationTeardown.workerCreationFiletime,/^[1-9][0-9]+$/);
      const censusFile=path.join(directory,'job-before-containment.json');
      if(result.observationTeardown.forced){
        const bytes=fs.readFileSync(censusFile);
        const packet=JSON.parse(bytes);
        assert.equal(createHash('sha256').update(bytes).digest('hex'),result.observationTeardown.containmentSha256);
        assert.equal(packet.requestSha256,result.observationTeardown.requestSha256);
        assert.equal(packet.workerPid,result.observationTeardown.workerPid);
        assert.equal(packet.workerCreationFiletime,result.observationTeardown.workerCreationFiletime);
        assert.equal(packet.stops[0].reason,mode==='orphan'?'post-worker-drain':'cancelled');
        const expectedPid=mode==='orphan'?Number(fs.readFileSync(path.join(directory,'inert-ready'),'utf8')):packet.workerPid;
        const member=packet.stops[0].members.find(row=>row.pid===expectedPid);
        assert.ok(member,`missing owned process ${expectedPid}`);
        assert.match(member.creationFiletime,/^[1-9][0-9]+$/);
        assert.equal(path.normalize(member.executable).toLowerCase(),path.normalize(process.execPath).toLowerCase());
      }else{
        assert.equal(fs.existsSync(censusFile),false);
      }
      assert.equal(observationCustody.size,0);
    }
  });
}

test('campaign accepts separated and equals CLI values, rejects unknown or stale selectors', () => {
  const {parseArgs,planCells}=api();
  assert.deepEqual(parseArgs(['--campaign','instrument','--out','pack','--engines','firefox,webkit','--diagnose']),
    parseArgs(['--campaign=instrument','--out=pack','--engines=firefox,webkit','--diagnose']));
  for(const args of [['--campaign=bad','--out=x'],['--campaign=phase1','--out=x','--engines=chrome'],['--campaign=phase1','--out=x','--typo'],['--campaign=phase1','--out=x','--engines=firefox,firefox']]) assert.throws(()=>parseArgs(args));
  assert.throws(()=>planCells({...parseArgs(['--campaign=phase1','--out=x']),cell:'does-not-exist'}),/unknown cell/);
});

test('diagnose executes every engine control despite earlier failure and retains consolidated report', async t => {
  const {runCampaign,parseArgs}=api(); const out=path.join(temp(t),'out'),seen=[];
  const report=await runCampaign(parseArgs(['--campaign=instrument','--out='+out,'--diagnose']),{identity,
    execute:async cell=>{seen.push(cell);if(cell.engine==='chromium')return {status:'FAIL',reason:'seeded control failure',rowResults:[]};return {status:'PASS',scope:'instrument-control',rowResults:[]};}});
  assert.equal(report.status,'FAIL');
  assert.deepEqual([...new Set(seen.map(x=>x.engine))],['chromium','firefox','webkit']);
  assert.equal(seen.length,report.cells.length);
  assert.equal(JSON.parse(fs.readFileSync(path.join(out,'report.json'))).status,'FAIL');
});

test('timeout remains NOT RUN, a single-cell resume appends, and stale inputs refuse', async t => {
  const {runCampaign,parseArgs,planCells}=api();const out=path.join(temp(t),'out');
  const base=parseArgs(['--campaign=phase1','--out='+out,'--engines=firefox']); const cell=planCells(base)[0].id;
  let report=await runCampaign({...base,cell},{identity,execute:async()=>{const e=Error('owned timeout');e.code='CELL_TIMEOUT';throw e;}});
  assert.equal(report.cells[0].attempts[0].status,'NOT RUN');
  report=await runCampaign({...base,cell,resume:true},{identity,execute:async()=>({status:'PASS',scope:'source-control',rowResults:[]})});
  assert.equal(report.cells[0].attempts.length,2);
  assert.equal(report.cells[0].attempts[0].reason,'owned timeout');
  assert.equal(report.cells[0].attempts[1].status,'PASS');
  await assert.rejects(runCampaign({...base,cell,resume:true},{identity:{...identity,productSha256:'e'.repeat(64)},execute:async()=>({status:'PASS'})}),/identity/);
});

test('ordinary campaign stops early on a decisive failure and leaves later cells NOT RUN', async t => {
  const {runCampaign,parseArgs}=api(); let calls=0;
  const report=await runCampaign(parseArgs(['--campaign=phase1','--out='+path.join(temp(t),'out')]),{identity,
    execute:async()=>{calls++;return {status:'FAIL',reason:'after-expiry pixels',rowResults:[]};}});
  assert.equal(calls,1);assert(report.cells.slice(1).every(c=>c.status==='NOT RUN'&&c.attempts.length===0));
});

test('duplicate or incomplete terminal worker output cannot become PASS', async t => {
  const {runCampaign,parseArgs}=api();
  const options=parseArgs(['--campaign=phase1','--out='+path.join(temp(t),'out'),'--engines=chromium']);
  const report=await runCampaign(options,{identity,execute:async()=>({status:'PASS'})});
  assert.equal(report.cells[0].status,'FAIL');assert.match(report.cells[0].attempts[0].reason,/terminal/);
});

test('T2 refuses missing pixels, wrong clock, gaps and the actual after-expiry continuation', () => {
  const {adjudicateExpiry}=api();
  const frames=[{id:1,t:0,authority:true,pixels:7},{id:2,t:16,authority:false,pixels:0},{id:3,t:32,authority:false,pixels:0}];
  const sample={clock:'original-page-performance',claimFrame:2,frames,mediaVerified:true,pixelReviewComplete:true};
  assert.equal(adjudicateExpiry(sample).status,'PASS');
  assert.equal(adjudicateExpiry({...sample,frames:frames.map(x=>x.id===2?{...x,pixels:3}:x)}).status,'FAIL');
  for(const altered of [{clock:'host-Date-relabelled'}, {mediaVerified:false}, {pixelReviewComplete:false}, {frames:frames.map(x=>({...x,pixels:null}))}, {frames:[frames[0],{...frames[1],t:70}, {...frames[2],t:86}]}])
    assert.notEqual(adjudicateExpiry({...sample,...altered}).status,'PASS');
});

test('cell census carries numeric mutants, both horizon paths and every declared research presentation',()=>{
  const {planCells}=api();const options={engines:['chromium'],diagnose:false,campaign:'phase1'};
  const phase=planCells(options);
  assert(phase.some(c=>c.fixture.leanSignFlip===true));assert(phase.some(c=>c.fixture.ordinalOnly===true));
  const horizon=phase.filter(c=>c.type==='horizon');assert.equal(horizon.length,4);
  assert.deepEqual(new Set(horizon.map(c=>c.fixture.horizon+':'+c.fixture.fallbackAltitude)),new Set(['sunrise:false','sunrise:true','sunset:false','sunset:true']));
  const t2=phase.find(c=>c.fixture.providerFailure);assert(t2.durationSeconds>=70);assert(t2.budgetSeconds>=390);
  const research=planCells({...options,campaign:'research'});
  for(const presentation of ['retained','physical','layered'])for(const block of ['day','twilight','moonlit','moonless'])for(const wind of [0,5])
    assert(research.some(c=>c.fixture.presentation===presentation&&c.fixture.block===block&&c.fixture.wind===wind&&c.fixture.condition==='dry'));
  assert.equal(new Set(research.map(c=>c.id)).size,research.length);
  for(const presentation of ['retained','physical','layered']){
    const d1=research.filter(c=>c.fixture.presentation===presentation&&c.acceptanceRows.includes('R40-D1'));
    assert.equal(d1.length,4);assert(d1.every(c=>c.durationSeconds===60));
  }
});

stopTest(test,()=>__filename,'campaign-interrupt','a real interrupted child leaves NOT RUN and the campaign cannot dispatch its next cell',async t=>{
  const {executeCell,runCampaign,parseArgs}=api();assert.equal(typeof executeCell,'function');
  const dir=temp(t),script=path.join(dir,'owned-sleep.cjs');fs.writeFileSync(script,'setInterval(()=>{},1000);\n');
  const controller=new AbortController();const attempt=path.join(dir,'attempt');fs.mkdirSync(attempt);
  const timer=setTimeout(()=>controller.abort(),250);t.after(()=>clearTimeout(timer));
  const result=await executeCell({id:'control',budgetSeconds:10},attempt,{...parseArgs(['--campaign=instrument','--out=unused']),signal:controller.signal},identity,{workerPath:script});
  assert.equal(result.status,'NOT RUN');assert.match(result.reason,/interrupt/);
  let calls=0;const aborted=new AbortController();
  const report=await runCampaign({...parseArgs(['--campaign=instrument','--out='+path.join(dir,'report')]),signal:aborted.signal},{identity,execute:async()=>{
    calls++;aborted.abort();return {status:'NOT RUN',scope:'source-control',rowResults:[],reason:'interrupted'};}});
  assert.equal(calls,1);assert.equal(report.interrupted,true);assert(report.cells.slice(1).every(c=>c.attempts.length===0));
});

test('source identity rejects untracked instruments and changed tracked files',t=>{
  const {sourceIdentity}=api(),dir=temp(t);
  function git(...args){const r=spawnSync('git',args,{cwd:dir,encoding:'utf8'});assert.equal(r.status,0,r.stderr);}
  for(const p of ['src/native/index.html','offline.html','index.html','GENERATED.json','tools/qa/r0040/helper.cjs','tools/qa/r0041/iso.cjs']){
    fs.mkdirSync(path.dirname(path.join(dir,p)),{recursive:true});fs.writeFileSync(path.join(dir,p),'fixture\n');}
  git('init','-q');git('add','.');git('-c','user.name=R0040 test','-c','user.email=r0040-test.invalid','commit','-qm','source identity fixture');
  const clean=sourceIdentity(null,dir);assert.equal(clean.commit.length,40);
  fs.writeFileSync(path.join(dir,'tools/qa/r0040/unbound.cjs'),'untracked\n');assert.throws(()=>sourceIdentity(null,dir),/dirty|untracked/);
  fs.unlinkSync(path.join(dir,'tools/qa/r0040/unbound.cjs'));fs.appendFileSync(path.join(dir,'src/native/index.html'),'changed\n');
  assert.throws(()=>sourceIdentity(null,dir),/dirty/);
});

test('resume refuses a deleted or changed immutable cell and keeps historical failures visible',async t=>{
  const {runCampaign,parseArgs}=api(),out=path.join(temp(t),'out');
  const options=parseArgs(['--campaign=instrument','--engines=chromium','--out='+out]);
  let r=await runCampaign(options,{identity,execute:async()=>({status:'FAIL',scope:'control',rowResults:[],reason:'retained failure'})});
  r=await runCampaign({...options,resume:true,cell:r.cells[0].id},{identity,execute:async()=>({status:'PASS',scope:'control',rowResults:[]})});
  assert.equal(r.historicalFailures.length,1);
  const disk=JSON.parse(fs.readFileSync(path.join(out,'report.json')));disk.cells.pop();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(disk));
  await assert.rejects(runCampaign({...options,resume:true},{identity,execute:async()=>({status:'PASS'})}),/immutable plan/);
});

test('worker request binds the complete plan in the selected engine order',async t=>{
  const {executeCell,parseArgs,planCells}=api(),dir=temp(t),attempt=path.join(dir,'attempt');fs.mkdirSync(attempt);
  const script=path.join(dir,'request-reader.cjs');
  fs.writeFileSync(script,"const fs=require('node:fs'),path=require('node:path');const p=process.argv[3],r=JSON.parse(fs.readFileSync(p));fs.writeFileSync(path.join(path.dirname(p),'terminal.json'),JSON.stringify({status:'PASS',scope:'source-control',rowResults:[],planSha256:r.planSha256}));\n");
  const options=parseArgs(['--campaign=instrument','--out=unused','--engines=webkit,chromium']);
  const cells=planCells(options),result=await executeCell(cells[0],attempt,options,identity,{workerPath:script});
  assert.equal(result.planSha256,createHash('sha256').update(JSON.stringify(cells)).digest('hex'));
});

test('resume refuses a stale current status and recovers a failure written before controller interruption',async t=>{
  const {runCampaign,parseArgs}=api(),out=path.join(temp(t),'out');
  const options=parseArgs(['--campaign=instrument','--out='+out,'--engines=chromium']);
  let report=await runCampaign(options,{identity,execute:async()=>({status:'NOT RUN',reason:'interrupted',scope:'control',rowResults:[]})});
  const reportFile=path.join(out,'report.json');report.cells[0].status='PASS';fs.writeFileSync(reportFile,JSON.stringify(report));
  await assert.rejects(runCampaign({...options,resume:true},{identity,execute:async()=>({status:'PASS',scope:'control',rowResults:[]})}),/status.*history/);
  report.cells[0].status='NOT RUN';delete report.cells[0].attempts[0].endedUtc;
  const attempt=report.cells[0].attempts[0],folder=path.join(out,attempt.folder),request={schema:'r0040-worker-request-v1',attemptId:attempt.attemptId,
    cell:api().planCells(options)[0],identity,planSha256:report.planSha256,config:null,configSource:null};
  fs.writeFileSync(path.join(folder,'request.json'),JSON.stringify(request));
  fs.writeFileSync(path.join(folder,'failure-journal.json'),JSON.stringify(failureFixture(request,'observed before controller stopped')));
  fs.writeFileSync(reportFile,JSON.stringify(report));
  report=await runCampaign({...options,resume:true,cell:report.cells[0].id},{identity,execute:async()=>({status:'PASS',scope:'control',rowResults:[]})});
  assert.equal(report.cells[0].attempts[0].status,'FAIL');
  assert.equal(report.historicalFailures.length,1);assert.match(report.historicalFailures[0].reason,/before controller stopped/);
});

// Independent literal producer for reader controls. It never calls the writer
// being tested, and no source-control receipt claims a native observation.
function failureFixture(request,reason='literal source-control wrong-sign observation'){
  const crypto=require('node:crypto');
  const canonical=value=>JSON.stringify(value,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
  const digest=value=>crypto.createHash('sha256').update(canonical(value)).digest('hex');
  const failure={status:'FAIL',reason,scope:'source-control',nativeQualified:false,humanQualified:false,ownerAccepted:false,
    cellId:request.cell.id,engine:request.cell.engine,rowResults:[{row:request.cell.acceptanceRows[0],status:'FAIL',reason:'literal wrong-sign control'}]};
  return {schema:'r0040-observed-failure-v1',phase:'cell-assessment',observedAtUtc:'2026-12-01T00:00:00.000Z',
    binding:{requestSha256:digest(request),attemptId:request.attemptId,cellId:request.cell.id,engine:request.cell.engine,identity:request.identity,planSha256:request.planSha256},
    failure,failureSha256:digest(failure)};
}
function sourceChild(dir,mode){
  const script=path.join(dir,'failure-child.cjs');
  const body="const fs=require('node:fs'),path=require('node:path');const input=process.argv[3],folder=path.dirname(input),request=JSON.parse(fs.readFileSync(input));"+
    'const make='+failureFixture.toString()+';const journal=make(request);'+
    (mode==='wrong-cell'?"journal.binding.cellId='another-cell';":mode==='wrong-attempt'?"journal.binding.attemptId='00000000-0000-4000-8000-000000000001';":
    mode==='wrong-identity'?"journal.binding.identity={...journal.binding.identity,tree:'f'.repeat(40)};":mode==='wrong-request'?"journal.binding.requestSha256='0'.repeat(64);":
    mode==='not-fail'?"journal.failure.status='PASS';":mode==='killed-mutant'?"journal.failure.mutation={name:'source-control',killed:true};":'')+
    "fs.writeFileSync(path.join(folder,'failure-journal.json'),"+(mode==='malformed'?"'{not-json'":"JSON.stringify(journal)")+");fs.writeFileSync(path.join(folder,'cleanup-entered'),'source control only');"+
    (mode==='interrupt'?"setInterval(()=>{},1000);":mode==='downgrade'?"fs.writeFileSync(path.join(folder,'terminal.json'),JSON.stringify({status:'NOT RUN',scope:'source-control',rowResults:[]}));process.exitCode=2;":"process.exitCode=2;");
  fs.writeFileSync(script,body);return script;
}

stopTest(test,()=>__filename,'campaign-journal','controller recovers the bound observed failure after real child kill, crash or downgraded terminal',async t=>{
  const {executeCell,parseArgs,planCells}=api();
  for(const mode of ['interrupt','crash','downgrade']){
    const dir=temp(t),attempt=path.join(dir,'attempt');fs.mkdirSync(attempt);
    const options=parseArgs(['--campaign=phase1','--out=unused','--engines=chromium']),cell=planCells(options).find(c=>c.id==='chromium-sign-180-270');
    const controller=new AbortController();
    const running=executeCell(cell,attempt,{...options,signal:controller.signal},identity,{workerPath:sourceChild(dir,mode)});
    if(mode==='interrupt'){
      const until=Date.now()+5000;while(!fs.existsSync(path.join(attempt,'cleanup-entered'))){assert(Date.now()<until,'child did not reach cleanup');await new Promise(resolve=>setTimeout(resolve,5));}
      controller.abort();
    }
    const result=await running;
    assert.equal(result.status,'FAIL',mode+': '+result.reason);assert.equal(result.scope,'source-control');
    assert.equal(result.nativeQualified,false);assert.equal(result.humanQualified,false);
    assert.equal(result.rowResults[0].status,'FAIL');assert(result.failureJournal?.sha256);
  }
});

test('controller refuses malformed, stale, mismatched or non-failure journals',async t=>{
  const {executeCell,parseArgs,planCells}=api();
  for(const mode of ['malformed','wrong-cell','wrong-attempt','wrong-identity','wrong-request','not-fail','killed-mutant']){
    const dir=temp(t),attempt=path.join(dir,'attempt');fs.mkdirSync(attempt);
    const options=parseArgs(['--campaign=phase1','--out=unused','--engines=chromium']),cell=planCells(options).find(c=>c.id==='chromium-sign-180-270');
    const result=await executeCell(cell,attempt,options,identity,{workerPath:sourceChild(dir,mode)});
    assert(fs.existsSync(path.join(attempt,'failure-journal.json')),'independent producer wrote its actual file');
    assert.equal(result.status,'NOT RUN',mode);assert.match(result.reason,/failure journal.*refus|FAILURE_JOURNAL/i,mode);
    assert.equal(result.failureJournal,undefined);
  }
});

test('resume recovers a journal stranded before terminal and retains it after a later successful attempt',async t=>{
  const {runCampaign,parseArgs,planCells}=api(),out=path.join(temp(t),'out');
  const options=parseArgs(['--campaign=phase1','--out='+out,'--engines=chromium']),cell=planCells(options)[0];
  let report=await runCampaign({...options,cell:cell.id},{identity,execute:async()=>({status:'NOT RUN',scope:'source-control',reason:'controller stopped',rowResults:[]})});
  const attempt=report.cells[0].attempts[0];attempt.attemptId=require('node:crypto').randomUUID();delete attempt.endedUtc;
  const folder=path.join(out,attempt.folder),request={schema:'r0040-worker-request-v1',attemptId:attempt.attemptId,cell,identity,
    planSha256:report.planSha256,config:null,configSource:null};
  fs.writeFileSync(path.join(folder,'request.json'),JSON.stringify(request));fs.writeFileSync(path.join(folder,'failure-journal.json'),JSON.stringify(failureFixture(request)));
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report));
  report=await runCampaign({...options,cell:cell.id,resume:true},{identity,execute:async()=>({status:'PASS',scope:'source-control',rowResults:[]})});
  assert.equal(report.cells[0].attempts[0].status,'FAIL');assert.equal(report.cells[0].attempts[1].status,'PASS');
  assert.equal(report.historicalFailures.length,1);assert.equal(report.cells[0].attempts[0].failureJournal?.path,'failure-journal.json');
  const old=JSON.parse(fs.readFileSync(path.join(folder,'failure-journal.json')));old.binding.attemptId=require('node:crypto').randomUUID();
  fs.writeFileSync(path.join(folder,'failure-journal.json'),JSON.stringify(old));
  await assert.rejects(runCampaign({...options,cell:cell.id,resume:true},{identity,execute:async()=>({status:'PASS',scope:'source-control',rowResults:[]})}),/FAILURE_JOURNAL|failure journal/i);
});
test('performance diagnose retains all eighteen arms after an earlier observed failure and six capability refusals',async t=>{
  const {runCampaign,parseArgs}=api(),options=parseArgs(['--campaign=performance','--diagnose','--out='+path.join(temp(t),'performance')]);
  const seen=[];const report=await runCampaign(options,{identity,execute:async cell=>{
    seen.push(cell.id);return {status:seen.length===1?'FAIL':cell.engine!=='chromium'&&cell.fixture.cpuRate===4?'NOT RUN':'REVIEW REQUIRED',
      scope:'source-control',reason:'literal scheduler control only',rowResults:[{row:'R40-P2',status:'NOT RUN'}],nativeQualified:false,humanQualified:false,ownerAccepted:false};
  }});
  assert.equal(seen.length,18);assert.equal(report.cells.filter(c=>c.status==='NOT RUN').length,6);
  assert.equal(report.cells.filter(c=>c.status==='FAIL').length,1);assert.equal(report.historicalFailures.length,1);
  assert.equal(report.campaign,'performance');assert(report.cells.every(c=>c.attempts.length===1));
});
