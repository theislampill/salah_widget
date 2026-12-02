import {nativeIdentity,nativeJob,nativeResultCurrent,nativeWeatherOnlyMove,nativeDisplayWeatherSame,nativeEaseAtmosphere,nativeSkyEase,nativeSkyEaseAllowed} from './native-contract.mjs';
import {nativeClearSolarMask,isNativeClearSolarMask,nativeSolarMaskAtGain} from './native-composition.mjs';
import {NativeDisplayLightJoin} from './native-display-light.mjs';
import {NativeDisplayGas} from './native-display-gas.mjs';

export const NATIVE_DISPLAY_PAIR_MS=5000,NATIVE_DISPLAY_GAS_AGE_MS=30000;
const displayHoldMs=5000,displayEaseMs=3000;
function displayedStellarMetadata(stellar){return {stellar,stellarUtcMs:stellar?.utcMs,stellarQuality:stellar?.quality??null,
 stellarSource:stellar?.kind??null,stellarAtmosphere:stellar?.atmosphere??null};}
function displayedStellarLight(stellar){return {stellarLinear:stellar.linear,stellarUtcMs:stellar.utcMs,stellarQuality:stellar.quality,
 sources:stellar.sources,physicalState:stellar.physicalState,atmosphere:stellar.atmosphere,drawn:stellar.drawn};}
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
 * Catalogue sampling remains in the dedicated worker. The exact authored gas
 * display operator is shared with a bounded UI join of already admitted light.
 *
 * offer prepares an intention; commit alone changes displayed values. Endpoints
 * whitelist flat arrays and preserve the oldest contributing UTC. The fixed
 * slots below never contain nativeTransition.source or another displayed record.
 */
