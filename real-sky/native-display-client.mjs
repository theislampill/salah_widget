// No scientific renderer is imported here. Worker failure has no synchronous
// fallback: the display owner retains only an independently admissible record.
function nativeDisplayClientToken(value,name){if(!Number.isSafeInteger(value)||value<0)throw new RangeError('Native display '+name);return value;}
function nativeDisplayClientEndpoint(value,currentDiffuse=true){
 if(!value||typeof value!=='object')throw new TypeError('Native display endpoint');
 // Retain array references only, never a caller's frame/source/transition tree.
 return {utcMs:value.utcMs,exposure:value.exposure,...(value.gasLinear!=null?{gasLinear:value.gasLinear}:{gasRGBA:value.gasRGBA}),...(currentDiffuse&&value.diffuseLinear!=null?{diffuseLinear:value.diffuseLinear}:{})};
}

function nativeDisplaySampleEqual(a,b){
 if(Object.is(a,b))return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 if(ArrayBuffer.isView(a)||ArrayBuffer.isView(b)){
  if(!(a instanceof Float64Array)||!(b instanceof Float64Array)||a.length!==b.length)return false;
  for(let i=0;i<a.length;i++)if(!Object.is(a[i],b[i]))return false;
  return true;
 }
 const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(key=>Object.hasOwn(b,key)&&nativeDisplaySampleEqual(a[key],b[key]));
}
function nativeDisplaySampleFreeze(value){
 if(value&&typeof value==='object'&&!ArrayBuffer.isView(value)&&!Object.isFrozen(value)){
  for(const child of Object.values(value))nativeDisplaySampleFreeze(child);Object.freeze(value);
 }
 return value;
}
function nativeDisplayReceiveSample(result,changed,cached){
 const r=result?.raster,id=result?.stellarSampleId;
 const next={id,identity:typeof result?.stellarIdentity==='string'?result.stellarIdentity:null,utcMs:result?.stellarUtcMs,
  quality:result?.stellarQuality??null,sources:result?.sources,physicalState:r?.physicalState,atmosphere:result?.stellarAtmosphere,drawn:r?.drawn};
 const invalid=()=>{throw new Error('Native display stellar sample provenance mismatch');};
 if(!Number.isSafeInteger(id)||id<1||!Number.isFinite(next.utcMs)||!Array.isArray(next.sources)||!r||
    !nativeDisplaySampleEqual(r.atmosphere,next.atmosphere))invalid();
 if(cached?.id===id){
  // Validate the complete tuple BEFORE replacing anything, even if a repeated
  // ID claims a newly transferred plane or belongs to a superseded request.
  for(const key of Object.keys(next))if(!nativeDisplaySampleEqual(next[key],cached[key]))invalid();
  if(r.stellarLinear!=null&&!nativeDisplaySampleEqual(r.stellarLinear,cached.linear))invalid();
  if(changed&&r.stellarLinear==null)invalid();
  return cached;
 }
 if(cached&&id<cached.id||!changed||!(r.stellarLinear instanceof Float64Array)||
    r.stellarLinear.length!==r.width*r.height*3)invalid();
 return nativeDisplaySampleFreeze({...next,linear:r.stellarLinear});
}

/** One active request, one newest replacement and one current endpoint pair.
 * An endpoint pair is cloned into the worker only on its first dispatched
 * request, never once per presentation tick. Old responses cannot reach the
 * publication hook after an epoch/revision change, upgrade or disposal. */
