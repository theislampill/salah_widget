// No scientific renderer is imported here. Worker failure has no synchronous
// fallback: the display owner retains only an independently admissible record.
function nativeDisplayClientToken(value,name){if(!Number.isSafeInteger(value)||value<0)throw new RangeError('Native display '+name);return value;}
function nativeDisplayClientEndpoint(value,currentDiffuse=true){
 if(!value||typeof value!=='object')throw new TypeError('Native display endpoint');
 // Retain array references only, never a caller's frame/source/transition tree.
 return {utcMs:value.utcMs,exposure:value.exposure,...(value.gasLinear!=null?{gasLinear:value.gasLinear}:{gasRGBA:value.gasRGBA}),...(currentDiffuse&&value.diffuseLinear!=null?{diffuseLinear:value.diffuseLinear}:{})};
}

/** One active request, one newest replacement and one current endpoint pair.
 * An endpoint pair is cloned into the worker only on its first dispatched
 * request, never once per presentation tick. Old responses cannot reach the
 * publication hook after an epoch/revision change, upgrade or disposal. */
export class NativeDisplayClient{
 #factory;#timeout;#onResult;#onError;#worker=null;#workerEpoch=0;#mode='starting';#bootTimer=null;#active=null;#pending=null;#endpoints=null;#sentEndpoints=null;#sample=null;#epoch=null;#serial=0;#disposed=false;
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
  const current=active.request.epoch===this.#epoch&&active.endpoints===this.#endpoints&&!active.settled;
  if(message.kind==='result'){
   const result=message.result;
   // Cache decoding is mechanical and bounded, even for a superseded result:
   // later replies can name this worker's last transferred stellar sample.
   if(message.stellarChanged)this.#sample={id:result.stellarSampleId,linear:result.raster.stellarLinear};
   if(current){
    if(result.epoch!==active.request.epoch||result.revision!==active.request.revision||this.#sample?.id!==result.stellarSampleId||
       (result.raster?.diffusePresentationGain??1)!==(active.request.diffusePresentationGain??1)){this.#settle(active,'error');this.#report(new Error('Native display worker response identity mismatch'));}
    else{
     result.requestId=active.id;result.raster.stellarLinear=this.#sample.linear;
     result.raster.diffusePhysicalLinear=message.hasDiffuse?active.endpoints.to.diffuseLinear:null;
     this.#counts.completed++;this.#settle(active,'ready',result);
     try{this.#onResult(result,active.id,active.request);}catch(error){this.#report(error);}
    }
   }else this.#settle(active,'superseded');
  }else{
   this.#settle(active,current?'error':'superseded');if(current)this.#report(new Error(message.error??'Invalid native display worker response'));
  }
  this.#dispatch();
 }
 #dispatch(){
  if(this.#disposed||this.#mode!=='worker'||this.#active||!this.#pending)return;
  const next=this.#pending;this.#pending=null;
  if(next.request.epoch!==this.#epoch||next.endpoints!==this.#endpoints){this.#settle(next,'superseded');this.#dispatch();return;}
  this.#active=next;const epoch=this.#workerEpoch;next.timer=setTimeout(()=>{if(epoch===this.#workerEpoch&&this.#active===next)this.#fail(new Error('Native display worker preparation timeout'));},this.#timeout);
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
   this.#pending={id:++this.#serial,request:{...request},endpoints:this.#endpoints,resolve,settled:false};this.#dispatch();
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
  this.#settle(this.#active,'disposed');this.#settle(this.#pending,'disposed');this.#active=null;this.#pending=null;this.#endpoints=null;this.#sentEndpoints=null;this.#sample=null;
 }
}
