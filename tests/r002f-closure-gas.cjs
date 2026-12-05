'use strict';
// D: actual gas arrays under delayed worker delivery, using the B transport fixture.
// This is a real Node worker under a 3500 ms CONTROLLED ELAPSED transport
// schedule. It is not measured wall-clock RPC latency or native presentation.
// Clock advancement controls transport delivery, not scientific sample time.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url'),{Worker}=require('node:worker_threads'),{execFileSync}=require('node:child_process');
const root=path.resolve(process.env.R2FA2_ROOT||path.join(__dirname,'..'));
const moduleAt=name=>import(pathToFileURL(path.join(root,'real-sky',name)).href);
const read=name=>fs.readFileSync(path.join(root,'vendor/real-sky',name),'utf8');
const pack={catalogueText:read('data/bright-stars.json'),manifestText:read('data/registered-starlight/runtime-manifest.json'),
 assetTexts:{128:read('data/registered-starlight/V-nside128.json')}};
const UTC=Date.parse('2026-09-07T20:30:00Z'),clear={vis:20000,temp:24,src:'current'},wet={vis:3000,temp:22,src:'current'};
const state=(at,weather=clear,extra={})=>({utcMs:UTC+at,lat:24.47,lon:39.61,heightM:0,generation:0,sceneIdentity:'D-real',weather,
 units:'c',lp:0,reducedMotion:false,timeScale:1,paused:false,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},...extra});
const bytes=value=>Buffer.from(value.buffer,value.byteOffset,value.byteLength);
const hash=value=>crypto.createHash('sha256').update(bytes(value)).digest('hex');
const same=(actual,expected,why)=>assert.ok(actual&&expected&&bytes(actual).equals(bytes(expected)),why);
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
let modules,producerEngine;const producers=new Map();
async function load(){
 if(!modules){const [{NativeDisplayedSky},{NativeDisplayClient},{NativeSkyEngine},{nativeJob},{encodeNativeFrame}]=await Promise.all([
  moduleAt('native-displayed-state.mjs'),moduleAt('native-display-client.mjs'),moduleAt('native-engine.mjs'),moduleAt('native-contract.mjs'),moduleAt('native-encoding.mjs')]);
  modules={NativeDisplayedSky,NativeDisplayClient,NativeSkyEngine,nativeJob,encodeNativeFrame};producerEngine=new NativeSkyEngine(pack);}
 return modules;
}
async function producer(at,weather=clear,extra={}){
 const {nativeJob}=await load(),s=state(at,weather,extra),key=JSON.stringify(s);
 if(!producers.has(key))producers.set(key,(async()=>{
  const job=nativeJob(s,true),result=await producerEngine.render(job);
  assert.equal(result.status,'ready','Actual pinned atmospheric producer renders the fixture');
  return {state:s,job,frame:{...result,job,utcMs:job.observer.utcMs}};
 })());
 return producers.get(key);
}
test.after(()=>producerEngine?.dispose());

async function rig({delay=0,Owner=null,expectedErrors=[]}={}){
 const m=await load(),threads=[],pending=[],results=[],transportResults=[],received=[],errors=[],terminations=[];let clock=0,serial=0,waiters=[],corruptNext=false,releasedPrepares=0;
 const signal=()=>{serial++;for(const resolve of waiters.splice(0))resolve();};
 function workerFactory(){
  const code=`const {parentPort,workerData}=require('node:worker_threads');
   (async()=>{const {installNativeDisplayWorker}=await import(workerData.url);
   const scope={postMessage:(m,t)=>parentPort.postMessage(m,t),addEventListener(){}};
   installNativeDisplayWorker(scope);parentPort.on('message',data=>scope.onmessage({data}));})();`;
  const thread=new Worker(code,{eval:true,workerData:{url:pathToFileURL(path.join(root,'real-sky/native-display-worker.mjs')).href}});
  threads.push(thread.threadId);
  const adapter={postMessage(message,transfer){
   if(message.kind==='prepare')pending.push({message,transfer,due:clock+delay,thread});else thread.postMessage(message,transfer);
   signal();
  },terminate(){const done=thread.terminate();terminations.push(done);return done;}};
  thread.on('message',data=>{if(data.kind==='result')transportResults.push(data.result);if(data.kind==='result'||data.kind==='error')received.push(data.id);adapter.onmessage?.({data});signal();});
  thread.on('error',error=>{errors.push(error.message);adapter.onerror?.({message:error.message,preventDefault(){}});signal();});
  return adapter;
 }
 const window={SalahCreateDisplayClient:source=>new m.NativeDisplayClient(source,{workerFactory,onResult:result=>results.push(result),onError:e=>errors.push(e.message)})};
 const display=new (Owner||m.NativeDisplayedSky)(window);display.upgrade(pack);display.ensureClient();
 async function progress(predicate){
  for(let i=0;i<30&&!predicate();i++){
   const before=serial;await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{waiters=waiters.filter(x=>x!==done);reject(new Error('Actual display worker did not make bounded progress: '+errors.join('; ')));},10000);
    const done=()=>{clearTimeout(timer);resolve();};if(serial!==before)done();else waiters.push(done);
   });await flush();
  }
  assert(predicate(),'Actual worker transport reaches the requested boundary');
 }
 await progress(()=>display.client.state.mode==='worker');
 const first=await producer(0),shown=display.offer('refined',first.frame,first.job,first.state,0);
 assert.equal(shown,first.frame,'Ordinary admission preserves the actual producer object and arithmetic');
 assert(display.commit('refined',shown,first.job,null,first.state,0));
 return {display,first,results,transportResults,threads,errors,pending,
  setClock(at){clock=at;},
  transportState(){return {releasedPrepares,returnedResults:transportResults.length,acceptedResults:results.length};},
  failNextPrepare(){corruptNext=true;},
  async release(){
   await flush();
   while(pending.some(entry=>entry.due<=clock)){
    const index=pending.findIndex(entry=>entry.due<=clock),entry=pending.splice(index,1)[0],id=entry.message.id;
    const message=corruptNext?{...entry.message,request:{...entry.message.request,weight:-1}}:entry.message;
    corruptNext=false;releasedPrepares++;entry.thread.postMessage(message,entry.transfer);
    await progress(()=>received.includes(id));
    await flush();
   }
  },
  offer(p,at=p.state.utcMs-UTC,s=p.state){clock=at;return display.offer('refined',p.frame,p.job,s,at);},
  commit(shown,p,at=p.state.utcMs-UTC,s=p.state){assert(shown,'There is an eligible actual presentation');assert(display.commit('refined',shown,p.job,null,s,at),'Actual final publication accepts this prepared field');},
  async close(){display.dispose();await Promise.all(terminations);assert.deepEqual(errors,expectedErrors);assert(threads.every(id=>id>0),'All display samples use a real worker realm');}
 };
}


