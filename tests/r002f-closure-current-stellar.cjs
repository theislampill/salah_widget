'use strict';
// B / OD2C, requalified with D: actual producer light and the real worker protocol.
// The original B gas-hold/clock assertions are retained at f1b74c0ea; D now
// prepares intermediate gas when a complete current target is available.
// Clock advancement controls transport delivery, not scientific sample time.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url'),{Worker}=require('node:worker_threads');
const root=path.resolve(process.env.R2FA2_ROOT||path.join(__dirname,'..'));
const moduleAt=name=>import(pathToFileURL(path.join(root,'real-sky',name)).href);
const read=name=>fs.readFileSync(path.join(root,'vendor/real-sky',name),'utf8');
const pack={catalogueText:read('data/bright-stars.json'),manifestText:read('data/registered-starlight/runtime-manifest.json'),
 assetTexts:{128:read('data/registered-starlight/V-nside128.json')}};
const UTC=Date.parse('2026-09-07T20:30:00Z'),clear={vis:20000,temp:24,src:'current'},wet={vis:3000,temp:22,src:'current'};
const state=(at,weather=clear,extra={})=>({utcMs:UTC+at,lat:24.47,lon:39.61,heightM:0,generation:0,sceneIdentity:'OD2C-real',weather,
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

async function rig({delay=0,Owner=null}={}){
 const m=await load(),threads=[],pending=[],results=[],transportResults=[],received=[],errors=[],terminations=[];let clock=0,serial=0,waiters=[];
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
  async release(){
   await flush();
   while(pending.some(entry=>entry.due<=clock)){
    const index=pending.findIndex(entry=>entry.due<=clock),entry=pending.splice(index,1)[0],id=entry.message.id;
    entry.thread.postMessage(entry.message,entry.transfer);
    await progress(()=>received.includes(id));
    await flush();
   }
  },
  offer(p,at=p.state.utcMs-UTC,s=p.state){clock=at;return display.offer('refined',p.frame,p.job,s,at);},
  commit(shown,p,at=p.state.utcMs-UTC,s=p.state){assert(shown,'There is an eligible actual presentation');assert(display.commit('refined',shown,p.job,null,s,at),'Actual final publication accepts this prepared field');},
  async close(){display.dispose();await Promise.all(terminations);assert.deepEqual(errors,[]);assert(threads.every(id=>id>0),'All display samples use a real worker realm');}
 };
}

async function waitingCase(Owner=null){
 const r=await rig({Owner});try{
  const s=state(1000,wet),old=r.first,held=r.offer(old,1000,s);
  assert(held);assert.equal(r.display.state.transition,null);
  assert(r.pending.length>0,'An old-job waiting offer requests actual current stellar preparation');
  await r.release();const shown=r.offer(old,1000,s);
  assert.equal(shown.nativeDisplay.stellarUtcMs,UTC+1000,'The disclosure is the actual worker sample time');
  const actual=r.results.at(-1);same(shown.raster.stellarLinear,actual.raster.stellarLinear,'The current worker stellar plane, not a retagged old plane, is published');
  assert(shown.sources.some((source,i)=>source.x!==old.frame.sources[i]?.x),'Actual source positions move with accepted UTC');
  assert.notEqual(hash(shown.raster.stellarLinear),hash(old.frame.raster.stellarLinear),'The rendered stellar field changes, not just its timestamp');
  same(shown.raster.skyBackgroundLinear,old.frame.raster.skyBackgroundLinear,'Waiting leaves the actual original gas field intact');
  assert.equal(shown.nativeDisplay.gasOriginUtcMs,UTC,'Stellar preparation never re-dates held gas');
  assert.equal(shown.raster.diffusePhysicalLinear,null,'No outgoing diffuse plane is selected as current while its producer is absent');
  r.commit(shown,old,1000,s);assert.equal(r.display.state.transition,null,'A stellar-only publication does not begin a gas ease');
  const beyond=state(6001,wet);assert.equal(r.offer(old,6001,beyond),null,'Repeated waiting publication never renews the original five-second lease');
 }finally{await r.close();}
}
async function donorCase(Owner=null){
 const r=await rig({delay:3500,Owner});try{
  const a=await producer(1000,wet),b=await producer(2000,wet);
  const first=r.offer(a);r.commit(first,a);const shown=r.offer(b);r.commit(shown,b);
  same(shown.raster.stellarLinear,b.frame.raster.stellarLinear,'Pending display RPC admits the actual newer producer stellar plane');
  assert.deepEqual(shown.sources,b.frame.sources,'Source positions remain bound to that newer producer');
  assert.equal(shown.nativeDisplay.stellarUtcMs,b.job.observer.utcMs,'Actual producer sample time is disclosed');
  assert.equal(shown.nativeDisplay.stellarQuality,'registered-catalogue-direct-stars','The admitted producer quality is explicit');
  assert.equal(shown.raster.physicalState,b.frame.raster.physicalState,'The actual newer physical state travels with its light');
  assert.equal(shown.raster.atmosphere,b.frame.raster.atmosphere,'The actual producer extinction travels with its light');
  assert(shown.nativeDisplay.weight>0&&shown.nativeDisplay.weight<1,'A complete current target publishes intermediate gas while its RPC is pending');
  assert.notEqual(hash(shown.raster.skyBackgroundLinear),hash(r.first.frame.raster.skyBackgroundLinear),'The gas field actually progresses from the displayed origin');
  assert.notEqual(hash(shown.raster.skyBackgroundLinear),hash(b.frame.raster.skyBackgroundLinear),'The gas field is not an immediate uneased target substitution');
  assert.equal(shown.nativeDisplay.gasOriginUtcMs,UTC);
  same(shown.raster.diffusePhysicalLinear,b.frame.raster.diffusePhysicalLinear,'The same newest admitted producer supplies current diffuse');
  assert.equal(shown.nativeDisplay.diffuseUtcMs,UTC+2000);
  assert.equal(r.display.state.transition.startedAt,1000,'Publishing an exact current gas intention starts its clock independently of RPC delivery');
  const {encodeNativeFrame}=await load(),linear=new Float64Array(shown.raster.linear.length);
  for(let i=0;i<linear.length;i++)linear[i]=shown.raster.skyBackgroundLinear[i]+b.frame.raster.stellarLinear[i]+(b.frame.raster.diffusePhysicalLinear?.[i]??0);
  same(shown.raster.encodedRGBA,encodeNativeFrame(linear,shown.raster.effectiveExposure),'Actual repaired bytes encode the existing gas+star+current-diffuse recomposition order');
  const stale=r.offer(a,2200,state(2200,wet));assert(stale);assert(stale.nativeDisplay.stellarUtcMs>=UTC+2000,'An older actual producer cannot lower the stellar watermark');
  return r.display.state.lightJoin;
 }finally{await r.close();}
}
async function delayedCase(Owner=null){
 // Producer construction is not transport latency and must not spend the unchanged client timeout.
 await producer(0);for(const at of [1000,2000,3000,4000,4500,5000,6000,7000,8000,9000,10000,11000,11500,12000])await producer(at,wet);
 const r=await rig({delay:3500,Owner}),trace=[];try{
  for(const at of [1000,2000,3000,4000,4500,5000,6000,7000,8000,9000,10000,11000,11500,12000]){
   const p=await producer(at,wet);let shown=r.offer(p);r.commit(shown,p);
   await r.release();shown=r.offer(p);r.commit(shown,p);
   const last=r.results.at(-1),m=shown.nativeDisplay;
   assert.equal(r.display.state.stellarUtcMs,UTC+at,'Each available newer producer advances the real publication watermark under repeated delay');
   same(shown.raster.stellarLinear,p.frame.raster.stellarLinear,'Newest actual stellar light survives each older worker reply');
   same(shown.raster.diffusePhysicalLinear,p.frame.raster.diffusePhysicalLinear,'Latest eligible diffuse cannot revert to the frozen gas target producer');
   if(m)assert.equal(m.diffuseUtcMs,UTC+at);
   trace.push({at,gasOriginUtcMs:r.display.state.gasOriginUtcMs,gasTargetUtcMs:r.display.state.gasTargetUtcMs,
    stellarUtcMs:r.display.state.stellarUtcMs,workerUtcMs:last?.stellarUtcMs??null,weight:m?.weight??1,gasHash:hash(shown.raster.skyBackgroundLinear),transition:r.display.state.transition});
  }
  assert(trace.some(row=>row.transition?.startedAt!==null&&row.transition?.startedAt!==undefined),'A complete current gas target starts the actual displayed ease');
  const partial=trace.filter(row=>row.weight>0&&row.weight<1);
  assert(partial.length>=2&&new Set(partial.map(row=>row.gasHash)).size>=2,'Complete current targets publish intermediate actual gas under repeated delays');
  assert(r.transportResults.some(result=>result.stellarUtcMs<UTC+11500),'Actual transport receives late worker light, including responses fenced before owner admission');
  assert.equal(r.display.state.transition,null,'Repeated 3500 ms display delays converge without suppressing fresh stars');
  assert.equal(r.display.state.gasOriginUtcMs,UTC+12000,'Ordinary fresh producer adoption resumes after convergence');
  return trace;
 }finally{await r.close();}
}
test('B-WAIT: old-job preparation publishes current real worker stars while keeping original gas and lease',{timeout:120000},()=>waitingCase());
test('B-DONOR: 3500 ms delayed RPC uses genuinely newer producer light and disclosed optics',{timeout:120000},async t=>t.diagnostic(JSON.stringify({boundedActualLightJoin:await donorCase()})));
test('B-CONVERGE: repeated 3500 ms replies split usable gas from stale stars and converge',{timeout:180000},async t=>t.diagnostic(JSON.stringify({trace:await delayedCase()})));

test('B-BOUNDS: pending targets expire at original gas age and stale worker responses cannot cross a scene reset',{timeout:120000},async()=>{
 const r=await rig({delay:3500});try{
  const p=await producer(1000,wet),shown=r.offer(p);r.commit(shown,p);
  const end=state(30000,wet),replacement=r.offer(p,30000,end);
  assert.equal(replacement,p.frame,'Original held gas expires rather than pinning a pending goal indefinitely');
  r.commit(replacement,p,30000,end);assert.equal(r.display.state.gasOriginUtcMs,UTC+1000,'Expiry adopts only the actual target gas UTC');
  assert.equal(r.display.state.transition,null);
  assert.equal(r.offer(p,31001,state(31001,wet)),null,'An expired target itself cannot be relabelled as fresh');
 }finally{await r.close();}
 const reset=await rig({delay:3500});try{
  const p=await producer(1000,wet),shown=reset.offer(p);reset.commit(shown,p);
  const before=reset.display.state.epoch;
  assert.equal(reset.offer(p,1500,state(1500,wet,{generation:1,sceneIdentity:'OD2C-replacement'})),null);
  assert(reset.display.state.epoch>before);assert.equal(reset.display.latestProducer,null);assert.equal(reset.display.lightJoin.state.cached,false);
  reset.setClock(4500);await reset.release();assert.equal(reset.display.ready,null,'A real late worker result cannot resurrect an invalidated revision');
  assert.equal(reset.display.state.owner,null);
 }finally{await reset.close();}
});

test('B-RESUME: the actual restoring bright preview keeps its real quality and optics',{timeout:120000},async()=>{
 const r=await rig({delay:3500});try{
  const p=await producer(1000,wet);r.commit(r.offer(p),p);
  r.display.pause(state(1200,wet,{paused:true}),1200);r.display.resume(state(1600,wet),1600);
  const shown=r.offer(p,1600,state(1600,wet)),{nativeJob,encodeNativeFrame}=await load();
  const [{NativeStarPreview,joinNativeStarPreview,nativeStarPreviewSample},{physicalSkyState}]=await Promise.all([
   moduleAt('native-star-preview.mjs'),import(pathToFileURL(path.join(root,'real-sky/core/src/sky-state.mjs')).href)]);
  const job=nativeJob(state(1600,wet),true),atmosphere=shown.visualAtmosphere??shown.raster.atmosphere??job.options.atmosphere;
  const opticalJob={...job,options:{...job.options,atmosphere}},renderer=new NativeStarPreview(pack);
  const stars=renderer.render(opticalJob,physicalSkyState(job.observer));
  const gas=shown.atmosphereRGBA??encodeNativeFrame(shown.raster.skyBackgroundLinear,shown.raster.effectiveExposure);
  const joined=joinNativeStarPreview({...p.frame,raster:{...p.frame.raster,diffusePhysicalLinear:null,effectiveExposure:shown.raster.effectiveExposure}},gas,stars);
  const projected=r.display.reproject(shown,joined,job,state(1600,wet),1600,nativeStarPreviewSample(joined));assert(projected);
  assert.equal(projected.nativeDisplay.stellarQuality,stars.diagnostics.quality,'Restoring preview cannot inherit a previous full-catalogue quality label');
  assert.equal(projected.nativeDisplay.stellarUtcMs,stars.diagnostics.utcMs);assert.equal(projected.nativeDisplay.stellarAtmosphere,nativeStarPreviewSample(joined).atmosphere);
  same(projected.raster.stellarLinear,stars.linear,'The quality/UTC disclosure names the actual bright-preview light');
  assert.equal(projected.nativeDisplay.diffuseUtcMs,null,'A restoring preview omitting diffuse reports that omission');
  assert(r.display.commit('preview',projected,job,null,state(1600,wet),1600));
 }finally{await r.close();}
});

test('B-JOIN: current-only physical diffuse and ordinary gain-one byte order survive bounded cached recomposition',{timeout:120000},async t=>{
 const {NativeDisplayLightJoin}=await moduleAt('native-display-light.mjs'),{encodeNativeFrame}=await load(),a=await producer(0),b=await producer(2000,wet),r=b.frame.raster;
 const join=new NativeDisplayLightJoin(),before=hash(r.diffusePhysicalLinear),input={width:r.width,height:r.height,
  gasLinear:a.frame.raster.skyBackgroundLinear,effectiveExposure:a.frame.raster.effectiveExposure,
  stellarLinear:r.stellarLinear,stellarUtcMs:b.job.observer.utcMs,stellarQuality:'registered-catalogue-direct-stars',sources:b.frame.sources,
  physicalState:r.physicalState,atmosphere:r.atmosphere,drawn:r.drawn,diffusePhysicalLinear:r.diffusePhysicalLinear,diffuseUtcMs:b.job.observer.utcMs};
 const one=join.join(input),expected=new Float64Array(r.linear.length);
 for(let i=0;i<expected.length;i++)expected[i]=input.gasLinear[i]+r.stellarLinear[i]+r.diffusePhysicalLinear[i];
 same(one.raster.encodedRGBA,encodeNativeFrame(expected,input.effectiveExposure),'Gain one matches the exact existing display recomposition operator and summation order');
 assert.equal(join.join(input),one,'The same immutable tuple reuses one flat result');assert.equal(join.state.joins,1);assert.equal(join.state.hits,1);
 const half=join.join({...input,diffusePresentationGain:.5});
 for(let i=0;i<expected.length;i++)expected[i]=input.gasLinear[i]+r.stellarLinear[i]+.5*r.diffusePhysicalLinear[i];
 same(half.raster.encodedRGBA,encodeNativeFrame(expected,input.effectiveExposure),'A separate gain affects actual encoded light');
 assert.equal(half.raster.diffusePhysicalLinear,r.diffusePhysicalLinear);assert.equal(half.diffuseUtcMs,b.job.observer.utcMs);
 assert.equal(hash(r.diffusePhysicalLinear),before,'The raw physical diffuse field is never scaled in place');
 t.diagnostic(JSON.stringify({actualChannels:expected.length,join:join.state}));join.clear();assert.equal(join.state.cached,false);
});

async function mutantOwner(from,to){
 const file=path.join(root,'real-sky/native-displayed-state.mjs'),source=fs.readFileSync(file,'utf8');
 assert.equal(source.split(from).length-1,1,'The bounded mutant changes exactly one identified defect site');
 const executable=source.replace(from,to).replace(/from\s*(['"])(\.[^'"]+)\1/g,(_,quote,relative)=>'from '+quote+pathToFileURL(path.resolve(path.dirname(file),relative)).href+quote);
 return (await import('data:text/javascript;base64,'+Buffer.from(executable).toString('base64'))).NativeDisplayedSky;
}
const mutations=[
 {name:'waiting request removed',from:'this.requestWaiting(lane,state,now);',to:'/* mutant: retained old stellar field */',run:waitingCase,why:/old-job waiting offer requests/},
 {name:'old plane retagged with new producer UTC',from:"kind:r.starPreview?'unbound-bright-preview':'atmospheric-producer',linear:r.stellarLinear",to:"kind:r.starPreview?'unbound-bright-preview':'atmospheric-producer',linear:this.record?.stellar.linear??r.stellarLinear",run:donorCase,why:/actual newer producer stellar plane/},
 {name:'held gas re-dated to newer stellar sample',from:'originUtcMs:sample.originUtcMs,gasTargetUtcMs:sample.targetUtcMs',to:'originUtcMs:stellar.utcMs,gasTargetUtcMs:sample.targetUtcMs',run:donorCase,why:/Actual final publication accepts this prepared field/},
 // D no longer requires stale-worker gas to advance. Replace that obsolete
 // starvation mutation with a current defect: ignoring available actual stars.
 {name:'available newer producer stars ignored',from:'if(this.stellarCurrent(donor,state)&&',to:'if(false&&this.stellarCurrent(donor,state)&&',run:donorCase,why:/actual newer producer stellar plane/},
 {name:'withheld worker prevents available actual gas progress',from:'active.committed?.weight??0:nativeSkyEase(elapsed/active.duration);',to:'active.committed?.weight??0:0;',run:delayedCase,why:/Complete current targets publish intermediate actual gas/},
 {name:'frozen gas target revives its old diffuse',from:"const diffuse=metadata.waitingForAtmosphere?null:p?p.diffusePhysicalLinear:gasIntent?.kind==='hold'?null:r.diffusePhysicalLinear??null;",to:'const diffuse=metadata.waitingForAtmosphere?null:this.target?.frame.raster.diffusePhysicalLinear??null;',run:donorCase,why:/newest admitted producer supplies current diffuse/}
];
for(const mutation of mutations)test('B-DEFECT: '+mutation.name+' is detected',{timeout:180000},async()=>{
 const Owner=await mutantOwner(mutation.from,mutation.to);await assert.rejects(()=>mutation.run(Owner),mutation.why);
});

// Keep functions available to the private mutation runner without weakening the
// ordinary command. Mutants load the same renderer/worker data and assertions.
module.exports={waitingCase,donorCase,delayedCase,load,producer,rig,hash};
