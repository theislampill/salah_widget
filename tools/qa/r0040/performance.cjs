'use strict';
const crypto=require('node:crypto');
const canonical=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const sha256=value=>crypto.createHash('sha256').update(value).digest('hex');
const METRIC=Object.freeze({schema:'r0040-performance-metric-v1',id:'application-raf-callback-elapsed',unit:'ms',
  method:'Original performance.now elapsed time around each application requestAnimationFrame callback; sum by original rAF timestamp; retain zero-callback frames.',
  statistics:'Arithmetic mean and nearest-rank p95: ascending sample at ceil(0.95*n)-1; no interpolation.',
  includes:'Synchronous elapsed work within page application rAF callbacks, including synchronous browser calls made by those callbacks.',
  excludes:'Instrument original-rAF callbacks, timers, event callbacks, workers, asynchronous continuations, GPU execution and later paint/composition.',
  probeOverhead:'Two original clock reads and callback-wrapper dispatch overhead are not subtracted. Sample bookkeeping runs after the closing clock read.',
  fullFrameCost:false,pureCpuTime:false,physicalDeviceEquivalent:false});
const METRIC_SHA256=sha256(canonical(METRIC));
function need(ok,code,message){if(!ok){const error=Error(code+': '+message);error.code=code;throw error;}}
function stats(values){need(values.length>0&&values.every(Number.isFinite),'PERFORMANCE_SAMPLES','finite samples required');
  const sorted=[...values].sort((a,b)=>a-b),sum=values.reduce((a,b)=>a+b,0);
  return {count:values.length,sum,mean:sum/values.length,p95:sorted[Math.ceil(.95*sorted.length)-1],min:sorted[0],max:sorted.at(-1)};}