async function gasDelayCase(Owner=null){
 const schedule=[1000,1500,2000,2500,3000,3500,4000,4500,5000,6000,7000,8000,9000,10000,11000,11500,12000];
 // Render actual producer fixtures before opening the transport. Their real
 // job UTC and planes remain untouched; CPU fixture construction is not a
 // deliberately delayed RPC and must not consume its unchanged 15 s deadline.
 await producer(0);for(const at of schedule)await producer(at,wet);
 const r=await rig({delay:3500,Owner}),trace=[];try{
  const started=performance.now();
  for(const at of schedule){
   const p=await producer(at,wet);let begin=performance.now(),shown=r.offer(p);r.commit(shown,p);
   const firstUiMs=performance.now()-begin,{encodeNativeFrame:encodeGas}=await load();
   const beforeRelease={...r.transportState(),weight:shown.nativeDisplay?.weight??r.display.metadata.get(shown).weight,
    gasHash:hash(shown.raster.skyBackgroundLinear),encodedGasHash:hash(encodeGas(shown.raster.skyBackgroundLinear,shown.raster.effectiveExposure))};
   await r.release();begin=performance.now();shown=r.offer(p);r.commit(shown,p);
   const secondUiMs=performance.now()-begin,gas=shown.raster.skyBackgroundLinear,{encodeNativeFrame}=await load(),m=shown.nativeDisplay;
   same(shown.raster.stellarLinear,p.frame.raster.stellarLinear,'Current actual producer stars survive delayed display replies');
   assert.deepEqual(shown.sources,p.frame.sources,'The actual current star positions accompany their plane');
   assert.equal(shown.raster.physicalState,p.frame.raster.physicalState);assert.equal(shown.raster.atmosphere,p.frame.raster.atmosphere);
   same(shown.raster.diffusePhysicalLinear,p.frame.raster.diffusePhysicalLinear,'Current actual producer diffuse survives delayed display replies');
   assert.equal(r.display.state.stellarUtcMs,UTC+at,'Actual publication UTC advances with current producer light');
   if(m)assert.equal(m.diffuseUtcMs,UTC+at,'Diffuse UTC remains its actual producer time');
   trace.push({at,beforeRelease,afterRelease:r.transportState(),weight:m?.weight??1,gasOriginUtcMs:r.display.state.gasOriginUtcMs,gasTargetUtcMs:r.display.state.gasTargetUtcMs,
    stellarUtcMs:r.display.state.stellarUtcMs,gasHash:hash(gas),encodedGasHash:hash(encodeNativeFrame(gas,shown.raster.effectiveExposure)),
    encodedHash:hash(shown.raster.encodedRGBA??shown.rgba??encodeNativeFrame(shown.raster.linear,shown.raster.effectiveExposure)),
    exposure:shown.raster.effectiveExposure,firstUiMs,secondUiMs,transition:r.display.state.transition,gasState:r.display.state.gasProgress??null,gasCost:r.display.state.gasOperator??null,lightCost:r.display.state.lightJoin});
  }
  const intermediates=trace.filter(row=>row.weight>0&&row.weight<1),beforeFirstRelease=trace.map(row=>row.beforeRelease).filter(row=>row.releasedPrepares===0&&row.returnedResults===0&&row.weight>0&&row.weight<1);
  // The trace is printed before any acceptance assertion, including on RED.
  console.log(JSON.stringify({controlledElapsedTransportScheduleMs:3500,D_DELAY_TRACE:trace,workerResults:r.transportResults.map(x=>({weight:x.weight,stellarUtcMs:x.stellarUtcMs})),durationMs:performance.now()-started,
   gasCost:r.display.state.gasOperator??null,lightJoin:r.display.state.lightJoin,nativePerformance:'NOT RUN'}));
  for(const row of intermediates)assert.equal(row.gasOriginUtcMs,UTC,'Every partial gas state preserves the oldest contributing UTC');
  assert(beforeFirstRelease.length>=3,'At least three intermediate gas states are actually committed before any delayed prepare or response is released');
  assert(new Set(beforeFirstRelease.map(row=>row.gasHash)).size>=3,'Numerical intermediate gas is distinct before the first worker release');
  assert(new Set(beforeFirstRelease.map(row=>row.encodedGasHash)).size>=3,'Encoded intermediate gas is distinct before the first worker release');
  assert(intermediates.length>=3,'D requires several actual intermediate gas publications under repeated 3500 ms RPC delay');
  assert(new Set(intermediates.map(row=>row.gasHash)).size>=3,'Intermediate states contain distinct actual numerical gas fields');
  assert(new Set(intermediates.map(row=>row.encodedGasHash)).size>=3,'Intermediate gas states produce distinct actual encoded gas bytes');
  assert(r.transportResults.some(result=>result.stellarUtcMs<UTC+11500),'Actual transport returns old worker light, whether rejected before or after owner admission');
  assert.equal(r.display.state.transition,null,'Gas converges despite repeated delayed worker replies');
  assert.equal(r.display.state.gasOriginUtcMs,UTC+12000,'Ordinary new producer adoption resumes after convergence');
  return trace;
 }finally{await r.close();}
}
test('D-DELAY: actual delayed-worker schedule publishes intermediate gas and current actual light',{timeout:180000},()=>gasDelayCase());

async function preRefactorEngine(){
 const source=execFileSync('git',['show','6f33b547fb6447434920f65ed0b6433d39ed12b2:real-sky/native-display-engine.mjs'],
  {cwd:process.env.R2FA2_ORACLE_REPO||root,encoding:'utf8',maxBuffer:1024*1024});
 assert.equal(crypto.createHash('sha256').update(source).digest('hex'),'ad4d6a7e44a2a70edd7d0a295b68c22d0b7c9285a9366180283e97f7ed1ffd1c',
  'The independently retained pre-refactor C engine is exact, not a second caller of the new operator');
 const code=source.replace(/from '(\.\/[^']+)'/g,(_whole,relative)=>`from '${pathToFileURL(path.join(root,'real-sky',relative)).href}'`);
 return (await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))).NativeDisplayEngine;
}
test('D-PARITY: shared operator and worker remain bit-identical to the independent pre-refactor engine',{timeout:120000},async t=>{
 const [{NativeDisplayEngine},Before,{nativeJob}]=await Promise.all([moduleAt('native-display-engine.mjs'),preRefactorEngine(),moduleAt('native-contract.mjs')]);
 const now=nativeJob(state(1000,wet),true),channels=325*530*3,pixels=325*530;
 const a=new Float64Array(channels),b=new Float64Array(channels),diffuse=new Float64Array(channels),rgba=new Uint8ClampedArray(pixels*4);
 const low=[0,Number.MIN_VALUE,1e-20,.0001,.005,.1,1,100000],high=[100000,1,.1,.005,.0001,1e-20,Number.MIN_VALUE,0];
 for(let i=0;i<channels;i++){a[i]=low[i%low.length];b[i]=high[i%high.length];diffuse[i]=(i%9)*1e-5;}
 for(let p=0;p<pixels;p++){rgba[p*4]=p%256;rgba[p*4+1]=(p*5)%256;rgba[p*4+2]=(p*19)%256;rgba[p*4+3]=255;}
 const cases=[
  {from:{utcMs:UTC,exposure:.25,gasLinear:a,diffuseLinear:b},to:{utcMs:UTC+1000,exposure:37,gasLinear:b,diffuseLinear:diffuse}},
  {from:{utcMs:UTC,exposure:100,gasRGBA:rgba},to:{utcMs:UTC+1000,exposure:.5,gasLinear:a,diffuseLinear:diffuse}},
  {from:{utcMs:UTC,exposure:13,gasLinear:b},to:{utcMs:UTC+1000,exposure:31,gasRGBA:rgba}}
 ];
 const old=new Before(pack),candidate=new NativeDisplayEngine(pack);let checked=0;const started=performance.now();
 try{
  for(let i=0;i<cases.length;i++){
   const endpoints={epoch:1,revision:i+1,...cases[i]};old.setEndpoints(endpoints);candidate.setEndpoints(endpoints);
   for(const weight of [0,.001,.125,.5,.875,.999,1])for(const diffusePresentationGain of [1,.37]){
    const request={epoch:1,revision:i+1,job:now,weight,diffusePresentationGain,isChanging:true,stellarAfterUtcMs:UTC};
    const expected=old.prepare(request),actual=candidate.prepare(request);
    assert.equal(actual.raster.effectiveExposure,expected.raster.effectiveExposure,'Exposure interpolation retains exact branches and operation order');
    for(const key of ['skyBackgroundLinear','backgroundLinear','linear','encodedRGBA','gasRGBA','stellarLinear'])same(actual.raster[key],expected.raster[key],`${key} is byte-identical at case ${i}, weight ${weight}, gain ${diffusePresentationGain}`);
    if(expected.raster.diffusePhysicalLinear)same(actual.raster.diffusePhysicalLinear,expected.raster.diffusePhysicalLinear,'Physical diffuse remains current and unscaled');
    else assert.equal(actual.raster.diffusePhysicalLinear,null);
    assert.equal(actual.diffuseUtcMs,expected.diffuseUtcMs);assert.equal(actual.stellarUtcMs,expected.stellarUtcMs);
    assert.deepEqual(actual.sources,expected.sources,'Actual catalogue positions remain identical');checked++;
   }
  }
 }finally{old.dispose();candidate.dispose();}
 t.diagnostic(JSON.stringify({independentPreRefactorCases:checked,fullCardChannels:channels,durationMs:performance.now()-started,nativePerformance:'NOT RUN'}));
});

