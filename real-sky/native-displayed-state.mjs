import {nativeIdentity,nativeJob,nativeResultCurrent,nativeWeatherOnlyMove,nativeDisplayWeatherSame,nativeEaseAtmosphere,nativeSkyEase,nativeSkyEaseAllowed} from './native-contract.mjs';
import {nativeClearSolarMask,isNativeClearSolarMask,nativeSolarMaskAtGain} from './native-composition.mjs';

export const NATIVE_DISPLAY_PAIR_MS=5000,NATIVE_DISPLAY_GAS_AGE_MS=30000;
const displayHoldMs=5000,displayEaseMs=3000;
function displayedStarUtc(frame,job){return frame?.nativeDisplay?.stellarUtcMs??frame?.raster?.starPreview?.utcMs??job?.observer?.utcMs;}
function displayedCompatible(a,b){return !!a&&!!b&&(a===b||nativeWeatherOnlyMove(a,b));}
function displayedEndpoint(frame,job,originUtcMs=frame.nativeDisplay?.gasOriginUtcMs??job.observer.utcMs){
 const r=frame.raster,rgba=frame.atmosphereRGBA??r.gasRGBA;
 return {utcMs:originUtcMs,exposure:r.effectiveExposure,...(rgba?{gasRGBA:rgba}:{gasLinear:r.skyBackgroundLinear??r.backgroundLinear??r.linear}),
  diffuseLinear:r.diffusePhysicalLinear??null,atmosphere:frame.visualAtmosphere??r.atmosphere??job.options.atmosphere};
}
function displayedOpticalKey(job){return JSON.stringify([job.observer.heightM,job.observer.temperatureC,job.options.atmosphere.aerosolTau550]);}

/**
 * One committed gas/exposure and decoded-pair record for both existing hosts.
 * Accepted jobs are producers, never the owner of the outgoing display.
 * No numerical full-catalogue or raster blend runs in this class.
 *
 * offer prepares an intention; commit alone changes displayed values. Endpoints
 * whitelist flat arrays and preserve the oldest contributing UTC. The fixed
 * slots below never contain nativeTransition.source or another displayed record.
 */
