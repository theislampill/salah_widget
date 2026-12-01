'use strict';
// These controls exercise plan coverage, durable failure history and actual child lifecycle.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const planFile = path.resolve(__dirname, '../tools/qa/r003f_campaign_plan.cjs');
const runnerFile = path.resolve(__dirname, '../tools/qa/r003f_campaign.cjs');
function api(file) { assert.ok(fs.existsSync(file), 'campaign behavior is not implemented'); return require(file); }
const temp = t => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r003f-campaign-')); t.after(() => fs.rmSync(dir, {recursive:true,force:true})); return dir; };

test('phase 1 orders hidden sky, strap and buckle before costly baseline work in each engine', () => {
  const {createPlan} = api(planFile);
  const p = createPlan('phase1', {diagnose:true});
  assert.deepEqual([...new Set(p.jobs.map(j=>j.engine))], ['chromium','firefox','webkit']);
  for (const e of ['chromium','firefox','webkit']) {
    const jobs=p.jobs.filter(j=>j.engine===e);
    assert.deepEqual(jobs.slice(0,3).map(j=>j.kind), ['hidden','strap','buckle']);
    assert.ok(jobs.every(j=>j.timeoutMs<=900000));
  }
  assert.equal(p.gates.GF0, 'NOT_SATISFIED_BY_DIAGNOSE');
});

test('P1 preserves every arm, phase, sense, tier, engine and DPR despite a possible B0 choice', () => {
  const {createPlan,ARMS,PHASES}=api(planFile); const p=createPlan('p1');
  for(const engine of ['chromium','firefox','webkit']) for(const dpr of [1,2])
    for(const tier of ['initial','refined']) for(const f of PHASES) for(const wax of [false,true]) {
      const j=p.jobs.find(j=>j.kind==='clear'&&j.engine===engine&&j.dpr===dpr&&j.tier===tier&&j.scene.f===f&&j.scene.wax===wax);
      assert.ok(j, `${engine}/${dpr}/${tier}/${f}/${wax}`);
      assert.deepEqual(j.arms,ARMS);
    }
  assert.ok(p.jobs.some(j=>j.kind==='weather'&&j.scene.weather.visibility===5000&&j.scene.weather.humidity===90));
  assert.equal(new Set(p.jobs.map(j=>j.id)).size,p.jobs.length);
  for(const id of ['F-LEG-1','F-LEG-2','F-LEG-3','F-LEG-4','F-D','F-DB','F-INV-1','F-INV-2','F-INV-3','F-INV-4','F-INV-5','F-OUT-1','F-OUT-2','F-OUT-3','F-TR-1','F-TR-2','F-SURF','F-REG']) assert.ok(p.jobs.some(j=>j.rowIds.includes(id)),id);
});

test('literal repeat populations and both motion conditions cannot shrink to diagnose counts', () => {
  const {createPlan}=api(planFile);const p=createPlan('p1');
  assert.ok(p.jobs.filter(j=>j.kind==='strap').every(j=>j.repeatCount===10));
  assert.ok(p.jobs.filter(j=>j.kind==='buckle').every(j=>j.repeatCount===20));
  for(const engine of ['chromium','firefox']) for(const f of [.314,.99]) for(const rm of [false,true]) {
    assert.ok(p.jobs.some(j=>j.kind==='motion'&&j.engine===engine&&j.scene.f===f&&j.scene.reducedMotion===rm));
  }
});

test('valid equals syntax is accepted and unknown cells fail before creating an output directory', () => {
  const {parseOptions}=api(runnerFile);
  assert.equal(parseOptions(['--campaign=p1','--list']).campaign,'p1');
  assert.throws(()=>parseOptions(['--campaign=other','--list']),/campaign/);
});

