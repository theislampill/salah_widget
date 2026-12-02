'use strict';
// Node-only authored-host timings, not browser/FPS qualification.
// Usage: node tools/qa/bench_native_display_host.cjs [4..24 samples] [day|twilight|night]
// Worker computation uses the actual handler on a controlled queue and is
// drained only OUTSIDE measured host calls. No product scheduling branch is replaced.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),vm=require('node:vm');
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const {pathToFileURL}=require('node:url');
const {hostRig,flush,WIDTH,HEIGHT}=require('../../tests/r002f-display-fixture.cjs');
const root=path.resolve(__dirname,'../..'),samples=Number(process.argv[2]??12),selection=process.argv[3];
assert(Number.isSafeInteger(samples)&&samples>=4&&samples<=24,'samples must be 4..24');
const scenes={day:'2026-10-07T16:00:00Z',twilight:'2026-10-07T23:25:00Z',night:'2026-10-08T02:00:00Z'};
assert(!selection||selection in scenes,'Unknown scene');
const sourceFiles=['native-host.mjs','native-preview-host.mjs','native-displayed-state.mjs','native-display-client.mjs','native-display-worker.mjs','native-display-engine.mjs','native-composition.mjs','native-star-preview.mjs',
 'native-contract.mjs','native-cloud-transfer.mjs','native-encoding.mjs','native-preview.mjs','native-engine.mjs','native-lifecycle.mjs'];