export class NativeDisplayedSky{
 constructor(windowObject){
  this.window=windowObject;this.epoch=0;this.revision=0;this.identity=null;this.lastUtc=null;
  this.record=null;this.target=null;this.from=null;this.ease=null;this.ready=null;
  this.waitSince=null;this.weatherChangedAt=null;this.pairRecord=null;this.pairHeldAt=null;
  this.pairSerial=0;this.pairRecovery=null;this.contributions=new WeakSet();
  this.stellarFloor=-Infinity;this.pausedAt=null;this.resumeRemaining=null;this.forceResume=false;
  this.client=null;this.pack=null;this.inflight=null;this.lastRequestKey=null;this.opticalSample=null;this.preparationFailure=null;
  this.metadata=new WeakMap();this.listeners=new Map();this.disposed=false;this.errors=[];this.hadPresentation=false;
 }
 listen(lane,callback){this.listeners.set(lane,callback);return ()=>{if(this.listeners.get(lane)===callback)this.listeners.delete(lane);};}
 reset(reason='scene changed'){
  this.epoch++;this.revision++;this.identity=null;this.lastUtc=null;this.record=null;this.target=null;this.from=null;this.ease=null;this.ready=null;
  this.waitSince=null;this.weatherChangedAt=null;this.pairRecord=null;this.pairHeldAt=null;this.stellarFloor=-Infinity;
  this.pairSerial++;this.pairRecovery=null;this.contributions=new WeakSet();
  this.pausedAt=null;this.resumeRemaining=null;this.forceResume=false;this.inflight=null;this.lastRequestKey=null;this.opticalSample=null;this.preparationFailure=null;
  this.client?.invalidate(this.epoch);this.reason=reason;
 }
 observe(state,now){
  if(this.disposed)return false;
  let identity;try{identity=nativeIdentity(state);}catch{this.reset('invalid scene');return false;}
  const backwards=this.lastUtc!==null&&state.utcMs<this.lastUtc;
  if(this.identity&&(!displayedCompatible(this.identity,identity)||backwards))this.reset(backwards?'accepted clock reversed':'incompatible scene');
  if(this.identity&&identity!==this.identity&&this.record){
   if(this.waitSince===null)this.waitSince=now;
   this.weatherChangedAt=now;
  }
  this.identity=identity;this.lastUtc=state.utcMs;return true;
 }
 pause(state,now){
  if(!this.observe(state,now)||this.pausedAt!==null)return;
  this.pausedAt=now;this.resumeRemaining=this.ease?.startedAt==null?null:Math.max(0,this.ease.endAt-now);
  this.pairRecovery=null;
  this.epoch++;this.revision++;this.ready=null;this.inflight=null;this.lastRequestKey=null;this.preparationFailure=null;
  this.client?.invalidate(this.epoch);
 }
 resume(state,now){
  if(!this.observe(state,now))return;
  const hidden=this.pausedAt===null?0:now-this.pausedAt;
  if(hidden>displayHoldMs||this.record&&Math.abs(state.utcMs-this.record.endpoint.utcMs)>=NATIVE_DISPLAY_GAS_AGE_MS){
   this.record=null;this.from=null;this.ease=null;this.resumeRemaining=null;
  }else if(this.ease?.startedAt!=null){this.ease.startedAt+=hidden;this.ease.endAt+=hidden;}
  this.pausedAt=null;this.target=null;this.ready=null;this.forceResume=true;this.lastRequestKey=null;
 }
 upgrade(pack){this.pack=pack;this.preparationFailure=null;if(this.client){this.client.upgrade(pack);this.ready=null;this.inflight=null;this.lastRequestKey=null;}}
 ensureClient(){
  if(!this.client&&typeof this.window.SalahCreateDisplayClient==='function')this.client=this.window.SalahCreateDisplayClient(this.pack);
  return this.client;
 }
 retain(job,state,now,shown=null){
  if(!this.observe(state,now)||state.paused||!this.record||!job)return false;
  if(shown&&this.record.frame!==shown)return false;
  if(!displayedCompatible(job.native.identity,this.identity))return false;
  if(Math.abs(state.utcMs-this.record.endpoint.utcMs)>=NATIVE_DISPLAY_GAS_AGE_MS||state.utcMs-this.record.stellarUtcMs>NATIVE_DISPLAY_GAS_AGE_MS)return false;
  if(nativeResultCurrent(job,state))return true;
  if(this.waitSince===null)this.waitSince=now;
  return now-this.waitSince<=displayHoldMs;
 }
 pairAdmissible(pair,state,now,{held=false}={}){
  if(!pair)return true;
  const clear=isNativeClearSolarMask(pair.resource),host=this.window.SalahNativeSkyHost;
  try{
   const contribution=pair.contribution,gain=pair.gain??1;
   if(!Number.isFinite(gain)||gain<0||gain>1)return false;
   if(contribution){
    if(!this.contributions.has(contribution)||contribution.epoch!==this.epoch||contribution.serial!==this.pairSerial||contribution.gain!==gain)return false;
   }else if(pair!==this.pairRecord&&(gain!==1||nativeSkyEaseAllowed(state)&&(this.pairRecord?.gain??1)<1))return false;
   if(host?.cloudVisualCurrent&&!host.cloudVisualCurrent(pair.cloudVisual??null,{clear,held}))return false;
   if(!held&&host?.cloudsCurrent&&!host.cloudsCurrent(pair.cloudAuthority))return false;
   if(clear)return true;
   const capturedAt=pair.capturedAt??(held?this.pairRecord?.capturedAt:now);
   if(!Number.isFinite(capturedAt)||now>=Math.min(pair.deadline??Infinity,capturedAt+NATIVE_DISPLAY_PAIR_MS))return false;
   if(!held&&this.pairRecord&&capturedAt<this.pairRecord.capturedAt)return false;
   return held&&nativeSkyEaseAllowed(state)||!host?.cloudsCurrent||!!host.cloudsCurrent(pair.cloudAuthority);
  }catch{return false;}
 }
 pairRetainable(state,now){
  // A failed publication cannot renew the age of pixels it did not paint.
  // Decode bridges and both final commit boundaries use this same predicate.
  return this.pairAdmissible(this.pairRecord,state,now,{held:true});
 }
 retainPublication(shown,job,state,now){
  return this.retain(job,state,now,shown)&&this.pairRetainable(state,now);
 }
 // Gain is an independently committed display contribution, not a native layer
 // coverage scalar. Sampling it cannot start recovery or change what was shown.
 contribution(state,now,{held=false,deadline=Infinity,clear=false}={}){
  let gain=1,mode='steady';
  if(clear){gain=0;mode='clear';}
  else if(nativeSkyEaseAllowed(state)){
   if(held){
    gain=Math.min(this.pairRecord?.gain??1,1-nativeSkyEase((now-(deadline-displayEaseMs))/displayEaseMs));
    mode=gain<1?'withdrawing':'held';
   }else if(this.pairRecovery){
    const recovery=this.pairRecovery;
    // A prepared contribution is an intention until a matching pair is
    // published. Failed writes cannot spend its remaining recovery phase.
    if(recovery.pending)return recovery.pending;
    gain=recovery.from+(1-recovery.from)*nativeSkyEase((now-recovery.startedAt)/displayEaseMs);
    mode=gain<1?'recovering':'steady';
   }else if((this.pairRecord?.gain??1)<1){gain=this.pairRecord.gain;mode='recovering';}
  }
  const value=Object.freeze({gain,mode,at:now,epoch:this.epoch,serial:this.pairSerial});
  this.contributions.add(value);
  if(!held&&!clear&&nativeSkyEaseAllowed(state)&&this.pairRecovery)this.pairRecovery.pending=value;
  return value;
 }
 solarMask(pair){return nativeSolarMaskAtGain(pair.resource,pair.gain??1);}
 pairForCapture(capture,state,now){
  // A pending decode owns no publication lock. A current capture whose alpha
  // already has a decoded mask is complete, even if its colour/scalars changed.
  // Return its FRESH RGBA for an actual paint, never acknowledge new tint or
  // scalar values against the old pixels. Zero alpha needs no decoded resource.
  if(!capture?.cloudRGBA||!this.observe(state,now))return null;
  const rgba=capture.cloudRGBA,old=this.pairRecord;
  let clear=true,matches=!!old;
  for(let i=3,n=Math.max(rgba.length,old?.cloudRGBA.length??0);i<n;i+=4){
   const a=rgba[i]??0;
   if(a)clear=false;
   if(a!==(old?.cloudRGBA[i]??0))matches=false;
  }
  const resource=clear?nativeClearSolarMask:matches?old.resource:null;
  if(!resource)return null;
  const contribution=this.contribution(state,now);
  const pair={cloudRGBA:rgba,resource,cloudVisual:capture.cloudVisual??null,cloudAuthority:capture.cloudAuthority,
   cloudStats:{maxCloudAlpha:capture.native.maxCloudAlpha,meanCloudAlpha:capture.native.meanCloudAlpha},capturedAt:now,
   gain:contribution.gain,contribution};
  return this.pairAdmissible(pair,state,now)?pair:null;
 }
 pair(state,now){
  if(!this.observe(state,now))return null;
  // Initial construction preserves the established first-paint admission. A
  // replacement scene has no compatible old pair; its new complete sky can
  // nevertheless publish immediately with exactly clear obstruction.
  if(!this.pairRecord){
   if(!this.hadPresentation)return null;
   const contribution=this.contribution(state,now,{held:true,clear:true});
   return {cloudRGBA:new Uint8ClampedArray(0),resource:nativeClearSolarMask,cloudStats:{maxCloudAlpha:0,meanCloudAlpha:0},held:true,capturedAt:now,deadline:now,gain:0,contribution};
  }
  if(this.pairHeldAt===null)this.pairHeldAt=now;
  const deadline=Math.min(this.pairRecord.deadline??Infinity,this.pairHeldAt+NATIVE_DISPLAY_PAIR_MS,(this.pairRecord.capturedAt??this.pairHeldAt)+NATIVE_DISPLAY_PAIR_MS);
  if(now>=deadline||!this.pairRetainable(state,now)){
   const contribution=this.contribution(state,now,{held:true,clear:true});
   return {cloudRGBA:new Uint8ClampedArray(0),resource:nativeClearSolarMask,cloudStats:{maxCloudAlpha:0,meanCloudAlpha:0},held:true,capturedAt:now,deadline,expired:true,gain:0,contribution};
  }
  const contribution=this.contribution(state,now,{held:true,deadline});
  return {...this.pairRecord,held:true,deadline,gain:contribution.gain,contribution};
 }
 bridgeNeeded(shown,now,preparingAt){
  // Preserve the ordinary short-decode path when the exact same sky is still
  // displayed. A newer complete sky, a transition, or a slow decode always
  // keeps publishing foreground; accepted jobs cannot erase this obligation.
  if(!this.record)return this.hadPresentation;
  return shown!==this.record.frame||!!this.ease||this.waitSince!==null||this.pairHeldAt!==null||
   Number.isFinite(preparingAt)&&now>preparingAt&&now-Math.min(preparingAt,this.record.at)>=200;
 }
 gasDeadline(state,now){
  const origin=this.from?.utcMs??this.record?.endpoint.utcMs;
  if(!Number.isFinite(origin))return Infinity;
  const rate=Math.abs(state.timeScale??1);return rate>0?now+Math.max(0,NATIVE_DISPLAY_GAS_AGE_MS-Math.abs(state.utcMs-origin))/rate:Infinity;
 }
 setTarget(lane,frame,job,state,now){
  const previous=this.target,endpoint=displayedEndpoint(frame,job),key=displayedOpticalKey(job),record=this.record;
  if(previous?.frame===frame&&previous.lane===lane)return;
  if(frame.nativeDisplay?.prepared&&previous?.job===job)return;
  const same=record&&nativeDisplayWeatherSame(record.weatherJob,job);
  const sameGoal=previous&&previous.key===key;
  const wasEasing=!!this.ease,resuming=this.forceResume;
  const holdingSame=same&&(!this.ease||this.ease.startedAt===null||now<=this.ease.startedAt);
  const wantsEase=record&&nativeSkyEaseAllowed(state)&&(!same||wasEasing&&!holdingSame||this.forceResume);
  const remaining=this.resumeRemaining??(wasEasing&&sameGoal&&this.ease?.startedAt!=null?Math.max(1,this.ease.endAt-now):displayEaseMs);
  this.revision++;this.ready=null;this.lastRequestKey=null;this.opticalSample=null;this.preparationFailure=null;
  this.target={lane,frame,job,endpoint,key};this.from=wantsEase?record.endpoint:null;
  this.ease=wantsEase?{startedAt:null,endAt:null,duration:Math.min(displayEaseMs,remaining),
   holdUntil:job.native.weatherAccepted===false?(this.weatherChangedAt??now)+displayHoldMs:-Infinity,
   fromAtmosphere:record.atmosphere,fromWeatherJob:record.weatherJob}:null;
  this.forceResume=false;this.resumeRemaining=null;
  if(holdingSame&&!resuming)this.ease=null;
  // A newly completed producer ends preparation wait, not the origin's age.
  this.waitSince=null;
 }
 weight(state,now){
  if(!this.ease)return 1;
  const deadline=this.gasDeadline(state,now);
  if(deadline<=now)return 1;
  if(this.ease.startedAt===null)return 0;
  const end=Math.min(this.ease.endAt,deadline),start=this.ease.startedAt;
  return nativeSkyEase((now-start)/Math.max(1,end-start));
 }
 tag(frame,job,metadata){
  const shown={...frame,job,utcMs:job.observer.utcMs,native:job.native,
   nativeDisplay:{prepared:true,epoch:this.epoch,revision:this.revision,stellarUtcMs:metadata.stellarUtcMs,
    gasOriginUtcMs:metadata.originUtcMs,gasTargetUtcMs:job.observer.utcMs,weight:metadata.weight,authority:'none (display only)'}};
  this.metadata.set(shown,{...metadata,epoch:this.epoch,revision:this.revision,job});
  return shown;
 }
 failPreparation(request,status){
  if(this.disposed||request.epoch!==this.epoch||request.revision!==this.revision||this.preparationFailure||!this.target)return;
  // A failed revision has no retry loop and no permission to freeze obsolete
  // weather indefinitely at fixed UTC. The complete producer is the bounded
  // degraded replacement, subject to the same stellar and final-write fences.
  // Only its successful commit can end the outstanding ease.
  this.preparationFailure=status;this.inflight=null;this.lastRequestKey=null;this.ready=null;
  this.listeners.get(this.target.lane)?.();
 }
 request(state,now,weight){
  const target=this.target;if(!target||this.preparationFailure)return;
  const client=this.ensureClient();
  const from=this.from??target.endpoint;
  client?.setEndpoints({epoch:this.epoch,revision:this.revision,from,to:target.endpoint});
  const changing=!!this.ease&&weight>0&&weight<1,bucket=Math.floor(state.utcMs/(changing?250:1000));
  if(!this.opticalSample||this.opticalSample.bucket!==bucket||this.opticalSample.changing!==changing||this.opticalSample.job.observer.utcMs<this.stellarFloor){
   const atmosphere=this.ease?nativeEaseAtmosphere(this.ease.fromAtmosphere,target.job.options.atmosphere,weight):target.job.options.atmosphere;
   this.opticalSample={bucket,changing,job:nativeJob(state,true),atmosphere};
  }
  const optical=this.opticalSample,key=[this.epoch,this.revision,weight,optical.job.observer.utcMs,this.stellarFloor].join('|');
  if(key===this.lastRequestKey)return;this.lastRequestKey=key;
  const epoch=this.epoch,revision=this.revision;
  const request={epoch,revision,weight,job:optical.job,visualAtmosphere:optical.atmosphere,isChanging:changing,stellarAfterUtcMs:this.stellarFloor};
  this.inflight=request;
  (client?client.request(request):Promise.resolve({status:'unavailable'})).then(reply=>{
   if(this.disposed||epoch!==this.epoch||revision!==this.revision||this.preparationFailure)return;
   if(reply.status!=='ready'){
    if(reply.status==='error'||reply.status==='unavailable')this.failPreparation(request,reply.status);
    return;
   }
   const result=reply.result;if(result.stellarUtcMs<this.stellarFloor)return;
   // Preview planes are lazy. Do not materialize a full old plane merely to
   // overwrite it with the independently prepared worker plane immediately.
   const raster={};
   for(const key of Object.keys(target.frame.raster))if(!Object.hasOwn(result.raster,key))raster[key]=target.frame.raster[key];
   Object.assign(raster,result.raster);
   if(target.lane==='preview')raster.starPreview={utcMs:result.stellarUtcMs,quality:result.stellarQuality};
   const prepared={...target.frame,raster,sources:result.sources,rgba:raster.encodedRGBA,atmosphereRGBA:raster.gasRGBA,
    visualAtmosphere:result.stellarAtmosphere,visualWeatherJob:weight===1?target.job:weight===0?this.ease?.fromWeatherJob:null};
   const originUtcMs=weight===1?target.endpoint.utcMs:Math.min(from.utcMs,target.endpoint.utcMs);
   this.ready=this.tag(prepared,target.job,{stellarUtcMs:result.stellarUtcMs,originUtcMs,weight,atmosphere:result.stellarAtmosphere,
    weatherJob:prepared.visualWeatherJob,endpoint:displayedEndpoint(prepared,target.job,originUtcMs)});
   this.inflight=null;this.listeners.get(target.lane)?.();
  }).catch(error=>{this.errors.push(String(error?.message??error));this.errors=this.errors.slice(-4);this.failPreparation(request,'error');});
 }
 offer(lane,frame,job,state,now,{resume=false}={}){
  const requestedLane=lane;
  if(!this.observe(state,now)||state.paused||!frame?.raster||!job)return null;
  if(resume&&this.pausedAt!==null)this.resume(state,now);
  if(!nativeResultCurrent(job,state)){
   const record=this.record;
   return record&&this.retain(job,state,now)?this.tag(record.frame,job,{stellarUtcMs:record.stellarUtcMs,
    originUtcMs:record.endpoint.utcMs,weight:0,atmosphere:record.atmosphere,weatherJob:record.weatherJob,
    endpoint:record.endpoint,waiting:true}):null;
  }
  // Both hosts may offer while a refined preparation is pending. A covered
  // preview must not replace that same accepted target on every paint. It
  // remains a foreground publisher of this one intention until refinement
  // commits. A fresh restoring/age-fence preview can always take over.
  const preferred=this.target;
  if(lane==='preview'&&preferred?.lane==='refined'&&!resume&&!this.forceResume&&this.record&&
     nativeResultCurrent(preferred.job,state)&&preferred.job.native.identity===job.native.identity&&
     Math.abs(state.utcMs-this.record.endpoint.utcMs)<NATIVE_DISPLAY_GAS_AGE_MS&&state.utcMs-this.record.stellarUtcMs<NATIVE_DISPLAY_GAS_AGE_MS){
   lane=preferred.lane;frame=preferred.frame;job=preferred.job;
  }
  if(frame.nativeDisplay?.prepared&&this.target?.job===job)frame=this.target.frame;
  this.setTarget(lane,frame,job,state,now);
  const stellarUtcMs=displayedStarUtc(frame,job);
  if(!this.record||(!this.ease||this.preparationFailure)&&stellarUtcMs>=this.stellarFloor){
   const metadata={epoch:this.epoch,revision:this.revision,job,stellarUtcMs,originUtcMs:job.observer.utcMs,weight:1,
    atmosphere:job.options.atmosphere,weatherJob:job,endpoint:displayedEndpoint(frame,job)};
   if(requestedLane!==lane)return this.tag(frame,job,metadata);
   this.metadata.set(frame,metadata);
   return frame; // untouched ordinary arithmetic, cadence and bytes
  }
  const weight=this.weight(state,now);
  if(weight===1&&this.from&&Math.abs(state.utcMs-this.from.utcMs)>=NATIVE_DISPLAY_GAS_AGE_MS){
   this.ease=null;this.from=null;this.ready=null;
   if(stellarUtcMs>=this.stellarFloor){
    this.metadata.set(frame,{epoch:this.epoch,revision:this.revision,job,stellarUtcMs,originUtcMs:job.observer.utcMs,weight:1,atmosphere:job.options.atmosphere,weatherJob:job,endpoint:displayedEndpoint(frame,job)});
    return frame;
   }
  }
  this.request(state,now,weight);
  if(this.ready){
   const m=this.metadata.get(this.ready);
   if(m?.revision===this.revision&&m.stellarUtcMs>=this.stellarFloor&&Math.abs(state.utcMs-m.originUtcMs)<NATIVE_DISPLAY_GAS_AGE_MS)return this.ready;
  }
  const record=this.record;
  if(record&&Math.abs(state.utcMs-record.endpoint.utcMs)<NATIVE_DISPLAY_GAS_AGE_MS&&state.utcMs-record.stellarUtcMs<=NATIVE_DISPLAY_GAS_AGE_MS){
   return this.tag(record.frame,job,{stellarUtcMs:record.stellarUtcMs,originUtcMs:record.endpoint.utcMs,weight:0,
    atmosphere:record.atmosphere,weatherJob:record.weatherJob,endpoint:record.endpoint,waiting:true});
  }
  return null;
 }
 // The restoring task can cheaply reproject the existing bright preview at
 // the current instant. Only its stellar/celestial plane changes; the gas
 // endpoint, its original age and the unfinished ease stay with this owner.
 reproject(shown,joined,job,state,now){
  const m=this.metadata.get(shown);
  if(!m||m.epoch!==this.epoch||m.revision!==this.revision||!nativeResultCurrent(job,state)||
     job.observer.utcMs<this.stellarFloor||!joined?.raster)return null;
  return this.tag(joined,job,{...m,job,stellarUtcMs:job.observer.utcMs,endpoint:{...m.endpoint,
   ...(joined.atmosphereRGBA?{gasRGBA:joined.atmosphereRGBA,gasLinear:undefined}:{})}});
 }
 admissible(shown,job,state,now){
  if(!shown||!job||state.paused||!this.observe(state,now))return false;
  const m=this.metadata.get(shown);
  if(!m||m.epoch!==this.epoch||m.revision!==this.revision)return false;
  if(!nativeResultCurrent(job,state)&&!this.retain(job,state,now))return false;
  return m.stellarUtcMs>=this.stellarFloor&&Math.abs(state.utcMs-m.stellarUtcMs)<=NATIVE_DISPLAY_GAS_AGE_MS&&Math.abs(state.utcMs-m.originUtcMs)<=NATIVE_DISPLAY_GAS_AGE_MS;
 }
 commit(lane,shown,job,pair,state,now,{held=false}={}){
  if(!this.admissible(shown,job,state,now)||!this.pairAdmissible(pair,state,now,{held}))return false;
  const m=this.metadata.get(shown);
  this.hadPresentation=true;
  this.stellarFloor=m.stellarUtcMs;
  this.record={lane,frame:shown,job,endpoint:m.endpoint,stellarUtcMs:m.stellarUtcMs,atmosphere:m.atmosphere,weatherJob:m.weatherJob,at:now};
  if(pair?.resource){
   const contribution=pair.contribution??{gain:1,mode:'steady'};
   this.pairRecord={cloudRGBA:pair.cloudRGBA,resource:pair.resource,cloudAuthority:pair.cloudAuthority??(held?this.pairRecord?.cloudAuthority:null),
    cloudStats:pair.cloudStats??(held?this.pairRecord?.cloudStats:null),cloudVisual:pair.cloudVisual??null,
    gain:contribution.gain,gainMode:contribution.mode,gainAt:now,
    deadline:held?pair.deadline??this.pairRecord?.deadline:undefined,
    capturedAt:pair.capturedAt??(held?this.pairRecord?.capturedAt:now)??now};
   // The scalar receipt still names the actual BASE painting. Its contribution
   // is separately disclosed here; coverage/density/geometry are never scaled.
   const visual=this.window.SalahNativeSkyHost?.publishCloudVisual?.(this.pairRecord.cloudVisual??null,now,{clear:isNativeClearSolarMask(pair.resource),held,presentationGain:contribution.gain});
   if(visual)this.pairRecord.cloudVisual=visual;
   if(held||contribution.gain===1)this.pairRecovery=null;
   else if(this.pairRecovery){this.pairRecovery.startedAt+=Math.max(0,now-contribution.at);this.pairRecovery.pending=null;}
   else this.pairRecovery={from:contribution.gain,startedAt:now,pending:null};
   this.pairSerial++;
   if(!held)this.pairHeldAt=null;
   else if(this.pairHeldAt===null)this.pairHeldAt=now;
  }
  if(this.ease&&!m.waiting){
   if(m.weight>=1){this.ease=null;this.from=null;}
   else if(this.ease.startedAt===null){
    const deadline=this.gasDeadline(state,now),end=Math.min(Math.max(now,this.ease.holdUntil)+this.ease.duration,deadline);
    this.ease.startedAt=Math.min(Math.max(now,this.ease.holdUntil),Math.max(now,end-this.ease.duration));this.ease.endAt=end;
   }
  }
  return true;
 }
 get state(){
  return {epoch:this.epoch,revision:this.revision,owner:this.record?.lane??null,stellarUtcMs:this.record?.stellarUtcMs??null,
   gasOriginUtcMs:this.record?.endpoint.utcMs??null,gasTargetUtcMs:this.target?.job.observer.utcMs??null,
   transition:this.ease?{startedAt:this.ease.startedAt,endAt:this.ease.endAt}:null,
   phase:this.ease?(this.ease.startedAt===null?'preparing':this.record?.at<this.ease.startedAt?'holding':'easing'):this.waitSince!==null?'preparing':this.record?'steady':'empty',
   pairHeldAt:this.pairHeldAt,pairDeadline:this.pairHeldAt===null?null:Math.min(this.pairRecord?.deadline??Infinity,this.pairHeldAt+NATIVE_DISPLAY_PAIR_MS,(this.pairRecord?.capturedAt??this.pairHeldAt)+NATIVE_DISPLAY_PAIR_MS),
   pairGain:this.pairRecord?.gain??null,pairGainMode:this.pairRecord?.gainMode??null,
   pairBaseAlpha:this.pairRecord?.cloudStats??null,pairEffectiveAlpha:this.pairRecord?.cloudStats?{
    maxCloudAlpha:this.pairRecord.cloudStats.maxCloudAlpha*this.pairRecord.gain,meanCloudAlpha:this.pairRecord.cloudStats.meanCloudAlpha*this.pairRecord.gain}:null,
   retainedEndpoints:(this.record?1:0)+(this.from?1:0)+(this.target?1:0),prepared:!!this.ready,
   worker:this.client?.state??null,preparationFailure:this.preparationFailure,authority:'none (display only)',errors:[...this.errors]};
 }
 dispose(){if(this.disposed)return;this.reset('disposed');this.disposed=true;this.client?.dispose();this.client=null;this.pack=null;this.listeners.clear();}
}
export function getNativeDisplayedSky(windowObject){
 return windowObject.SalahSkyDisplay??(windowObject.SalahSkyDisplay=new NativeDisplayedSky(windowObject));
}