test('durable attempt records retain an interrupted cell as NOT_RUN and allow a separate retry', t => {
  const dir=temp(t);const {RunLedger}=api(runnerFile);
  const binding={schemaVersion:1,campaign:'phase1',subject:'a'.repeat(40),planSha256:'b'.repeat(64)};
  let log=new RunLedger(dir,binding);log.begin('cell-one');
  log=new RunLedger(dir,binding,true);
  assert.equal(log.current('cell-one').state,'NOT_RUN');
  assert.match(log.current('cell-one').reason,/interrupt/);
  const a=log.begin('cell-one');log.end(a,{state:'PASS',rows:[]});
  assert.equal(log.attempts('cell-one').length,2);
  assert.equal(log.current('cell-one').state,'PASS');
});

test('a failed required observation survives a later successful retry in the same bound campaign', t => {
  const dir=temp(t);const {RunLedger}=api(runnerFile);
  const log=new RunLedger(dir,{schemaVersion:1,subject:'a',planSha256:'b',campaign:'phase1'});
  log.end(log.begin('x'),{state:'FAIL',rows:[{id:'F-INV-1',verdict:'FAIL'}]});
  log.end(log.begin('x'),{state:'PASS',rows:[{id:'F-INV-1',verdict:'PASS'}]});
  assert.equal(log.current('x').state,'FAIL');
  assert.equal(log.attempts('x').length,2);
});

test('resume rejects stale binding, malformed trailing data and altered evidence', t => {
  const dir=temp(t);const {RunLedger,hashFile}=api(runnerFile);const binding={schemaVersion:1,subject:'a',planSha256:'b',campaign:'phase1'};
  const log=new RunLedger(dir,binding);const file=path.join(dir,'frame.txt');fs.writeFileSync(file,'first');
  log.end(log.begin('x'),{state:'PASS',rows:[],artifacts:[{path:'frame.txt',sha256:hashFile(file)}]});
  assert.throws(()=>new RunLedger(dir,{...binding,subject:'other'},true),/binding/);
  fs.writeFileSync(file,'changed');assert.throws(()=>new RunLedger(dir,binding,true),/artifact/);
  fs.writeFileSync(file,'first');fs.appendFileSync(path.join(dir,'attempts.jsonl'),'{');
  assert.throws(()=>new RunLedger(dir,binding,true),/journal/);
});

test('diagnose executes all engines after the first control fails and consolidates the failure', async t => {
  const dir=temp(t);const {executeJobs,RunLedger}=api(runnerFile);
  const log=new RunLedger(dir,{schemaVersion:1,subject:'a',planSha256:'b',campaign:'phase1'});
  const seen=[];const jobs=['chromium','firefox','webkit'].map(engine=>({id:engine,engine}));
  const report=await executeJobs(jobs,log,async j=>{seen.push(j.engine);return {state:j.engine==='chromium'?'FAIL':'PASS',rows:[]};},{diagnose:true});
  assert.deepEqual(seen,['chromium','firefox','webkit']);assert.equal(report.state,'FAIL');
});

test('a real child timeout and crash produce NOT_RUN instead of a passed cell', async t => {
  const dir=temp(t);const {runChild}=api(runnerFile);
  const hung=await runChild(process.execPath,['-e','setInterval(()=>{},1000)'],{cwd:dir,timeoutMs:100,logPrefix:path.join(dir,'hung')});
  assert.equal(hung.state,'NOT_RUN');assert.equal(hung.timedOut,true);
  const crashed=await runChild(process.execPath,['-e','process.exit(7)'],{cwd:dir,timeoutMs:5000,logPrefix:path.join(dir,'crash')});
  assert.equal(crashed.state,'NOT_RUN');assert.equal(crashed.exitCode,7);
});

test('exit zero cannot replace missing row evidence or override a nested failure', () => {
  const {rowSummary}=api(runnerFile);
  assert.equal(rowSummary(['F-D'],[]).state,'INCONCLUSIVE');
  assert.equal(rowSummary(['F-D'],[{id:'F-D',verdict:'MEASURED'}]).state,'INCONCLUSIVE');
  assert.equal(rowSummary(['F-D'],[{id:'F-D',verdict:'PASS',measurements:{protectedD1:'FAIL'}}]).state,'FAIL');
});