test('D-HELPER: flat endpoints, transfer-safe results, generic bounded dimensions, validation and one-cache lifetime',async()=>{
 const {prepareNativeDisplayGasPair,nativeDisplayGasAt,NativeDisplayGas}=await moduleAt('native-display-gas.mjs');
 const from={utcMs:UTC,exposure:10,gasLinear:Float64Array.of(.1,.2,.3),forbiddenAncestor:{frame:{}}};
 const to={utcMs:UTC+1000,exposure:20,gasLinear:Float64Array.of(.2,.05,.1),diffuseLinear:Float64Array.of(999,999,999)};
 const input={epoch:2,revision:3,width:1,height:1,from,to},pair=prepareNativeDisplayGasPair(input),before=new Float64Array(pair.from.gas);
 assert.deepEqual(Object.keys(pair.from),['utcMs','exposure','gas','light'],'Only flat gas values enter an endpoint');
 from.gasLinear[0]=9;same(pair.from.gas,before,'Validated endpoint copies do not follow a caller mutation');from.gasLinear[0]=.1;
 const zero=nativeDisplayGasAt(pair,0);same(zero.gasLinear,before,'Weight zero is exact');
 assert.notEqual(zero.gasLinear.buffer,pair.from.gas.buffer,'A transferable result never owns the cached endpoint buffer');
 structuredClone(zero.gasLinear,{transfer:[zero.gasLinear.buffer]});
 same(nativeDisplayGasAt(pair,0).gasLinear,before,'Transferring one result leaves later preparation intact');
 const one=nativeDisplayGasAt(pair,1);same(one.gasLinear,to.gasLinear,'Weight one is exact');assert.equal(one.originUtcMs,to.utcMs);
 assert.equal(nativeDisplayGasAt(pair,.5).originUtcMs,from.utcMs,'Only full removal retires original gas UTC');
 for(const change of [{width:0},{height:531},{epoch:-1},{revision:.1},{from:{...from,exposure:0}},
  {from:{...from,gasRGBA:new Uint8ClampedArray(4)}},{from:{...from,gasLinear:Float64Array.of(-1,0,0)}},
  {to:{...to,gasLinear:Float64Array.of(Infinity,0,0)}}])assert.throws(()=>prepareNativeDisplayGasPair({...input,...change}));
 for(const weight of [-.1,1.1,NaN])assert.throws(()=>nativeDisplayGasAt(pair,weight));
 assert.throws(()=>nativeDisplayGasAt({...pair},.5),'Unvalidated/forged pair has no operator admission');
 const cache=new NativeDisplayGas(),first=cache.at(input,.25);assert.equal(cache.at(input,.25),first);assert.equal(cache.state.endpointCount,2);
 cache.at(input,.5);assert.equal(cache.state.preparations,1);assert.equal(cache.state.samples,2);
 cache.at({...input,revision:4},.5);assert.equal(cache.state.preparations,2);assert.equal(cache.state.endpointCount,2);
 cache.clear();assert.equal(cache.state.cached,false);assert.equal(cache.state.endpointCount,0);
});

async function diffuseErrorCase(Owner=null){
 const restored=await producer(6501),wetNow=await producer(7000,wet);await producer(0);
 const r=await rig({Owner,expectedErrors:['Native display weight']});try{
  r.display.pause(state(100,clear,{paused:true}),100);r.display.resume(state(6501),6501);
  const [{NativeStarPreview,joinNativeStarPreview,nativeStarPreviewSample},{physicalSkyState},{nativeJob},{encodeNativeFrame}]=await Promise.all([
   moduleAt('native-star-preview.mjs'),import(pathToFileURL(path.join(root,'real-sky/core/src/sky-state.mjs')).href),
   moduleAt('native-contract.mjs'),moduleAt('native-encoding.mjs')]);
  const preview=new NativeStarPreview(pack),job=nativeJob(restored.state,true),stars=preview.render(job,physicalSkyState(job.observer));
  const gas=encodeNativeFrame(restored.frame.raster.skyBackgroundLinear,restored.frame.raster.effectiveExposure);
  const actualPreview=joinNativeStarPreview({...restored.frame,raster:{...restored.frame.raster,diffusePhysicalLinear:null}},gas,stars);
  const offered=r.display.offer('preview',actualPreview,job,restored.state,6501,{stellarSample:nativeStarPreviewSample(actualPreview)}),shown=r.display.reproject(offered,actualPreview,job,restored.state,6501,nativeStarPreviewSample(actualPreview));
  assert(shown);assert.equal(shown.raster.diffusePhysicalLinear,null,'A real restoring preview omitted diffuse');
  assert(r.display.commit('preview',shown,job,null,restored.state,6501));assert(r.display.diffuseReturn,'Actual committed omission armed the return');
  r.offer(wetNow);r.failNextPrepare();await r.release();assert.equal(r.display.state.preparationFailure,'error','The actual engine rejected the controlled bad RPC');
  const returned=r.offer(wetNow);assert(returned.raster.diffusePhysicalLinear);assert.equal(returned.raster.diffusePresentationGain,0);
  const metadata=r.display.metadata.get(returned),wrong=r.display.tag({...returned,raster:{...returned.raster,skyBackgroundLinear:new Float64Array(returned.raster.skyBackgroundLinear.length)}},wetNow.job,metadata);
  assert.equal(r.display.admissible(wrong,wetNow.job,wetNow.state,7000),false,'A diffuse wrapper grants no authority to substitute the actual target gas plane');
  const redated=r.display.tag(returned,wetNow.job,{...metadata,originUtcMs:UTC});
  assert.equal(r.display.admissible(redated,wetNow.job,wetNow.state,7000),false,'Degraded gas still names the exact producing UTC');
  assert(r.display.commit('refined',returned,wetNow.job,null,wetNow.state,7000),'Current diffuse-bearing degraded target can be published');
  const middle=r.offer(wetNow,8500,state(8500,wet));assert.equal(middle.raster.diffusePresentationGain,.5);
  r.commit(middle,wetNow,8500,state(8500,wet));
  const full=r.offer(wetNow,10000,state(10000,wet));r.commit(full,wetNow,10000,state(10000,wet));
  assert.equal(full.raster.diffusePresentationGain??1,1);assert.equal(r.display.state.diffuseReturning,false);
  same(full.raster.skyBackgroundLinear,wetNow.frame.raster.skyBackgroundLinear,'Degraded gas is bound to the actual complete current producer');
  same(full.raster.diffusePhysicalLinear,wetNow.frame.raster.diffusePhysicalLinear,'Raw diffuse is never substituted or scaled');
  assert.equal(full.nativeDisplay?.diffuseUtcMs??r.display.metadata.get(full).diffuseUtcMs,wetNow.job.observer.utcMs);
 }finally{await r.close();}
}
test('D-DIFFUSE-ERROR: actual restoring omission, gas change and worker error still publish current diffuse arrival',{timeout:120000},()=>diffuseErrorCase());

