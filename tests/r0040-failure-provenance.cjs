'use strict';
const {stopTest}=require('./r0040-stop-fixture.cjs');
// Source-only composition controls: real worker/controller/children and real
// journal bytes, with explicit native-interface fixtures. No browser or media.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const crypto=require('node:crypto'),assert=require('node:assert/strict');
const fixtureFile=path.join(__dirname,'r0040-native-worker.cjs');
const fixture=new Module(fixtureFile,module);fixture.filename=fixtureFile;fixture.paths=Module._nodeModulePaths(path.dirname(fixtureFile));
fixture._compile(fs.readFileSync(fixtureFile,'utf8').replace("const {test}=require('node:test');","const test=()=>{};")+
  '\nmodule.exports={harness,performanceHarness,api,cell,sample,observed};\n',fixtureFile);
const {harness,performanceHarness,api,cell,sample,observed}=fixture.exports;
const journalFile=path.join(__dirname,'../tools/qa/r0040/failure-journal.cjs');
const journal=require(journalFile),campaign=require('../tools/qa/r0040/campaign.cjs');
const journalPath=h=>path.join(h.attemptDir,'failure-journal.json');
const canonical=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);
const digest=value=>crypto.createHash('sha256').update(canonical(value)).digest('hex');
const copy=value=>JSON.parse(JSON.stringify(value));
const rows=()=>[{row:'R40-D4',status:'NOT RUN',reason:'killed control is not product acceptance'}];
const killed=()=>({status:'PASS',reason:'explicit negative control killed',rowResults:rows(),
  mutation:{name:'leanSignFlip',targetRow:'R40-D4',killed:true}});
function blankReport(request){return {status:'NOT RUN',scope:'source-control',nativeQualified:false,humanQualified:false,ownerAccepted:false,
  cellId:request.cell.id,engine:request.cell.engine,rowResults:rows()};}
function isolationEvent(){const reason='ISOLATION FAILURE: literal independent escape observation';return {
  kind:'isolation',phase:'environment-finish',reason,rowResults:rows(),observation:{error:reason}};}
function cpuEvent(phase='restore'){const error='literal independent CPU failure';
  const receipt=phase==='restore'?{restoration:{status:'FAILED',reason:error},release:{status:'NOT ATTEMPTED'}}:
    phase==='release'?{restoration:{status:'RESTORED',rate:1},release:{status:'FAILED',reason:error}}:
    {restoration:{status:'RESTORED',rate:1},release:{status:'NOT ATTEMPTED'}};
  return {kind:'cpu-instrument',phase,reason:'performance instrument CPU '+phase+' failed: '+error,rowResults:rows(),observation:{error,receipt}};}

async function childControl(requestFile){
  const request=JSON.parse(fs.readFileSync(requestFile)),h=harness({after(){}},request.cell);
  h.request=request;h.attemptDir=path.dirname(requestFile);h.dependencies.sourceIdentity=()=>request.identity;
  if(request.cell.fixture.leanSignFlip)h.setTerminal(observed({initial:sample({slant:142})}));
  const mode=process.env.R0040_PROVENANCE_CONTROL;
  if(mode==='isolation'||mode==='isolation-held'){
    const original=h.dependencies.createEnv;
    h.dependencies.createEnv=async options=>{const env=await original(options);
      env.finish=()=>{throw Error('ISOLATION FAILURE: literal independent escape after assessment');};return env;};
  }
  if(mode==='isolation-held'){
    const browser=await h.dependencies.loadPlaywright().chromium.launch({}),context=await browser.newContext({});
    context.close=async()=>{fs.writeFileSync(path.join(h.attemptDir,'cleanup-entered.json'),JSON.stringify({
      fixtureRoot:h.root,journalAlreadyPublished:fs.existsSync(journalPath(h))}));await new Promise(()=>{});};
  }
  try{const result=await api().runNativeWorker(request,h);process.exitCode=result.status==='FAIL'?2:0;}
  finally{fs.rmSync(h.root,{recursive:true,force:true});}
}
async function executeFixture(h,mode,options={}){
  const old=process.env.R0040_PROVENANCE_CONTROL;process.env.R0040_PROVENANCE_CONTROL=mode;
  try{return await campaign.executeCell(h.request.cell,h.attemptDir,
    {campaign:'phase1',engines:['chromium'],config:h.request.configSource.path,...options},h.request.identity,{workerPath:__filename});}
  finally{if(old===undefined)delete process.env.R0040_PROVENANCE_CONTROL;else process.env.R0040_PROVENANCE_CONTROL=old;}
}
async function waitForMarker(file){
  const until=Date.now()+10000;
  while(!fs.existsSync(file)){assert(Date.now()<until,'real child did not reach cleanup');await new Promise(resolve=>setTimeout(resolve,5));}
  return JSON.parse(fs.readFileSync(file));
}