test('an interrupted terminal measurement cannot erase its required failure', t => {
  const dir=temp(t);const {RunLedger}=api(runnerFile);const binding={schemaVersion:1,subject:'a',planSha256:'b',campaign:'phase1'};
  let log=new RunLedger(dir,binding);const attempt=log.begin('x');fs.mkdirSync(path.join(dir,attempt));
  fs.writeFileSync(path.join(dir,attempt,'measurement.json'),JSON.stringify({state:'FAIL',rows:[{id:'F-D',verdict:'FAIL'}]}));
  log=new RunLedger(dir,binding,true);assert.equal(log.current('x').state,'FAIL');
  log.end(log.begin('x'),{state:'PASS',rows:[]});assert.equal(log.current('x').state,'FAIL');
});

test('an exclusive campaign lock rejects a second operator and explicitly recovers a dead local owner', t => {
  const dir=temp(t);const {CampaignLock}=api(runnerFile);
  const first=new CampaignLock(dir);assert.throws(()=>new CampaignLock(dir),/active|locked/);first.release();
  fs.writeFileSync(path.join(dir,'campaign.lock'),JSON.stringify({pid:2147483647,hostname:os.hostname()}));
  assert.throws(()=>new CampaignLock(dir),/resume/);
  const recovered=new CampaignLock(dir,true);recovered.release();
});

test('completed failed cells are not rerun when collecting the rest of the required population', async t => {
  const dir=temp(t);const {executeJobs,RunLedger}=api(runnerFile);const log=new RunLedger(dir,{schemaVersion:1,subject:'a',planSha256:'b',campaign:'p1'});
  log.end(log.begin('first'),{state:'FAIL',rows:[{id:'F-D',verdict:'FAIL'}]});const seen=[];
  const r=await executeJobs([{id:'first'},{id:'second'}],log,async j=>{seen.push(j.id);return{state:'PASS',rows:[]};},{resume:true,continueAfterFailures:true});
  assert.deepEqual(seen,['second']);assert.equal(r.state,'FAIL');
});

test('the full population includes native controls, B0 causal pairs and ordinary live regression clips', () => {
  const {createPlan,recipes}=api(planFile);const p=createPlan('p1');
  for(const control of ['B2','NOCAP','per-pixel-floor','terminator-gamma','shifted-blend','step-blend','reverse-blend','forced-light','leaky-coverage','limb10','B4-worker-only','sky-tint1'])
    assert.ok(p.jobs.some(j=>j.control===control),'missing '+control);
  assert.ok(p.jobs.some(j=>j.kind==='strap'&&j.cohort&&j.arms.includes('B0')));
  assert.ok(p.jobs.some(j=>j.kind==='regression-motion'&&j.scene.motionRate===1));
  assert.ok(p.jobs.filter(j=>j.kind==='motion').every(j=>recipes(j)[0].timeoutMs===16000000));
  assert.ok(p.jobs.filter(j=>j.treatment==='moon_away').every(j=>recipes(j)[0].moonAway===true));
});

test('causal cohorts reuse only same-session B0 controls while retaining twenty different repeat identities per arm', () => {
  const {createPlan,recipes,ARMS}=api(planFile);const p=createPlan('p1');
  const group=p.jobs.filter(j=>j.kind==='buckle'&&j.cohort&&j.engine==='chromium'&&j.dpr===1&&j.raster==='default'&&j.scene.f===.85);
  assert.equal(group.length,20);assert.equal(new Set(group.map(j=>j.repeatIndex)).size,20);
  for(const job of group){assert.deepEqual(job.arms,ARMS);const cells=recipes(job);assert.equal(new Set(cells.map(c=>c.contextGroup)).size,1);assert.equal(cells.length,10);for(const arm of ARMS)assert.ok(cells.some(c=>c.id==='changed-b-'+arm.toLowerCase()&&c.arm===arm));}
});