function validateCalibrationSpec(spec,code){
  need(spec&&Number.isSafeInteger(spec.iterations)&&spec.iterations>0&&spec.iterations<=10000000
    &&Number.isSafeInteger(spec.seed)&&spec.seed>=0&&spec.seed<=0xffffffff
    &&Number.isSafeInteger(spec.samples)&&spec.samples>0&&spec.samples<=100,
    code,'bounded fixed-work calibration specification required');
}
function validateCalibrationBatch(value,spec,code){
  validateCalibrationSpec(spec,code);
  need(value&&value.iterations===spec.iterations&&value.seed===spec.seed
    &&value.clock==='original-page-performance'&&value.scope==='fixed-work-page-main-thread-calibration'
    &&Number.isSafeInteger(value.checksum)&&value.checksum>=0&&value.checksum<=0xffffffff
    &&Array.isArray(value.results)&&value.results.length===spec.samples
    &&value.results.every(r=>r&&Number.isFinite(r.elapsed)&&r.elapsed>0&&r.checksum===value.checksum),
    code,'actual bound finite positive calibration samples required');
  return value;
}
function validateCalibrationPair(calibration,code){
  const {baseline,applied}=calibration||{},spec={iterations:baseline?.iterations,seed:baseline?.seed,samples:baseline?.results?.length};
  validateCalibrationBatch(baseline,spec,code);validateCalibrationBatch(applied,spec,code);
  need(baseline.checksum===applied.checksum&&!Object.hasOwn(calibration,'status'),code,'paired fixed workload must match without a contradictory status');
  const ratio=stats(applied.results.map(r=>r.elapsed)).mean/stats(baseline.results.map(r=>r.elapsed)).mean;
  need(Number.isFinite(ratio)&&ratio>0&&Number.isFinite(calibration.meanElapsedRatio)
    &&Math.abs(calibration.meanElapsedRatio-ratio)<=8*Number.EPSILON*Math.max(1,ratio)
    &&calibration.ratioIsDiagnostic===true&&calibration.effectiveHardwareFactorQualified===false,
    code,'paired calibration ratio must match its samples and remain diagnostic');
}
function validateThrottleRecord(receipt,binding){
  need(binding&&receipt?.binding&&canonical(receipt.binding)===canonical(binding),
    'PERFORMANCE_THROTTLE','applied throttle receipt differs from the current attempt/source/config/plan binding');
  need(receipt.schema==='r0040-cpu-throttle-v1'&&receipt.engine===binding.engine&&[1,4].includes(binding.requestedRate)
    &&receipt.requestedRate===binding.requestedRate&&receipt.appliedRate===binding.requestedRate&&receipt.status==='APPLIED',
    'PERFORMANCE_THROTTLE','actual applied engine/rate record differs from the requested arm');
  const research=binding.cellId===binding.sourceCellId&&binding.planSha256===binding.researchPlanSha256;
  const followOn=binding.cellId!==binding.sourceCellId&&binding.planSha256!==binding.researchPlanSha256;
  need(research||followOn,'PERFORMANCE_THROTTLE','explicit research or performance follow-on binding required');
  if(binding.requestedRate===1)need(receipt.method==='fresh-owned-browser-default-1x','PERFORMANCE_THROTTLE','fresh owned default 1x scope required');
  else{
    need(binding.engine==='chromium'&&receipt.method==='cdp-Emulation.setCPUThrottlingRate'&&Array.isArray(receipt.events)
      &&receipt.events.length===2&&receipt.events.every((e,i)=>e.command==='Emulation.setCPUThrottlingRate'&&e.rate===[1,4][i]&&e.acknowledged===true),
      'PERFORMANCE_THROTTLE','actual CDP baseline and 4x command acknowledgements are required');
  }
  if(research){const calibration=receipt.calibration;
    need(binding.requestedRate===1&&calibration?.status==='NOT PERFORMED'&&typeof calibration.reason==='string'&&calibration.reason.trim().length>0
      &&Object.keys(calibration).every(key=>['status','reason'].includes(key))
      &&(!Object.hasOwn(receipt,'events')||Array.isArray(receipt.events)&&receipt.events.length===0),
      'PERFORMANCE_THROTTLE','research 1x must retain its explicit uncalibrated fresh-browser route');
  }else{
    if(binding.requestedRate===1)need(Array.isArray(receipt.events)&&receipt.events.length===0,'PERFORMANCE_THROTTLE','performance 1x has no CPU override commands');
    // Calibration precedes navigation. Its original clock/scope labels are
    // checked, but it has no epoch to join to the later measurement page.
    validateCalibrationPair(receipt.calibration,'PERFORMANCE_THROTTLE');
  }
}
function summarizePerformance(raw,{expectedBinding,interval}){
  need(raw?.schema==='r0040-performance-raw-v1'&&raw.clock==='original-page-performance','PERFORMANCE_SCHEMA','original-clock raw packet required');
  need(canonical(raw.binding)===canonical(expectedBinding)&&raw.binding?.metricSha256===METRIC_SHA256,'PERFORMANCE_BINDING','candidate/config/plan/metric/attempt binding differs');
  validateThrottleRecord(raw.cpuThrottle,raw.binding);
  need(raw.nativeQualified===false&&raw.humanQualified===false&&raw.ownerAccepted===false&&['source-control','native-page-observation'].includes(raw.evidenceScope),
    'PERFORMANCE_SCOPE','scoped, unqualified observations required');
  need(Number.isFinite(raw.pageTimeOriginMs)&&raw.pageTimeOriginMs>0&&raw.activeWrapper===true,'PERFORMANCE_CLOCK','original clock and installed wrapper required');
  need(raw.overflow?.frames===0&&raw.overflow?.callbacks===0,'PERFORMANCE_DATA_LOSS','sampler overflow or dropped samples');
  need(canonical(raw.interval)===canonical(interval)&&Number.isFinite(interval?.start)&&Number.isFinite(interval?.end)&&interval.end>interval.start
    &&Number.isFinite(raw.binding.durationMs)&&raw.binding.durationMs>0&&interval.end-interval.start>=raw.binding.durationMs
    &&Number.isFinite(raw.completedThrough)&&raw.completedThrough>=interval.end,'PERFORMANCE_COVERAGE','complete original acquisition interval required');
  const frames=raw.frames,callbacks=raw.callbacks;
  need(Array.isArray(frames)&&frames.length>=1&&frames.length<=65536&&raw.frameCount===frames.length
    &&Array.isArray(callbacks)&&callbacks.length>0&&callbacks.length<=262144&&raw.callbackCount===callbacks.length,'PERFORMANCE_SAMPLES','complete bounded nonempty sample census required');
  for(let i=0;i<frames.length;i++)need(frames[i].id===i&&Number.isFinite(frames[i].t)&&frames[i].t>=0&&frames[i].closed===true
    &&Array.isArray(frames[i].callbackIds)&&(!i||frames[i].t>frames[i-1].t),'PERFORMANCE_FRAME_ORDER','missing, duplicate, open or nonmonotonic original frame');
  let previousExit=-Infinity;const byFrame=frames.map(()=>[]);
  for(let i=0;i<callbacks.length;i++){
    const c=callbacks[i],frame=frames[c.frameId];
    need(c.id===i&&Number.isSafeInteger(c.frameId)&&frame&&c.t===frame.t&&[c.entered,c.exited,c.elapsed].every(Number.isFinite)
      &&c.entered>=previousExit&&c.exited>=c.entered&&c.elapsed>=0&&c.error===false,'PERFORMANCE_CALLBACK_ORDER','missing, duplicate, failed or nonmonotonic callback');
    const actual=c.exited-c.entered,tolerance=8*Number.EPSILON*Math.max(1,Math.abs(c.entered),Math.abs(c.exited));
    const closing=frames[c.frameId+1]?.t??raw.completedThrough;
    need(c.entered+tolerance>=frame.t&&c.exited<=closing+tolerance,'PERFORMANCE_CLOCK_ASSOCIATION','callback endpoints are outside their original frame interval');
    need(Math.abs(actual-c.elapsed)<=tolerance,'PERFORMANCE_DURATION','callback elapsed time differs from original endpoints');
    previousExit=c.exited;byFrame[c.frameId].push(c.id);
  }
  for(const frame of frames)need(canonical(frame.callbackIds)===canonical(byFrame[frame.id]),'PERFORMANCE_CENSUS','frame/callback census differs');
  const selected=frames.filter(frame=>frame.t>=interval.start&&frame.t<interval.end);
  need(selected.length>=1&&selected[0].t===interval.start&&selected.at(-1).t<interval.start+raw.binding.durationMs,
    'PERFORMANCE_COVERAGE','start and first closing original frame are required');
  const selectedCallbacks=selected.flatMap(frame=>frame.callbackIds.map(id=>callbacks[id]));
  need(selectedCallbacks.length>0&&selectedCallbacks.some(c=>c.elapsed>0),'PERFORMANCE_RESOLUTION','no positive resolved application callback cost; retain raw data, do not claim zero total cost');
  const perFrame=selected.map(frame=>frame.callbackIds.reduce((sum,id)=>sum+callbacks[id].elapsed,0));
  const intervals=selected.map((frame,i)=>(selected[i+1]?.t??interval.end)-frame.t);
  return {schema:'r0040-performance-summary-v1',metric:METRIC,metricSha256:METRIC_SHA256,binding:raw.binding,interval,
    evidenceScope:raw.evidenceScope,nativeQualified:false,humanQualified:false,ownerAccepted:false,p2Qualified:false,
    callbackElapsedMs:stats(selectedCallbacks.map(c=>c.elapsed)),perRafCallbackElapsedMs:stats(perFrame),rafIntervalMs:stats(intervals),
    callbackCountsByFrame:selected.map(frame=>({id:frame.id,t:frame.t,count:frame.callbackIds.length})),
    zeroDurationCallbacks:selectedCallbacks.filter(c=>c.elapsed===0).length,zeroCallbackFrames:selected.filter(f=>f.callbackIds.length===0).length,
    observedRafHz:selected.length*1000/(interval.end-interval.start),displayFrameMisses:null,instrumentOverheadSubtracted:false,
    fullFrameCostMeasured:false,pureCpuTimeMeasured:false,workerCostMeasured:false,gpuCostMeasured:false,
    g9:{status:'PROPOSED',thresholdApplied:false},device:{status:'OUTSTANDING'},status:'REVIEW REQUIRED'};
}

