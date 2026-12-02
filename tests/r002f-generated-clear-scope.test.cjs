'use strict';
// Shipped preview/refined module bytes execute in independent scopes. This
// observes publication/failure decisions, not browser canvas pixels or timing.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {pathToFileURL}=require('node:url');
const root=path.resolve(process.env.R2FA2_ROOT||path.join(__dirname,'..'));
const files={preview:'index.html',refined:'real-sky/native-sky.js'};
const generated=Object.fromEntries(Object.entries(files).map(([lane,file])=>[lane,fs.readFileSync(path.join(root,file),'utf8')]));
const contract=import(pathToFileURL(path.join(root,'real-sky/native-contract.mjs')).href);
const UTC=1700000000000;
function generatedModule(source,name){
  const marker='\n// real-sky/'+name+'\n';
  assert.equal(source.split(marker).length,2,'Exactly one shipped module: '+name);
  const start=source.indexOf(marker)+marker.length,end=source.indexOf('\n// real-sky/',start);
  return source.slice(start,end<0?source.length:end);
}
function span(source,start,end){
  assert.equal(source.split(start).length,2,'One actual host function: '+start);
  const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
  assert(b>a,'Actual host function boundary: '+end);return source.slice(a,b);
}
async function rig(creatorLane,{reduced=false,mutateClear=false}={}){
  const C=await contract,clock={now:0};let revision=1;
  const initialWeather={src:'model',vis:20000,temp:26,cloud:0,code:0,wind:1};
  const state={utcMs:UTC,generation:1,sceneIdentity:'clear-scope',lat:21.42,lon:39.83,heightM:0,
    camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:initialWeather,units:'c',timeScale:1,reducedMotion:reduced,paused:false};
  let receipt=Object.freeze({revision}),publishedVisual=null,reconciliations=0;
  const visual=Object.freeze({scene:state.sceneIdentity,values:Object.freeze([0,0,0,230,230,230,230,230,230,230,230,230,.6,.3])});
  const acknowledgments=[];
  // Controlled authority ports use exact receipt/sample identity. Unknown
  // resources cannot gain permission through an always-true authority stub.
  const host={capture:()=>({...state}),reconcileClouds(){reconciliations++;return receipt;},cloudsCurrent:value=>value===receipt,
    cloudVisualCurrent(sample,{clear=false,held=false}={}){
      return clear&&sample===null||sample===(held?publishedVisual:visual);
    },
    publishCloudVisual(sample,at,options){
      if(!this.cloudVisualCurrent(sample,options))return false;
      acknowledgments.push({sample,at,...options});publishedVisual=sample;return sample;
    }};
  const window={SalahNativeSkyHost:host},scopes={};
  for(const lane of ['preview','refined']){
    const source=generated[lane];
    const context=vm.createContext({...C,window,Uint8ClampedArray,Float64Array,ArrayBuffer,
      performance:{now:()=>clock.now}});
    // Execute the owner's current dependency closure from this same shipped
    // scope. Imported contract ports remain the existing factual fixture.
    const modules=['core/src/time-scales.mjs','core/src/astronomy.mjs','core/src/photometry.mjs',
      'native-encoding.mjs','native-cloud-transfer.mjs','native-composition.mjs',
      'native-display-light.mjs','native-display-gas.mjs','native-displayed-state.mjs'];
    let code=modules.map(name=>generatedModule(source,name)).join('\n');
    if(mutateClear){
      const anchor='function isNativeClearSolarMask(resource){return resource?.mask===nativeClearSolarMask.mask&&resource.image===null;}';
      assert.equal(code.split(anchor).length,2,'One actual generated clear predicate per independent scope');
      code=code.replace(anchor,'function isNativeClearSolarMask(resource){return resource===nativeClearSolarMask;}');
    }
    vm.runInContext(code+'\nglobalThis.__clearScope={nativeClearSolarMask,NativeSolarMaskPublication,NativeDisplayedSky,getNativeDisplayedSky};',context,{filename:files[lane]});
    scopes[lane]={...context.__clearScope,context,hostSource:generatedModule(source,lane==='preview'?'native-preview-host.mjs':'native-host.mjs')};
  }
  assert.notEqual(scopes.preview.nativeClearSolarMask,scopes.refined.nativeClearSolarMask,'Independent shipped scopes really construct distinct clear resources');
  const producerLane=creatorLane==='preview'?'refined':'preview',creator=scopes[creatorLane],producer=scopes[producerLane];
  const display=creator.getNativeDisplayedSky(window);
  assert.equal(producer.getNativeDisplayedSky(window),display,'Both generated installers use one shared display owner');
  assert(display instanceof creator.NativeDisplayedSky);
  assert.equal(display instanceof producer.NativeDisplayedSky,false,'The owner keeps the creating scope');
  const publications=[];
  function publish(lane){
    const scope=scopes[lane],job=C.nativeJob(state,true),sky=Float64Array.of(.01,.01,.01);
    const frame={job,utcMs:job.observer.utcMs,raster:{width:1,height:1,linear:sky,skyBackgroundLinear:sky,
      backgroundLinear:sky,stellarLinear:Float64Array.of(0,0,0),effectiveExposure:24}};
    const shown=display.offer(lane,frame,job,state,clock.now);
    assert(shown&&display.admissible(shown,job,state,clock.now),'The actual owner admits a complete current gas frame, including a borrowed refined frame');
    const publication=new scope.NativeSolarMaskPublication(()=>({decode:()=>Promise.resolve()}));
    publications.push(publication);let committed=null,error=null;
    publication.publish(scope.nativeClearSolarMask.mask,(_mask,_capture,resource)=>{
      const pair={resource,cloudRGBA:Uint8ClampedArray.of(0,0,0,0),cloudAuthority:receipt,
        cloudVisual:visual,cloudStats:{maxCloudAlpha:0,meanCloudAlpha:0},capturedAt:clock.now};
      assert.equal(display.commit(lane,shown,job,pair,state,clock.now),true,'The actual clear resource commits through the shared owner');
      publication.acknowledge(resource);committed={frame:shown,shown,job,pair,publication};return true;
    },value=>{error=value;});
    if(error)throw error;assert(committed,'The generated clear publication finished synchronously');return committed;
  }
  publish(creatorLane);
  const painted=publish(producerLane);
  assert.equal(painted.pair.resource,producer.nativeClearSolarMask);
  assert.notEqual(painted.pair.resource,creator.nativeClearSolarMask,'The retained transparent pair comes from the other generated scope');
  const outcome={cleared:[],visible:true},status={status:'ready',errors:[],presentationRejections:0,displayed:{retained:false}};
  const context=producer.context;
  Object.assign(context,{display,host,disposed:false,paintedFrame:painted.shown,paintedJob:painted.job,
    frame:painted.frame,job:painted.job,status,solarPublication:painted.publication,pendingJob:null,lastCompose:0,
    snapshot:()=>({...state}),clear(reason){outcome.cleared.push(reason);outcome.visible=false;},publish(){},
    card:{classList:{contains:()=>false}},shownPreview:{shown:painted.shown,job:painted.job,value:painted.frame},value:painted.frame,
    publishable:(value,current)=>C.nativeResultCurrent(value.job,current)});
  let fail;
  if(producerLane==='refined'){
    vm.runInContext(span(producer.hostSource,'\n function compositionFailed(','\n function rejectComposition(')+'\n'+
      span(producer.hostSource,'\n function failure(','\n client=new ReferenceRenderClient'),context);
    fail=()=>vm.runInContext('compositionFailed(new Error("contained successor detail failure"),frame,job)',context);
  }else{
    vm.runInContext(span(producer.hostSource,'\n function retain(','\n function retainFirstPaint(')+'\n'+
      span(producer.hostSource,'\n function retainFirstPaint(','\n function retireFirstPaint(')+'\n'+
      span(producer.hostSource,'\n function paintFailed(','\n function rejectPreview('),context);
    fail=()=>vm.runInContext('paintFailed(new Error("contained successor detail failure"),value,false)',context);
  }
  return {C,state,clock,scopes,creator,producer,creatorLane,producerLane,display,host,painted,acknowledgments,outcome,status,fail,
    get reconciliations(){return reconciliations;},
    advance(at){clock.now=at;state.utcMs=UTC+at;},
    revokeCloudOnly(){const old=receipt;receipt=Object.freeze({revision:++revision});state.weather={...state.weather,cloud:80,code:3,wind:5};return old;},
    dispose(){for(const publication of publications)publication.dispose();display.dispose();}};
}