const curve=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const storm={vis:9000,temp:20,src:'current'};
async function failedPublicationCase(Owner=null){
 const p=await producer(1000,wet);await producer(0);const r=await rig({delay:3500,Owner});try{
  const first=r.offer(p);r.commit(first,p);const initialHash=hash(first.raster.skyBackgroundLinear);
  const candidate=r.offer(p,1500,state(1500,wet)),intent=r.display.metadata.get(candidate).gasIntent;
  assert.equal(candidate.nativeDisplay.weight,curve(500/3000));
  assert.notEqual(hash(candidate.raster.skyBackgroundLinear),initialHash,'An interior gas intention changes actual gas, not just its weight label');
  const invalidPair={resource:{},cloudRGBA:new Uint8ClampedArray(4),capturedAt:-5001};
  assert.equal(r.display.commit('refined',candidate,p.job,invalidPair,state(1500,wet),1500),false,'A refused final pair write refuses gas progress too');
  assert.equal(r.display.state.gasProgress.committedWeight,0);assert.equal(r.display.state.gasProgress.committedAtMs,1000);
  const retry=r.offer(p,2500,state(2500,wet));
  same(retry.raster.skyBackgroundLinear,candidate.raster.skyBackgroundLinear,'A withheld publication retains the exact pending gas field');
  assert.equal(r.display.metadata.get(retry).gasIntent,intent,'Repeated offers retain the same endpoint-bound pending intention');
  assert.equal(retry.nativeDisplay.weight,curve(500/3000));r.commit(retry,p,2500,state(2500,wet));
  const next=r.offer(p,3000,state(3000,wet));assert.equal(next.nativeDisplay.weight,curve(1000/3000),'Failed publication time is not spent later');
  r.commit(next,p,3000,state(3000,wet));
  assert.equal(r.display.admissible(retry,p.job,state(3000,wet),3000),false,'An older intention cannot return even at the same actual stellar UTC');
  return {fromUtcMs:next.nativeDisplay.gasIntent.fromUtcMs,toUtcMs:next.nativeDisplay.gasIntent.toUtcMs,
   elapsedMs:next.nativeDisplay.gasIntent.elapsedMs,committed:r.display.state.gasProgress};
 }finally{await r.close();}
}
test('D-FAILED: actual gas phase advances only after a successful final publication',{timeout:120000},async t=>t.diagnostic(JSON.stringify(await failedPublicationCase())));

async function retargetCase(Owner=null){
 const p=await producer(1000,wet),q=await producer(2000,storm);await producer(0);const r=await rig({delay:3500,Owner});try{
  r.commit(r.offer(p),p);
  const displayed=r.offer(p,2000,state(2000,wet));r.commit(displayed,p,2000,state(2000,wet));
  const pending=r.offer(p,2500,state(2500,wet));assert.notEqual(hash(pending.raster.skyBackgroundLinear),hash(displayed.raster.skyBackgroundLinear));
  const oldIntent=r.display.metadata.get(pending).gasIntent,changed=state(2600,storm),next=r.offer(q,2600,changed);
  assert.equal(next.nativeDisplay.weight,0);same(next.raster.skyBackgroundLinear,displayed.raster.skyBackgroundLinear,'Retarget starts from actually displayed gas, never the unpainted intention');
  assert.equal(next.raster.effectiveExposure,displayed.raster.effectiveExposure,'Retarget exposure is the actual displayed exposure');
  assert.equal(next.nativeDisplay.gasOriginUtcMs,UTC,'An interruption cannot renew oldest contributing UTC');
  const intent=r.display.metadata.get(next).gasIntent;assert.notEqual(intent.serial,oldIntent.serial);assert.notEqual(intent.revision,oldIntent.revision);
  assert.equal(r.display.admissible(pending,p.job,changed,2600),false,'The old endpoint tuple loses final publication authority');
  r.commit(next,q,2600,changed);return {beforeHash:hash(displayed.raster.skyBackgroundLinear),afterHash:hash(next.raster.skyBackgroundLinear),origin:next.nativeDisplay.gasOriginUtcMs};
 }finally{await r.close();}
}
test('D-RETARGET: new numerical optics use the last committed flat gas and exposure',{timeout:120000},()=>retargetCase());

async function sameGoalCase(Owner=null){
 const p=await producer(1000,wet),q=await producer(2100,wet);await producer(0);const r=await rig({Owner});try{
  r.commit(r.offer(p),p);await r.release();r.commit(r.offer(p),p);
  r.commit(r.offer(p,2000,state(2000,wet)),p,2000,state(2000,wet));await r.release();
  const displayed=r.offer(p,2000,state(2000,wet));r.commit(displayed,p,2000,state(2000,wet));
  assert.equal(r.display.inflight,null,'The real worker has completed, making the same-goal retarget route reachable');
  const end=r.display.state.transition.endAt,revision=r.display.revision,next=r.offer(q);
  assert(r.display.revision>revision);same(next.raster.skyBackgroundLinear,displayed.raster.skyBackgroundLinear,'Same-goal refresh uses displayed gas');
  r.commit(next,q);assert.equal(r.display.state.transition.endAt,end,'A successful same-goal refresh preserves its completion time');
  const final=r.offer(q,4000,state(4000,wet));r.commit(final,q,4000,state(4000,wet));assert.equal(r.display.state.transition,null);
  assert.equal(r.display.state.gasOriginUtcMs,UTC+2100);
 }finally{await r.close();}
}
test('D-PHASE: completed worker and same-goal target churn preserve the original finish',{timeout:120000},()=>sameGoalCase());

async function lateGasCase(Owner=null){
 const p=await producer(1000,wet);await producer(0);const r=await rig({delay:3500,Owner});try{
  // Accepted astronomical UTC is intentionally fixed while presentation time
  // advances. Equal stellar timestamps cannot hide a regressed gas candidate.
  for(const at of [1000,1500,2000,2500,3000,3500,4000])r.commit(r.offer(p,at,p.state),p,at,p.state);
  const completed=r.display.record.frame,expectedGas=hash(completed.raster.skyBackgroundLinear);
  assert.equal(completed.nativeDisplay.weight,1);assert.equal(r.display.state.transition,null);assert.equal(r.display.state.gasProgress.completed,true);
  r.setClock(4500);await r.release();const late=r.display.ready;
  assert(late,'An actual same-revision late reply reaches the owner');assert.equal(late.nativeDisplay.weight,0);
  assert.equal(late.nativeDisplay.stellarUtcMs,r.display.state.stellarUtcMs,'Stellar equality does not accidentally reject this gas regression');
  assert.equal(r.display.admissible(late,p.job,p.state,4500),false,'Completed gas rejects an actual late weight-zero worker field');
  const normalized=r.offer(p,4500,p.state);assert.equal(hash(normalized.raster.skyBackgroundLinear),expectedGas);r.commit(normalized,p,4500,p.state);
  r.setClock(8000);await r.release();assert.equal(r.display.inflight,null,'The latest real RPC has also finished');
  assert.equal(r.display.admissible(late,p.job,p.state,8000),false,'The persistent completed fence survives an empty in-flight slot');
  const final=r.offer(p,8000,p.state);assert.equal(hash(final.raster.skyBackgroundLinear),expectedGas);assert.equal(final.nativeDisplay.weight,1);r.commit(final,p,8000,p.state);
  assert.equal(final.nativeDisplay.gasOriginUtcMs,UTC+1000,'A late worker does not restore the old gas provenance');
  return {completedGasHash:expectedGas,lateGasHash:hash(late.raster.skyBackgroundLinear),workerReplies:r.transportResults.map(x=>({weight:x.weight,utcMs:x.stellarUtcMs})),gasProgress:r.display.state.gasProgress};
 }finally{await r.close();}
}
test('D-LATE: actual old worker gas cannot regress completion, including after in-flight clears',{timeout:120000},async t=>t.diagnostic(JSON.stringify(await lateGasCase())));

async function ageCase(Owner=null){
 const p=await producer(1000,wet);await producer(0);const r=await rig({delay:3500,Owner});try{
  const start=r.offer(p);r.commit(start,p);assert.equal(r.display.state.gasOriginUtcMs,UTC,'Fresh stars do not re-date outgoing gas');
  const pending=r.offer(p,1500,state(1500,wet));assert(pending.nativeDisplay.weight>0&&pending.nativeDisplay.weight<1);
  const late=r.offer(p,29999,state(29999,wet));same(late.raster.skyBackgroundLinear,pending.raster.skyBackgroundLinear,'A refused intention cannot spend its phase merely because time passed');
  assert.equal(r.display.admissible(late,p.job,state(30000,wet),30000),false,'The original gas fence is checked again at exact final publication time');
  const fresh=r.offer(p,30000,state(30000,wet));assert.equal(fresh,p.frame,'At the cap the complete current producer replaces expired gas');r.commit(fresh,p,30000,state(30000,wet));
  assert.equal(r.display.state.gasOriginUtcMs,UTC+1000);assert.equal(r.display.state.gasProgress.completed,true);assert.equal(r.display.state.gasProgress.committedWeight,1);
  assert.equal(r.offer(p,31001,state(31001,wet)),null,'The target itself cannot be redated when it expires');
 }finally{await r.close();}
}
test('D-AGE: refused output never extends original gas lifetime or the current producer lifetime',{timeout:120000},()=>ageCase());

