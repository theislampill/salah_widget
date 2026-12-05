'use strict';
// Source controls only. No Playwright browser or display is launched here.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
function api(){return require('../tools/qa/r0040/performance.cjs');}
function binding(durationMs=64,requestedRate=1){return {schema:'r0040-performance-binding-v1',candidate:{commit:'a'.repeat(40),tree:'b'.repeat(40),productSha256:'c'.repeat(64),authoredSha256:'d'.repeat(64),instrumentSha256:'e'.repeat(64)},
  configSha256:'1'.repeat(64),measurementConfigSha256:'2'.repeat(64),planSha256:(requestedRate===1?'4':'3').repeat(64),researchPlanSha256:'4'.repeat(64),
  cellId:requestedRate===1?'source-control':'source-control-performance-4x',sourceCellId:'source-control',engine:'chromium',presentation:'retained',attemptId:'10000000-0000-4000-8000-000000000001',
  sourceSha256:'5'.repeat(64),parameterSha256:'6'.repeat(64),fixtureSha256:'7'.repeat(64),requestedRate,metricSha256:api().METRIC_SHA256,durationMs};}
function rawFixture(){const b=binding();return {schema:'r0040-performance-raw-v1',binding:b,interval:{start:0,end:64},clock:'original-page-performance',pageTimeOriginMs:1000,
  cpuThrottle:{schema:'r0040-cpu-throttle-v1',engine:'chromium',requestedRate:1,appliedRate:1,method:'fresh-owned-browser-default-1x',status:'APPLIED',binding:structuredClone(b),
    calibration:{status:'NOT PERFORMED',reason:'baseline research census uses fresh owned default 1x; paired calibration is a performance-stage observation'}},
  evidenceScope:'source-control',nativeQualified:false,humanQualified:false,ownerAccepted:false,activeWrapper:true,completedThrough:64,frameCount:4,callbackCount:4,overflow:{frames:0,callbacks:0},
  frames:[{id:0,t:0,callbackIds:[0,1],closed:true},{id:1,t:16,callbackIds:[],closed:true},{id:2,t:32,callbackIds:[2],closed:true},{id:3,t:48,callbackIds:[3],closed:true}],
  callbacks:[{id:0,frameId:0,t:0,entered:1,exited:2,elapsed:1,error:false},{id:1,frameId:0,t:0,entered:3,exited:6,elapsed:3,error:false},
    {id:2,frameId:2,t:32,entered:33,exited:35,elapsed:2,error:false},{id:3,frameId:3,t:48,entered:49,exited:59,elapsed:10,error:false}]};}
