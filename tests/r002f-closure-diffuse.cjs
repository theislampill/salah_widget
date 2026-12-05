'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const ROOT=path.resolve(__dirname,'..');
const mutations=Object.create(null);
const sourceAt=relative=>{
 const source=fs.readFileSync(path.join(ROOT,relative),'utf8'),mutation=mutations[process.env.R2F_DIFFUSE_MUTANT];
 if(!mutation||mutation.file!==relative)return source;
 assert.equal(source.split(mutation.from).length-1,1,'one exact source mutation site');return source.replace(mutation.from,mutation.to);
};
const moduleAt=async relative=>{
 const file=path.join(ROOT,relative),mutation=mutations[process.env.R2F_DIFFUSE_MUTANT];
 if(!mutation||mutation.file!==relative)return import(pathToFileURL(file).href);
 const source=fs.readFileSync(file,'utf8');assert.equal(source.split(mutation.from).length-1,1,'one exact source mutation site');
 const changed=source.replace(mutation.from,mutation.to).replace(/from\s*(['"])(\.[^'"]+)\1/g,(_,quote,p)=>'from '+quote+pathToFileURL(path.resolve(path.dirname(file),p)).href+quote);
 return import('data:text/javascript;base64,'+Buffer.from(changed).toString('base64'));
};
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const byteEqual=(a,b)=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).equals(Buffer.from(b.buffer,b.byteOffset,b.byteLength));
const sameBytes=(a,b,why)=>assert.equal(byteEqual(a,b),true,why);
const UTC=Date.parse('2026-09-07T20:30:00Z'),N=325*530*3;
function bootstrap(){
 const text=fs.readFileSync(path.join(ROOT,'vendor/real-sky/data/bright-stars.json'),'utf8'),catalogue=JSON.parse(text);
 const fields=['hygId','hip','raDeg','decDeg','epochJyear','vmag','bv','pmRaCosDecMasYr','pmDecMasYr','distancePc','radialVelocityKmS','spectralType','sed'];
 const selected=catalogue.stars.filter(s=>s.emission?.enabled!==false&&s.vmag<=4.5);
 const bootstrapText=JSON.stringify({schema:'salah-real-sky/bootstrap/1',parentSha256:hash(text),totalRecords:catalogue.stars.length,maximumMagnitude:4.5,fields,rows:selected.map(s=>fields.map(k=>s[k]??null))});
 return {bootstrapText,bootstrapPin:{sha256:hash(bootstrapText),bytes:Buffer.byteLength(bootstrapText),parentSha256:hash(text),records:selected.length}};
}
// Explicit provenance of the existing synthetic component fixture; this is
// never a claim of a bright-catalogue computation or native rendered evidence.
function controlledPreview(frame,job){
 const r=frame.raster,quality='controlled component stellar fixture',sample=Object.freeze({identity:job.native.identity,utcMs:job.observer.utcMs,
  quality,linear:r.stellarLinear,sources:frame.sources??null,physicalState:r.physicalState??null,atmosphere:r.atmosphere??null,drawn:r.drawn??null});
 r.starPreview={utcMs:sample.utcMs,quality};return sample;
}
const input={utcMs:UTC,lat:24.47,lon:39.61,heightM:0,generation:0,sceneIdentity:'round8-diffuse',weather:{vis:20000,temp:24,src:'current'},units:'c',lp:0,reducedMotion:false,timeScale:1,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0}};

test('R002F returned diffuse: zero presentation gain excludes current diffuse from actual prepared light without rewriting its physical source',async()=>{
 const [{NativeDisplayEngine},{nativeJob}]=await Promise.all([moduleAt('real-sky/native-display-engine.mjs'),moduleAt('real-sky/native-contract.mjs')]);
 const engine=new NativeDisplayEngine(bootstrap());
 const raw=new Float64Array(N).fill(.003),before=hash(raw);
 try{
  engine.setEndpoints({epoch:1,revision:1,from:{utcMs:UTC-100,exposure:12,gasLinear:new Float64Array(N).fill(.001)},to:{utcMs:UTC,exposure:12,gasLinear:new Float64Array(N).fill(.004),diffuseLinear:raw}});
  const result=engine.prepare({epoch:1,revision:1,job:nativeJob(input,true),weight:1,diffusePresentationGain:0});
  const r=result.raster;
  assert.equal(r.linear[0],r.skyBackgroundLinear[0]+r.stellarLinear[0],
   'current diffuse with zero displayed contribution must not pop into the actual prepared light');
  assert.equal(hash(raw),before,'source physical diffuse remains immutable');
  assert.equal(hash(r.diffusePhysicalLinear),before,'physical source plane is retained separately');
  assert.equal(result.diffuseUtcMs,UTC,'physical source retains its actual producing UTC');
 }finally{engine.dispose();}
});

test('R002F returned diffuse: calendar cutout uses the same fractional presented contribution as the full sky',async()=>{
 const {nativeCalendarRegion}=await moduleAt('real-sky/native-composition.mjs');
 const raster={width:2,height:1,effectiveExposure:12,skyBackgroundLinear:Float64Array.of(.01,.02,.03,.04,.05,.06),stellarLinear:Float64Array.of(.004,.004,.004,.004,.004,.004),diffusePhysicalLinear:Float64Array.of(.008,.008,.008,.008,.008,.008),diffusePresentationGain:.25};
 const actual=nativeCalendarRegion(raster,Float64Array.of(1,0));
 assert.equal(actual[0],.01+.004+.25*.008,'calendar operator must not restore full physical diffuse over the faded presentation');
 assert.equal(actual[3],.04,'opaque Moon cutout excludes all direct and diffuse starlight');
 assert.equal(raster.diffusePhysicalLinear[0],.008,'cutout does not scale the source plane in place');
});

test('R002F returned diffuse: an actually committed restoring omission starts same-weather diffuse arrival at zero',async()=>{
 const [{NativeDisplayedSky},{nativeJob},{nativeCalendarRegion}]=await Promise.all([moduleAt('real-sky/native-displayed-state.mjs'),moduleAt('real-sky/native-contract.mjs'),moduleAt('real-sky/native-composition.mjs')]);
 const client={setEndpoints(){},request(){return new Promise(()=>{});},invalidate(){},dispose(){}};
 const display=new NativeDisplayedSky({SalahCreateDisplayClient:()=>client});
 const state=at=>({...input,utcMs:UTC+at});
 const frame=(job,diffuse)=>({job,utcMs:job.observer.utcMs,raster:{width:1,height:1,effectiveExposure:12,skyBackgroundLinear:Float64Array.of(.001,.001,.001),backgroundLinear:Float64Array.of(.001+diffuse,.001+diffuse,.001+diffuse),stellarLinear:Float64Array.of(.02,.02,.02),linear:Float64Array.of(.021+diffuse,.021+diffuse,.021+diffuse),...(diffuse?{diffusePhysicalLinear:Float64Array.of(diffuse,diffuse,diffuse)}:{})}});
 try{
  const firstState=state(0),firstJob=nativeJob(firstState,true),first=frame(firstJob,.003);
  assert(display.commit('refined',display.offer('refined',first,firstJob,firstState,0),firstJob,null,firstState,0));
  display.pause(state(100),100);display.resume(state(1000),1000);
  const returning=state(1000),previewJob=nativeJob(returning,true),preview=frame(previewJob,0);
  const sample=controlledPreview(preview,previewJob),selected=display.offer('preview',preview,previewJob,returning,1000,{stellarSample:sample});
  const restored=display.reproject(selected,preview,previewJob,returning,1000,sample);
  assert(restored,'actual restoring reproject accepts the current plane');
  assert(display.commit('preview',restored,previewJob,null,returning,1000));
  assert.equal(display.record.frame.raster.diffusePhysicalLinear,undefined,'the restoring omission was actually committed');
  const later=state(1100),nextJob=nativeJob(later,true),next=frame(nextJob,.003);
  const shown=display.offer('refined',next,nextJob,later,1100);
  assert(shown,'same-weather current refined producer remains publishable');
  const light=nativeCalendarRegion(shown.raster);
  assert.equal(light[0],shown.raster.skyBackgroundLinear[0]+shown.raster.stellarLinear[0],
   'first current diffuse arrival after the committed restoring omission must not jump to full contribution');
 }finally{display.dispose();}
});

async function restoration({omitCommit=false,cold=false}={}){
 const [{NativeDisplayedSky},{nativeJob},{encodeNativeFrame}]=await Promise.all([moduleAt('real-sky/native-displayed-state.mjs'),moduleAt('real-sky/native-contract.mjs'),moduleAt('real-sky/native-encoding.mjs')]);
 const pending=[];let pairCurrent=true,endpoints;
 const client={setEndpoints(value){endpoints=value;},request(request){return new Promise(resolve=>pending.push({request,endpoints,resolve}));},invalidate(){},dispose(){}};
 const display=new NativeDisplayedSky({SalahCreateDisplayClient:()=>client,SalahNativeSkyHost:{cloudsCurrent:()=>pairCurrent}});
 const state=(at,extra={})=>({...input,utcMs:UTC+at,...extra});
 const producer=(at,diffuse=.003,extra={})=>{
  const s=state(at,extra),job=nativeJob(s,true),raw=diffuse?new Float64Array(3).fill(diffuse):null;
  const raster={width:1,height:1,effectiveExposure:12,skyBackgroundLinear:new Float64Array(3).fill(.001),
   backgroundLinear:new Float64Array(3).fill(.001+diffuse),stellarLinear:new Float64Array(3).fill(.02),
   linear:new Float64Array(3).fill(.001+.02+diffuse),diffusePhysicalLinear:raw};
  raster.encodedRGBA=encodeNativeFrame(raster.linear,12);
  return {state:s,job,frame:{job,utcMs:job.observer.utcMs,raster,sources:[],catalogue:{fixture:'controlled light planes'}}};
 };
 const offer=(p,at=p.state.utcMs-UTC)=>display.offer('refined',p.frame,p.job,p.state,at);
 const commit=(shown,p,at=p.state.utcMs-UTC,pair=null)=>display.commit('refined',shown,p.job,pair,p.state,at);
 const first=producer(0,cold?0:.003),shown=offer(first);assert(commit(shown,first));
 if(!cold){
  display.pause(state(100),100);display.resume(state(1000),1000);
  const p=producer(1000,0),sample=controlledPreview(p.frame,p.job),selected=display.offer('preview',p.frame,p.job,p.state,1000,{stellarSample:sample}),restored=display.reproject(selected,p.frame,p.job,p.state,1000,sample);
  assert(restored,'the real restoring route accepts its current omitted plane');
  if(!omitCommit)assert(display.commit('preview',restored,p.job,null,p.state,1000));
 }
 return {display,pending,state,producer,offer,commit,setPairCurrent(value){pairCurrent=value;},close(){display.dispose();}};
}
function gainOf(frame){return frame.raster.diffusePresentationGain??1;}
function actualLight(frame,physical,gain,message){
 const r=frame.raster;assert.equal(r.linear[0],r.skyBackgroundLinear[0]+r.stellarLinear[0]+physical*gain,message);
 assert.equal(r.diffusePhysicalLinear[0],physical,'raw physical diffuse stays separately inspectable');
}

test('R002F returned diffuse: cold startup and an offered but uncommitted restoring omission keep ordinary full light',async()=>{
 for(const options of [{cold:true},{omitCommit:true}]){
  const r=await restoration(options);try{
   const p=r.producer(1100),shown=r.offer(p);assert(shown);assert.equal(gainOf(shown),1,'only an actually displayed restoration omission arms arrival');
   actualLight(shown,.003,1,'uncommitted omission/cold startup must not silently alter ordinary light');
  }finally{r.close();}
 }
});

test('R002F returned diffuse: rejected publication latches actual encoded contribution until a successful commit',async()=>{
 const {nativeClearSolarMask}=await moduleAt('real-sky/native-composition.mjs'),r=await restoration();try{
  const a=r.producer(1100),zero=r.offer(a);assert.equal(gainOf(zero),0);assert(r.commit(zero,a));
  const b=r.producer(1200),pending=r.offer(b,1200),weight=gainOf(pending);assert(weight>0&&weight<1);
  const before=hash(r.display.record.frame.raster.encodedRGBA);
  const pair={resource:nativeClearSolarMask,cloudRGBA:new Uint8ClampedArray(0)};
  r.setPairCurrent(false);
  assert.equal(r.commit(pending,b,1200,pair),false,'the real final pair guard refuses publication');
  r.setPairCurrent(true);
  const late=r.offer(b,7200);assert.equal(gainOf(late),weight,'a failed publication cannot consume the remaining arrival invisibly');
  assert.equal(hash(r.display.record.frame.raster.encodedRGBA),before,'the committed field is unchanged while publication is withheld');
  assert.equal(hash(late.raster.encodedRGBA),hash(pending.raster.encodedRGBA),'the latched pending contribution retains the actual encoded bytes');
  assert(r.display.pairAdmissible(pair,b.state,7200),'the same valid clear resource is admitted after the intended guard reopens');
  assert(r.commit(late,b,7200,pair));
  const next=r.offer(b,7300);assert(gainOf(next)>weight&&gainOf(next)<.1,'publication resumes from acknowledged progress, excluding the withheld delay');
  assert(r.commit(next,b,7300));
  assert.equal(r.commit(late,b,7300),false,'a prior fractional intent cannot regress the actual displayed contribution at the same revision/UTC');
  // Isolate the diffuse guard with the CURRENT gas intent and stellar tuple.
  const {NativeDisplayLightJoin}=await moduleAt('real-sky/native-display-light.mjs'),m=r.display.metadata.get(next),old=r.display.metadata.get(late),raw=next.raster;
  const wrongLight=new NativeDisplayLightJoin().join({width:raw.width,height:raw.height,gasLinear:raw.skyBackgroundLinear,gasRGBA:next.atmosphereRGBA??raw.gasRGBA??null,effectiveExposure:raw.effectiveExposure,
   stellarLinear:raw.stellarLinear,stellarUtcMs:m.stellar.utcMs,stellarQuality:m.stellar.quality,sources:m.stellar.sources,physicalState:m.stellar.physicalState,atmosphere:m.stellar.atmosphere,drawn:m.stellar.drawn,
   diffusePhysicalLinear:raw.diffusePhysicalLinear,diffuseUtcMs:m.diffuseUtcMs,diffusePresentationGain:gainOf(late)});
  const wrong=r.display.tag({...next,raster:wrongLight.raster,rgba:wrongLight.raster.encodedRGBA,atmosphereRGBA:wrongLight.raster.gasRGBA},b.job,{...m,diffuseIntent:old.diffuseIntent});
  assert(r.display.gasAdmissible(wrong,r.display.metadata.get(wrong),b.state),'the independent current gas fence is satisfied by the isolated diffuse violation');
  assert.equal(r.display.admissible(wrong,b.job,b.state,7300),false,'current gas and stars cannot legitimize a superseded fractional diffuse intent');
 }finally{r.close();}
});

test('R002F returned diffuse: current planes progress and converge while display RPC is withheld and numerical targets change',async()=>{
 const r=await restoration();try{
  const gains=[],pixels=[];
  for(let at=1100;at<=4200;at+=100){
   const physical=at<1700?.003:.006,p=r.producer(at,physical),before=hash(p.frame.raster.diffusePhysicalLinear),shown=r.offer(p);
   assert(shown);const gain=gainOf(shown);gains.push(gain);pixels.push(shown.raster.encodedRGBA[0]);
   actualLight(shown,physical,gain,'the actual joined field uses only the newest physical diffuse and its displayed gain');
   assert.equal(shown.nativeDisplay?.diffuseUtcMs??p.job.observer.utcMs,p.job.observer.utcMs,'presentation gain never re-dates the raw producer');
   assert.equal(hash(p.frame.raster.diffusePhysicalLinear),before);assert(r.commit(shown,p),'every current diffuse contribution carries its issued intent to successful publication');
  }
  assert(r.pending.length>0,'the actual display preparation path remains pending during this test');
  assert.equal(gains[0],0);assert(gains.some(w=>w>0&&w<1),'delayed RPC still permits intermediate actual diffuse contribution');
  assert(gains.every((w,i)=>i===0||w>=gains[i-1]),'numerical retargeting does not restart arrival');
  assert.equal(gains.at(-1),1,'the independent arrival converges despite target churn');
  assert(new Set(pixels).size>3,'actual encoded light has intermediate displayed values');
 }finally{r.close();}
});

test('R002F returned diffuse: short pause preserves acknowledged progress and a second committed omission restarts from zero',async()=>{
 const r=await restoration();try{
  const a=r.producer(1100);assert(r.commit(r.offer(a),a));
  const b=r.producer(2600),half=r.offer(b);assert.equal(gainOf(half),.5);assert(r.commit(half,b));
  r.display.pause(r.state(2700),2700);r.display.resume(r.state(3000),3000);
  const c=r.producer(3000),resumed=r.offer(c);assert.equal(gainOf(resumed),.5,'hidden time does not advance the diffuse appearance');assert(r.commit(resumed,c));
  r.display.pause(r.state(3100),3100);r.display.resume(r.state(10000),10000);
  const p=r.producer(10000,0),sample=controlledPreview(p.frame,p.job),offered=r.display.offer('preview',p.frame,p.job,p.state,10000,{stellarSample:sample}),joined=r.display.reproject(offered,p.frame,p.job,p.state,10000,sample);
  assert(r.display.commit('preview',joined,p.job,null,p.state,10000));
  const d=r.producer(10100),returning=r.offer(d);assert.equal(gainOf(returning),0,'an actual interrupted-return omission establishes a new zero origin');
 }finally{r.close();}
});

test('R002F returned diffuse: completed arrival cannot be reversed by an actual outstanding current-revision reply',async()=>{
 const {NativeDisplayLightJoin}=await moduleAt('real-sky/native-display-light.mjs');
 for(const repeatProducer of [false,true]){
  const r=await restoration();try{
   const weather={vis:3000,temp:22,src:'current'},fixed=r.producer(1100,.003,{weather});let current;
   for(let at=1100;at<=4200;at+=100){
    current=repeatProducer?fixed:r.producer(at,.003,{weather});const shown=r.offer(current,at);assert(r.commit(shown,current,at));
   }
   const before=r.display.record.frame;assert.equal(gainOf(before),1,'arrival reaches full actual contribution before the reply');
   const outstanding=r.pending.find(p=>p.request.diffusePresentationGain===0&&p.endpoints.to.diffuseLinear);
   assert(outstanding,'an actual earlier zero-gain request remains outstanding');
   const revisionCurrent=outstanding.request.revision===r.display.revision;
   if(repeatProducer)assert(revisionCurrent,'fixed producer preserves the current-revision delayed-reply control');
   const request=outstanding.request,endpoints=outstanding.endpoints;assert.equal(request.weight,0);
   const joined=new NativeDisplayLightJoin().join({width:1,height:1,gasLinear:endpoints.from.gasLinear??null,gasRGBA:endpoints.from.gasRGBA??null,
    effectiveExposure:endpoints.from.exposure,stellarLinear:current.frame.raster.stellarLinear,stellarUtcMs:request.job.observer.utcMs,
    stellarQuality:'controlled admitted stellar fixture',sources:[],atmosphere:request.visualAtmosphere,
    diffusePhysicalLinear:endpoints.to.diffuseLinear,diffuseUtcMs:endpoints.to.utcMs,diffusePresentationGain:request.diffusePresentationGain});
   outstanding.resolve({status:'ready',result:{epoch:request.epoch,revision:request.revision,weight:request.weight,
    stellarIdentity:request.job.native.identity,stellarUtcMs:joined.stellarUtcMs,stellarQuality:joined.stellarQuality,stellarAtmosphere:request.visualAtmosphere,
    diffuseUtcMs:joined.diffuseUtcMs,sources:joined.sources,raster:joined.raster}});
   for(let i=0;i<8;i++)await Promise.resolve();
   if(revisionCurrent)assert(r.display.ready,'the actual current-revision reply reached the receiver');
   else assert.equal(r.display.ready,null,'a genuinely superseded request is refused at the revision fence');
   const late=r.offer(current,4300);assert(late);assert.equal(gainOf(late),1,'a delayed worker response cannot restore a superseded diffuse gain after completed arrival');
   sameBytes(late.raster.encodedRGBA,before.raster.encodedRGBA,'completed actual light survives a delayed contribution reply');
   assert.equal(late.nativeDisplay?.diffuseUtcMs??current.job.observer.utcMs,current.job.observer.utcMs,'normalizing contribution never fabricates a new physical UTC');
   assert(r.commit(late,current,4300),'the receiver normalizes available current light rather than starving publication');
   const metadata=r.display.metadata.get(late),wrong=r.display.tag({...late,raster:{...late.raster,diffusePresentationGain:0}},current.job,{...metadata,diffuseIntent:null});
   assert.equal(r.display.admissible(wrong,current.job,current.state,4300),false,'the final fence refuses an unowned fractional contribution after completion, independently of stellar currentness');
  }finally{r.close();}
 }
});

test('R002F returned diffuse: reduced motion and scene discontinuity use current full light without reviving an old intent',async()=>{
 for(const extra of [{reducedMotion:true},{sceneIdentity:'other-current-scene'}]){
  const r=await restoration();try{
   const a=r.producer(1100),zero=r.offer(a);assert(r.commit(zero,a));
   const b=r.producer(1200,.006,extra),shown=r.offer(b);assert(shown);assert.equal(gainOf(shown),1,'M0 and incompatible scene do not retain a fractional old presentation');
   actualLight(shown,.006,1,'the new immediate field contains current physical diffuse');assert(r.commit(shown,b));
  }finally{r.close();}
 }
});

test('R002F returned diffuse: full and regional calendar operators agree on current fractional diffuse and opaque Moon exclusion',async()=>{
 const [{nativeCalendarComposite},{nativeCalendarRegion}]=await Promise.all([moduleAt('real-sky/native-contract.mjs'),moduleAt('real-sky/native-composition.mjs')]);
 const raster={width:2,height:1,effectiveExposure:12,skyBackgroundLinear:new Float64Array(6).fill(.001),stellarLinear:new Float64Array(6).fill(.02),diffusePhysicalLinear:new Float64Array(6).fill(.008),diffusePresentationGain:.25,linear:new Float64Array(6).fill(.001+.02+.002)};
 const mask=Float64Array.of(0,.5),actual=nativeCalendarComposite(raster,mask),region=nativeCalendarRegion(raster,mask);
 assert.equal(actual[0],.001,'opaque Moon excludes both direct and diffuse starlight');
 assert.equal(actual[3],.001+(.02+.25*.008)*.5,'full calendar uses the displayed diffuse contribution');
 assert.deepEqual(actual,region,'both actual calendar paths consume the same gain');
});

test('R002F returned diffuse: refined scintillation head and tail retain the same diffuse contribution',async()=>{
 const [{nativeRefinedScintillationPixels},{encodeNativeFrame}]=await Promise.all([moduleAt('real-sky/native-host.mjs'),moduleAt('real-sky/native-encoding.mjs')]);
 const raster={width:2,height:2,effectiveExposure:12,skyBackgroundLinear:new Float64Array(12).fill(.001),stellarLinear:new Float64Array(12).fill(.02),diffusePhysicalLinear:new Float64Array(12).fill(.008),diffusePresentationGain:.25,linear:new Float64Array(12).fill(.001+.02+.25*.008)};
 const gains=[1,2,1,2],mask=Float64Array.of(0,.5),patch=nativeRefinedScintillationPixels(raster,{rows:1,mask,cloudRGBA:new Uint8ClampedArray(8),moonRGBA:new Uint8ClampedArray(8)});
 const actual=patch([0,1,2,3],gains),expected=new Float64Array(12);
 for(let p=0;p<4;p++)for(let k=0;k<3;k++)expected[p*3+k]=.001+(.02*gains[p]+.25*.008)*(p<2?mask[p]:1);
 assert.deepEqual(actual,encodeNativeFrame(expected,12),'actual refined patches must not reintroduce full diffuse above the split');
});

test('R002F returned diffuse: preview scintillation mask, head and tail retain current fractional diffuse',async()=>{
 const [{NativeDisplayLightJoin},{registerNativeStarPreview,nativeStarPreviewScintillationPixels},{encodeNativeFrame},{nativeInverseCode}]=await Promise.all([
  moduleAt('real-sky/native-display-light.mjs'),moduleAt('real-sky/native-star-preview.mjs'),moduleAt('real-sky/native-encoding.mjs'),moduleAt('real-sky/native-composition.mjs')]);
 const gasRGBA=encodeNativeFrame(new Float64Array(N).fill(.001),12),gas=nativeInverseCode(gasRGBA[0],12),join=new NativeDisplayLightJoin();
 const value=join.join({width:325,height:530,gasRGBA,effectiveExposure:12,stellarLinear:new Float64Array(N).fill(.02),stellarUtcMs:UTC,stellarQuality:'controlled light fixture',sources:[],diffusePhysicalLinear:new Float64Array(N).fill(.008),diffuseUtcMs:UTC,diffusePresentationGain:.25});
 const preview=registerNativeStarPreview({raster:value.raster,rgba:value.raster.encodedRGBA,atmosphereRGBA:gasRGBA,sources:[]}),mask=new Float64Array(325).fill(1);mask[0]=0;mask[1]=.5;
 const patch=nativeStarPreviewScintillationPixels(preview,{rows:1,mask,cloudRGBA:new Uint8ClampedArray(325*4)}),indices=[0,1,325,326],gains=[1,2,1,2],expected=new Float64Array(12);
 for(let p=0;p<4;p++)for(let k=0;k<3;k++)expected[p*3+k]=gas+(.02*gains[p]+.25*.008)*(p<2?mask[p]:1);
 assert.deepEqual(patch(indices,gains),encodeNativeFrame(expected,12),'actual preview patches retain the presented diffuse on both sides of the foreground split');
});

test('R002F returned diffuse: actual display client rejects a response with mismatched presentation gain',async()=>{
 const [{NativeDisplayClient},{NativeDisplayEngine},{nativeJob}]=await Promise.all([moduleAt('real-sky/native-display-client.mjs'),moduleAt('real-sky/native-display-engine.mjs'),moduleAt('real-sky/native-contract.mjs')]);
 const engine=new NativeDisplayEngine(bootstrap()),errors=[];let worker;
 const client=new NativeDisplayClient(bootstrap(),{workerFactory:()=>worker={postMessage(message){queueMicrotask(()=>{
  if(message.kind==='boot')worker.onmessage({data:{kind:'ready'}});
  else if(message.kind==='prepare'){
   if(message.endpoints)engine.setEndpoints(message.endpoints);
   const result=engine.prepare(message.request);result.raster.diffusePresentationGain=1;
   worker.onmessage({data:{kind:'result',id:message.id,result,stellarChanged:true,hasDiffuse:true}});
  }
 });},terminate(){}},onError:error=>errors.push(error.message)});
 try{
  client.setEndpoints({epoch:1,revision:1,from:{utcMs:UTC,exposure:12,gasLinear:new Float64Array(N).fill(.001)},to:{utcMs:UTC,exposure:12,gasLinear:new Float64Array(N).fill(.001),diffuseLinear:new Float64Array(N).fill(.003)}});
  const response=await client.request({epoch:1,revision:1,job:nativeJob(input,true),weight:1,diffusePresentationGain:.25});
  assert.equal(response.status,'error','mismatched presentation gain must not be admitted by the actual response receiver');
  assert(errors.some(message=>message.includes('identity mismatch')));
 }finally{client.dispose();engine.dispose();}
});

test('R002F returned diffuse: actual lunar detail uses fractional current diffuse and invalidates only light composition',async()=>{
 const vm=require('node:vm'),[{nativeCloudChannel,validateNativeRGBA},{encodeNativeDisplay}]=await Promise.all([moduleAt('real-sky/native-cloud-transfer.mjs'),moduleAt('real-sky/native-host.mjs')]);
 const fixture=fs.readFileSync(path.join(ROOT,'tests/real-sky/moon-projection-cache.test.mjs'),'utf8'),start=fixture.indexOf('function surface('),end=fixture.indexOf('\nassert.equal(sha(original)');
 assert(start>=0&&end>start,'actual qualified Moon transport fixture boundaries');
 const {instance,surface,frame}=vm.runInNewContext(fixture.slice(start,end)+'\n({instance,surface,frame});',{
  assert,vm,Buffer,performance,Float64Array,Uint8Array,Uint8ClampedArray,sha:hash,nativeCloudChannel,validateNativeRGBA,encodeNativeDisplay});
 const a=instance(sourceAt('moon/src/moon-detail.mjs')),b=instance(sourceAt('moon/src/moon-detail.mjs'));
 try{
  const material=surface(),raw=frame(),oracle=frame();a.adopt(material);b.adopt(material);
  raw.raster.diffusePhysicalLinear.fill(.008);oracle.raster.diffusePhysicalLinear.fill(.002);raw.raster.diffusePresentationGain=.25;
  const physicalBefore=hash(raw.raster.diffusePhysicalLinear);a.compose(raw);b.compose(oracle);
  sameBytes(a.s.publishes.at(-1).bytes,b.s.publishes.at(-1).bytes,'actual lunar detail pixels use the same quarter contribution as the sky');
  const quarter=Buffer.from(a.s.publishes.at(-1).bytes),samples=a.s.calls,publishes=a.s.publishes.length;
  raw.raster.diffusePresentationGain=1;a.compose(raw);
  assert.equal(a.s.publishes.length,publishes+1,'changed diffuse contribution invalidates the actual output skip');
  assert(!byteEqual(a.s.publishes.at(-1).bytes,quarter),'the faint fractional lunar edge detects full versus quarter diffuse');
  assert.equal(a.s.calls,samples,'diffuse contribution does not rerun the protected material projection');
  raw.raster.diffusePresentationGain=.25;a.compose(raw);sameBytes(a.s.publishes.at(-1).bytes,quarter,'restored quarter is exact');
  const repeat=a.s.publishes.length;a.compose(raw);assert.equal(a.s.publishes.length,repeat,'identical current contribution retains ordinary skip');
  assert.equal(hash(raw.raster.diffusePhysicalLinear),physicalBefore,'lunar consumer cannot scale source physical light in place');
 }finally{a.api.dispose();b.api.dispose();}
});

test('R002F returned diffuse: actual head lunar compositor preserves ordinary gain one and honors an explicit fractional contribution',async()=>{
 const vm=require('node:vm'),{encodeNativeFrame}=await moduleAt('real-sky/native-encoding.mjs');
 const support=vm.runInNewContext(sourceAt('moon/src/moon-detail.mjs')+'\n({prefixSurface,boxSurface,sampleField,joinLunarPixel});',{Float64Array,Float32Array});
 const compose=vm.runInNewContext(sourceAt('moon/src/moon-first-paint.mjs')+'\ncomposeNativeHeadMoon;',{Float64Array,Uint8Array,MOON_SCALE_MAX:1});
 const size=8,material={size,extent:1,linear:new Float64Array(size*size*3).fill(.05),coverage:new Float64Array(size*size).fill(.5)},table=support.prefixSurface(material);
 const moon={valid:true,x:240.25,y:80.5,scale:.65,frac:.5,waxing:true,up:1};
 const owner={snapshot:()=>moon,presentation:()=>({moonShow:1,moonlight:0}),scene:()=>({})};
 const options={...support,encode:encodeNativeFrame,phaseQuantum:()=>.01,canonicalFraction:x=>x,profile:{},initial:{render(scene,receive){receive(table,table);return {surfaceSize:size,surfaceExtent:1};}}};
 const raster={width:2,height:2,effectiveExposure:12,skyBackgroundLinear:new Float64Array(12).fill(.001),stellarLinear:new Float64Array(12).fill(.02),diffusePhysicalLinear:new Float64Array(12).fill(.008),starPreview:{},physicalState:{sun:{altDeg:-30}}};
 const snapshot={utcMs:UTC,lat:24.47,lon:39.61,dpr:1,timeScale:1,paused:false};
 const full=compose({raster},snapshot,{},owner,options),one=compose({raster:{...raster,diffusePresentationGain:1}},snapshot,{},owner,options);
 sameBytes(full.rgba,one.rgba,'default one preserves the actual initial head bytes');
 const quarter=compose({raster:{...raster,diffusePresentationGain:.25}},snapshot,{},owner,options),oracle=compose({raster:{...raster,diffusePhysicalLinear:new Float64Array(12).fill(.002)}},snapshot,{},owner,options);
 sameBytes(quarter.rgba,oracle.rgba,'head Moon uses only the separately presented current diffuse contribution');
 assert(!byteEqual(quarter.rgba,one.rgba),'a fractional lunar footprint makes the explicit gain observable');
});

Object.assign(mutations,{
 'worker-full-diffuse':{file:'real-sky/native-display-engine.mjs',from:'const diffuse=(to.diffuse?.[i]??0)*diffusePresentationGain;',to:'const diffuse=to.diffuse?.[i]??0;',pattern:'zero presentation gain',why:'current diffuse with zero displayed contribution'},
 'regional-full-diffuse':{file:'real-sky/native-composition.mjs',from:'diffuseGain*(diffuse?.[i]??0)',to:'(diffuse?.[i]??0)',pattern:'calendar cutout uses',why:'calendar operator must not restore full physical diffuse'},
 'full-calendar-diffuse':{file:'real-sky/native-contract.mjs',from:'diffuseGain*(diffuse?.[i]??0)',to:'(diffuse?.[i]??0)',pattern:'full and regional calendar',why:'full calendar uses the displayed diffuse contribution'},
 'arrival-bypass':{file:'real-sky/native-displayed-state.mjs',from:'return this.presentDiffuse(this.presentGas(this.offerSky(lane,frame,job,state,now,{resume,stellarSample}),state,now),state,now);',to:'return this.presentGas(this.offerSky(lane,frame,job,state,now,{resume,stellarSample}),state,now);',pattern:'current planes progress and converge',why:'every current diffuse contribution carries its issued intent'},
 'pending-latch-removed':{file:'real-sky/native-displayed-state.mjs',from:'if(active.pending&&nativeSkyEaseAllowed(state)===active.pending.easing)return active.pending;',to:'/* defect: recompute even while publication is withheld */',pattern:'rejected publication latches',why:'failed publication cannot consume the remaining arrival invisibly'},
 'target-restarts-arrival':{file:'real-sky/native-displayed-state.mjs',from:'this.waitSince=null;\n }\n weight(state,now){',to:'this.waitSince=null;if(this.diffuseReturn){this.diffuseReturn.elapsed=0;this.diffuseReturn.lastAt=now;this.diffuseReturn.pending=null;}\n }\n weight(state,now){',pattern:'current planes progress and converge',why:'numerical retargeting does not restart arrival'},
 'cold-start-fade':{file:'real-sky/native-displayed-state.mjs',from:'if(this.diffuseRestoring&&m.restoringOmission||this.diffuseReturn){',to:'if(true){',pattern:'cold startup and an offered',why:'only an actually displayed restoration omission arms arrival'},
 'final-intent-check-removed':{file:'real-sky/native-displayed-state.mjs',from:'&&this.diffuseAdmissible(shown,m,state)',to:'',pattern:'rejected publication latches',why:'current gas and stars cannot legitimize a superseded fractional diffuse intent'},
 'completed-intent-fence-removed':{file:'real-sky/native-displayed-state.mjs',from:'if(!active)return gain===1&&(!intent||intent.serial===this.diffuseSerial);',to:'if(!active)return true;',pattern:'completed arrival cannot',why:'final fence refuses an unowned fractional contribution after completion'},
 'refined-patch-full-diffuse':{file:'real-sky/native-host.mjs',from:'stellar[i]*g+diffuseGain*(diffuse?.[i]??0)',to:'stellar[i]*g+(diffuse?.[i]??0)',pattern:'refined scintillation head and tail',why:'actual refined patches must not reintroduce full diffuse'},
 'preview-patch-full-diffuse':{file:'real-sky/native-star-preview.mjs',from:'v*g+diffuseGain*(diffuse?.[3*p+k]??0)',to:'v*g+(diffuse?.[3*p+k]??0)',pattern:'preview scintillation mask',why:'actual preview patches retain the presented diffuse'},
 'response-gain-unchecked':{file:'real-sky/native-display-client.mjs',from:'||\n       (result.raster?.diffusePresentationGain??1)!==(active.request.diffusePresentationGain??1)',to:'',pattern:'actual display client rejects',why:'mismatched presentation gain must not be admitted'},
 'lunar-detail-full-diffuse':{file:'moon/src/moon-detail.mjs',from:'v+diffuseGain*diffuse[k]',to:'v+diffuse[k]',pattern:'actual lunar detail uses',why:'actual lunar detail pixels use the same quarter contribution'},
 'lunar-detail-stale-skip':{file:'moon/src/moon-detail.mjs',from:'r.effectiveExposure,g.up,diffuseGain]);',to:'r.effectiveExposure,g.up]);',pattern:'actual lunar detail uses',why:'changed diffuse contribution invalidates the actual output skip'},
 'head-lunar-full-diffuse':{file:'moon/src/moon-first-paint.mjs',from:'v+diffuseGain*d[k]',to:'v+d[k]',pattern:'actual head lunar compositor',why:'head Moon uses only the separately presented current diffuse contribution'}
});
if(!process.env.R2F_DIFFUSE_MUTANT)for(const [name,mutation]of Object.entries(mutations))test('R002F returned diffuse defect: '+name+' is killed by actual behavior',{timeout:120000},t=>{
 const {spawnSync}=require('node:child_process'),env={...process.env,R2FA2_ROOT:ROOT,R2F_DIFFUSE_MUTANT:name};delete env.NODE_TEST_CONTEXT;
 const result=spawnSync(process.execPath,['--test','--test-reporter=tap','--test-name-pattern='+mutation.pattern,__filename],{
  cwd:ROOT,env,encoding:'utf8',timeout:60000,maxBuffer:8*1024*1024});
 t.diagnostic(JSON.stringify({mutation:name,file:mutation.file,from:mutation.from,to:mutation.to,status:result.status,signal:result.signal,error:result.error?.message??null,
  stdoutSha256:hash(result.stdout??''),stderrSha256:hash(result.stderr??''),stdout:result.stdout,stderr:result.stderr}));
 assert.equal(result.error,undefined,'mutant subprocess must execute');assert.equal(result.signal,null,'a signal cannot kill a semantic defect');assert.equal(result.status,1,'the real seeded producer must fail');
 assert(result.stdout.includes("code: 'ERR_ASSERTION'"),'the behavioral assertion fails, not setup');
 assert(result.stdout.includes(mutation.why),'the specific intended behavioral obligation detects this mutant');
});