test('D-LIFECYCLE: pause/resume preserves acknowledged phase, and reset/dispose release flat caches',{timeout:120000},async()=>{
 const p=await producer(1000,wet),q=await producer(4100,wet),reduced=await producer(5200,wet,{reducedMotion:true});await producer(0);
 const r=await rig({delay:3500});try{
  r.commit(r.offer(p),p);const partial=r.offer(p,2000,state(2000,wet));r.commit(partial,p,2000,state(2000,wet));
  r.offer(p,2050,state(2050,wet));
  r.display.pause(state(2100,wet,{paused:true}),2100);assert.equal(r.display.state.gasOperator.cached,false);
  r.display.resume(state(4100,wet),4100);const back=r.offer(q);same(back.raster.skyBackgroundLinear,partial.raster.skyBackgroundLinear,'Hidden time and an uncommitted intention do not change the resume origin');
  r.commit(back,q);assert.equal(r.display.state.transition.endAt,6100,'Resume uses the acknowledged two seconds remaining');
  const half=r.offer(q,5100,state(5100,wet));assert.equal(half.nativeDisplay.weight,.5);r.commit(half,q,5100,state(5100,wet));assert.equal(half.nativeDisplay.gasOriginUtcMs,UTC);
  const previousEpoch=r.display.epoch,plain=r.offer(reduced);assert(r.display.epoch>previousEpoch);assert.equal(plain,reduced.frame,'M0 installs only the actual current reduced producer');r.commit(plain,reduced);
  assert.equal(r.display.state.gasProgress,null);assert.equal(r.display.state.gasOperator.cached,false);
  assert.equal(r.display.admissible(half,q.job,reduced.state,5200),false,'A prior full-motion intention cannot commit into M0');
 }finally{await r.close();}
 assert.equal(r.display.state.gasOperator.endpointCount,0);assert.equal(r.display.state.lightJoin.cached,false);assert.equal(r.display.state.gasProgress,null);
});

test('D-MUTANT: labelled interior progress with full-step gas is rejected by actual arrays',{timeout:120000},async()=>{
 const {NativeDisplayedSky}=await load();
 class FullStep extends NativeDisplayedSky{
  gasIntent(s,n){const intent=super.gasIntent(s,n),active=this.gasProgress;if(!intent||intent.weight===0||intent.weight===1)return intent;
   const sample=this.gasOperator.at({epoch:active.epoch,revision:active.revision,width:active.width,height:active.height,from:active.from,to:active.to},0);
   return active.pending={...intent,sample};}
 }
 await assert.rejects(()=>failedPublicationCase(FullStep),/interior gas intention changes actual gas/);
});
test('D-MUTANT: spending a refused publication interval is rejected',{timeout:120000},async()=>{
 const {NativeDisplayedSky}=await load();class Unlatched extends NativeDisplayedSky{gasIntent(s,n){if(this.gasProgress)this.gasProgress.pending=null;return super.gasIntent(s,n);}}
 await assert.rejects(()=>failedPublicationCase(Unlatched),/withheld publication retains the exact pending gas field/);
});
test('D-MUTANT: an unpainted gas target cannot become the retarget origin',{timeout:120000},async()=>{
 const {NativeDisplayedSky}=await load();class Unpainted extends NativeDisplayedSky{
  setTarget(...args){const old=this.gasProgress,pending=old?.pending;super.setTarget(...args);const current=this.gasProgress;
   if(pending&&current&&old!==current){this.from={...this.from,gasLinear:pending.sample.gasLinear,gasRGBA:undefined,exposure:pending.sample.exposure};current.from=this.from;this.gasOperator.clear();}}
 }
 await assert.rejects(()=>retargetCase(Unpainted),/Retarget starts from actually displayed gas/);
});
test('D-MUTANT: same-goal producer refresh cannot restart the full duration',{timeout:120000},async()=>{
 const {NativeDisplayedSky}=await load();class Restart extends NativeDisplayedSky{
  setTarget(...args){const old=this.gasProgress,key=this.target?.key;super.setTarget(...args);if(old&&this.gasProgress&&old!==this.gasProgress&&key===this.target.key){this.gasProgress.duration=3000;this.ease.duration=3000;}}
 }
 await assert.rejects(()=>sameGoalCase(Restart),/preserves its completion time/);
});
test('D-MUTANT: forgetting the completed gas fence admits a detectable real late reply',{timeout:120000},async()=>{
 const {NativeDisplayedSky}=await load();class ForgetCompleted extends NativeDisplayedSky{gasAdmissible(...args){return this.gasProgress?.completed?true:super.gasAdmissible(...args);}}
 await assert.rejects(()=>lateGasCase(ForgetCompleted),/Completed gas rejects an actual late weight-zero worker field/);
});
test('D-MUTANT: a new producer timestamp cannot renew original gas age',{timeout:120000},async()=>{
 const {NativeDisplayedSky}=await load();class Redate extends NativeDisplayedSky{
  setTarget(...args){const old=this.gasProgress;super.setTarget(...args);if(this.gasProgress&&old!==this.gasProgress){this.from={...this.from,utcMs:args[2].observer.utcMs};this.gasProgress.from=this.from;this.gasOperator.clear();}}
 }
 await assert.rejects(()=>ageCase(Redate),/Fresh stars do not re-date outgoing gas/);
});
test('D-REPROJECT: actual restoring bright stars retain the exact gas intention and arm only the actual diffuse omission',{timeout:120000},async()=>{
 const p=await producer(1000,wet);await producer(0);const r=await rig({delay:3500});try{
  r.commit(r.offer(p),p);r.display.pause(state(1200,wet,{paused:true}),1200);r.display.resume(state(1600,wet),1600);
  const s=state(1600,wet),selected=r.offer(p,1600,s),{nativeJob,encodeNativeFrame}=await load();
  const [{NativeStarPreview,joinNativeStarPreview,nativeStarPreviewSample},{physicalSkyState}]=await Promise.all([
   moduleAt('native-star-preview.mjs'),import(pathToFileURL(path.join(root,'real-sky/core/src/sky-state.mjs')).href)]);
  const job=nativeJob(s,true),atmosphere=selected.visualAtmosphere??selected.raster.atmosphere;
  const stars=new NativeStarPreview(pack).render({...job,options:{...job.options,atmosphere}},physicalSkyState(job.observer));
  const gas=selected.atmosphereRGBA??encodeNativeFrame(selected.raster.skyBackgroundLinear,selected.raster.effectiveExposure);
  const joined=joinNativeStarPreview({...p.frame,raster:{...p.frame.raster,diffusePhysicalLinear:null,effectiveExposure:selected.raster.effectiveExposure}},gas,stars);
  const restored=r.display.reproject(selected,joined,job,s,1600,nativeStarPreviewSample(joined));assert(restored);
  same(restored.raster.skyBackgroundLinear,selected.raster.skyBackgroundLinear,'Reprojection does not quantize or replace the pending gas');
  assert.equal(restored.raster.skyBackgroundLinear,r.display.metadata.get(restored).gasIntent.sample.gasLinear,'Final publication can identify the exact prepared gas');
  same(restored.raster.stellarLinear,stars.linear,'The actual bright stellar projection remains independent');
  assert.equal(restored.nativeDisplay.stellarUtcMs,stars.diagnostics.utcMs);assert.equal(restored.nativeDisplay.stellarQuality,stars.diagnostics.quality);
  assert.equal(restored.raster.diffusePhysicalLinear,null);assert.equal(restored.nativeDisplay.gasOriginUtcMs,UTC);
  assert(r.display.commit('preview',restored,job,null,s,1600));assert.equal(r.display.state.diffuseReturning,true);
 }finally{await r.close();}
});
test('D-MUTANT: omitting terminal intent binding starves an actual diffuse-bearing fallback',{timeout:120000},async()=>{
 const {NativeDisplayedSky}=await load();class UnboundTerminal extends NativeDisplayedSky{
  presentGas(frame,state,now){return this.preparationFailure?frame:super.presentGas(frame,state,now);}
 }
 await assert.rejects(()=>diffuseErrorCase(UnboundTerminal),/Current diffuse-bearing degraded target can be published/);
});