// Independent literal producer: it never invokes the writer being tested.
function literalRecord(request,{version=2,kind='isolation',mutationKilled=true}={}){
  const causal=kind==='cpu-instrument'?cpuEvent():isolationEvent();
  const event={schema:'r0040-required-failure-v1',origin:kind==='cpu-instrument'?'owned-cpu-instrument':'owned-isolation',...causal};
  const failure={...blankReport(request),status:'FAIL',reason:event.reason,rowResults:copy(event.rowResults),
    mutation:{name:'leanSignFlip',targetRow:'R40-D4',killed:mutationKilled}};
  const record={schema:'r0040-observed-failure-v'+version,phase:version===1?'isolation':event.kind,
    observedAtUtc:'2026-12-01T00:00:00.000Z',binding:{requestSha256:digest(request),attemptId:request.attemptId,
      cellId:request.cell.id,engine:request.cell.engine,identity:copy(request.identity),planSha256:request.planSha256},failure};
  if(version===2){failure.requiredFailure=copy(event);record.event=event;record.eventSha256=digest(event);}
  record.failureSha256=digest(failure);return record;
}
function reseal(record){if(record.event)record.eventSha256=digest(record.event);record.failureSha256=digest(record.failure);return record;}
function putRecord(h,record){fs.writeFileSync(journalPath(h),JSON.stringify(record)+'\n');}
function loadJournal(source){const m=new Module(journalFile,module);m.filename=journalFile;m.paths=Module._nodeModulePaths(path.dirname(journalFile));
  m._compile(source,journalFile);return m.exports;}
function replaceEvent(record,event){record.phase=event.kind;record.event=copy(event);record.failure.requiredFailure=copy(event);
  if(event.kind==='cell-assessment')record.failure.assessment=copy(event.assessment);
  record.failure.reason=event.reason;record.failure.rowResults=copy(event.rowResults);return reseal(record);}
function replaceOne(source,from,to){assert.equal(source.split(from).length,2,'one explicit mutation site: '+from);return source.replace(from,to);}