test('instrument custody rejects a changed helper even when the product archive is unchanged', t => {
  const dir=temp(t), source=path.join(dir,'source');fs.mkdirSync(source);
  const {spawnSync}=require('node:child_process');const {bindInstruments}=api(runnerFile);
  const git=(args,input)=>{const r=spawnSync('git',['-C',dir,...args],{input,encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout.trim();};
  git(['init','--quiet']);fs.mkdirSync(path.join(dir,'tools','qa'),{recursive:true});
  fs.writeFileSync(path.join(dir,'tools','qa','helper.cjs'),'first\n');
  fs.writeFileSync(path.join(source,'helper.cjs'),'first\n');
  git(['add','tools/qa/helper.cjs']);const tree=git(['write-tree']);
  const bound=bindInstruments(dir,tree,source,['helper.cjs']);assert.match(bound['helper.cjs'],/^[0-9a-f]{64}$/);
  fs.writeFileSync(path.join(source,'helper.cjs'),'stale\n');
  assert.throws(()=>bindInstruments(dir,tree,source,['helper.cjs']),/instrument differs/);
});

test('interrupted acquisition retains an actual network failure before any measurement exists', t => {
  const dir=temp(t),{RunLedger}=api(runnerFile),binding={schemaVersion:1,subject:'a',planSha256:'b',campaign:'phase1'};
  let log=new RunLedger(dir,binding);const attempt=log.begin('x'),captures=path.join(dir,attempt,'captures');fs.mkdirSync(captures,{recursive:true});
  fs.writeFileSync(path.join(captures,'network.json'),JSON.stringify({ok:false,allowedOffLoopback:1,proofComplete:true}));
  log=new RunLedger(dir,binding,true);assert.equal(log.current('x').state,'FAIL');
});

test('one reduction sees newly generated sheets and the alias preserves exact Python report bytes', async t => {
  const dir=temp(t),{reduceCampaign}=api(runnerFile);const seen=[];
  const run=async(command,args)=>{
    if(args.includes('--sheets')){seen.push('sheets');fs.mkdirSync(path.join(dir,'viewing'));fs.writeFileSync(path.join(dir,'viewing','manifest.json'),'{}\n');return{exitCode:0};}
    seen.push('reduce');assert.ok(fs.existsSync(path.join(dir,'viewing','manifest.json')));
    const file=args[args.indexOf('--out')+1];fs.writeFileSync(file,'{"state":"OWNER","numeric":1.0}\n');return{exitCode:3};
  };
  const result=await reduceCampaign({output:dir,repo:dir,python:'fixture',sheets:true,run});
  assert.deepEqual(seen,['sheets','reduce']);assert.equal(result.state,'OWNER');
  assert.equal(fs.readFileSync(path.join(dir,'aggregate.json'),'utf8'),'{"state":"OWNER","numeric":1.0}\n');
  assert.equal(result.aggregation.sha256,api(runnerFile).hashFile(path.join(dir,result.aggregation.path)));
});

test('failed sheet generation withholds a passing reduction and successive publications use distinct files', async t => {
  const dir=temp(t),{reduceCampaign}=api(runnerFile),outputs=[];
  const run=async(command,args)=>{
    if(args.includes('--sheets'))return{exitCode:9};
    const file=args[args.indexOf('--out')+1];outputs.push(file);assert.ok(!fs.existsSync(file));
    fs.writeFileSync(file,'{"state":"PASS"}\n');return{exitCode:0};
  };
  const first=await reduceCampaign({output:dir,repo:dir,python:'fixture',sheets:true,run});
  assert.equal(first.state,'INCONCLUSIVE');
  await reduceCampaign({output:dir,repo:dir,python:'fixture',run});
  assert.equal(new Set(outputs).size,2);
});

test('P1 admission requires the durable current-receipt verifier, not a ready JSON alone', async t => {
  const dir=temp(t),{verifyPhase1Receipt}=api(runnerFile),file=path.join(dir,'aggregate-1.json');
  const phase1={phase1Ready:true,subject:{commit:'a'.repeat(40)},instruments:{helper:'b'.repeat(64)}};
  fs.writeFileSync(file,JSON.stringify(phase1));let calls=0;
  const run=async(command,args)=>{calls++;assert.ok(args.includes('--verify-phase1-receipt'));return{exitCode:4};};
  await assert.rejects(()=>verifyPhase1Receipt({file,subject:phase1.subject,instruments:phase1.instruments,python:'fixture',repo:dir,run}),/current.*receipt/);
  assert.equal(calls,1);
  const good=await verifyPhase1Receipt({file,subject:phase1.subject,instruments:phase1.instruments,python:'fixture',repo:dir,run:async()=>({exitCode:0})});
  assert.equal(good.phase1Ready,true);
  await assert.rejects(()=>verifyPhase1Receipt({file,subject:{commit:'c'.repeat(40)},instruments:phase1.instruments,python:'fixture',repo:dir,run:async()=>({exitCode:0})}),/subject differs/);
});

test('a refused aggregate publication keeps its diagnostic and a verified historical failure', async t => {
  const dir=temp(t),{reduceCampaign}=api(runnerFile);
  const run=async(command,args,{logPrefix})=>{
    fs.writeFileSync(logPrefix+'.stdout.log',JSON.stringify({state:'FAIL',phase1Ready:false,published:false,error:'verified required failure retained; later history malformed'})+'\n');
    fs.writeFileSync(logPrefix+'.stderr.log','');return{exitCode:2,timedOut:false};
  };
  const result=await reduceCampaign({output:dir,repo:dir,python:'fixture',run});
  assert.equal(result.state,'FAIL');assert.equal(result.reduction.diagnostic.published,false);
  assert.match(result.reduction.diagnostic.error,/failure retained/);
  assert.equal(fs.existsSync(path.join(dir,'aggregate.json')),false);
});

test('archive verification refuses a tree object presented as an immutable commit', t => {
  const dir=temp(t),repo=path.join(dir,'repo'),archive=path.join(dir,'archive');fs.mkdirSync(repo);fs.mkdirSync(archive);
  const {spawnSync}=require('node:child_process');
  const git=args=>{const result=spawnSync('git',['-C',repo,...args],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);return result.stdout.trim();};
  git(['init','--quiet']);fs.writeFileSync(path.join(repo,'one'),'same');fs.writeFileSync(path.join(archive,'one'),'same');
  git(['add','one']);const tree=git(['write-tree']);
  assert.throws(()=>api(runnerFile).verifyArchive(repo,tree,archive),/commit object/);
});

test('receipt admission holds the phase1 producer lease through verification and releases it on refusal', async t => {
  const dir=temp(t),{verifyPhase1Receipt,CampaignLock}=api(runnerFile),file=path.join(dir,'aggregate-1.json');
  const value={phase1Ready:true,subject:{commit:'a'.repeat(40)},instruments:{}};fs.writeFileSync(file,JSON.stringify(value));
  let observed=false;
  const run=async(command,args)=>{
    assert.throws(()=>new CampaignLock(dir),/active|locked/);
    const owner=JSON.parse(fs.readFileSync(path.join(dir,'campaign.lock'),'utf8'));
    assert.equal(args[args.indexOf('--producer-lease')+1],owner.nonce);observed=true;return{exitCode:2};
  };
  await assert.rejects(()=>verifyPhase1Receipt({file,subject:value.subject,instruments:{},python:'fixture',repo:dir,run}),/verification failed/);
  assert(observed);assert.equal(fs.existsSync(path.join(dir,'campaign.lock')),false);
});