async function modesCase(Owner=null){
 const p=await producer(1000,wet),fast=await producer(2100,wet,{timeScale:2}),reverse=await producer(2200,wet,{timeScale:-2});await producer(0);
 const r=await rig({delay:3500,Owner});try{
  r.commit(r.offer(p),p);const partial=r.offer(p,2000,state(2000,wet));r.commit(partial,p,2000,state(2000,wet));
  const advancing=state(2100,wet,{advancing:true});
  assert.equal(r.display.admissible(partial,p.job,advancing,2100),false,'Final advancing mode rejects an earlier full-motion fractional intention');
  const settled=r.offer(p,2100,advancing);assert(settled);
  assert(r.display.admissible(settled,p.job,advancing,2100),'Advancing mode can publish the already available complete target without waiting for a new producer object');
  same(settled.raster.skyBackgroundLinear,p.frame.raster.skyBackgroundLinear,'Mode exit removes the old gas contribution');r.commit(settled,p,2100,advancing);
  assert.equal(r.display.state.transition,null);
  for(const current of [fast,reverse]){
   const plain=r.offer(current);assert.equal(plain,current.frame,'Unsupported easing rates preserve the actual complete current producer');r.commit(plain,current);
   assert.equal(r.display.state.gasProgress,null);assert.equal(r.display.state.gasOperator.cached,false);
  }
 }finally{await r.close();}
}
test('D-MODES: advancing and positive/negative fast clocks keep final mode guards and current publication',{timeout:120000},()=>modesCase());
test('D-MUTANT: ignoring advancing at final publication admits a forbidden fractional intention',{timeout:120000},async()=>{
 const {NativeDisplayedSky}=await load();class IgnoreAdvancing extends NativeDisplayedSky{gasAdmissible(shown,m,state){return super.gasAdmissible(shown,m,{...state,advancing:false});}}
 await assert.rejects(()=>modesCase(IgnoreAdvancing),/Final advancing mode rejects an earlier full-motion fractional intention/);
});

async function heldDonorCase(Owner=null){
 const previous=await producer(2000),olderTarget=await producer(1000,wet),fresh=await producer(4000,wet);await producer(0);
 const r=await rig({Owner,expectedErrors:['Native display weight']});try{
  r.commit(r.offer(previous),previous);const original=r.display.record;
  r.offer(olderTarget,3000,state(3000,wet));r.failNextPrepare();await r.release();
  assert.equal(r.display.state.preparationFailure,'error');
  const held=r.offer(olderTarget,3000,state(3000,wet));assert.equal(r.display.metadata.get(held).gasIntent.kind,'hold');
  same(held.raster.skyBackgroundLinear,original.frame.raster.skyBackgroundLinear,'No lawful current star donor means no terminal gas substitution');
  same(held.raster.stellarLinear,original.frame.raster.stellarLinear,'Hold preserves the actual already displayed stellar plane');
  same(held.raster.diffusePhysicalLinear,olderTarget.frame.raster.diffusePhysicalLinear,'Only an independently eligible actual current producer supplies diffuse');
  assert.equal(held.nativeDisplay.diffuseUtcMs,UTC+1000,'A separate current diffuse producer keeps its true UTC');
  assert.equal(r.display.metadata.get(held).stellar,original.stellar,'The held descriptor is the exact previously committed actual sample');
  assert.equal(held.nativeDisplay.stellarIdentity,previous.job.native.identity,'Logical wet target does not re-label clear stellar provenance');
  r.commit(held,olderTarget,3000,state(3000,wet));
  const repeated=r.offer(olderTarget,4000,state(4000,wet));
  assert.equal(r.display.metadata.get(repeated).gasIntent.kind,'hold','A held gas publication cannot relabel its old-weather stellar donor as current');
  same(repeated.raster.skyBackgroundLinear,original.frame.raster.skyBackgroundLinear,'Repeated hold cannot consume the gas phase');
  assert.equal(repeated.nativeDisplay.gasOriginUtcMs,UTC+2000,'Neither newer weather intent nor held publication renews gas UTC');
  r.commit(repeated,olderTarget,4000,state(4000,wet));
  const recovered=r.offer(fresh,5000,state(5000,wet));assert.equal(r.display.state.preparationFailure,null,'An actual newer producer owns a new bounded preparation attempt');
  same(recovered.raster.stellarLinear,fresh.frame.raster.stellarLinear,'Recovery uses the actual new current stellar plane');
  r.commit(recovered,fresh,5000,state(5000,wet));
  const final=r.offer(fresh,8000,state(8000,wet));r.commit(final,fresh,8000,state(8000,wet));
  assert.equal(r.display.state.transition,null);assert.equal(r.display.state.gasOriginUtcMs,UTC+4000);
 }finally{await r.close();}
}
test('D-HOLD: absent lawful current stellar donor preserves actual held provenance until a new producer recovers',{timeout:120000},()=>heldDonorCase());

async function cacheInputs(){
 const {NativeDisplayEngine}=await moduleAt('native-display-engine.mjs'),{nativeJob}=await load();
 const engine=new NativeDisplayEngine(pack),channels=325*530*3;
 const endpoints={epoch:1,revision:1,from:{utcMs:UTC,exposure:12,gasLinear:new Float64Array(channels).fill(.001)},to:{utcMs:UTC+1000,exposure:24,gasLinear:new Float64Array(channels).fill(.004)}};
 engine.setEndpoints(endpoints);
 const job=nativeJob(state(0),true),compatibleJob=nativeJob(state(100,{...clear,src:'compatible-cache-source'}),true),freshJob=nativeJob(state(1200,{...clear,src:'compatible-cache-source'}),true);
 const run=job=>engine.prepare({epoch:1,revision:1,job,weight:.4});
 return {engine,endpoints,job,compatibleJob,freshJob,first:run(job),cached:run(compatibleJob),fresh:run(freshJob)};
}
test('D-CACHE-PROVENANCE: an actual numerical cache retains the entire original sample and a new computation advances identity and positions',{timeout:120000},async()=>{
 const c=await cacheInputs();try{
  assert.notEqual(c.job.native.identity,c.compatibleJob.native.identity,'The logical identity really changes while numerical optics stay compatible');
  assert.equal(c.first.stellarIdentity,c.job.native.identity,'The new sample names its actual producing identity');
  assert.equal(c.cached.stellarSampleId,c.first.stellarSampleId,'Compatible request actually reuses one computed stellar sample');
  assert.equal(c.cached.timings.sampled,false);assert.equal(c.cached.stellarIdentity,c.job.native.identity,'A cached plane is not relabelled with the latest request');
  assert.equal(c.cached.stellarUtcMs,c.first.stellarUtcMs);assert.equal(c.cached.stellarQuality,c.first.stellarQuality);
  same(c.cached.raster.stellarLinear,c.first.raster.stellarLinear,'Cached numerical stellar plane is unchanged');assert.deepEqual(c.cached.sources,c.first.sources);
  assert.deepEqual(c.cached.raster.physicalState,c.first.raster.physicalState);assert.deepEqual(c.cached.stellarAtmosphere,c.first.stellarAtmosphere);
  assert.notEqual(c.fresh.stellarSampleId,c.first.stellarSampleId);assert.equal(c.fresh.timings.sampled,true);
  assert.equal(c.fresh.stellarIdentity,c.freshJob.native.identity);assert.equal(c.fresh.stellarUtcMs,c.freshJob.observer.utcMs);
  assert(c.fresh.sources.some((s,i)=>s.x!==c.first.sources[i]?.x),'A genuinely new sample changes actual projected positions');
  assert.notEqual(hash(c.fresh.raster.stellarLinear),hash(c.first.raster.stellarLinear),'A genuinely new sample changes actual stellar light');
 }finally{c.engine.dispose();}
});