// Browser function. Called in the SAME init script immediately after the fixture.
// Native clocks are captured, never replaced; original-rAF instruments bypass it.
function installPerformanceProbe({binding,cancelOriginal}){
  if(window!==window.top)return;
  if(window.__r40Performance)throw Error('duplicate performance probe');
  const now=performance.now.bind(performance),timeOrigin=performance.timeOrigin;
  const raw=window.__r40OriginalRaf,prior=window.requestAnimationFrame;
  if(typeof raw!=='function'||typeof prior!=='function'||typeof cancelOriginal!=='function')throw Error('original rAF ownership unavailable');
  const frames=[],callbacks=[],byTime=new Map(),overflow={frames:0,callbacks:0};
  let running=true,handle=null,frameCount=0,callbackCount=0,completedThrough=null,sealed=null;
  const clock={armedAt:null,targetStart:null,start:null,deadline:null,end:null,durationMs:null};
  function tick(t){
    if(!running)return;
    if(frames.length)frames.at(-1).closed=true;completedThrough=t;
    if(clock.targetStart!==null&&clock.start===null&&t>=clock.targetStart){clock.start=t;clock.deadline=t+clock.durationMs;}
    if(clock.deadline!==null&&t>=clock.deadline){clock.end=t;running=false;return;}
    const id=frameCount++;
    if(frames.length<65536){const frame={id,t,callbackIds:[],closed:false};frames.push(frame);byTime.set(t,frame);}else overflow.frames++;
    handle=raw(tick);
  }
  function wrapped(callback){
    return prior.call(this,function(t){
      if(!running)return callback.call(this,t);
      const entered=now();let error=false;
      try{return callback.call(this,t);}catch(e){error=true;throw e;}
      finally{
        const exited=now(),id=callbackCount++,frame=byTime.get(t);
        if(frame&&callbacks.length<262144){callbacks.push({id,frameId:frame.id,t,entered,exited,elapsed:exited-entered,error});frame.callbackIds.push(id);}
        else overflow.callbacks++;
      }
    });
  }
  window.requestAnimationFrame=wrapped;handle=raw(tick);
  window.__r40Performance={clock,arm({durationMs,preRollMs=1000}){
    if(clock.armedAt!==null||!Number.isFinite(durationMs)||durationMs<=0||durationMs>600000||!Number.isFinite(preRollMs)||preRollMs<0)throw Error('invalid or repeated performance arm');
    clock.armedAt=now();clock.targetStart=clock.armedAt+preRollMs;clock.durationMs=durationMs;
  },snapshot(interval){
    const closed=frames.filter(frame=>frame.closed),last=closed.at(-1);
    const included=callbacks.filter(callback=>last&&callback.frameId<=last.id);
    return {schema:'r0040-performance-raw-v1',binding,clock:'original-page-performance',pageTimeOriginMs:timeOrigin,
      interval:interval||{start:clock.start,end:clock.end},activeWrapper:window.requestAnimationFrame===wrapped,
      frames:closed,callbacks:included,completedThrough,frameCount:closed.length,callbackCount:included.length,
      totalFrameCount:frameCount,totalCallbackCount:callbackCount,overflow};
  },seal(interval){
    if(sealed)throw Error('performance data already sealed');
    sealed=this.snapshot(interval);running=false;if(handle!==null)cancelOriginal(handle);
    const {frames:_,callbacks:__,...header}=sealed;return header;
  },chunk({kind,offset,count}){
    if(!sealed||!['frames','callbacks'].includes(kind)||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(count)||count<1||count>128)
      throw Error('bounded sealed performance chunk required');
    return sealed[kind].slice(offset,offset+count);
  },restore(){
    running=false;if(handle!==null)cancelOriginal(handle);
    if(window.requestAnimationFrame!==wrapped)throw Error('performance wrapper ownership changed');
    window.requestAnimationFrame=prior;
    return {status:'RESTORED',clockReplaced:false};
  }};
}
function calibrationBatch({iterations,seed,samples}){
  const now=performance.now.bind(performance);
  function work(){let value=seed>>>0;for(let i=0;i<iterations;i++)value=(Math.imul(value^i,1664525)+1013904223)>>>0;return value;}
  for(let i=0;i<3;i++)work();
  const results=[];let checksum;
  for(let i=0;i<samples;i++){const start=now(),value=work(),end=now();checksum=value;results.push({elapsed:end-start,checksum:value});}
  return {iterations,seed,results,checksum,clock:'original-page-performance',scope:'fixed-work-page-main-thread-calibration'};
}
function cpuCapability(engine,rate){
  need(['chromium','firefox','webkit'].includes(engine)&&[1,4].includes(rate),'CPU_THROTTLE_INPUT','declared engine and 1x/4x rate required');
  return {engine,requestedRate:rate,supported:rate===1||engine==='chromium',
    reason:rate===4&&engine!=='chromium'?'Playwright CDP CPU throttling is Chromium-only; no qualified external 4x adapter is installed':null};
}
function createCpuThrottle({engine,rate,context,page,calibration={iterations:1000000,seed:17041,samples:5},onFailure=()=>{}}){
  validateCalibrationSpec(calibration,'CPU_CALIBRATION');
  const capability=cpuCapability(engine,rate),receipt={schema:'r0040-cpu-throttle-v1',...capability,appliedRate:null,
    targetScope:'owned page main-thread emulation; workers/GPU/physical device not established',workerThrottlingVerified:false,gpuThrottlingVerified:false,
    calibration:null,restoration:{status:'NOT ATTEMPTED'},release:{status:'NOT ATTEMPTED'},events:[]};
  let session=null,pending=null,restorePromise=null,touched=false;
  const check=value=>validateCalibrationBatch(value,calibration,'CPU_CALIBRATION');
  async function apply(){
    if(pending)throw Error('CPU_THROTTLE_INPUT: duplicate apply');
    pending=(async()=>{
      need(capability.supported,'CPU_THROTTLE_UNSUPPORTED',capability.reason);
      if(rate===4){
        need(typeof context.newCDPSession==='function','CPU_THROTTLE_UNSUPPORTED','CDP session API unavailable');
        session=await context.newCDPSession(page);
        await session.send('Emulation.setCPUThrottlingRate',{rate:1});touched=true;receipt.events.push({command:'Emulation.setCPUThrottlingRate',rate:1,acknowledged:true});
      }
      receipt.appliedRate=1;
      const baseline=check(await page.evaluate(calibrationBatch,calibration));
      if(rate===4){await session.send('Emulation.setCPUThrottlingRate',{rate:4});receipt.appliedRate=4;receipt.events.push({command:'Emulation.setCPUThrottlingRate',rate:4,acknowledged:true});}
      const applied=check(await page.evaluate(calibrationBatch,calibration));
      need(baseline.checksum===applied.checksum,'CPU_CALIBRATION','fixed workload changed between arms');
      receipt.calibration={baseline,applied,meanElapsedRatio:stats(applied.results.map(r=>r.elapsed)).mean/stats(baseline.results.map(r=>r.elapsed)).mean,
        ratioIsDiagnostic:true,effectiveHardwareFactorQualified:false};
      receipt.method=rate===4?'cdp-Emulation.setCPUThrottlingRate':'fresh-owned-browser-default-1x';
      receipt.status='APPLIED';return receipt;
    })();
    return pending;
  }
  function restore(){
    if(restorePromise)return restorePromise;
    restorePromise=(async()=>{
      if(pending)await pending.catch(()=>{});
      let failure;
      const observedFailure=(phase,error)=>{failure||=error;
        // This hook must synchronously journal the observed failure before
        // release or any later cleanup is awaited. A writer error remains a
        // failure; it must not prevent disposal of the owned protocol session.
        try{onFailure({phase,error,receipt});}catch(journalError){receipt.failureJournalError=String(journalError.message||journalError);failure||=journalError;}};
      try{
        if(session&&touched){await session.send('Emulation.setCPUThrottlingRate',{rate:1});receipt.events.push({command:'Emulation.setCPUThrottlingRate',rate:1,acknowledged:true});receipt.restoration={status:'RESTORED',rate:1};}
        else receipt.restoration={status:'NOT NEEDED',reason:'no CPU override was acknowledged'};
      }catch(error){receipt.restoration={status:'FAILED',reason:error.message};observedFailure('restore',error);}
      try{if(session)await session.detach();receipt.release={status:session?'RELEASED':'NOT NEEDED'};}
      catch(error){receipt.release={status:'FAILED',reason:error.message};observedFailure('release',error);}
      if(failure)throw failure;return receipt;
    })();return restorePromise;
  }
  return {receipt,apply,restore};
}
module.exports={METRIC,METRIC_SHA256,canonical,sha256,stats,validateThrottleRecord,summarizePerformance,installPerformanceProbe,calibrationBatch,cpuCapability,createCpuThrottle};