const read=name=>fs.readFileSync(path.join(root,'real-sky',name),'utf8');
const digest=text=>crypto.createHash('sha256').update(text).digest('hex');
const sourceHashes=Object.fromEntries(sourceFiles.map(name=>[name,digest(read(name))]));
function authoredFiles(directory){
 const result=[];
 for(const item of fs.readdirSync(path.join(root,directory),{withFileTypes:true})){
  if(item.name.startsWith('.')||item.name==='node_modules')continue;
  const name=path.join(directory,item.name);
  if(item.isDirectory())result.push(...authoredFiles(name));else if(/\.(?:mjs|cjs|js|html|css)$/.test(item.name))result.push(name);
 }
 return result;
}
const authoredPaths=[...new Set(['real-sky','moon/src','src/native'].flatMap(authoredFiles).concat(['tests/r002f-display-fixture.cjs','tools/qa/bench_native_display_host.cjs']))].sort();
const authoredHashes=()=>Object.fromEntries(authoredPaths.map(name=>[name,digest(fs.readFileSync(path.join(root,name)))]));
const authoredSourceHashes=authoredHashes(),benchmarkToolHash=authoredSourceHashes['tools/qa/bench_native_display_host.cjs'];
const cloudFilename=path.join(root,'src/native/index.html'),cloudSource=fs.readFileSync(cloudFilename,'utf8'),cloudSourceHash=digest(cloudSource);
const cloudStart=cloudSource.indexOf('const CLOUD_EASE_MS='),cloudEnd=cloudSource.indexOf('\nfunction withdrawCloudState(',cloudStart);
assert(cloudStart>=0&&cloudEnd>cloudStart,'Bounded authored native scalar owner');
function cloudOwnerRegion(start,end){
 const a=cloudSource.indexOf(start),b=cloudSource.indexOf(end,a+start.length);
 assert(a>=0&&b>a&&cloudSource.indexOf(start,a+start.length)<0,'Unique authored identity owner: '+start);
 return cloudSource.slice(a,b);
}
const cloudIdentitySource=[
 cloudOwnerRegion('function skySceneIdentity(', '\nlet _skySceneKey='),
 cloudOwnerRegion('function cloudAuthorityMode(){', '\nfunction cloudAuthorityMatches(')
].join('\n');
const cloudMotionSource=cloudOwnerRegion('const _CLOUD_NOISE_PERIOD=', '\n// puff template');
function nativeCloudOwner(clock){
 const state={covLow:120/255,covMid:120/255,covHigh:0,tLow:[230,230,230],tMid:[230,230,230],tHi:[230,230,230],wx:.5,wspd:.3};
 // Bind scene/time inputs, then execute the actual sky, mode, motion and
 // presentation identity functions inside every measured admission/ack call.
 const body='const ADVANCING=false,isMotionReduced=()=>false,FOLLOW_WALL_CLOCK=true,SIM={wx:null},_clockPreview=false,_runtimeGeneration=0,lat=28.5383,lon=-81.3792,_cacheTz="UTC",q=new URLSearchParams("seed=1"),_simBase=0,_simTz="UTC",_rafT0=0,TIMESCALE=1,clamp=v=>Math.max(0,Math.min(1,v));let _cloudDirty=true,_cloudFieldSeed=0;\n'+cloudIdentitySource+'\n'+cloudSource.slice(cloudStart,cloudEnd)+'\n'+cloudMotionSource+
  '\nadvanceCloudMotion(simNow()/1000);retargetCloudPresentation(cloudScalars(),"benchmark-cloud");commitCloudPresentation(sampleCloudPresentation());return {cloudVisual,cloudVisualCurrent,publishCloudVisual,values:cloudScalars,retarget:retargetCloudPresentation,motion:()=>({phase:_cloudMotion.phase.slice(),at:_cloudMotion.lastRt,wind:cloudMotionVelocity()}),paint(){advanceCloudMotion(simNow()/1000);commitCloudPresentation(sampleCloudPresentation());}};';
 return Function('cloudState','_RAFNOW','simNow',body)(state,()=>clock.now,()=>clock.utcMs+clock.now);
}
const stats=values=>{const v=[...values].sort((a,b)=>a-b),p=q=>v.length?v[Math.min(v.length-1,Math.ceil(q*v.length)-1)]:null;return {count:v.length,medianMs:p(.5),p95Ms:p(.95),maxMs:v.at(-1)??null};};
function arrayBytes(value){
 const seen=new Set(),buffers=new Set();let bytes=0;
 function visit(v){if(!v||typeof v!=='object'||seen.has(v))return;seen.add(v);if(ArrayBuffer.isView(v)){if(!buffers.has(v.buffer)){buffers.add(v.buffer);bytes+=v.buffer.byteLength;}return;}for(const x of Object.values(v))visit(x);}
 visit(value);return bytes;
}
function instrument(source,lane,names){
 const anchor=lane==='refined'?'window.SalahRealSky=instance={':'window.SalahSkyPreview=preview={';
 assert(source.includes(anchor),'Authored registration anchor '+lane);
 return source.replace(anchor,names.map(name=>`${name}=__bench.wrap('${lane}.${name}',${name});`).join('\n ')+`\n ${anchor}`);
}
class Bench{
 constructor(scene){this.scene=scene;this.phase='startup';this.rows=[];this.stack=[];this.mainDepth=0;this.allocated=0;this.copied=0;this.writes=[];}
 wrap(name,fn,extra=()=>({})){
  const bench=this;
  return function(...args){
   const at=performance.now(),phase=bench.phase,allocated=bench.allocated,copied=bench.copied,writes=bench.writes.length;
   const main=/^(refined|preview|coordinator)\./.test(name),span={children:0};bench.stack.push(span);if(main)bench.mainDepth++;
   let result,error;
   try{result=fn.apply(this,args);return result;}catch(e){error=String(e.message??e);throw e;}
   finally{const ms=performance.now()-at;bench.stack.pop();if(bench.stack.length)bench.stack.at(-1).children+=ms;if(main)bench.mainDepth--;bench.rows.push({phase,name,ms,exclusiveMs:ms-span.children,writes:bench.writes.length-writes,inlineAllocatedBytes:bench.allocated-allocated,inlineCopiedBytes:bench.copied-copied,error,...(error?{}:extra(result,args))});}
  };
 }
 operations(phase){
  const rows=this.rows.filter(r=>r.phase===phase),names=[...new Set(rows.map(r=>r.name))];
  return Object.fromEntries(names.map(name=>{const v=rows.filter(r=>r.name===name),warm=v.slice(3);return [name,{...stats(warm.map(r=>r.ms)),exclusive:stats(warm.map(r=>r.exclusiveMs)),withCanvasWrites:stats(v.filter(r=>r.writes>0).slice(3).map(r=>r.ms)),coldFirstMs:v[0].ms,allCalls:v.length,errors:v.filter(r=>r.error).map(r=>r.error),
   maxInlineAllocatedBytes:Math.max(...v.map(r=>r.inlineAllocatedBytes)),maxInlineCopiedBytes:Math.max(...v.map(r=>r.inlineCopiedBytes)),maxResultBytes:Math.max(0,...v.map(r=>r.resultBytes??0))}];}));
 }
}