async function receiverProvenanceCase(Client=null){
 const c=await cacheInputs(),{NativeDisplayClient}=await load();
 // Every receipt below derives from actual production engine output. Only the
 // controlled conflicting wire field is changed; no synthetic star positions
 // or plane is substituted for the admitted sample used by the oracle.
 const changes=[
  ['identity',r=>{r.stellarIdentity=c.compatibleJob.native.identity;}],
  ['UTC',r=>{r.stellarUtcMs+=1;}],
  ['quality',r=>{r.stellarQuality='incorrect-quality';}],
  ['sources',r=>{r.sources[0].x+=1;}],
  ['physical state',r=>{r.raster.physicalState.sun.altDeg+=1;}],
  ['optics',r=>{r.stellarAtmosphere.aerosolTau550+=.01;r.raster.atmosphere.aerosolTau550+=.01;}],
  ['drawn count',r=>{r.raster.drawn+=1;}],
  ['plane',r=>{r.raster.stellarLinear[0]+=1e-9;}]
 ];
 let cases=0;
 try{
  for(const [label,change] of changes)for(const changed of [false,true])for(const superseded of [false,true]){
   if(label==='plane'&&!changed)continue;
   let adapter,requestId=0;const errors=[];
   const client=new (Client||NativeDisplayClient)(pack,{workerFactory:()=>adapter={
    postMessage(m){if(m.kind==='boot')queueMicrotask(()=>adapter.onmessage({data:{kind:'ready'}}));else requestId=m.id;},terminate(){}},onError:e=>errors.push(e.message)});
   const request=(revision=1)=>client.request({epoch:1,revision,job:c.compatibleJob,weight:.4});
   const send=(source,stellarChanged,revision=1,mutate=null)=>{const result=structuredClone(source);result.revision=revision;if(mutate)mutate(result);if(!stellarChanged)result.raster.stellarLinear=null;
    adapter.onmessage({data:{kind:'result',id:requestId,result,stellarChanged,hasDiffuse:false}});};
   try{
    client.setEndpoints(c.endpoints);const first=request();await flush();send(c.first,true);const admitted=await first;assert.equal(admitted.status,'ready');
    const bad=request();await flush();if(superseded)client.setEndpoints({...c.endpoints,revision:2});send(c.cached,changed,1,change);
    const refused=await bad;
    assert.equal(refused.status,superseded?'superseded':'error',`Conflicting same-ID ${label} is refused even when changed=${changed}, superseded=${superseded}`);
    assert(errors.some(x=>/stellar sample provenance/.test(x)),`The receiver discriminates conflicting actual sample ${label} before cache replacement`);
    const revision=superseded?2:1,valid=request(revision);await flush();send(c.cached,false,revision);const retained=await valid;
    assert.equal(retained.status,'ready','A refused conflicting receipt cannot poison the later compatible cached response');
    assert.equal(retained.result.stellarIdentity,c.job.native.identity);assert.equal(retained.result.stellarUtcMs,c.first.stellarUtcMs);
    assert.equal(retained.result.raster.stellarLinear,admitted.result.raster.stellarLinear,'Unchanged sample retains its exact admitted plane');
    assert.equal(retained.result.sources,admitted.result.sources,'Unchanged sample returns the original admitted position tuple');
    assert.equal(retained.result.raster.physicalState,admitted.result.raster.physicalState);assert.equal(retained.result.stellarAtmosphere,admitted.result.stellarAtmosphere);
    assert(Object.isFrozen(retained.result.sources)&&Object.isFrozen(retained.result.sources[0]),'Receiver metadata cannot be silently re-dated or relabelled after admission');
    const fresh=request(revision);await flush();send(c.fresh,true,revision);const recovered=await fresh;assert.equal(recovered.status,'ready');
    assert.equal(recovered.result.stellarIdentity,c.freshJob.native.identity);assert.equal(recovered.result.stellarUtcMs,c.freshJob.observer.utcMs);
    same(recovered.result.raster.stellarLinear,c.fresh.raster.stellarLinear,'A genuinely new actual sample recovers with its own calculated plane');cases++;
   }finally{client.dispose();}
  }
 }finally{c.engine.dispose();}
 return cases;
}
test('D-RECEIVER-PROVENANCE: conflicting reused IDs cannot replace actual sample identity, UTC or component metadata, including superseded replies',{timeout:120000},async t=>{
 t.diagnostic(JSON.stringify({actualSameIdConflictCases:await receiverProvenanceCase()}));
});

async function isolatedModule(name,identity){
 const code=fs.readFileSync(path.join(root,'real-sky',name),'utf8').replace(/from '(\.\/[^']+)'/g,(_whole,relative)=>`from '${pathToFileURL(path.join(root,'real-sky',relative)).href}'`);
 return import('data:text/javascript;base64,'+Buffer.from(code+'\n// distinct instance '+identity).toString('base64'));
}