function summarize(raw=rawFixture()){return api().summarizePerformance(raw,{expectedBinding:binding(),interval:raw.interval});}
test('literal mean/p95 uses per-original-frame sums, including idle frames, and keeps cadence separate',()=>{
  const s=summarize();assert.deepEqual(s.perRafCallbackElapsedMs,{count:4,sum:16,mean:4,p95:10,min:0,max:10});
  assert.deepEqual(s.callbackElapsedMs,{count:4,sum:16,mean:4,p95:10,min:1,max:10});
  assert.equal(s.rafIntervalMs.mean,16);assert.equal(s.rafIntervalMs.p95,16);
  assert.equal(s.fullFrameCostMeasured,false);assert.equal(s.p2Qualified,false);assert.equal(s.g9.status,'PROPOSED');
  assert.equal(s.device.status,'OUTSTANDING');assert.equal(s.nativeQualified,false);
});
test('nearest-rank p95 is neither the mean nor an interpolated percentile',()=>{
  const r=rawFixture();r.binding=binding(1600);r.cpuThrottle.binding=structuredClone(r.binding);r.interval.end=r.completedThrough=1600;r.frameCount=r.callbackCount=100;
  r.frames=Array.from({length:100},(_,id)=>({id,t:id*16,callbackIds:[id],closed:true}));
  r.callbacks=r.frames.map((f,id)=>({id,frameId:id,t:f.t,entered:f.t+1,exited:f.t+1+(id+1)/100,elapsed:(id+1)/100,error:false}));
  const s=api().summarizePerformance(r,{expectedBinding:r.binding,interval:r.interval});
  assert(Math.abs(s.perRafCallbackElapsedMs.mean-0.505)<1e-12);assert.equal(s.perRafCallbackElapsedMs.p95,0.95);
});
test('zero, missing, duplicate, reordered, overflow and nonmonotonic observations refuse qualification',()=>{
  const mutations=[r=>{r.frames=[];r.frameCount=0;},r=>{r.callbacks=[];r.callbackCount=0;},r=>{r.callbacks.forEach(c=>{c.exited=c.entered;c.elapsed=0;});},
    r=>r.frames.splice(1,1),r=>{r.frames[2].id=1;},r=>{r.frames[2].t=10;},r=>{r.callbacks[1].id=0;},r=>r.callbacks.pop(),
    r=>r.frames[0].callbackIds.pop(),r=>{r.callbacks[1].entered=0;},r=>{r.callbacks[0].elapsed=99;},r=>{r.callbacks[0].error=true;},
    r=>{r.overflow.callbacks=1;},r=>{r.completedThrough=48;},r=>{r.activeWrapper=false;}];
  for(const mutate of mutations){const r=rawFixture();mutate(r);assert.throws(()=>summarize(r),/PERFORMANCE_/);}
});
test('candidate, config, plan, metric, interval and throttle identities cannot be substituted',()=>{
  for(const field of ['configSha256','planSha256','metricSha256','requestedRate','attemptId']){
    const r=rawFixture();r.binding[field]=field==='requestedRate'?4:'changed';assert.throws(()=>summarize(r),/PERFORMANCE_BINDING/);
  }
  const r=rawFixture();r.interval.end=63;assert.throws(()=>summarize(r),/PERFORMANCE_COVERAGE/);
});
test('real slow cadence remains measured performance data instead of an L1 capture refusal',()=>{
  const r=rawFixture();r.binding=binding(128,4);r.interval.end=r.completedThrough=128;
  r.cpuThrottle={...r.cpuThrottle,binding:structuredClone(r.binding),requestedRate:4,appliedRate:4,method:'cdp-Emulation.setCPUThrottlingRate',events:[{command:'Emulation.setCPUThrottlingRate',rate:1,acknowledged:true},{command:'Emulation.setCPUThrottlingRate',rate:4,acknowledged:true}],
    calibration:{baseline:{iterations:1,seed:1,checksum:3,clock:'original-page-performance',scope:'fixed-work-page-main-thread-calibration',results:[{elapsed:1,checksum:3}]},
      applied:{iterations:1,seed:1,checksum:3,clock:'original-page-performance',scope:'fixed-work-page-main-thread-calibration',results:[{elapsed:4,checksum:3}]},
      meanElapsedRatio:4,ratioIsDiagnostic:true,effectiveHardwareFactorQualified:false}};
  r.frames.forEach(f=>{f.t*=2;});r.callbacks.forEach(c=>{const shift=c.t;c.t*=2;c.entered+=shift;c.exited+=shift;});
  const s=api().summarizePerformance(r,{expectedBinding:r.binding,interval:r.interval});
  assert.equal(s.rafIntervalMs.mean,32);assert.equal(s.perRafCallbackElapsedMs.mean,4);assert.equal(s.p2Qualified,false);
});
test('sampler forwards original timestamps and excludes native marker/observer callbacks',()=>{
  const {installPerformanceProbe}=api(),pending=new Map();let serial=0,now=0;
  const raf=callback=>{pending.set(++serial,callback);return serial;},cancel=id=>pending.delete(id);
  const sandbox={performance:{now:()=>now,timeOrigin:1000},Map,Number,Array,Math,Reflect};sandbox.window=sandbox;sandbox.top=sandbox;
  sandbox.requestAnimationFrame=raf;sandbox.cancelAnimationFrame=cancel;sandbox.__r40OriginalRaf=raf;
  vm.runInNewContext('('+installPerformanceProbe.toString()+')',sandbox)({binding:binding(32),cancelOriginal:cancel});
  sandbox.__r40Performance.arm({durationMs:32,preRollMs:0});let originalStamp;
  sandbox.requestAnimationFrame(t=>{originalStamp=t;now+=5;});sandbox.__r40OriginalRaf(()=>{now+=1;});
  const tick=t=>{now=t;const batch=[...pending.values()];pending.clear();for(const callback of batch)callback(t);};
  tick(0);tick(16);tick(32);
  const raw=sandbox.__r40Performance.snapshot();assert.equal(originalStamp,0);assert.equal(raw.callbacks.length,1);assert.equal(raw.callbacks[0].elapsed,5);
  assert.equal(raw.frames.length,2);assert.equal(raw.clock,'original-page-performance');assert.equal(raw.interval.end,32);
  sandbox.__r40Performance.restore();assert.equal(sandbox.requestAnimationFrame,raf);
});
test('unsupported 4x engines refuse explicitly; fresh owned 1x engines remain supported',async()=>{
  for(const engine of ['firefox','webkit']){
    const capability=api().cpuCapability(engine,4);assert.equal(capability.supported,false);assert.match(capability.reason,/CDP|adapter/);
    let used=false;const t=api().createCpuThrottle({engine,rate:4,context:{newCDPSession(){used=true;}},page:{}});
    await assert.rejects(t.apply(),/CPU_THROTTLE_UNSUPPORTED/);assert.equal(used,false);
    assert.equal(api().cpuCapability(engine,1).supported,true);
  }
});
test('actual protocol order applies 4x, retains calibration and restores 1x before detaching',async()=>{
  const events=[],sample={iterations:1000,seed:1,clock:'original-page-performance',scope:'fixed-work-page-main-thread-calibration',results:[{elapsed:2,checksum:123},{elapsed:3,checksum:123},{elapsed:4,checksum:123}],checksum:123};
  const session={send:async(method,args)=>{events.push([method,args.rate]);return{};},detach:async()=>events.push(['detach'])};
  const t=api().createCpuThrottle({engine:'chromium',rate:4,context:{newCDPSession:async()=>session},
    page:{evaluate:async()=>structuredClone(sample)},calibration:{iterations:1000,seed:1,samples:3}});
  const applied=await t.apply();assert.equal(applied.requestedRate,4);assert.equal(applied.appliedRate,4);assert.equal(applied.workerThrottlingVerified,false);
  assert.equal(applied.calibration.baseline.results.length,3);assert.equal(applied.calibration.applied.results.length,3);
  const released=await t.restore();assert.equal(released.restoration.status,'RESTORED');assert.equal(released.release.status,'RELEASED');
  assert.deepEqual(events,[['Emulation.setCPUThrottlingRate',1],['Emulation.setCPUThrottlingRate',4],['Emulation.setCPUThrottlingRate',1],['detach']]);
});
test('a sample failure still restores and releases; restore failure cannot report success',async()=>{
  const events=[];let sends=0;
  const t=api().createCpuThrottle({engine:'chromium',rate:4,context:{newCDPSession:async()=>({
    send:async(_m,a)=>{events.push(a.rate);if(++sends===3)throw Error('literal restore refusal');},detach:async()=>events.push('detach')})},
    page:{evaluate:async()=>({iterations:1,seed:1,clock:'original-page-performance',scope:'fixed-work-page-main-thread-calibration',checksum:3,results:[{elapsed:1,checksum:3}]})},calibration:{iterations:1,seed:1,samples:1}});
  await t.apply();await assert.rejects(t.restore(),/restore refusal/);assert.deepEqual(events,[1,4,1,'detach']);
  assert.equal(t.receipt.restoration.status,'FAILED');assert.equal(t.receipt.release.status,'RELEASED');
});
test('performance stage enumerates all eighteen arms and diagnose keeps the requested stage',()=>{
  const {planCells}=require('../tools/qa/r0040/campaign-plan.cjs'),{parseArgs}=require('../tools/qa/r0040/campaign.cjs');
  const options={campaign:'performance',engines:['chromium','firefox','webkit'],diagnose:false};
  const planned=planCells(options);assert.equal(planned.length,18);
  assert.equal(planned.filter(c=>c.fixture.cpuRate===4&&c.engine!=='chromium').length,6);
  assert(planned.every(c=>c.type==='performance'&&c.durationSeconds===60&&c.budgetSeconds===390&&c.acceptanceRows.includes('R40-P2')));
  assert.equal(planCells({...options,diagnose:true}).length,18);
  assert.equal(parseArgs(['--campaign=performance','--out=unused','--diagnose']).campaign,'performance');
});
test('sampler sealing exposes bounded immutable chunks and retains the closing cadence interval',()=>{
  const {installPerformanceProbe}=api(),pending=new Map();let serial=0,now=0;
  const raf=cb=>{pending.set(++serial,cb);return serial;},cancel=id=>pending.delete(id);
  const sandbox={performance:{now:()=>now,timeOrigin:1000},Map,Number,Array,Math};sandbox.window=sandbox;sandbox.top=sandbox;
  sandbox.requestAnimationFrame=raf;sandbox.__r40OriginalRaf=raf;
  vm.runInNewContext('('+installPerformanceProbe.toString()+')',sandbox)({binding:binding(32),cancelOriginal:cancel});
  sandbox.__r40Performance.arm({durationMs:32,preRollMs:0});
  sandbox.requestAnimationFrame(()=>{now+=2;});
  for(const t of [0,16,48]){now=t;const batch=[...pending.values()];pending.clear();for(const fn of batch)fn(t);}
  const header=sandbox.__r40Performance.seal();assert(!Object.hasOwn(header,'frames'));assert.equal(header.frameCount,2);
  assert.throws(()=>sandbox.__r40Performance.chunk({kind:'callbacks',offset:0,count:129}),/bound|chunk/);
  const r={...header,frames:Array.from(sandbox.__r40Performance.chunk({kind:'frames',offset:0,count:128})),
    callbacks:Array.from(sandbox.__r40Performance.chunk({kind:'callbacks',offset:0,count:128})),
    cpuThrottle:{...rawFixture().cpuThrottle,binding:binding(32)},
    evidenceScope:'source-control',nativeQualified:false,humanQualified:false,ownerAccepted:false};
  const s=api().summarizePerformance(r,{expectedBinding:binding(32),interval:header.interval});
  assert.equal(s.rafIntervalMs.p95,32,'the last frame-to-closing-boundary delay is not discarded');
  assert.equal(s.rafIntervalMs.count,2);
});
test('CPU restoration failure is reported synchronously before a blocked detach can erase it',async()=>{
  let enter,release,observed=false,sends=0;const entered=new Promise(r=>{enter=r;}),gate=new Promise(r=>{release=r;});
  const throttle=api().createCpuThrottle({engine:'chromium',rate:4,
    context:{newCDPSession:async()=>({send:async()=>{if(++sends===3)throw Error('literal restore failure');},detach:()=>{enter();return gate;}})},
    page:{evaluate:async()=>({iterations:1,seed:1,checksum:3,clock:'original-page-performance',scope:'fixed-work-page-main-thread-calibration',results:[{elapsed:1,checksum:3}]})},
    calibration:{iterations:1,seed:1,samples:1},onFailure:event=>{observed=true;assert.equal(event.phase,'restore');}});
  await throttle.apply();const restoring=throttle.restore();await entered;
  try{assert.equal(observed,true,'failure callback must occur before detach awaits');}finally{release();await assert.rejects(restoring,/restore failure/);}
});
test('requested slowdown cannot replace actual applied protocol/calibration evidence',()=>{
  for(const mutate of [r=>delete r.cpuThrottle,r=>{r.cpuThrottle.appliedRate=4;},r=>{r.cpuThrottle.status='PENDING';},r=>{r.cpuThrottle.engine='firefox';}]){
    const raw=rawFixture();mutate(raw);assert.throws(()=>summarize(raw),/PERFORMANCE_THROTTLE/);
  }
  const raw=rawFixture();raw.binding=binding(64,4);raw.cpuThrottle={...raw.cpuThrottle,requestedRate:4,appliedRate:4,method:'cdp-Emulation.setCPUThrottlingRate'};
  assert.throws(()=>api().summarizePerformance(raw,{expectedBinding:raw.binding,interval:raw.interval}),/PERFORMANCE_THROTTLE/);
});
test('a separate monotonic callback clock cannot masquerade as the original rAF clock',()=>{
  for(const offset of [-100000,100000]){const raw=rawFixture();for(const c of raw.callbacks){c.entered+=offset;c.exited+=offset;}
    assert.throws(()=>summarize(raw),/PERFORMANCE_CLOCK_ASSOCIATION/);}
});
test('failure in calibration after setting 4x still restores 1x and detaches',async()=>{
  const events=[];let count=0;const throttle=api().createCpuThrottle({engine:'chromium',rate:4,
    context:{newCDPSession:async()=>({send:async(_m,a)=>events.push(a.rate),detach:async()=>events.push('detach')})},
    page:{evaluate:async()=>{if(++count===2)throw Error('literal applied calibration unavailable');return {iterations:1,seed:1,clock:'original-page-performance',scope:'fixed-work-page-main-thread-calibration',checksum:3,results:[{elapsed:1,checksum:3}]};}},
    calibration:{iterations:1,seed:1,samples:1}});
  await assert.rejects(throttle.apply(),/applied calibration unavailable/);await throttle.restore();assert.deepEqual(events,[1,4,1,'detach']);
});
test('executed synthetic multiplier and no-op 4x command defects are killed by independent numerical/protocol oracles',async()=>{
  const file=path.resolve(__dirname,'../tools/qa/r0040/performance.cjs'),source=fs.readFileSync(file,'utf8');
  const mutate=(from,to)=>{assert.equal(source.split(from).length,2,'one exact seeded defect target');const changed=new Module(file,module);
    changed.filename=file;changed.paths=Module._nodeModulePaths(path.dirname(file));changed._compile(source.replace(from,to),file);return changed.exports;};
  const multiplied=mutate('mean:sum/values.length','mean:4*sum/values.length'),raw=rawFixture();
  assert.throws(()=>assert.equal(multiplied.summarizePerformance(raw,{expectedBinding:raw.binding,interval:raw.interval}).perRafCallbackElapsedMs.mean,4),assert.AssertionError);
  const noSlowdown=mutate("await session.send('Emulation.setCPUThrottlingRate',{rate:4});","await session.send('Emulation.setCPUThrottlingRate',{rate:1});"),events=[];
  const throttle=noSlowdown.createCpuThrottle({engine:'chromium',rate:4,
    context:{newCDPSession:async()=>({send:async(_m,a)=>events.push(a.rate),detach:async()=>events.push('detach')})},
    page:{evaluate:async()=>({iterations:1,seed:1,clock:'original-page-performance',scope:'fixed-work-page-main-thread-calibration',checksum:3,results:[{elapsed:1,checksum:3}]})},
    calibration:{iterations:1,seed:1,samples:1}});
  await throttle.apply();await throttle.restore();assert.throws(()=>assert.deepEqual(events,[1,4,1,'detach']),assert.AssertionError);
});
test('one very slow but complete positive callback remains measured data with its literal sample count',()=>{
  const r=rawFixture();r.binding=binding(60000);r.cpuThrottle.binding=structuredClone(r.binding);r.interval.end=r.completedThrough=60000;r.frameCount=r.callbackCount=1;
  r.frames=[{id:0,t:0,callbackIds:[0],closed:true}];r.callbacks=[{id:0,frameId:0,t:0,entered:1,exited:50001,elapsed:50000,error:false}];
  const s=api().summarizePerformance(r,{expectedBinding:r.binding,interval:r.interval});
  assert.equal(s.callbackElapsedMs.count,1);assert.equal(s.callbackElapsedMs.mean,50000);assert.equal(s.callbackElapsedMs.p95,50000);
  assert.equal(s.rafIntervalMs.p95,60000);assert.equal(s.p2Qualified,false);
});
