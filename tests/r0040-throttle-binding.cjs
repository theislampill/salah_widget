'use strict';
// Source-only receipt admission controls. No browser, device, or media process.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const perf=require('../tools/qa/r0040/performance.cjs');
const selector=require('../tools/qa/r0040/performance-selection.cjs');
const {canonical,sha256}=perf;
const candidate={commit:'a'.repeat(40),tree:'b'.repeat(40),productSha256:'c'.repeat(64),authoredSha256:'d'.repeat(64),instrumentSha256:'e'.repeat(64)};
function batch({iterations=1000,seed=17041,samples=3}={},factor=1){return {iterations,seed,checksum:1234,
  clock:'original-page-performance',scope:'fixed-work-page-main-thread-calibration',
  results:Array.from({length:samples},(_,i)=>({elapsed:(i+1)*factor,checksum:1234}))};}
function paired(rate){return {baseline:batch(),applied:batch({},rate),meanElapsedRatio:rate,ratioIsDiagnostic:true,effectiveHardwareFactorQualified:false};}
function rawFor({route='research',rate=1,engine='chromium'}={}){
  const sourceCellId=engine+'-research-source-control',cellId=route==='research'?sourceCellId:engine+'-performance-retained-'+rate+'x';
  const binding={schema:'r0040-performance-binding-v1',candidate:structuredClone(candidate),configSha256:'1'.repeat(64),measurementConfigSha256:'2'.repeat(64),
    planSha256:(route==='research'?'4':'3').repeat(64),researchPlanSha256:'4'.repeat(64),cellId,sourceCellId,engine,presentation:'retained',
    attemptId:'10000000-0000-4000-8000-000000000001',sourceSha256:'5'.repeat(64),parameterSha256:'6'.repeat(64),fixtureSha256:'7'.repeat(64),
    requestedRate:rate,metricSha256:perf.METRIC_SHA256,durationMs:32};
  if(route==='performance'){binding.selectionSha256='8'.repeat(64);binding.selectionInputSha256='9'.repeat(64);}
  const cpuThrottle={schema:'r0040-cpu-throttle-v1',engine,requestedRate:rate,appliedRate:rate,status:'APPLIED',binding:structuredClone(binding),
    method:rate===4?'cdp-Emulation.setCPUThrottlingRate':'fresh-owned-browser-default-1x',
    targetScope:'owned page main-thread; workers/GPU/physical device not established',
    calibration:route==='research'?{status:'NOT PERFORMED',reason:'baseline research census uses fresh owned default 1x; paired calibration is a performance-stage observation'}:paired(rate)};
  if(route==='performance')cpuThrottle.events=rate===4?[1,4].map(rate=>({command:'Emulation.setCPUThrottlingRate',rate,acknowledged:true})):[];
  return {schema:'r0040-performance-raw-v1',binding,cpuThrottle,interval:{start:0,end:32},clock:'original-page-performance',pageTimeOriginMs:999999,
    evidenceScope:'source-control',nativeQualified:false,humanQualified:false,ownerAccepted:false,activeWrapper:true,completedThrough:32,
    frameCount:2,callbackCount:2,overflow:{frames:0,callbacks:0},frames:[{id:0,t:0,callbackIds:[0],closed:true},{id:1,t:16,callbackIds:[1],closed:true}],
    callbacks:[{id:0,frameId:0,t:0,entered:1,exited:2,elapsed:1,error:false},{id:1,frameId:1,t:16,entered:17,exited:18,elapsed:1,error:false}]};
}
const summarize=raw=>perf.summarizePerformance(raw,{expectedBinding:raw.binding,interval:raw.interval});
test('bound research 1x and paired performance 1x/4x remain valid without inventing a calibration time origin',()=>{
  for(const input of [{route:'research',rate:1},{route:'performance',rate:1},{route:'performance',rate:4}]){
    const raw=rawFor(input),summary=summarize(raw);assert.equal(summary.status,'REVIEW REQUIRED');assert.equal(summary.p2Qualified,false);
    assert.equal(summary.evidenceScope,'source-control');assert.equal(summary.nativeQualified,false);
    if(input.route==='performance')assert.equal(Object.hasOwn(raw.cpuThrottle.calibration.baseline,'timeOrigin'),false);
    raw.pageTimeOriginMs+=1000000000;assert.equal(summarize(raw).status,'REVIEW REQUIRED','pre-navigation batch origin is not the post-navigation page origin');
  }
});
test('missing or stale inner applied-throttle identities refuse the current raw packet',()=>{
  const changes=[receipt=>delete receipt.binding,receipt=>{receipt.binding.attemptId='stale-attempt';},receipt=>{receipt.binding.sourceSha256='0'.repeat(64);},
    receipt=>{receipt.binding.candidate.commit='0'.repeat(40);},receipt=>{receipt.binding.configSha256='0'.repeat(64);},receipt=>{receipt.binding.planSha256='0'.repeat(64);},
    receipt=>{receipt.binding.metricSha256='0'.repeat(64);},receipt=>{receipt.binding.cellId='another-cell';}];
  for(const route of ['research','performance'])for(const change of changes){const raw=rawFor({route});change(raw.cpuThrottle);
    assert.throws(()=>summarize(raw),{code:'PERFORMANCE_THROTTLE'},route);}
});
test('saved paired calibration preserves original clock, scope, bounded workload and actual sample checks at both rates',()=>{
  const changes=[c=>{c.baseline.clock='unrelated-clock';},c=>{delete c.applied.clock;},c=>{c.applied.scope='unrelated-scope';},c=>{delete c.baseline.scope;},
    c=>{c.baseline.iterations=0;},c=>{c.baseline.iterations=c.applied.iterations=10000001;},c=>{c.baseline.seed=c.applied.seed=-1;},
    c=>{c.baseline.seed=c.applied.seed=0x100000000;},c=>{c.applied.seed++;},c=>{c.baseline.checksum=c.applied.checksum=-1;
      c.baseline.results.forEach(r=>r.checksum=-1);c.applied.results.forEach(r=>r.checksum=-1);},
    c=>{c.baseline.results=[];c.applied.results=[];},c=>{c.baseline.results=Array(101).fill({elapsed:1,checksum:1234});c.applied.results=structuredClone(c.baseline.results);},
    c=>{c.applied.results.pop();},c=>{c.baseline.results[0].elapsed=0;},c=>{c.applied.results[0].elapsed=NaN;},c=>{c.applied.results[0].checksum++;},
    c=>{c.meanElapsedRatio=99;},c=>{c.ratioIsDiagnostic=false;},c=>{c.effectiveHardwareFactorQualified=true;}];
  for(const rate of [1,4])for(const change of changes){const raw=rawFor({route:'performance',rate});change(raw.cpuThrottle.calibration);
    assert.throws(()=>summarize(raw),{code:'PERFORMANCE_THROTTLE'},'rate '+rate);}
});
test('NOT PERFORMED belongs only to the explicit research route and cannot mask contradictory paired data',()=>{
  for(const change of [r=>{delete r.cpuThrottle.calibration;},r=>{r.cpuThrottle.calibration.reason=' ';},
    r=>{r.cpuThrottle.calibration.baseline=batch();},r=>{r.cpuThrottle.calibration.status='COMPLETE';}]){
    const raw=rawFor();change(raw);assert.throws(()=>summarize(raw),{code:'PERFORMANCE_THROTTLE'});
  }
  for(const rate of [1,4]){const raw=rawFor({route:'performance',rate});raw.cpuThrottle.calibration={status:'NOT PERFORMED',reason:'not acquired'};
    assert.throws(()=>summarize(raw),{code:'PERFORMANCE_THROTTLE'});}
});
test('producer and saved-record reader share calibration acceptance without a source-control bypass',async()=>{
  for(const rate of [1,4]){
    const raw=rawFor({route:'performance',rate}),spec={iterations:1000,seed:17041,samples:3};let calls=0;
    const throttle=perf.createCpuThrottle({engine:'chromium',rate,calibration:spec,
      context:{newCDPSession:async()=>({send:async()=>{},detach:async()=>{}})},page:{evaluate:async()=>batch(spec,++calls===1?1:rate)}});
    throttle.receipt.binding=structuredClone(raw.binding);await throttle.apply();raw.cpuThrottle=structuredClone(throttle.receipt);
    assert.equal(summarize(raw).status,'REVIEW REQUIRED');await throttle.restore();
    const bad=perf.createCpuThrottle({engine:'chromium',rate,calibration:spec,
      context:{newCDPSession:async()=>({send:async()=>{},detach:async()=>{}})},page:{evaluate:async()=>({...batch(spec),clock:'unrelated-clock'})}});
    await assert.rejects(bad.apply(),{code:'CPU_CALIBRATION'});await bad.restore();
    raw.cpuThrottle.calibration.baseline.clock='unrelated-clock';assert.throws(()=>summarize(raw),{code:'PERFORMANCE_THROTTLE'});
  }
});
test('complete fresh raw file pins cannot launder stale inner throttle bindings into the retained census',t=>{
  const rawRoot=fs.mkdtempSync(path.join(os.tmpdir(),'r0040-throttle-census-'));t.after(()=>fs.rmSync(rawRoot,{recursive:true,force:true}));
  const engineOrder=['chromium'],engine='chromium',presentation='retained',planned=selector.expectedResearchCensus({engineOrder,engine,presentation});
  const expected={candidate,configSha256:'1'.repeat(64),measurementConfigSha256:'2'.repeat(64),engineOrder,engine,presentation,
    sourceSha256:'5'.repeat(64),parameterSha256ByCell:Object.fromEntries(planned.cells.map(c=>[c.id,sha256(canonical(c.fixture))])),metricSha256:perf.METRIC_SHA256,evidenceScope:'source-control'};
  const census={schema:'r0040-performance-census-v1',candidate,configSha256:expected.configSha256,measurementConfigSha256:expected.measurementConfigSha256,
    engineOrder,engine,presentation,researchPlanSha256:planned.researchPlanSha256,metricSha256:perf.METRIC_SHA256,evidenceScope:'source-control',entries:[]};
  for(const [i,cell] of planned.cells.entries()){
    const raw=rawFor(),durationMs=cell.durationSeconds*1000;
    raw.binding={...raw.binding,planSha256:planned.researchPlanSha256,researchPlanSha256:planned.researchPlanSha256,cellId:cell.id,sourceCellId:cell.id,attemptId:'source-control-attempt-'+i,
      durationMs,parameterSha256:expected.parameterSha256ByCell[cell.id],fixtureSha256:sha256(canonical(cell.fixture))};
    raw.cpuThrottle.binding=structuredClone(raw.binding);raw.interval.end=raw.completedThrough=durationMs;raw.frames[1].t=durationMs/2;
    raw.callbacks[1]={...raw.callbacks[1],t:durationMs/2,entered:durationMs/2+1,exited:durationMs/2+2};
    const name=i+'.json',bytes=JSON.stringify(raw);fs.writeFileSync(path.join(rawRoot,name),bytes);census.entries.push({cellId:cell.id,status:'COMPLETE',raw:{path:name,sha256:sha256(bytes)}});
  }
  const positive=selector.selectHeaviest({rawRoot,census,expected});assert.equal(positive.censusCount,48);assert.equal(positive.status,'COMPLETE_SCOPED_METRIC_CENSUS');
  for(const entry of census.entries){const file=path.join(rawRoot,entry.raw.path),raw=JSON.parse(fs.readFileSync(file));
    raw.cpuThrottle.binding.attemptId='stale-'+raw.binding.attemptId;raw.cpuThrottle.binding.sourceSha256='0'.repeat(64);raw.cpuThrottle.binding.candidate.commit='0'.repeat(40);
    const bytes=JSON.stringify(raw);fs.writeFileSync(file,bytes);entry.raw.sha256=sha256(bytes);}
  assert.throws(()=>selector.selectHeaviest({rawRoot,census,expected}),{code:'PERFORMANCE_THROTTLE'});
});