test('D-BRIGHT-TRANSFER: distinct preview/refined module owners receive only the actual bright tuple through both existing host paths',{timeout:120000},async()=>{
 const [previewA,previewB,ownerA,ownerB,{physicalSkyState},{nativeJob,encodeNativeFrame}]=await Promise.all([
  isolatedModule('native-star-preview.mjs','preview'),isolatedModule('native-star-preview.mjs','refined'),
  isolatedModule('native-displayed-state.mjs','preview'),isolatedModule('native-displayed-state.mjs','refined'),
  import(pathToFileURL(path.join(root,'real-sky/core/src/sky-state.mjs')).href),load()]);
 assert.notEqual(previewA.NativeStarPreview,previewB.NativeStarPreview);assert.notEqual(ownerA.NativeDisplayedSky,ownerB.NativeDisplayedSky);
 const initial=await producer(0),wetNow=await producer(1000,wet),preview=new previewA.NativeStarPreview(pack);
 const make=(p,job=p.job,gas=null,atmosphere=job.options.atmosphere)=>{
  const stars=preview.render({...job,options:{...job.options,atmosphere}},physicalSkyState(job.observer)),background=gas??encodeNativeFrame(p.frame.raster.skyBackgroundLinear,p.frame.raster.effectiveExposure);
  const frame=previewA.joinNativeStarPreview({...p.frame,job,raster:{...p.frame.raster,diffusePhysicalLinear:null}},background,stars);
  return {frame,stars,sample:previewA.nativeStarPreviewSample(frame)};
 };
 const first=make(initial),before=hash(first.frame.rgba),descriptors=Object.getOwnPropertyDescriptors(first.frame.raster);
 for(let i=0;i<3;i++)assert.equal(previewA.nativeStarPreviewSample(first.frame),first.sample);
 assert.equal(hash(first.frame.rgba),before,'Read-only tuple accessor never changes encoded pixels');
 assert.equal(Object.getOwnPropertyDescriptor(first.frame.raster,'skyBackgroundLinear').get,descriptors.skyBackgroundLinear.get,'Accessor does not replace/materialize lazy gas');
 assert.equal(previewB.nativeStarPreviewSample(first.frame),null,'The other real module instance has no access to the producing private map');
 assert.equal(previewA.nativeStarPreviewSample({...first.frame,raster:{...first.frame.raster}}),null,'An unprepared wrapper does not acquire a bright tuple');
 assert.equal(previewA.nativeStarPreviewSample(null),null);same(first.sample.linear,first.stars.linear,'Tuple belongs to actual bright numerical output');
 assert.deepEqual(first.sample.sources,previewA.nativeStarPreviewSources(first.frame));assert.equal(first.sample.utcMs,initial.job.observer.utcMs);
 const host=fs.readFileSync(path.join(root,'real-sky/native-preview-host.mjs'),'utf8'),begin=host.indexOf(' function selectedPresentation('),end=host.indexOf('\n function preparePublication(',begin);
 assert(begin>=0&&end>begin,'Use the actual authored preview host function across the two owner constructions');
 const selectedFactory=new Function('display','value','performance','displayView','catalogue','joinNativeStarPreview','nativeStarPreviewSample','return ('+host.slice(begin,end)+');');
 for(const firstOwner of [ownerA,ownerB]){
  const window={SalahCreateDisplayClient:()=>({setEndpoints(){},request(){return new Promise(()=>{});},invalidate(){},dispose(){}})},display=firstOwner.getNativeDisplayedSky(window);
  assert.equal(ownerA.getNativeDisplayedSky(window),display);assert.equal(ownerB.getNativeDisplayedSky(window),display,'Both bundles share whichever owner was constructed first');
  let clock=0;
  const displayView=shown=>({...shown,atmosphereRGBA:shown.atmosphereRGBA??shown.raster.gasRGBA??encodeNativeFrame(shown.raster.skyBackgroundLinear,shown.raster.effectiveExposure)});
  const select=frame=>selectedFactory(display,frame,{now:()=>clock},displayView,preview,previewA.joinNativeStarPreview,previewA.nativeStarPreviewSample);
  try{
   const ordinary=select(first.frame)(initial.state);assert(ordinary);assert.equal(ordinary.shown,first.frame,'Ordinary host path preserves exact producer object and bytes');
   assert(display.commit('preview',ordinary.shown,initial.job,null,initial.state,0));assert.equal(display.record.stellar.sources,first.sample.sources);
   display.pause(state(100,clear,{paused:true}),100);display.resume(state(1000,wet),1000);clock=1000;
   const next=make(wetNow),presentation=select(next.frame)(wetNow.state,true);assert(presentation,'The actual host transfers the restoring sample to either shared owner');
   const m=display.metadata.get(presentation.shown),r=presentation.shown.raster;
   assert.equal(m.stellar.identity,wetNow.job.native.identity);assert.equal(m.stellar.utcMs,wetNow.job.observer.utcMs);assert.match(m.stellar.quality,/bright-catalogue-preview/);
   assert.equal(m.stellar.kind,'restoring-bright-preview');assert.equal(r.stellarLinear,m.stellar.linear);assert.equal(presentation.shown.sources,m.stellar.sources);
   assert.equal(r.physicalState,m.stellar.physicalState);assert.equal(r.atmosphere,m.stellar.atmosphere);
   assert.equal(r.diffusePhysicalLinear,null);assert(display.commit('preview',presentation.shown,wetNow.job,null,wetNow.state,1000));
   assert.equal(display.state.diffuseReturning,true,'Only the actually committed restoring omission arms C');
   assert.equal(display.reproject(presentation.shown,next.frame,wetNow.job,wetNow.state,1000,null),null,'Missing producer tuple cannot infer current stars');
   assert.equal(display.reproject(presentation.shown,next.frame,wetNow.job,wetNow.state,1000,{...next.sample,linear:new Float64Array(next.sample.linear)}),null,'A tuple for a different plane is refused');
   assert.equal(display.reproject(presentation.shown,next.frame,wetNow.job,wetNow.state,1000,{...next.sample,utcMs:next.sample.utcMs+1}),null,'A tuple with a different actual UTC is refused');
   const forged=display.tag({...presentation.shown,sources:[]},wetNow.job,m);
   assert.equal(display.admissible(forged,wetNow.job,wetNow.state,1000),false,'Final guard binds actual source positions to the issued sample');
  }finally{display.dispose();}
 }
});

test('D-UNKNOWN-PROVENANCE: missing identity stays unknown through cached replies and recovers only at the next actual sample',{timeout:120000},async()=>{
 const {NativeDisplayEngine}=await moduleAt('native-display-engine.mjs'),{NativeDisplayedSky,nativeJob}=await load();
 const channels=325*530*3,engine=new NativeDisplayEngine(pack),job=nativeJob(state(0),true);
 const ep={utcMs:UTC,exposure:24,gasLinear:new Float64Array(channels).fill(.001)};engine.setEndpoints({epoch:1,revision:1,from:ep,to:ep});
 try{
  const unknown=engine.prepare({epoch:1,revision:1,job:{...job,native:{...job.native,identity:undefined}},weight:1});
  const cached=engine.prepare({epoch:1,revision:1,job:nativeJob(state(100),true),weight:1});
  assert.equal(unknown.stellarIdentity,null);assert.equal(cached.stellarIdentity,null,'Latest request cannot fill missing cached source identity');
  assert.equal(cached.stellarSampleId,unknown.stellarSampleId);assert.equal(cached.stellarUtcMs,UTC);assert.equal(cached.timings.sampled,false,'Unknown provenance does not force extra catalogue work');
  const display=new NativeDisplayedSky({});display.observe(state(100),100);
  try{
   const missing=display.issueStellar({identity:cached.stellarIdentity,utcMs:cached.stellarUtcMs,quality:cached.stellarQuality,kind:'display-worker',linear:cached.raster.stellarLinear,
    sources:cached.sources,physicalState:cached.raster.physicalState,atmosphere:cached.stellarAtmosphere,drawn:cached.raster.drawn});
   assert.equal(display.stellarCurrent(missing,state(100)),false,'Unknown actual identity grants no current donor authority');
   const freshJob=nativeJob(state(1200),true),fresh=engine.prepare({epoch:1,revision:1,job:freshJob,weight:1});
   assert.equal(fresh.timings.sampled,true);assert.equal(fresh.stellarIdentity,freshJob.native.identity);assert.equal(fresh.stellarUtcMs,UTC+1200);
   assert(fresh.sources.some((s,i)=>s.x!==cached.sources[i]?.x));assert.notEqual(hash(fresh.raster.stellarLinear),hash(cached.raster.stellarLinear));
   display.observe(state(1200),1200);
   const known=display.issueStellar({identity:fresh.stellarIdentity,utcMs:fresh.stellarUtcMs,quality:fresh.stellarQuality,kind:'display-worker',linear:fresh.raster.stellarLinear,
    sources:fresh.sources,physicalState:fresh.raster.physicalState,atmosphere:fresh.stellarAtmosphere,drawn:fresh.raster.drawn});
   assert.equal(display.stellarCurrent(known,state(1200)),true,'The next actual sample reestablishes lawful donor identity without re-dating old data');
  }finally{display.dispose();}
 }finally{engine.dispose();}
});

test('D-MUTANT: treating a logical held job as actual stellar identity is rejected by the original donor case',{timeout:120000},async()=>{
 const {NativeDisplayedSky}=await load();
 class LogicalIdentity extends NativeDisplayedSky{
  commit(...args){const ok=super.commit(...args);if(ok&&this.record&&this.record.job.native.identity!==this.record.stellar.identity){
   const forged=this.issueStellar({...this.record.stellar,identity:this.record.job.native.identity});this.record.stellar=forged;}
   return ok;}
 }
 await assert.rejects(()=>heldDonorCase(LogicalIdentity),/A held gas publication cannot relabel its old-weather stellar donor as current/);
});

test('D-MUTANT: retaining only scalar sample identity fails the actual same-ID UTC/metadata receiver controls',{timeout:120000},async()=>{
 const file=path.join(root,'real-sky/native-display-client.mjs'),source=fs.readFileSync(file,'utf8'),needle='for(const key of Object.keys(next))if(!nativeDisplaySampleEqual(next[key],cached[key]))invalid();';
 assert.equal(source.split(needle).length,2,'The seed targets the actual complete sample-tuple validation');
 const changed=source.replace(needle,"if(next.identity!==cached.identity)invalid();");
 const {NativeDisplayClient:IdentityOnly}=await import('data:text/javascript;base64,'+Buffer.from(changed).toString('base64'));
 await assert.rejects(()=>receiverProvenanceCase(IdentityOnly),/Conflicting same-ID UTC is refused/,'Changed actual UTC cannot borrow an unchanged scalar source identity');
});