(async()=>{
 const load=name=>import(pathToFileURL(path.join(root,'real-sky',name)).href);
 const [H,P,N,C,K,E,D,W,S]=await Promise.all(['native-host.mjs','native-star-preview.mjs','native-preview.mjs','native-contract.mjs','native-composition.mjs','native-engine.mjs','native-display-client.mjs','native-display-worker.mjs','native-displayed-state.mjs'].map(load));
 const readAsset=name=>fs.readFileSync(path.join(root,'vendor/real-sky',name),'utf8');
 const pack={catalogueText:readAsset('data/bright-stars.json'),manifestText:readAsset('data/registered-starlight/runtime-manifest.json'),assetTexts:{128:readAsset('data/registered-starlight/V-nside128.json')}};
 const catalogue=new P.NativeStarPreview(pack),fullRecords=JSON.parse(pack.catalogueText).stars.length,results=[];
 for(const [scene,utc] of Object.entries(scenes)){
  if(selection&&selection!==scene)continue;
  const bench=new Bench(scene),workers=[],packets=[],receives=[],preparations=[];
  const engine=new E.NativeSkyEngine(pack);let tick=0,rig,cloudClock,cloudOwner;
  class ControlledWorker{
   constructor(){
    this.messages=[];this.replies=[];this.closed=false;this.id=workers.length;workers.push(this);
    this.scope={addEventListener(){},postMessage:(message,transfer=[])=>{this.replies.push(structuredClone(message,{transfer}));}};
    W.installNativeDisplayWorker(this.scope);
   }
   postMessage(message){
    const at=performance.now(),copy=structuredClone(message);
    packets.push({phase:bench.phase,kind:message.kind,worker:this.id,epoch:message.request?.epoch,revision:message.request?.revision,endpointPacket:!!message.endpoints,arrayBytes:arrayBytes(message.endpoints),ms:performance.now()-at});
    this.messages.push(copy);
   }
   prepare(message){
    assert.equal(bench.mainDepth,0,'Worker computation entered a timed presentation call');
    const at=performance.now();this.scope.onmessage({data:message});
    preparations.push({phase:bench.phase,kind:message.kind,ms:performance.now()-at});
   }
   deliver(message){
    const at=performance.now();this.onmessage?.({data:message});
    receives.push({phase:bench.phase,kind:message.kind,ms:performance.now()-at,sampled:message.result?.timings.sampled,workerSampleMs:message.result?.timings.sampleMs});
   }
   terminate(){this.closed=true;this.messages.length=0;this.replies.length=0;}
  }
  async function drain({prepare=true}={}){
   for(let count=0;count<200;count++){
    let work=false;
    for(const worker of workers){
     if(worker.closed)continue;
     const at=worker.messages.findIndex(m=>prepare||m.kind==='boot');
     if(at>=0){worker.prepare(worker.messages.splice(at,1)[0]);work=true;}
     if(worker.replies.length){worker.deliver(worker.replies.shift());work=true;}
    }
    await flush();if(!work)return;
   }
   throw Error('Controlled worker queue did not settle');
  }
  class Bytes extends Uint8ClampedArray{
   constructor(...args){super(...args);if(!(args[0] instanceof ArrayBuffer)){bench.allocated+=this.byteLength;if(ArrayBuffer.isView(args[0]))bench.copied+=this.byteLength;}}
   set(source,offset){bench.copied+=source.byteLength??source.length;return super.set(source,offset);}
  }
  class Foreground{
   bottom(){return 183;}
   capture(rows){
    return bench.wrap('boundary.foregroundCapture',()=>{
     const cloudRGBA=new Uint8ClampedArray(WIDTH*rows*4),moonRGBA=new Uint8ClampedArray(WIDTH*rows*4);
     for(let p=0;p<WIDTH*Math.min(rows,180);p++){cloudRGBA[4*p]=cloudRGBA[4*p+1]=cloudRGBA[4*p+2]=230;cloudRGBA[4*p+3]=120;}
     const at=4*(182*WIDTH+200);moonRGBA[at]=20+tick%200;moonRGBA[at+3]=255;
     return {cloudRGBA,moonRGBA,cloudVisual:cloudOwner.cloudVisual(),cloudAuthority:{revision:1},native:{capturedAt:rig?.now??0,maxCloudAlpha:120/255,meanCloudAlpha:120*WIDTH*Math.min(rows,180)/(255*WIDTH*HEIGHT)}};
    })();
   }
   prepareSolarMask(){return 'url("data:image/png;base64,a120")';}
  }
  const bindings={__bench:bench,__benchPack:pack,Uint8ClampedArray:Bytes,NativeForegroundCapture:Foreground,
   getNativeDisplayedSky(window){window.SalahCreateDisplayClient=value=>{
    const client=new D.NativeDisplayClient(value??pack,{workerFactory:()=>new ControlledWorker()}),request=client.request.bind(client);
    client.request=input=>{const pending=request(input);return {then(resolve,reject){return pending.then(bench.wrap('coordinator.preparedCallback',resolve),reject);}};};
    return client;
   };return S.getNativeDisplayedSky(window);},
   nativeCalendarRegion:bench.wrap('operator.calendarRegion',K.nativeCalendarRegion,v=>({resultBytes:v.byteLength})),
   nativeForeground:bench.wrap('operator.foregroundJoin',K.nativeForeground,v=>({resultBytes:v.linear.byteLength})),
   nativeDiscMask:bench.wrap('operator.discMask',C.nativeDiscMask,v=>({resultBytes:v.byteLength})),
   registerNativeStarPreview:bench.wrap('preview.hydration',P.registerNativeStarPreview),
   encodeNativeFrame:bench.wrap('preview.encodeFrame',(await load('native-encoding.mjs')).encodeNativeFrame,v=>({resultBytes:v.byteLength}))};
  const refined=instrument(read('native-host.mjs'),'refined',['compose','buildComposition','publishComposition','encodeNativeDisplayInto'])
   .replace('export function startNativeSky(pack,workerSource,physical){','export function startNativeSky(pack,workerSource,physical){pack=__benchPack;');
  const preview=instrument(read('native-preview-host.mjs'),'preview',['update','displayView','preparePublication','publishPreview']);
  const numerics={utc:Date.parse(utc),lat:28.5383,lon:-81.3792,height:0,engine,
   catalogue:{render:bench.wrap('preview.brightCatalogue',(...args)=>catalogue.render(...args))},
   preview:bench.wrap('preview.numericalProducer',N.renderNativeBackgroundPreview),
   nativeAtmosphereFields:bench.wrap('producer.acceptAtmosphereFields',N.nativeAtmosphereFields),nativeSkyPresentation:N.nativeSkyPresentation};
  async function create(lanes){
   cloudClock={now:0,utcMs:Date.parse(utc)};cloudOwner=nativeCloudOwner(cloudClock);
   // Node's contextified globals add proxy lookup cost to every Math/Number
   // access inside a hot authored loop. Compile those SAME source bodies in
   // this realm with lexical fixture bindings; only the fixture executor changes.
   const execute=vm.runInContext;
   vm.runInContext=(script,context)=>Function(...Object.keys(context),script)(...Object.values(context));
   try{rig=await hostRig({root,lanes,source:{preview,refined},bindings,numerics,weather:{vis:20000,temp:24},workerMs:0,decodeMs:0});}
   finally{vm.runInContext=execute;}
   Object.assign(rig.window.SalahNativeSkyHost,{cloudVisual:cloudOwner.cloudVisual,
    cloudVisualCurrent:bench.wrap('nativeCloud.finalAdmission',cloudOwner.cloudVisualCurrent),
    publishCloudVisual:bench.wrap('nativeCloud.publicationAck',cloudOwner.publishCloudVisual)});
   const query=rig.sandbox.document.querySelector;
   rig.sandbox.document.querySelector=selector=>selector==='.moon-mask-disc'?{classList:{contains:()=>true},getAttribute:()=>20,getScreenCTM:()=>({a:1,b:0,c:0,d:1,e:220+tick*.1,f:70})}:query(selector);
   for(const canvas of rig.canvases){
    if(!['real-sky-canvas','real-sky-preview'].includes(canvas.className))continue;
    const context=canvas.getContext('2d'),put=context.putImageData;
    context.putImageData=bench.wrap('boundary.canvasWrite',function(image,...args){bench.writes.push({phase:bench.phase,bytes:image.data.byteLength,height:image.height});return put.call(this,image,...args);});
   }
   return rig;
  }
  async function step(ms=100,prepare=true){tick++;cloudClock.now=rig.now+ms;cloudOwner.paint();await rig.step(ms);await drain({prepare});}
  try{
   bench.phase='cold-refined';await create(['refined']);await step();await step();
   assert(rig.visible('refined'),'Refined baseline must be visible');
   bench.phase='steady';for(let i=0;i<samples+3;i++)await step();
   bench.phase='transition';rig.state.weather={vis:5000,temp:20};rig.window.SalahRealSky.request(true);
   for(let i=0;i<samples+3;i++)await step();
   assert(bench.rows.some(r=>r.phase==='transition'&&r.name==='refined.publishComposition'),'A transition must actually publish');
   const builds=bench.rows.filter(r=>r.phase==='transition'&&r.name==='refined.buildComposition').length,composes=bench.rows.filter(r=>r.phase==='transition'&&r.name==='refined.compose').length;
   assert(builds<=composes,'A synchronous decoded-mask completion must not rebuild a transition composition twice');
   const transition=rig.window.SalahSkyDisplay.state;assert(transition.worker?.completed>0,'Actual display preparations must reach the host');
   await rig.dispose();
   bench.phase='handover-setup';await create(['preview','refined']);await step();await step();
   rig.state.weather={vis:5000,temp:20};rig.state.workerMs=Infinity;rig.window.SalahRealSky.request(true);
   bench.phase='handover-cold';await step(5100,false);await step(100,false);
   assert(rig.visible('preview'),'The hydration scenario must expose the preview');
   bench.phase='handover-warm';for(let i=0;i<samples+3;i++)await step(100,false);
   assert.equal(bench.rows.filter(r=>r.phase==='handover-warm'&&r.name==='preview.encodeFrame'&&r.resultBytes===WIDTH*HEIGHT*4).length,0,'Held immutable full raster must not be re-encoded each paint');
   // Keep the primary steady/gas comparison unchanged. Separately measure the
   // actual changed-wind acknowledgment, including a positive old-velocity
   // interval in the one authored integrator; no native puff raster is timed.
   bench.phase='native-motion-ack';
   const motionClock={now:0,utcMs:Date.parse(utc)},motionOwner=nativeCloudOwner(motionClock);
   motionOwner.publishCloudVisual(motionOwner.cloudVisual(),motionClock.now);
   const changingAck=bench.wrap('nativeCloud.velocityChangingAck',motionOwner.publishCloudVisual);
   let changedVelocityAcknowledgments=0;
   for(let i=0;i<samples+3;i++){
    const values=motionOwner.values();values[12]=i%2?-.7:.8;values[13]=i%2?.55:.25;
    motionOwner.retarget(values,'benchmark-wind-'+i);motionOwner.paint();
    motionOwner.publishCloudVisual(motionOwner.cloudVisual(),motionClock.now);
    motionClock.now+=250;motionOwner.paint();
    const before=motionOwner.motion(),sample=motionOwner.cloudVisual();
    assert.notEqual(before.wind,sample.values[12]*sample.values[13],'Measured sample must actually change displayed velocity');
    motionClock.now+=37;assert(changingAck(sample,motionClock.now));changedVelocityAcknowledgments++;
    const after=motionOwner.motion();assert.equal(after.at,motionClock.now,'Changed-wind acknowledgment closes the actual positive interval');
    for(let d=0;d<3;d++){
     const raw=before.phase[d]-before.wind*.037*(.024+d*.006),expected=((raw%1.25)+1.25)%1.25;
     assert(Math.abs(after.phase[d]-expected)<1e-10,'Measured acknowledgment integrates the old velocity before installing the new one');
    }
   }
   const nativeVelocityAck={...bench.operations('native-motion-ack')['nativeCloud.velocityChangingAck'],changedVelocityAcknowledgments,oldIntervalMs:37,
    boundary:'Actual native scalar admission/acknowledgment plus the same authored motion integrator; controlled scene/time and publication opportunity; native puff raster excluded.'};
   const endpoints=packets.filter(p=>p.endpointPacket),endpointKeys=endpoints.map(p=>[p.worker,p.epoch,p.revision].join('|'));
   assert.equal(new Set(endpointKeys).size,endpointKeys.length,'Endpoint arrays must be sent only once per worker epoch/revision');
   results.push({scene,utc,physicalSunAltitude:rig.inspect('preview').shownPreview.value.raster.physicalState.sun.altDeg,transitionBuilds:builds,transitionComposeCalls:composes,nativeVelocityAck,
    operations:Object.fromEntries(['cold-refined','steady','transition','handover-cold','handover-warm'].map(phase=>[phase,bench.operations(phase)])),
    transport:{preparePackets:packets.filter(p=>p.kind==='prepare').length,endpointPackets:endpoints,amortizedEndpointCloneMs:endpoints.reduce((n,p)=>n+p.ms,0)/Math.max(1,packets.filter(p=>p.kind==='prepare').length),
     requestOnly:stats(packets.filter(p=>p.kind==='prepare'&&!p.endpointPacket).map(p=>p.ms)),endpointClone:stats(packets.filter(p=>p.endpointPacket).map(p=>p.ms)),
     bootClone:stats(packets.filter(p=>p.kind==='boot').map(p=>p.ms)),responseHandler:stats(receives.filter(r=>r.kind==='result').map(r=>r.ms)),
     fullCatalogueSamplesOutsideHost:receives.filter(r=>r.sampled).length,workerPreparationsOutsideHost:stats(preparations.filter(r=>r.kind==='prepare').map(r=>r.ms))},
    canvasWrites:Object.fromEntries(['steady','transition','handover-cold','handover-warm'].map(phase=>{const v=bench.writes.filter(w=>w.phase===phase);return [phase,{count:v.length,fullFrames:v.filter(w=>w.height===HEIGHT).length,totalBytes:v.reduce((n,w)=>n+w.bytes,0)}];}))});
  }finally{await rig?.dispose();engine.dispose();for(const worker of workers)worker.terminate();}
 }
 const changed=sourceFiles.filter(name=>digest(read(name))!==sourceHashes[name]);
 if(digest(fs.readFileSync(cloudFilename,'utf8'))!==cloudSourceHash)changed.push('src/native/index.html');
 const authoredAfter=authoredHashes(),authoredChanged=authoredPaths.filter(name=>authoredAfter[name]!==authoredSourceHashes[name]);
 process.stdout.write(JSON.stringify({schema:'native-display-host-cost/1',node:process.version,cpu:os.cpus()[0]?.model,samplesPerPhase:samples,catalogueRecords:fullRecords,mainBrightCatalogueRecords:catalogue.catalogue.stars.length,
  scope:'Authored host source compiled in the Node realm with lexical imports/controlled DOM boundaries, avoiding contextified-VM global proxy lookup distortion. The actual authored native14-scalar admission/acknowledgment owner, presentation-identity helpers and motion integrator run with controlled scene/time inputs. Primary steady/gas phases retain constant cloud wind; a separate nativeVelocityAck section measures actual changed-wind acknowledgments closing a positive interval. Real pinned numerical producers and actual display worker handler. Worker computation is queued outside timed host spans; endpoint structured clone is measured separately and may dispatch from a worker-ready callback outside the first compose span. Inclusive nested operation timings must not be added together.',
  limits:['No browser rendering, GPU upload/readback, CSS-mask PNG encode/decode, device Moon composition, or browser FPS claim.','Foreground capture and canvas writes are controlled array operations; calendar mask and native composition arithmetic are actual product functions.','Transport measures actual Node structuredClone; browser worker process startup and scheduling are outside this controlled queue.','Cold means the first call/publication of that host path in this process, not an OS-cold process; warm statistics discard the first three calls of each phase/operation.'],
  sourceCopyLedger:{rgbPlaneBytes:WIDTH*HEIGHT*3*8,rgbaPlaneBytes:WIDTH*HEIGHT*4,
   refined:'Each actual composition allocates calendar and foreground RGB for leading rows, a leading/full RGBA output, and the current calendar mask. A prepared full-frame tail is copied from encodedRGBA, not re-encoded or numerically sampled. Foreground arrays are captured independently.',
   preview:'Borrowed raw full/gas raster conversion happens once per immutable raster. Prepared worker RGBA/gas planes are reused; hydration registers existing planes and sources. Metadata wrappers do not copy a numerical raster.',
   cloudPublication:'The actual native acknowledgment copies14 scalar values per publication. Producer scalar preparation stays outside measured host calls; the scalar owner never copies a cloud raster.',
   rpc:'One endpoint packet clones flat from/to arrays per epoch/revision. Other prepare packets contain small request metadata only. Actual full-catalogue astrometry/PSF/gas preparation runs outside all measured host spans.'},
  sourceHashes,nativeCloudSourceHash:cloudSourceHash,benchmarkToolHash,authoredSourceHashes,
  sourceChangedDuringRun:[...new Set([...changed,...authoredChanged])],results},null,2)+'\n');
 if(changed.length||authoredChanged.length)process.exitCode=2;
})().catch(error=>{console.error(error);process.exitCode=1;});