export class NativeDisplayedSky{
 constructor(windowObject){
  this.window=windowObject;this.epoch=0;this.revision=0;this.identity=null;this.lastUtc=null;
  this.record=null;this.target=null;this.from=null;this.ease=null;this.ready=null;
  this.waitingTarget=null;this.latestProducer=null;this.lightJoin=new NativeDisplayLightJoin();
  this.gasProgress=null;this.gasSerial=0;this.gasSequence=0;this.gasOperator=new NativeDisplayGas();
  this.diffuseRestoring=false;this.diffuseReturn=null;this.diffuseSerial=0;
  this.waitSince=null;this.weatherChangedAt=null;this.pairRecord=null;this.pairHeldAt=null;
  this.pairSerial=0;this.pairRecovery=null;this.contributions=new WeakSet();
  this.stellarFloor=-Infinity;this.pausedAt=null;this.resumeRemaining=null;this.forceResume=false;
  this.client=null;this.pack=null;this.inflight=null;this.lastRequestKey=null;this.opticalSample=null;this.preparationFailure=null;
  this.metadata=new WeakMap();this.stellarSamples=new WeakSet();this.listeners=new Map();this.disposed=false;this.errors=[];this.hadPresentation=false;
 }
 listen(lane,callback){this.listeners.set(lane,callback);return ()=>{if(this.listeners.get(lane)===callback)this.listeners.delete(lane);};}
 reset(reason='scene changed'){
  this.epoch++;this.revision++;this.identity=null;this.lastUtc=null;this.record=null;this.target=null;this.from=null;this.ease=null;this.ready=null;
  this.waitSince=null;this.weatherChangedAt=null;this.pairRecord=null;this.pairHeldAt=null;this.stellarFloor=-Infinity;
  this.pairSerial++;this.pairRecovery=null;this.contributions=new WeakSet();
  this.pausedAt=null;this.resumeRemaining=null;this.forceResume=false;this.inflight=null;this.lastRequestKey=null;this.opticalSample=null;this.preparationFailure=null;
  this.waitingTarget=null;this.latestProducer=null;this.lightJoin.clear();
  this.diffuseRestoring=false;this.diffuseReturn=null;this.diffuseSerial++;
  this.gasProgress=null;this.gasSerial++;this.gasOperator.clear();
  this.stellarSamples=new WeakSet();this.client?.invalidate(this.epoch);this.reason=reason;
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
  this.pausedAt=now;this.resumeRemaining=this.gasProgress&&!this.gasProgress.completed?
   Math.max(1,this.gasProgress.duration-this.gasProgress.elapsed):this.ease?.startedAt==null?null:Math.max(0,this.ease.endAt-now);
  this.gasProgress=null;this.gasSerial++;this.gasOperator.clear();
  this.pairRecovery=null;
  this.epoch++;this.revision++;this.ready=null;this.inflight=null;this.lastRequestKey=null;this.preparationFailure=null;
  this.waitingTarget=null;this.latestProducer=null;this.lightJoin.clear();
  if(this.diffuseReturn){this.diffuseReturn.pending=null;this.diffuseReturn.lastAt=null;}
  this.client?.invalidate(this.epoch);
 }
 resume(state,now){
  if(!this.observe(state,now))return;
  const hidden=this.pausedAt===null?0:now-this.pausedAt;
  if(hidden>displayHoldMs||this.record&&Math.abs(state.utcMs-this.record.endpoint.utcMs)>=NATIVE_DISPLAY_GAS_AGE_MS){
   this.record=null;this.from=null;this.ease=null;this.resumeRemaining=null;
  }else if(this.ease?.startedAt!=null){this.ease.startedAt+=hidden;this.ease.endAt+=hidden;}
  this.pausedAt=null;this.target=null;this.ready=null;this.forceResume=true;this.lastRequestKey=null;
  this.gasProgress=null;this.gasSerial++;this.gasOperator.clear();
  this.waitingTarget=null;this.latestProducer=null;this.lightJoin.clear();
  this.diffuseRestoring=this.hadPresentation;
  if(this.diffuseReturn)this.diffuseReturn.lastAt=now;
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
    if(recovery.pending){
     const pending=recovery.pending;
     if(pending.epoch!==this.epoch||pending.serial===this.pairSerial)return pending;
     // A successful held bridge supersedes the receipt, not this uncommitted
     // numerical step. Preserve its preparation time so failed writes cannot
     // spend recovery time; the original stale receipt remains inadmissible.
     const rebound=Object.freeze({...pending,serial:this.pairSerial});
     this.contributions.add(rebound);return recovery.pending=rebound;
    }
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
 issueStellar({identity=null,utcMs,quality=null,kind,linear,sources=null,physicalState=null,atmosphere=null,drawn=null}){
  if(!Number.isFinite(utcMs))return null;
  const stellar=Object.freeze({identity:typeof identity==='string'?identity:null,utcMs,quality,kind,linear,sources,physicalState,atmosphere,drawn});
  this.stellarSamples.add(stellar);return stellar;
 }
 producerStellar(lane,frame,job,sample=null){
  const old=this.metadata.get(frame);if(old?.stellar&&this.stellarSamples.has(old.stellar))return old.stellar;
  if(frame.nativeDisplay?.prepared)return null;
  const r=frame.raster,producerJob=old?.producerJob??frame.job??job;
  // A bright tuple crosses the existing host boundary explicitly. Another
  // bundle's private WeakMap is neither visible nor an authority substitute.
  const valid=sample&&sample.linear===r.stellarLinear&&sample.utcMs===r.starPreview?.utcMs&&
   sample.quality===r.starPreview?.quality&&sample.identity===producerJob.native?.identity;
  const stellar=this.issueStellar(valid?{...sample,kind:'bright-preview'}:{identity:r.starPreview?null:producerJob.native?.identity,
   utcMs:r.starPreview?.utcMs??producerJob.observer.utcMs,quality:r.starPreview?null:lane==='refined'&&frame.catalogue?'registered-catalogue-direct-stars':null,
   kind:r.starPreview?'unbound-bright-preview':'atmospheric-producer',linear:r.stellarLinear,sources:frame.sources??null,
   physicalState:r.physicalState??null,atmosphere:r.atmosphere??null,drawn:r.drawn??null});
  this.metadata.set(frame,{...old,producerJob,...displayedStellarMetadata(stellar)});return stellar;
 }
 stellarCurrent(stellar,state){
  return !!stellar&&this.stellarSamples.has(stellar)&&stellar.identity===this.identity&&stellar.utcMs>=this.stellarFloor&&
   Math.abs(state.utcMs-stellar.utcMs)<NATIVE_DISPLAY_GAS_AGE_MS;
 }
 stellarAdmissible(shown,m,state){
  const stellar=m.stellar,r=shown.raster;
  if(!stellar||!this.stellarSamples.has(stellar)||!displayedCompatible(stellar.identity,this.identity)||
     m.stellarUtcMs!==stellar.utcMs||m.stellarQuality!==stellar.quality||r.stellarLinear!==stellar.linear||
     stellar.utcMs<this.stellarFloor||Math.abs(state.utcMs-stellar.utcMs)>NATIVE_DISPLAY_GAS_AGE_MS)return false;
  if(m.gasIntent?.kind==='terminal'&&!this.stellarCurrent(stellar,state))return false;
  // Raw bright frames keep their original byte/object path. The explicitly
  // transferred actual tuple binds their source positions and optics; joined
  // frames expose the same tuple directly through the selected raster.
  if(!shown.nativeDisplay?.prepared&&m.brightSample)return m.brightSample.linear===stellar.linear&&
   m.brightSample.sources===stellar.sources&&m.brightSample.physicalState===stellar.physicalState&&m.brightSample.atmosphere===stellar.atmosphere;
  return (shown.sources??null)===stellar.sources&&(r.physicalState??null)===stellar.physicalState&&
   (r.atmosphere??null)===stellar.atmosphere&&(r.drawn??null)===stellar.drawn;
 }
 captureProducer(lane,frame,job,state,sample=null){
  const stellar=this.producerStellar(lane,frame,job,sample),r=frame?.raster,producerJob=this.metadata.get(frame)?.producerJob??job;
  if(frame?.nativeDisplay?.prepared||!stellar?.linear||!stellar.quality||!nativeResultCurrent(producerJob,state))return stellar;
  const previous=this.latestProducer;
  if(previous&&previous.stellar.utcMs>stellar.utcMs&&nativeResultCurrent(previous.job,state))return stellar;
  this.latestProducer={job:producerJob,stellar,diffusePhysicalLinear:r.diffusePhysicalLinear??null,
   diffuseUtcMs:r.diffusePhysicalLinear?producerJob.observer.utcMs:null};
  return stellar;
 }
 currentProducer(state){
  const p=this.latestProducer;
  return p&&nativeResultCurrent(p.job,state)&&Math.abs(state.utcMs-p.job.observer.utcMs)<NATIVE_DISPLAY_GAS_AGE_MS?p:null;
 }
 currentStellarDonor(state,extra=null){
  let donor=null;
  for(const stellar of [extra,this.target?.stellar,this.currentProducer(state)?.stellar,this.record?.stellar,this.ready&&this.metadata.get(this.ready)?.stellar])
   if(this.stellarCurrent(stellar,state)&&(!donor||stellar.utcMs>donor.utcMs))donor=stellar;
  return donor;
 }
 gasReplacementCurrent(state){return !!this.target&&nativeResultCurrent(this.target.job,state)&&!!this.currentStellarDonor(state);}
 gasPolicy(state){
  const active=this.gasProgress;if(!active||this.waitingTarget||!this.target)return null;
  if(active.completed)return {kind:active.committed.kind,reason:active.committed.reason};
  const reason=active.modeExit||!nativeSkyEaseAllowed(state)?'mode-exit':
   Math.abs(state.utcMs-active.from.utcMs)>=NATIVE_DISPLAY_GAS_AGE_MS?'age-fence':this.preparationFailure?'worker-'+this.preparationFailure:null;
  return reason?{kind:this.gasReplacementCurrent(state)?'terminal':'hold',reason}:{kind:'ease',reason:null};
 }
 gasIntent(state,now){
  const active=this.gasProgress,policy=this.gasPolicy(state);if(!policy)return null;
  if(active.completed)return active.committed;
  if(active.pending?.kind===policy.kind&&active.pending.reason===policy.reason)return active.pending;
  if(policy.kind!=='ease')active.suspended=true;
  const elapsed=policy.kind==='terminal'?active.duration:policy.kind==='hold'||active.suspended?active.elapsed:
   Math.min(active.duration,active.elapsed+(active.lastAt===null?0:Math.max(0,now-Math.max(active.lastAt,this.ease.holdUntil))));
  const weight=policy.kind==='terminal'?1:policy.kind==='hold'?active.committed?.weight??0:nativeSkyEase(elapsed/active.duration);
  let sample;
  if(policy.kind==='ease')sample=this.gasOperator.at({epoch:active.epoch,revision:active.revision,
   width:active.width,height:active.height,from:active.from,to:active.to},weight);
  else{
   const source=policy.kind==='hold'?this.record:this.target,endpoint=source.endpoint,r=source.frame.raster;
   // A terminal/held sample is already produced light. Keep exact bytes and
   // original UTC; neither its enclosing frame nor its ancestors enter intent.
   const gas=r.skyBackgroundLinear??this.gasOperator.at({epoch:active.epoch,revision:active.revision,
    width:active.width,height:active.height,from:endpoint,to:endpoint},1).gasLinear;
   sample=Object.freeze({gasLinear:gas,gasRGBA:source.frame.atmosphereRGBA??r.gasRGBA??null,exposure:r.effectiveExposure,
    weight,originUtcMs:endpoint.utcMs,targetUtcMs:active.to.utcMs});
  }
  // Every active/terminal route issues the same endpoint-bound intention. A
  // failed write cannot spend it; policy selects data, never an admission bypass.
  return active.pending=Object.freeze({epoch:active.epoch,revision:active.revision,serial:active.serial,sequence:++this.gasSequence,
   from:active.from,to:active.to,kind:policy.kind,reason:policy.reason,elapsed,weight,at:now,sample});
 }
 gasAdmissible(shown,m,state){
  const active=this.gasProgress,intent=m.gasIntent;if(!active)return !intent;
  const policy=this.gasPolicy(state);
  if(!policy||!intent||intent.epoch!==this.epoch||intent.revision!==this.revision||intent.serial!==active.serial||
     intent.from!==active.from||intent.to!==active.to||intent.kind!==policy.kind||intent.reason!==policy.reason||
     intent.weight<(active.committed?.weight??0)||intent!==active.pending&&intent!==active.committed)return false;
  if(!nativeSkyEaseAllowed(state)&&intent.weight!==1)return false;
  const sample=intent.sample;
  return shown.raster.skyBackgroundLinear===sample.gasLinear&&shown.raster.effectiveExposure===sample.exposure&&
   (!sample.gasRGBA||(shown.atmosphereRGBA??shown.raster.gasRGBA)===sample.gasRGBA)&&
   m.endpoint.gasLinear===sample.gasLinear&&m.endpoint.exposure===sample.exposure&&
   m.weight===intent.weight&&m.originUtcMs===sample.originUtcMs&&m.endpoint.utcMs===sample.originUtcMs&&
   Math.abs(state.utcMs-m.originUtcMs)<NATIVE_DISPLAY_GAS_AGE_MS;
 }
 commitGas(m,state,now){
  const active=this.gasProgress,intent=m.gasIntent;
  if(!active||!intent||intent!==active.pending)return;
  if(intent.kind==='ease'&&this.ease.startedAt===null&&intent.weight!==1){
   const start=Math.max(now,this.ease.holdUntil),deadline=this.gasDeadline(state,now);
   active.duration=Math.min(active.duration,Math.max(1,deadline-start));
  }
  active.elapsed=intent.elapsed;active.lastAt=now;active.committed=intent;active.pending=null;
  if(intent.kind==='terminal'||intent.kind==='ease'&&intent.weight===1){active.completed=true;this.ease=null;this.from=null;}
  else if(this.ease&&(intent.kind==='ease'||this.ease.startedAt!==null)){
   const end=Math.min(Math.max(now,this.ease.holdUntil)+active.duration-active.elapsed,this.gasDeadline(state,now));
   this.ease.startedAt=end-active.duration;this.ease.endAt=end;
  }
  if(intent.kind==='ease')active.suspended=false;
 }
 presentGas(frame,state,now){
  const m=frame&&this.metadata.get(frame);
  return m&&this.gasProgress&&!m.waitingForAtmosphere?this.joinProducer(frame,m.job,m,state,now):frame;
 }
 joinProducer(frame,job,metadata,state,now){
  const p=this.currentProducer(state),r=frame.raster,base=metadata.stellar;
  const gasIntent=metadata.waitingForAtmosphere?null:this.gasIntent(state,now),sample=gasIntent?.sample;
  // One actual descriptor survives every wrapper. A logical target job never
  // grants old-weather stars current-donor authority, even at the same UTC.
  let stellar=gasIntent?.kind==='terminal'?this.currentStellarDonor(state,base):gasIntent?.kind==='hold'?this.record?.stellar:base;
  if(!gasIntent||gasIntent.kind==='ease'){
   const donor=p?.stellar;
   if(this.stellarCurrent(donor,state)&&(!stellar||!stellar.identity||donor.utcMs>stellar.utcMs||donor.utcMs===stellar.utcMs&&donor.identity!==stellar.identity))stellar=donor;
  }
  if(!stellar||stellar.utcMs<this.stellarFloor)return null;
  const useStars=stellar!==base;
  const diffuse=metadata.waitingForAtmosphere?null:p?p.diffusePhysicalLinear:gasIntent?.kind==='hold'?null:r.diffusePhysicalLinear??null;
  const diffuseUtcMs=diffuse?(p?.diffuseUtcMs??metadata.diffuseUtcMs):null;
  const frameDiffuseUtc=metadata.diffuseUtcMs??(!frame.nativeDisplay?.prepared&&r.diffusePhysicalLinear?job.observer.utcMs:null);
  const replaceDiffuse=diffuse!==(r.diffusePhysicalLinear??null)||diffuseUtcMs!==frameDiffuseUtc;
  const gasChanged=sample&&(r.skyBackgroundLinear!==sample.gasLinear||r.effectiveExposure!==sample.exposure||
   sample.gasRGBA&&(frame.atmosphereRGBA??r.gasRGBA)!==sample.gasRGBA);
  const gasAtmosphere=gasIntent?(gasIntent.kind==='hold'?this.record.atmosphere:
   gasIntent.kind==='terminal'?this.target.job.options.atmosphere:nativeEaseAtmosphere(this.gasProgress.fromAtmosphere,this.target.job.options.atmosphere,gasIntent.weight)):metadata.atmosphere;
  const weatherJob=gasIntent?(gasIntent.kind==='hold'?this.record.weatherJob:
   gasIntent.weight===1?this.target.job:gasIntent.weight===0?this.gasProgress.fromWeatherJob:null):metadata.weatherJob;
  const next={...metadata,...displayedStellarMetadata(stellar),diffuseUtcMs,atmosphere:gasAtmosphere,weatherJob,
   ...(gasIntent?{gasIntent,waiting:gasIntent.kind==='hold',weight:gasIntent.weight,originUtcMs:sample.originUtcMs,gasTargetUtcMs:sample.targetUtcMs,
    endpoint:{utcMs:sample.originUtcMs,exposure:sample.exposure,gasLinear:sample.gasLinear,diffuseLinear:diffuse,atmosphere:gasAtmosphere}}:
    {endpoint:{...metadata.endpoint,diffuseLinear:diffuse}})};
  if(!useStars&&!replaceDiffuse&&!gasChanged){
   if(!gasIntent||metadata.gasIntent===gasIntent)return frame;
   // A complete producer already has these exact pixels. Binding the common
   // intention in the existing metadata owner preserves its object and bytes.
   if(!frame.nativeDisplay?.prepared){this.metadata.set(frame,{...next,epoch:this.epoch,revision:this.revision,job});return frame;}
   return this.tag(frame,job,next);
  }
  const joined=this.lightJoin.join({width:r.width,height:r.height,gasLinear:sample?.gasLinear??r.skyBackgroundLinear??null,
   gasRGBA:sample?sample.gasRGBA??null:frame.atmosphereRGBA??r.gasRGBA??null,effectiveExposure:sample?.exposure??r.effectiveExposure,...displayedStellarLight(stellar),
   diffusePhysicalLinear:diffuse,diffuseUtcMs,diffusePresentationGain:diffuse?this.diffuseIntent(state,now)?.gain??1:1});
  const raster={};for(const key of Object.keys(r))if(!Object.hasOwn(joined.raster,key))raster[key]=r[key];Object.assign(raster,joined.raster);
  if(r.starPreview)raster.starPreview={utcMs:stellar.utcMs,quality:stellar.quality};
  return this.tag({...frame,raster,sources:stellar.sources,rgba:raster.encodedRGBA,atmosphereRGBA:raster.gasRGBA,
   visualAtmosphere:stellar.atmosphere,visualWeatherJob:weatherJob},job,next);
 }
 diffuseIntent(state,now){
  const active=this.diffuseReturn;if(!active)return null;
  if(active.pending&&nativeSkyEaseAllowed(state)===active.pending.easing)return active.pending;
  const easing=nativeSkyEaseAllowed(state),elapsed=easing?Math.min(displayEaseMs,active.elapsed+(active.lastAt===null?0:Math.max(0,now-active.lastAt))):displayEaseMs;
  return active.pending={serial:active.serial,elapsed,gain:nativeSkyEase(elapsed/displayEaseMs),easing};
 }
 presentDiffuse(frame,state,now){
  const r=frame?.raster,m=frame&&this.metadata.get(frame),active=this.diffuseReturn;
  if(!m||!r?.diffusePhysicalLinear)return frame;
  // A held outgoing record can remain exactly what was painted; it cannot
  // advance current-diffuse arrival while the atmospheric producer is absent.
  const intent=active?(m.waitingForAtmosphere?active.committed:this.diffuseIntent(state,now)):null;
  if(active&&!intent)return frame;
  // Once arrival completes, its old worker replies carry no permission to
  // restore a fractional contribution. Inactive presentation is exactly one.
  const gain=intent?.gain??1;
  if(!active&&(r.diffusePresentationGain??1)===gain)return frame;
  let presented=frame;
  if((r.diffusePresentationGain??1)!==gain){
   const joined=this.lightJoin.join({width:r.width,height:r.height,gasLinear:r.skyBackgroundLinear??null,
    gasRGBA:frame.atmosphereRGBA??r.gasRGBA??null,effectiveExposure:r.effectiveExposure,
    ...displayedStellarLight(m.stellar),
    diffusePhysicalLinear:r.diffusePhysicalLinear,diffuseUtcMs:m.diffuseUtcMs??r.diffuseUtcMs??m.job.observer.utcMs,diffusePresentationGain:gain});
   const raster={};for(const key of Object.keys(r))if(!Object.hasOwn(joined.raster,key))raster[key]=r[key];Object.assign(raster,joined.raster);
   presented={...frame,raster,sources:m.stellar.sources,rgba:raster.encodedRGBA,atmosphereRGBA:raster.gasRGBA};
  }
  return this.tag(presented,m.job,{...m,diffuseUtcMs:m.diffuseUtcMs??r.diffuseUtcMs??m.job.observer.utcMs,diffuseIntent:intent});
 }
 diffuseAdmissible(shown,m,state){
  if(!shown.raster.diffusePhysicalLinear)return true;
  const gain=shown.raster.diffusePresentationGain??1,active=this.diffuseReturn,intent=m.diffuseIntent;
  if(!nativeSkyEaseAllowed(state)&&gain!==1)return false;
  if(!active)return gain===1&&(!intent||intent.serial===this.diffuseSerial);
  return !!intent&&intent.serial===active.serial&&gain===intent.gain&&
   (intent===active.pending||intent===active.committed);
 }
 commitDiffuse(shown,m,state,now){
  if(!shown.raster.diffusePhysicalLinear){
   if(this.diffuseRestoring&&m.restoringOmission||this.diffuseReturn){
    this.diffuseReturn={serial:++this.diffuseSerial,elapsed:0,lastAt:null,pending:null,committed:null};
   }
   return;
  }
  const active=this.diffuseReturn;
  if(active&&m.diffuseIntent===active.pending){
   active.elapsed=active.pending.elapsed;active.lastAt=now;active.committed=active.pending;active.pending=null;
   if(active.committed.gain===1){this.diffuseReturn=null;this.diffuseRestoring=false;}
  }else if(!active)this.diffuseRestoring=false;
 }
 requestWaiting(lane,state,now){
  if(!this.waitingTarget||this.waitingTarget.job.native.identity!==this.identity){
   const job=nativeJob(state,true),endpoint={...this.record.endpoint,diffuseLinear:null};
   this.revision++;this.ready=null;this.lastRequestKey=null;this.opticalSample=null;this.preparationFailure=null;
   this.waitingTarget={lane,frame:this.record.frame,job,endpoint,waiting:true};
   this.gasProgress=null;this.gasSerial++;this.gasOperator.clear();this.ease=null;this.from=null;
  }
  this.request(state,now,0);
 }
 setTarget(lane,frame,job,state,now,stellar=this.metadata.get(frame)?.stellar){
  const previous=this.target,endpoint=displayedEndpoint(frame,job),key=displayedOpticalKey(job),record=this.record;
  // Advancing mode is intentionally outside the producer identity. It still
  // retires a fractional display intention, even for the same producer object.
  const modeExit=!!this.ease&&!nativeSkyEaseAllowed(state);
  if(previous?.frame===frame&&previous.lane===lane&&!modeExit)return;
  if(frame.nativeDisplay?.prepared&&previous?.job===job&&!modeExit)return;
  const same=record&&nativeDisplayWeatherSame(record.weatherJob,job);
  const sameGoal=previous&&previous.key===key;
  // Keep a compatible pending gas goal long enough for a delayed reply to
  // arrive. Newer producers still advance the separate stellar/diffuse slot.
  // Scene, optical, mode, lifecycle and original-age fences remain unchanged.
  if(previous&&!this.waitingTarget&&!this.forceResume&&!this.preparationFailure&&this.inflight&&this.ease&&sameGoal&&previous.lane===lane&&
     nativeSkyEaseAllowed(state)&&nativeResultCurrent(previous.job,state)&&
     Math.abs(state.utcMs-(this.from?.utcMs??record.endpoint.utcMs))<NATIVE_DISPLAY_GAS_AGE_MS)return;
  const wasEasing=!!this.ease,resuming=this.forceResume;
  const holdingSame=same&&(!this.ease||this.ease.startedAt===null||now<=this.ease.startedAt);
  const wantsEase=record&&nativeSkyEaseAllowed(state)&&(!same||wasEasing&&!holdingSame||this.forceResume);
  const remaining=this.resumeRemaining??(wasEasing&&sameGoal&&this.ease?.startedAt!=null?
   this.gasProgress&&(this.gasProgress.pending||this.gasProgress.suspended)?Math.max(1,this.gasProgress.duration-this.gasProgress.elapsed):Math.max(1,this.ease.endAt-now):displayEaseMs);
  this.revision++;this.ready=null;this.lastRequestKey=null;this.opticalSample=null;this.preparationFailure=null;
  this.waitingTarget=null;this.target={lane,frame,job,endpoint,key,stellar};this.from=wantsEase?record.endpoint:null;
  this.ease=wantsEase?{startedAt:null,endAt:null,duration:Math.min(displayEaseMs,remaining),
   holdUntil:job.native.weatherAccepted===false?(this.weatherChangedAt??now)+displayHoldMs:-Infinity,
   fromAtmosphere:record.atmosphere,fromWeatherJob:record.weatherJob}:null;
  this.forceResume=false;this.resumeRemaining=null;
  if(holdingSame&&!resuming)this.ease=null;
  this.gasOperator.clear();this.gasProgress=this.ease||modeExit?{epoch:this.epoch,revision:this.revision,serial:++this.gasSerial,
   width:frame.raster.width,height:frame.raster.height,from:this.from??record.endpoint,to:endpoint,fromAtmosphere:record.atmosphere,fromWeatherJob:record.weatherJob,
   duration:this.ease?.duration??displayEaseMs,elapsed:0,lastAt:null,pending:null,committed:null,completed:false,suspended:false,modeExit}:null;
  // A newly completed producer ends preparation wait, not the origin's age.
  this.waitSince=null;
 }
 weight(state,now){
  if(!this.ease||this.gasDeadline(state,now)<=now)return 1;
  return this.gasIntent(state,now)?.weight??0;
 }
 tag(frame,job,metadata){
  metadata={...metadata,brightSample:metadata.brightSample??this.metadata.get(frame)?.brightSample??null,
   ...displayedStellarMetadata(metadata.stellar??this.metadata.get(frame)?.stellar)};
  if(!frame.nativeDisplay?.prepared&&metadata.brightSample?.linear===frame.raster.stellarLinear){
   const stellar=metadata.stellar;
   frame={...frame,sources:stellar.sources,raster:{...frame.raster,physicalState:stellar.physicalState,atmosphere:stellar.atmosphere,drawn:stellar.drawn}};
  }
  const shown={...frame,job,utcMs:job.observer.utcMs,native:job.native,
   nativeDisplay:{prepared:true,epoch:this.epoch,revision:this.revision,stellarUtcMs:metadata.stellarUtcMs,
    gasOriginUtcMs:metadata.originUtcMs,gasTargetUtcMs:metadata.gasTargetUtcMs??this.target?.endpoint.utcMs??job.observer.utcMs,weight:metadata.weight,
    stellarIdentity:metadata.stellar?.identity??null,stellarQuality:metadata.stellarQuality??null,stellarSource:metadata.stellarSource??null,stellarAtmosphere:metadata.stellarAtmosphere??null,
    diffuseUtcMs:metadata.diffuseUtcMs??null,diffusePresentationGain:frame.raster?.diffusePresentationGain??1,
    gasIntent:metadata.gasIntent?{epoch:metadata.gasIntent.epoch,revision:metadata.gasIntent.revision,serial:metadata.gasIntent.serial,
     sequence:metadata.gasIntent.sequence,fromUtcMs:metadata.gasIntent.from.utcMs,toUtcMs:metadata.gasIntent.to.utcMs,
     elapsedMs:metadata.gasIntent.elapsed,weight:metadata.gasIntent.weight,preparedAtMs:metadata.gasIntent.at,kind:metadata.gasIntent.kind,reason:metadata.gasIntent.reason}:null,authority:'none (display only)'}};
  this.metadata.set(shown,{...metadata,epoch:this.epoch,revision:this.revision,job});
  return shown;
 }
 failPreparation(request,status){
  if(this.disposed||request.epoch!==this.epoch||request.revision!==this.revision||this.preparationFailure||!(this.waitingTarget??this.target))return;
  // A failed revision has no retry loop and no permission to freeze obsolete
  // weather indefinitely at fixed UTC. The complete producer is the bounded
  // degraded replacement, subject to the same stellar and final-write fences.
  // Only its successful commit can end the outstanding ease.
  this.preparationFailure=status;this.inflight=null;this.lastRequestKey=null;this.ready=null;
  this.listeners.get((this.waitingTarget??this.target).lane)?.();
 }
 request(state,now,weight){
  const target=this.waitingTarget??this.target;if(!target||this.preparationFailure)return;
  const client=this.ensureClient();
  const from=target.waiting?target.endpoint:this.from??target.endpoint;
  client?.setEndpoints({epoch:this.epoch,revision:this.revision,from,to:target.endpoint});
  const changing=!target.waiting&&!!this.ease&&weight>0&&weight<1,bucket=Math.floor(state.utcMs/(changing?250:1000));
  if(!this.opticalSample||this.opticalSample.bucket!==bucket||this.opticalSample.changing!==changing||this.opticalSample.job.observer.utcMs<this.stellarFloor){
   const atmosphere=target.waiting?target.endpoint.atmosphere:this.ease?nativeEaseAtmosphere(this.ease.fromAtmosphere,target.job.options.atmosphere,weight):target.job.options.atmosphere;
   this.opticalSample={bucket,changing,job:nativeJob(state,true),atmosphere};
  }
  const diffusePresentationGain=target.endpoint.diffuseLinear?this.diffuseIntent(state,now)?.gain??1:1;
  const optical=this.opticalSample,key=[this.epoch,this.revision,weight,optical.job.observer.utcMs,this.stellarFloor,diffusePresentationGain].join('|');
  if(key===this.lastRequestKey)return;this.lastRequestKey=key;
  const epoch=this.epoch,revision=this.revision;
  const request={epoch,revision,weight,job:optical.job,visualAtmosphere:optical.atmosphere,isChanging:changing,stellarAfterUtcMs:this.stellarFloor,diffusePresentationGain};
  this.inflight=request;
  (client?client.request(request):Promise.resolve({status:'unavailable'})).then(reply=>{
   if(this.disposed||epoch!==this.epoch||revision!==this.revision||this.preparationFailure)return;
   if(reply.status!=='ready'){
    if(reply.status==='error'||reply.status==='unavailable')this.failPreparation(request,reply.status);
    return;
   }
   // Keep current-revision gas even if its sampled stars were overtaken while
   // the RPC was delayed. offer must join a valid newer donor before admission.
   const result=reply.result;
   // Preview planes are lazy. Do not materialize a full old plane merely to
   // overwrite it with the independently prepared worker plane immediately.
   const raster={};
   for(const key of Object.keys(target.frame.raster))if(!Object.hasOwn(result.raster,key))raster[key]=target.frame.raster[key];
   Object.assign(raster,result.raster);
   if(target.lane==='preview')raster.starPreview={utcMs:result.stellarUtcMs,quality:result.stellarQuality};
   const prepared={...target.frame,raster,sources:result.sources,rgba:raster.encodedRGBA,atmosphereRGBA:raster.gasRGBA,
    visualAtmosphere:result.stellarAtmosphere,visualWeatherJob:weight===1?target.job:weight===0?this.ease?.fromWeatherJob:null};
   const originUtcMs=target.waiting||weight===1?target.endpoint.utcMs:Math.min(from.utcMs,target.endpoint.utcMs);
   const stellar=this.issueStellar({identity:result.stellarIdentity,utcMs:result.stellarUtcMs,quality:result.stellarQuality,kind:'display-worker',
    linear:raster.stellarLinear,sources:result.sources,physicalState:raster.physicalState,atmosphere:result.stellarAtmosphere,drawn:raster.drawn});
   this.ready=this.tag(prepared,target.job,{...displayedStellarMetadata(stellar),diffuseUtcMs:result.diffuseUtcMs??null,gasTargetUtcMs:target.endpoint.utcMs,
    originUtcMs,weight,atmosphere:target.waiting?target.endpoint.atmosphere:result.stellarAtmosphere,
    weatherJob:target.waiting?this.record?.weatherJob:prepared.visualWeatherJob,endpoint:{...displayedEndpoint(prepared,target.job,originUtcMs),
     atmosphere:target.waiting?target.endpoint.atmosphere:result.stellarAtmosphere},
    waiting:!!target.waiting,waitingForAtmosphere:!!target.waiting});
   if(this.inflight===request)this.inflight=null;this.listeners.get(target.lane)?.();
  }).catch(error=>{this.errors.push(String(error?.message??error));this.errors=this.errors.slice(-4);this.failPreparation(request,'error');});
 }
 offer(lane,frame,job,state,now,{resume=false,stellarSample=null}={}){
  return this.presentDiffuse(this.presentGas(this.offerSky(lane,frame,job,state,now,{resume,stellarSample}),state,now),state,now);
 }
 offerSky(lane,frame,job,state,now,{resume=false,stellarSample=null}={}){
  const requestedLane=lane;
  if(!this.observe(state,now)||state.paused||!frame?.raster||!job)return null;
  if(resume&&this.pausedAt!==null)this.resume(state,now);
  if(!nativeResultCurrent(job,state)){
   const record=this.record;
   if(!record||!this.retain(job,state,now))return null;
   this.requestWaiting(lane,state,now);
   const prepared=this.ready,m=prepared&&this.metadata.get(prepared);
   if(m?.revision===this.revision&&m.waitingForAtmosphere&&m.stellarUtcMs>=this.stellarFloor&&
      Math.abs(state.utcMs-m.originUtcMs)<NATIVE_DISPLAY_GAS_AGE_MS)return prepared;
   const old=this.metadata.get(record.frame);
   return this.tag(record.frame,job,{...displayedStellarMetadata(record.stellar),
    diffuseUtcMs:old?.diffuseUtcMs,originUtcMs:record.endpoint.utcMs,weight:0,atmosphere:record.atmosphere,weatherJob:record.weatherJob,
    endpoint:record.endpoint,waiting:true,waitingForAtmosphere:true});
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
  const stellar=this.captureProducer(lane,frame,job,state,stellarSample);if(!stellar)return null;
  this.setTarget(lane,frame,job,state,now,stellar);
  const stellarUtcMs=stellar.utcMs,intention=this.gasIntent(state,now);
  if(!this.record||(!this.ease||this.preparationFailure||intention?.kind==='terminal')&&stellarUtcMs>=this.stellarFloor){
   const metadata={producerJob:this.metadata.get(frame)?.producerJob??job,epoch:this.epoch,revision:this.revision,job,...displayedStellarMetadata(stellar),
    brightSample:stellarSample?.linear===stellar.linear?stellarSample:null,originUtcMs:job.observer.utcMs,weight:1,
    diffuseUtcMs:frame.raster.diffusePhysicalLinear?job.observer.utcMs:null,atmosphere:job.options.atmosphere,weatherJob:job,endpoint:displayedEndpoint(frame,job)};
   if(requestedLane!==lane)return this.tag(frame,job,metadata);
   this.metadata.set(frame,metadata);
   return frame; // untouched ordinary arithmetic, cadence and bytes
  }
  const weight=this.weight(state,now);
  this.request(state,now,weight);
  if(this.ready){
   const m=this.metadata.get(this.ready);
   if(m?.revision===this.revision&&Math.abs(state.utcMs-m.originUtcMs)<NATIVE_DISPLAY_GAS_AGE_MS){
    const prepared=this.joinProducer(this.ready,job,m,state,now);
    if(prepared)return prepared;
   }
  }
  const record=this.record;
  if(record&&(Math.abs(state.utcMs-record.endpoint.utcMs)<NATIVE_DISPLAY_GAS_AGE_MS||intention?.kind==='terminal')&&state.utcMs-record.stellarUtcMs<=NATIVE_DISPLAY_GAS_AGE_MS){
   const old=this.metadata.get(record.frame),metadata={...displayedStellarMetadata(record.stellar),diffuseUtcMs:old?.diffuseUtcMs,originUtcMs:record.endpoint.utcMs,weight:0,
    atmosphere:record.atmosphere,weatherJob:record.weatherJob,endpoint:record.endpoint,waiting:true};
   const held=this.tag(record.frame,job,metadata);
   return this.joinProducer(held,job,metadata,state,now);
  }
  return null;
 }
 // The restoring task can cheaply reproject the existing bright preview at
 // the current instant. Only its stellar/celestial plane changes; the gas
 // endpoint, its original age and the unfinished ease stay with this owner.
 reproject(shown,joined,job,state,now,sample=null){
  const m=this.metadata.get(shown),r=joined?.raster;
  if(!m||m.epoch!==this.epoch||m.revision!==this.revision||!nativeResultCurrent(job,state)||!r||
     !sample||sample.identity!==job.native.identity||sample.utcMs!==job.observer.utcMs||sample.utcMs<this.stellarFloor||
     sample.linear!==r.stellarLinear||sample.utcMs!==r.starPreview?.utcMs||sample.quality!==r.starPreview?.quality)return null;
  // This tuple was actually computed by the calling preview owner. No lookup
  // in another IIFE's private map, inferred positions or full-catalogue sample.
  const stellar=this.issueStellar({...sample,kind:'restoring-bright-preview'}),atmosphere=stellar.atmosphere;
  if(m.gasIntent){
   const gas=m.gasIntent.sample;
   const light=this.lightJoin.join({width:r.width,height:r.height,gasLinear:gas.gasLinear,gasRGBA:gas.gasRGBA??null,effectiveExposure:gas.exposure,
    ...displayedStellarLight(stellar),diffusePhysicalLinear:r.diffusePhysicalLinear??null,
    diffuseUtcMs:r.diffusePhysicalLinear?job.observer.utcMs:null,diffusePresentationGain:r.diffusePresentationGain??1});
   const raster={};for(const key of Object.keys(r))if(!Object.hasOwn(light.raster,key))raster[key]=r[key];Object.assign(raster,light.raster);
   if(r.diffusePhysicalLinear===undefined)raster.diffusePhysicalLinear=undefined;
   joined={...joined,raster,sources:stellar.sources,rgba:raster.encodedRGBA,atmosphereRGBA:raster.gasRGBA};
  }else joined={...joined,sources:stellar.sources,raster:{...r,physicalState:stellar.physicalState,atmosphere:stellar.atmosphere,drawn:stellar.drawn}};
  return this.tag({...joined,visualAtmosphere:atmosphere},job,{...m,job,...displayedStellarMetadata(stellar),
   diffuseUtcMs:joined.raster.diffusePhysicalLinear?job.observer.utcMs:null,restoringOmission:this.diffuseRestoring&&!joined.raster.diffusePhysicalLinear,endpoint:{...m.endpoint,
   ...(m.gasIntent?{gasLinear:m.gasIntent.sample.gasLinear,gasRGBA:undefined,exposure:m.gasIntent.sample.exposure}:
    joined.atmosphereRGBA?{gasRGBA:joined.atmosphereRGBA,gasLinear:undefined}:{})}});
 }
 admissible(shown,job,state,now){
  if(!shown||!job||state.paused||!this.observe(state,now))return false;
  const m=this.metadata.get(shown);
  if(!m||m.epoch!==this.epoch||m.revision!==this.revision)return false;
  if(!nativeResultCurrent(job,state)&&!this.retain(job,state,now))return false;
  return this.stellarAdmissible(shown,m,state)&&this.gasAdmissible(shown,m,state)&&this.diffuseAdmissible(shown,m,state)&&Math.abs(state.utcMs-m.originUtcMs)<=NATIVE_DISPLAY_GAS_AGE_MS;
 }
 commit(lane,shown,job,pair,state,now,{held=false}={}){
  if(!this.admissible(shown,job,state,now)||!this.pairAdmissible(pair,state,now,{held}))return false;
  const m=this.metadata.get(shown);
  this.commitGas(m,state,now);this.commitDiffuse(shown,m,state,now);
  this.hadPresentation=true;
  this.stellarFloor=m.stellarUtcMs;
  this.record={lane,frame:shown,job,endpoint:m.endpoint,stellar:m.stellar,stellarUtcMs:m.stellar.utcMs,atmosphere:m.atmosphere,weatherJob:m.weatherJob,at:now};
  if(pair?.resource){
   const contribution=pair.contribution??{gain:1,mode:'steady'},previousGain=this.pairRecord?.gain??1;
   this.pairRecord={cloudRGBA:pair.cloudRGBA,resource:pair.resource,cloudAuthority:pair.cloudAuthority??(held?this.pairRecord?.cloudAuthority:null),
    cloudStats:pair.cloudStats??(held?this.pairRecord?.cloudStats:null),cloudVisual:pair.cloudVisual??null,
    gain:contribution.gain,gainMode:contribution.mode,gainAt:now,
    deadline:held?pair.deadline??this.pairRecord?.deadline:undefined,
    capturedAt:pair.capturedAt??(held?this.pairRecord?.capturedAt:now)??now};
   // The scalar receipt still names the actual BASE painting. Its contribution
   // is separately disclosed here; coverage/density/geometry are never scaled.
   const visual=this.window.SalahNativeSkyHost?.publishCloudVisual?.(this.pairRecord.cloudVisual??null,now,{clear:isNativeClearSolarMask(pair.resource),held,presentationGain:contribution.gain});
   if(visual)this.pairRecord.cloudVisual=visual;
   // A finite-decode bridge at the same painted gain must not restart a
   // committed recovery. Real withdrawal/clear supersedes it; the next fresh
   // publication then recovers from that actual lower displayed contribution.
   // A naturally transparent acknowledged sample is a valid recovery origin.
   // Only an owner-issued explicit clear intent supersedes it, not its resource.
   if(contribution.gain===1||held&&(contribution.mode==='clear'||contribution.gain<previousGain))this.pairRecovery=null;
   else if(!held){
    if(this.pairRecovery){this.pairRecovery.startedAt+=Math.max(0,now-contribution.at);this.pairRecovery.pending=null;}
    else this.pairRecovery={from:contribution.gain,startedAt:now,pending:null};
   }
   this.pairSerial++;
   if(!held)this.pairHeldAt=null;
   else if(this.pairHeldAt===null)this.pairHeldAt=now;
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
   stellarIdentity:this.record?.stellar?.identity??null,stellarQuality:this.record?.stellar?.quality??null,diffuseUtcMs:this.record?.frame.nativeDisplay?.diffuseUtcMs??null,
   diffusePresentationGain:this.record?.frame.raster?.diffusePresentationGain??1,diffuseReturning:!!this.diffuseReturn,
   gasProgress:this.gasProgress?{serial:this.gasProgress.serial,committedWeight:this.gasProgress.committed?.weight??null,
    committedElapsedMs:this.gasProgress.elapsed,committedAtMs:this.gasProgress.lastAt,pendingWeight:this.gasProgress.pending?.weight??null,completed:this.gasProgress.completed,
    kind:this.gasProgress.committed?.kind??null,pendingKind:this.gasProgress.pending?.kind??null,reason:this.gasProgress.committed?.reason??this.gasProgress.pending?.reason??null}:null,
   gasOperator:this.gasOperator.state,lightJoin:this.lightJoin.state,worker:this.client?.state??null,preparationFailure:this.preparationFailure,authority:'none (display only)',errors:[...this.errors]};
 }
 dispose(){if(this.disposed)return;this.reset('disposed');this.disposed=true;this.client?.dispose();this.client=null;this.pack=null;this.listeners.clear();}
}
export function getNativeDisplayedSky(windowObject){
 return windowObject.SalahSkyDisplay??(windowObject.SalahSkyDisplay=new NativeDisplayedSky(windowObject));
}