async function retentionBoundary(creator,boundary,{mutateClear=false,diagnostic=null}={}){
  const reduced=boundary==='M0',r=await rig(creator,{reduced,mutateClear});
  try{
    const pair=r.display.pairRecord,identity=r.painted.job.native.identity;
    if(reduced){
      const old=r.revokeCloudOnly();r.advance(100);
      assert.equal(r.host.cloudsCurrent(old),false,'The displayed receipt really was revoked');
      assert.equal(r.C.nativeIdentity(r.state),identity,'Cloud/code/wind-only change preserves the actual numerical identity');
    }else{
      r.advance(1000);r.fail();
      assert.deepEqual(r.outcome.cleared,[],'The pre-deadline positive control retains its current transparent pair');
      r.advance(6001);
    }
    assert(r.C.nativeResultCurrent(r.painted.job,r.state));
    assert(r.display.retain(r.painted.job,r.state,r.clock.now,r.painted.shown));r.fail();
    diagnostic?.({creator,boundary,retained:r.display.pairRetainable(r.state,r.clock.now),clearCalls:r.outcome.cleared,visible:r.outcome.visible});
    assert.deepEqual(r.outcome.cleared,[],reduced?
      'A foreign-scope clear mask must not revoke an otherwise current transparent sky':
      'A foreign-scope clear mask must remain retainable beyond the nonclear pair deadline');
    assert(r.outcome.visible);assert.equal(r.display.pairRecord,pair);assert.equal(r.display.record.frame,r.painted.shown);
    assert(r.reconciliations>0,'The actual host failure handler reconciled cloud authority');
  }finally{r.dispose();}
}