export class NativeDisplayClient{
 #factory;#timeout;#bootSource;#onResult;#onError;#worker=null;#workerEpoch=0;#mode='starting';#bootTimer=null;#active=null;#pending=null;#endpoints=null;#sentEndpoints=null;#sample=null;#epoch=null;#serial=0;#disposed=false;
 #counts={requests:0,completed:0,superseded:0,invalidated:0,errors:0};
 constructor(pack,{workerFactory,timeoutMs=15000,onResult=()=>{},onError=()=>{}}={}){
  if(!Number.isFinite(timeoutMs)||timeoutMs<1||timeoutMs>600000)throw new RangeError('Bounded native display worker timeout required');
  this.#factory=workerFactory;this.#timeout=timeoutMs;this.#onResult=onResult;this.#onError=onError;this.#start(pack);
 }
 #start(pack){
  const epoch=++this.#workerEpoch;this.#mode='starting';this.#sentEndpoints=null;this.#sample=null;
  try{
   if(typeof this.#factory!=='function')throw new Error('Native display worker unavailable');
   const worker=this.#factory();this.#worker=worker;
   worker.onmessage=event=>{if(epoch===this.#workerEpoch)this.#receive(event.data);};
   worker.onerror=event=>{event.preventDefault?.();if(epoch===this.#workerEpoch)this.#fail(new Error(event.message??'Native display worker error'));};
   worker.onmessageerror=()=>{if(epoch===this.#workerEpoch)this.#fail(new Error('Native display worker message could not be decoded'));};
   this.#bootTimer=setTimeout(()=>{if(epoch===this.#workerEpoch)this.#fail(new Error('Native display worker startup timeout'));},this.#timeout);
   // Diffuse assets are already rendered by the physical producer. This worker
   // needs only the admitted catalogue, so do not clone the large map pack.
   const source=pack?.bootstrapText!=null?{bootstrapText:pack.bootstrapText,bootstrapPin:pack.bootstrapPin}:{catalogueText:pack?.catalogueText,manifestText:pack?.manifestText};
   this.#bootSource=source;
   worker.postMessage({kind:'boot',pack:source});
  }catch(error){this.#fail(error);}
 }
 #settle(entry,status,result){if(!entry||entry.settled)return;entry.settled=true;entry.resolve({status,id:entry.id,...(result===undefined?{}:{result})});}
 #report(error){this.#counts.errors++;try{this.#onError(error);}catch{/* A diagnostic hook cannot reopen worker work. */}}
 #fail(error){
  if(this.#disposed)return;clearTimeout(this.#bootTimer);clearTimeout(this.#active?.timer);
  this.#workerEpoch++;this.#worker?.terminate();this.#worker=null;this.#mode='unavailable';this.#sample=null;this.#sentEndpoints=null;
  this.#settle(this.#active,'unavailable');this.#settle(this.#pending,'unavailable');this.#active=null;this.#pending=null;this.#report(error instanceof Error?error:new Error(String(error)));
 }
 #receive(message){
  if(this.#disposed)return;
  if(message?.kind==='ready'){clearTimeout(this.#bootTimer);this.#mode='worker';this.#dispatch();return;}
  if(message?.kind==='fatal'||message?.kind==='error'&&message.id==null){this.#fail(new Error(message.error??'Native display worker failed'));return;}
  const active=this.#active;if(!active||active.id!==message?.id)return;
  clearTimeout(active.timer);this.#active=null;
  const current=this.#current(active);
  if(message.kind==='result'){
   const result=message.result;
   // A superseded reply can supply a later cached plane, so its provenance is
   // checked before any cache mutation too. Unknown source identity remains
   // unknown; the latest request cannot supply a missing actual sample fact.
   let sample;
   try{
    if(result?.epoch!==active.request.epoch||result?.revision!==active.request.revision||
       (result.raster?.diffusePresentationGain??1)!==(active.request.diffusePresentationGain??1))throw new Error('Native display worker response identity mismatch');
    sample=nativeDisplayReceiveSample(result,message.stellarChanged,this.#sample);
   }
   catch(error){this.#settle(active,current?'error':'superseded');this.#report(error);this.#dispatch();return;}
   this.#sample=sample;
   if(current){
     result.requestId=active.id;result.stellarIdentity=sample.identity;result.stellarUtcMs=sample.utcMs;result.stellarQuality=sample.quality;
     result.sources=sample.sources;result.stellarAtmosphere=sample.atmosphere;
     Object.assign(result.raster,{stellarLinear:sample.linear,physicalState:sample.physicalState,atmosphere:sample.atmosphere,drawn:sample.drawn});
     result.raster.diffusePhysicalLinear=message.hasDiffuse?active.endpoints.to.diffuseLinear:null;
     this.#counts.completed++;this.#settle(active,'ready',result);
     try{this.#onResult(result,active.id,active.request);}catch(error){this.#report(error);}
   }else this.#settle(active,'superseded');
  }else{
   this.#settle(active,current?'error':'superseded');if(current)this.#report(new Error(message.error??'Invalid native display worker response'));
  }
  this.#dispatch();
 }
 #current(entry){return entry.request.epoch===this.#epoch&&entry.endpoints===this.#endpoints&&!entry.settled;}
 #preparationTimedOut(entry){
  if(this.#current(entry)){this.#fail(new Error('Native display worker preparation timeout'));return;}
  // The obsolete job occupies a synchronous worker. Retire that worker, but
  // leave the pending current endpoint and its own failure budget intact.
  this.#settle(entry,'superseded');this.#active=null;
  this.#workerEpoch++;this.#worker?.terminate();this.#worker=null;
  this.#mode='retired';this.#sentEndpoints=null;this.#sample=null;
  if(this.#pending)this.#start(this.#bootSource);
 }
 #dispatch(){
  if(this.#disposed||this.#mode!=='worker'||this.#active||!this.#pending)return;
  const next=this.#pending;this.#pending=null;
  if(next.request.epoch!==this.#epoch||next.endpoints!==this.#endpoints){this.#settle(next,'superseded');this.#dispatch();return;}
  this.#active=next;const epoch=this.#workerEpoch;next.timer=setTimeout(()=>{if(epoch===this.#workerEpoch&&this.#active===next)this.#preparationTimedOut(next);},this.#timeout);
  const endpoints=this.#sentEndpoints===next.endpoints?null:next.endpoints;
  try{this.#worker.postMessage({kind:'prepare',id:next.id,request:next.request,...(endpoints?{endpoints}:{})});this.#sentEndpoints=next.endpoints;}
  catch(error){this.#fail(error);}
 }
 setEndpoints({epoch,revision,from,to}){
  if(this.#disposed)return false;nativeDisplayClientToken(epoch,'epoch');nativeDisplayClientToken(revision,'revision');
  if(this.#epoch!==null&&epoch<this.#epoch)return false;
  if(this.#endpoints?.epoch===epoch&&this.#endpoints.revision===revision)return false;
  if(this.#endpoints?.epoch===epoch&&revision<this.#endpoints.revision)return false;
  const next={epoch,revision,from:nativeDisplayClientEndpoint(from,false),to:nativeDisplayClientEndpoint(to)};
  this.#epoch=epoch;this.#endpoints=next;
  if(this.#pending){this.#counts.superseded++;this.#settle(this.#pending,'superseded');this.#pending=null;}
  return true;
 }
 request(request){
  if(this.#disposed)return Promise.resolve({status:'disposed'});
  if(this.#mode==='unavailable')return Promise.resolve({status:'unavailable'});
  if(!this.#endpoints||request?.epoch!==this.#epoch||request?.revision!==this.#endpoints.revision)return Promise.resolve({status:'invalidated'});
  this.#counts.requests++;
  return new Promise(resolve=>{
   if(this.#pending){this.#counts.superseded++;this.#settle(this.#pending,'superseded');}
   this.#pending={id:++this.#serial,request:{...request},endpoints:this.#endpoints,resolve,settled:false};
   if(this.#mode==='retired')this.#start(this.#bootSource);else this.#dispatch();
  });
 }
 invalidate(epoch){
  if(this.#disposed)return;nativeDisplayClientToken(epoch,'epoch');if(this.#epoch!==null&&epoch<this.#epoch)return;
  this.#epoch=epoch;this.#endpoints=null;this.#sentEndpoints=null;
  for(const entry of [this.#active,this.#pending])if(entry&&!entry.settled){this.#counts.invalidated++;this.#settle(entry,'invalidated');}
  this.#pending=null;
 }
 upgrade(pack){
  if(this.#disposed)return;
  clearTimeout(this.#bootTimer);clearTimeout(this.#active?.timer);this.#workerEpoch++;this.#worker?.terminate();this.#worker=null;
  this.#settle(this.#active,'invalidated');this.#settle(this.#pending,'invalidated');this.#active=null;this.#pending=null;this.#start(pack);
 }
 get state(){return {mode:this.#mode,epoch:this.#epoch,revision:this.#endpoints?.revision??null,active:!!this.#active,pending:!!this.#pending,endpointCount:this.#endpoints?2:0,...this.#counts};}
 dispose(){
  if(this.#disposed)return;this.#disposed=true;this.#mode='disposed';this.#workerEpoch++;
  clearTimeout(this.#bootTimer);clearTimeout(this.#active?.timer);this.#worker?.terminate();this.#worker=null;
  this.#settle(this.#active,'disposed');this.#settle(this.#pending,'disposed');this.#active=null;this.#pending=null;this.#endpoints=null;this.#sentEndpoints=null;this.#sample=null;this.#bootSource=null;
 }
}