if(process.argv[2]==='--request')childControl(process.argv[3]).catch(error=>{process.stderr.write(error.stack+'\n');process.exitCode=2;});
else{
  const {test}=require('node:test');
  test('F1 actual controller separates ordinary isolation, killed control and their composition',async t=>{
    const receipts=[];
    for(const [id,mode,expected] of [['dry-day','isolation','FAIL'],['sign-flip-mutant','none','PASS'],['sign-flip-mutant','isolation','FAIL']]){
      const h=harness(t,cell(id)),result=await executeFixture(h,mode);
      const terminal=JSON.parse(fs.readFileSync(path.join(h.attemptDir,'terminal.json')));
      receipts.push({id,mode,expected,h,result,terminal});
    }
    for(const {id,mode,expected,h,result,terminal} of receipts){
      assert.equal(result.status,expected,id+' '+mode+': '+result.reason);
      if(id==='sign-flip-mutant')assert.equal(terminal.mutation.killed,true,'control outcome remains visible');
      assert.equal(fs.existsSync(journalPath(h)),expected==='FAIL');
    }
    for(const {expected,h,result} of receipts){
      if(expected==='FAIL'){
        const saved=JSON.parse(fs.readFileSync(journalPath(h)));assert.equal(saved.schema,'r0040-observed-failure-v2');
        assert.equal(saved.event.kind,'isolation');assert.equal(result.recoveredFrom,'failure-journal');
        assert.equal(result.requiredFailure.kind,'isolation');assert.equal(result.nativeQualified,false);
      }
    }
  });
  test('F1 killed control plus isolation remains FAIL through cleanup interruption and later clock expiry',async t=>{
    const h=harness(t,cell('sign-flip-mutant'));h.setTerminal(observed({initial:sample({slant:142})}));
    const original=h.dependencies.createEnv;let observedFailure=false;
    h.dependencies.createEnv=async options=>{const env=await original(options);env.finish=()=>{observedFailure=true;
      throw Error('ISOLATION FAILURE: literal cleanup-boundary observation');};return env;};
    const browser=await h.dependencies.loadPlaywright().chromium.launch({}),context=await browser.newContext({});
    let durableAtFirstCleanup=false;context.close=async()=>{durableAtFirstCleanup=fs.existsSync(journalPath(h));throw Error('literal cleanup interruption');};
    h.dependencies.createNodeAttemptClock=()=>({original:{deadlineMonotonicMs:390000},
      read:()=>({withinWindow:!observedFailure,upperMonotonicMs:observedFailure?390001:0})});
    const result=await api().runNativeWorker(h.request,h);
    assert.equal(durableAtFirstCleanup,true);assert.equal(result.status,'FAIL');assert.equal(result.mutation.killed,true);
    assert.equal(result.assessment.status,'PASS');assert.equal(result.requiredFailure.kind,'isolation');
    assert.equal(result.finalOriginalClockSample.withinWindow,false);assert.match(result.cleanup.context,/cleanup interruption/);
    assert.equal(journal.readFailureJournal(h.attemptDir,h.request).status,'FAIL');
  });
  stopTest(test,()=>__filename,'failure-journal','F1 killed control isolation survives actual child kill, absent terminal and later resume',{timeout:15000},async t=>{
    const h=harness(t,cell('sign-flip-mutant')),out=path.join(h.root,'campaign'),controller=new AbortController();
    const options={campaign:'phase1',engines:['chromium'],config:h.request.configSource.path,out,cell:h.request.cell.id,diagnose:false};
    let oldFolder,oldBytes;
    let report=await campaign.runCampaign(options,{identity:h.request.identity,execute:async(selected,folder,opts,identity)=>{
      oldFolder=folder;const marker=path.join(folder,'cleanup-entered.json'),local={...h,attemptDir:folder,request:{...h.request,cell:selected,identity}};
      const running=executeFixture(local,'isolation-held',{...opts,signal:controller.signal});
      const emergency=setTimeout(()=>controller.abort(),10000);let receipt,result;
      try{receipt=await waitForMarker(marker);t.after(()=>fs.rmSync(receipt.fixtureRoot,{recursive:true,force:true}));}
      finally{clearTimeout(emergency);controller.abort();result=await running;}
      assert.equal(receipt.journalAlreadyPublished,true);
      assert.equal(result.status,'FAIL',result.reason);assert.equal(result.mutation.killed,true);assert.equal(result.requiredFailure.kind,'isolation');
      assert.equal(fs.existsSync(path.join(folder,'terminal.json')),false);oldBytes=fs.readFileSync(path.join(folder,'failure-journal.json'));
      // A controller interruption before its result write is represented by the
      // existing NOT RUN attempt. Resume must recover the actual child's journal.
      return {status:'NOT RUN',reason:'literal interruption before controller result write',scope:'source-control',rowResults:[]};
    }});
    assert.equal(report.cells.find(c=>c.id===options.cell).attempts[0].status,'NOT RUN');
    report=await campaign.runCampaign({...options,resume:true},{identity:h.request.identity,
      execute:async()=>({status:'PASS',scope:'source-control',reason:'later source control only',rowResults:rows()})});
    const attempts=report.cells.find(c=>c.id===options.cell).attempts;
    assert.equal(attempts[0].status,'FAIL');assert.equal(attempts[0].requiredFailure.kind,'isolation');
    assert.equal(attempts[0].mutation.killed,true);assert.equal(attempts[1].status,'PASS');assert.equal(report.historicalFailures.length,1);
    assert.deepEqual(fs.readFileSync(path.join(oldFolder,'failure-journal.json')),oldBytes,'resume preserves first-event bytes');
  });
  test('F1 actual CPU restoration, release and completion failures carry their own causal provenance',async t=>{
    for(const phase of ['restore','release','restoration/release completion']){
      const h=await performanceHarness(t);
      if(phase==='restore')h.restoreError=Error('literal restore failure');
      if(phase==='release')h.detach=()=>{throw Error('literal release failure');};
      if(phase==='restoration/release completion')h.detach=()=>new Promise(()=>{});
      const result=await api().runNativeWorker(h.request,h);assert.equal(result.status,'FAIL',phase+': '+result.reason);
      const saved=JSON.parse(fs.readFileSync(journalPath(h)));
      assert.equal(saved.event.kind,'cpu-instrument');assert.equal(saved.event.phase,phase);
      assert.equal(saved.event.origin,'owned-cpu-instrument');assert.equal(saved.failure.rowResults[0].row,'R40-P2');
      assert.equal(journal.readFailureJournal(h.attemptDir,h.request).status,'FAIL');
    }
  });
  test('F1 a prior killed assessment cannot suppress a separate CPU failure event',t=>{
    for(const phase of ['restore','release','restoration/release completion']){
      const h=harness(t,cell('sign-flip-mutant')),report=blankReport(h.request),outcome=journal.createMonotoneOutcome(report,{request:h.request,attemptDir:h.attemptDir});
      outcome.recordAssessment(killed());assert.equal(report.status,'PASS');assert.equal(fs.existsSync(journalPath(h)),false);
      outcome.observeFailure(cpuEvent(phase));outcome.transition({status:'NOT RUN',reason:'later interruption',rowResults:rows()});
      assert.equal(report.status,'FAIL');assert.equal(report.mutation.killed,true);assert.equal(report.assessment.status,'PASS');
      const recovered=journal.readFailureJournal(h.attemptDir,h.request);assert.equal(recovered.status,'FAIL');
      assert.equal(recovered.requiredFailure.kind,'cpu-instrument');assert.equal(recovered.requiredFailure.phase,phase);
    }
  });
  test('F1 only causal APIs may publish FAIL; a killed assessment is never a failure cause',t=>{
    const h=harness(t,cell('sign-flip-mutant')),report=blankReport(h.request),outcome=journal.createMonotoneOutcome(report,{request:h.request,attemptDir:h.attemptDir});
    assert.throws(()=>outcome.transition({status:'FAIL',reason:'no causal origin',rowResults:rows()}),/causal|FAILURE_JOURNAL/);
    assert.throws(()=>outcome.recordAssessment({...killed(),status:'FAIL'}),/killed|FAILURE_JOURNAL/);
    outcome.recordAssessment(killed());assert.equal(report.status,'PASS');assert.equal(fs.existsSync(journalPath(h)),false);
  });
  test('F1 first event and assessment snapshots are immutable and first FAIL dominates later outcomes',t=>{
    const h=harness(t,cell('sign-flip-mutant')),report=blankReport(h.request),outcome=journal.createMonotoneOutcome(report,{request:h.request,attemptDir:h.attemptDir});
    const assessment=killed(),event=isolationEvent();outcome.recordAssessment(assessment);outcome.observeFailure(event);
    const bytes=fs.readFileSync(journalPath(h));assessment.mutation.killed=false;event.reason='rewritten';event.rowResults[0].status='PASS';
    report.requiredFailure.reason='changed returned copy';report.assessment.mutation.killed=false;
    outcome.transition({status:'NOT RUN',reason:'late timeout',rowResults:[]});outcome.observeFailure(cpuEvent());
    assert.equal(report.status,'FAIL');assert.equal(report.mutation.killed,true);assert.equal(report.assessment.mutation.killed,true);
    assert.equal(report.requiredFailure.kind,'isolation');assert.match(report.reason,/independent escape/);
    assert.deepEqual(fs.readFileSync(journalPath(h)),bytes);assert.equal(journal.readFailureJournal(h.attemptDir,h.request).requiredFailure.kind,'isolation');
  });
  test('F1 old valid v1 receipt shapes remain readable without rewriting',t=>{
    const h=harness(t,cell('sign-flip-mutant'));
    for(const phase of ['cell-assessment','isolation'])for(const recordShape of ['ordinary','empty-rows','extra-fields','alternate-date']){
      const record=literalRecord(h.request,{version:1,mutationKilled:false});record.phase=phase;
      if(recordShape==='empty-rows')record.failure.rowResults=[];
      if(recordShape==='extra-fields'){record.extension={retained:true};record.failure.extension={retained:true};}
      if(recordShape==='alternate-date')record.observedAtUtc='December 1, 2026 00:00:00 GMT';
      reseal(record);putRecord(h,record);const before=fs.readFileSync(journalPath(h));
      assert.equal(journal.readFailureJournal(h.attemptDir,h.request).status,'FAIL',phase+' '+recordShape);
      assert.deepEqual(fs.readFileSync(journalPath(h)),before);
    }
    const killedLegacy=literalRecord(h.request,{version:1,mutationKilled:true});putRecord(h,killedLegacy);
    assert.throws(()=>journal.readFailureJournal(h.attemptDir,h.request),/killed/);
  });
  test('F1 independent v2 records admit separate failure origins despite earlier killed-control metadata',t=>{
    const h=harness(t,cell('sign-flip-mutant'));
    const records=[literalRecord(h.request)];
    const summary=literalRecord(h.request);summary.event.observation={summary:{allowedExternal:1}};
    summary.event.reason='ISOLATION FAILURE: non-loopback request escaped isolation';records.push(replaceEvent(summary,summary.event));
    for(const phase of ['restore','release','restoration/release completion']){
      const record=literalRecord(h.request,{kind:'cpu-instrument'});records.push(replaceEvent(record,
        {schema:'r0040-required-failure-v1',origin:'owned-cpu-instrument',...cpuEvent(phase)}));
    }
    const failed=literalRecord(h.request,{mutationKilled:false}),assessment={status:'FAIL',reason:'literal wrong sign',rowResults:[{row:'R40-D4',status:'FAIL'}]};
    records.push(replaceEvent(failed,{schema:'r0040-required-failure-v1',kind:'cell-assessment',origin:'native-cell-assessment',phase:'assessment',
      reason:assessment.reason,rowResults:assessment.rowResults,assessment}));
    for(const record of records){
      putRecord(h,record);const before=fs.readFileSync(journalPath(h));
      const result=journal.readFailureJournal(h.attemptDir,h.request);assert.equal(result.status,'FAIL');
      assert.equal(result.mutation.killed,record.failure.mutation.killed);assert.equal(result.requiredFailure.kind,record.event.kind);
      assert.deepEqual(fs.readFileSync(journalPath(h)),before);
    }
  });
  test('F1 v2 reader refuses causal/projection contradictions and stale binding without trusting ambient metadata',t=>{
    const h=harness(t,cell('sign-flip-mutant'));
    const mutations={
      origin:r=>{r.event.origin='expected-negative-control';r.failure.requiredFailure=copy(r.event);},
      phase:r=>{r.phase='cell-assessment';},
      'no-observation':r=>{r.event.observation={summary:{allowedExternal:0}};r.failure.requiredFailure=copy(r.event);},
      'ordinary-cleanup':r=>{r.event.observation={error:'ordinary cleanup exception'};r.failure.requiredFailure=copy(r.event);},
      'different-reason':r=>{r.failure.reason='different required failure';},
      'different-rows':r=>{r.failure.rowResults=[];},
      'different-event':r=>{r.failure.requiredFailure.phase='requestfinished';},
      'killed-as-cause':r=>{const a={...killed(),status:'FAIL'};r.event={schema:'r0040-required-failure-v1',kind:'cell-assessment',
        origin:'native-cell-assessment',phase:'assessment',reason:a.reason,rowResults:a.rowResults,assessment:a};
        r.phase='cell-assessment';r.failure.reason=a.reason;r.failure.rowResults=copy(a.rowResults);r.failure.requiredFailure=copy(r.event);},
      'stale-attempt':r=>{r.binding.attemptId=crypto.randomUUID();},
      'stale-request':r=>{r.binding.requestSha256='0'.repeat(64);},
      'stale-source':r=>{r.binding.identity.tree='f'.repeat(40);},
      'wrong-cell':r=>{r.failure.cellId='another-cell';},
      'qualified-failure':r=>{r.failure.nativeQualified=true;}
    };
    for(const [name,mutate] of Object.entries(mutations)){const record=literalRecord(h.request);mutate(record);reseal(record);putRecord(h,record);
      assert.throws(()=>journal.readFailureJournal(h.attemptDir,h.request),/FAILURE_JOURNAL/,name);}
    for(const field of ['failureSha256','eventSha256']){const record=literalRecord(h.request);record[field]='0'.repeat(64);putRecord(h,record);
      assert.throws(()=>journal.readFailureJournal(h.attemptDir,h.request),/digest/,field);}
    for(const phase of ['restore','release']){
      const record=literalRecord(h.request,{kind:'cpu-instrument'}),wrong=phase==='restore'?'release':'restore';
      const event={schema:'r0040-required-failure-v1',origin:'owned-cpu-instrument',...cpuEvent(wrong)};
      event.phase=phase;event.reason='performance instrument CPU '+phase+' failed: '+event.observation.error;
      replaceEvent(record,event);putRecord(h,record);assert.throws(()=>journal.readFailureJournal(h.attemptDir,h.request),/phase requires/,phase);
    }
    const noError=literalRecord(h.request,{kind:'cpu-instrument'});noError.event.observation.error='';
    replaceEvent(noError,noError.event);putRecord(h,noError);assert.throws(()=>journal.readFailureJournal(h.attemptDir,h.request),/CPU error/);
    const differentAssessment=literalRecord(h.request,{mutationKilled:false}),assessment={status:'FAIL',reason:'literal wrong sign',rowResults:[{row:'R40-D4',status:'FAIL'}]};
    replaceEvent(differentAssessment,{schema:'r0040-required-failure-v1',kind:'cell-assessment',origin:'native-cell-assessment',phase:'assessment',
      reason:assessment.reason,rowResults:assessment.rowResults,assessment});differentAssessment.failure.assessment=killed();
    reseal(differentAssessment);putRecord(h,differentAssessment);assert.throws(()=>journal.readFailureJournal(h.attemptDir,h.request),/assessment cause differs/);
  });
  test('F1 behavioural positives kill a seeded ambient killed-control veto',t=>{
    const h=harness(t,cell('sign-flip-mutant')),record=literalRecord(h.request);putRecord(h,record);
    const recover=reader=>assert.equal(reader.readFailureJournal(h.attemptDir,h.request).status,'FAIL');recover(journal);
    const source=replaceOne(fs.readFileSync(journalFile,'utf8'),'function validateCurrentFailure(failure,event){',
      "function validateCurrentFailure(failure,event){ need(failure.mutation?.killed!==true,'seeded ambient-control veto');");
    assert.throws(()=>recover(loadJournal(source)),/seeded ambient-control veto/);
  });
  test('F1 behavioural consistency refusal kills a seeded event/projection bypass',t=>{
    const h=harness(t,cell('sign-flip-mutant')),record=literalRecord(h.request);record.failure.reason='different required failure';reseal(record);putRecord(h,record);
    const refuse=reader=>assert.throws(()=>reader.readFailureJournal(h.attemptDir,h.request),/event differs from the failure projection/);refuse(journal);
    const source=replaceOne(fs.readFileSync(journalFile,'utf8'),
      'canonical(failure.requiredFailure)===canonical(event)&&failure.reason===event.reason&&canonical(failure.rowResults)===canonical(event.rowResults)','true');
    assert.throws(()=>refuse(loadJournal(source)),assert.AssertionError);
  });
  test('F1 behavioural cause refusal kills a seeded killed-assessment admission',t=>{
    const h=harness(t,cell('sign-flip-mutant')),record=literalRecord(h.request),assessment={...killed(),status:'FAIL'};
    replaceEvent(record,{schema:'r0040-required-failure-v1',kind:'cell-assessment',origin:'native-cell-assessment',phase:'assessment',
      reason:assessment.reason,rowResults:assessment.rowResults,assessment});putRecord(h,record);
    const refuse=reader=>assert.throws(()=>reader.readFailureJournal(h.attemptDir,h.request),/killed/);refuse(journal);
    let source=replaceOne(fs.readFileSync(journalFile,'utf8'),"assessment.mutation?.killed!==true||assessment.status==='PASS'",'true');
    source=replaceOne(source,"event.assessment.status==='FAIL'&&event.assessment.mutation?.killed!==true","event.assessment.status==='FAIL'");
    assert.throws(()=>refuse(loadJournal(source)),assert.AssertionError);
  });
  test('F1 behavioural dominance assertion kills a seeded late-status downgrade',t=>{
    const check=reader=>{const h=harness(t,cell('sign-flip-mutant')),report=blankReport(h.request),outcome=reader.createMonotoneOutcome(report,{request:h.request,attemptDir:h.attemptDir});
      outcome.recordAssessment(killed());outcome.observeFailure(isolationEvent());outcome.transition({status:'NOT RUN',reason:'later timeout',rowResults:[]});
      assert.equal(report.status,'FAIL');};check(journal);
    const source=replaceOne(fs.readFileSync(journalFile,'utf8'),'if(failed)return later(proposal);','if(false)return later(proposal);');
    assert.throws(()=>check(loadJournal(source)),assert.AssertionError);
  });
}