for(const creator of ['preview','refined']){
  const direction=creator+' owner / '+(creator==='preview'?'refined':'preview')+' producer';
  test(direction+': a transparent current sky survives M0 cloud receipt revocation and successor failure',t=>
    retentionBoundary(creator,'M0',{diagnostic:value=>t.diagnostic(JSON.stringify(value))}));
  test(direction+': repeated successor failure does not give clear obstruction a five-second deadline',t=>
    retentionBoundary(creator,'after5000',{diagnostic:value=>t.diagnostic(JSON.stringify(value))}));
  test(direction+': the shared commit acknowledges the foreign transparent resource as clear',async t=>{
    const r=await rig(creator);t.after(()=>r.dispose());
    assert.equal(r.acknowledgments.at(-1).sample,r.painted.pair.cloudVisual);
    assert.equal(r.acknowledgments.at(-1).clear,true,'The native visual owner receives semantic clear identity across generated scopes');
  });
  test(direction+': acknowledging a foreign clear resource releases the completed decoded cache',async t=>{
    const r=await rig(creator);t.after(()=>r.dispose());
    const publication=new r.producer.NativeSolarMaskPublication(()=>({decode:()=>Promise.resolve()}));t.after(()=>publication.dispose());
    let errors=[];publication.publish('url("data:image/png;base64,AA==")',()=>true,error=>errors.push(error));await Promise.resolve();await Promise.resolve();
    assert.deepEqual(errors,[]);assert(publication.decoded?.image,'The actual decode-completion path populated the cache');
    publication.acknowledge(r.creator.nativeClearSolarMask);
    assert.equal(publication.displayed,r.creator.nativeClearSolarMask);
    assert.equal(publication.decoded,null,'A foreign clear acknowledgment releases the obsolete decoded resource');
  });
  test(direction+': nonclear and image-bearing resources retain their receipt and age fences',async t=>{
    const r=await rig(creator,{reduced:true});t.after(()=>r.dispose());
    const pair=r.painted.pair,resources=[{mask:'url("data:image/png;base64,AA==")',image:{}},
      {mask:r.producer.nativeClearSolarMask.mask,image:{}},{mask:'linear-gradient(transparent,transparent)',image:null}];
    r.revokeCloudOnly();r.advance(100);
    for(const resource of resources)assert.equal(r.display.pairAdmissible({...pair,resource},r.state,r.clock.now,{held:true}),false,'A nonclear resource cannot gain clear receipt permission');
    r.state.reducedMotion=false;r.advance(6001);
    for(const resource of resources)assert.equal(r.display.pairAdmissible({...pair,resource},r.state,r.clock.now,{held:true}),false,'The nonclear pair deadline remains strict');
  });
  test(direction+': strict local clear identity regression is killed at both retained-publication boundaries',async()=>{
    for(const boundary of ['M0','after5000']){
      await retentionBoundary(creator,boundary);
      await assert.rejects(()=>retentionBoundary(creator,boundary,{mutateClear:true}),error=>
        error instanceof assert.AssertionError&&/A foreign-scope clear mask must/.test(error.message),
        'The strict-local-identity mutant must fail the actual retention assertion, not a setup condition');
    }
  });
}
