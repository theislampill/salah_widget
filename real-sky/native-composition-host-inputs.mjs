import {nativeResultCurrent} from './native-contract.mjs';

// Optional input adapters only. No timers, adoption, presentation or host wiring.
const hostInputObject=value=>(typeof value==='object'&&value!==null)||typeof value==='function';
const hostInputOwn=Object.getOwnPropertyDescriptor,hostInputApply=Reflect.apply;
const hostInputClone=structuredClone;
const hostInputAcquiring=new WeakSet(),hostInputLifecycles=new WeakSet();
function withHostInput(input,read){
 if(!hostInputObject(input))throw new TypeError('Selected host input object required');
 if(hostInputAcquiring.has(input))throw new TypeError('Selected host input acquisition reentry');
 hostInputAcquiring.add(input);try{return read();}finally{hostInputAcquiring.delete(input);}
}
function hostInputData(object,key){
 const descriptor=hostInputOwn(object,key);
 if(!descriptor||!Object.hasOwn(descriptor,'value'))throw new TypeError('Selected own data field required: '+key);
 return descriptor.value;
}

// Ordinary native capture emits plain data records. Clock/pause accessors are
// accepted only at the supplied root, where their two observations are bounded.
// No identity getter or toJSON dispatch may run after those observations.
function hostNativeDataShape(value,clocks=false,seen=new WeakSet(),graph=null,retained=false){
 if(value===null||['undefined','string','number','boolean','bigint'].includes(typeof value))return;
 if(typeof value!=='object')throw new TypeError('Native snapshot data values required');
 if(seen.has(value))return;seen.add(value);
 const known=graph?.objects.has(value);graph?.objects.add(value);
 if(!retained||!known){
  const prototype=Object.getPrototypeOf(value);
  if(prototype!==null&&prototype!==Object.prototype&&!(Array.isArray(value)&&prototype===Array.prototype))
   throw new TypeError('Plain native snapshot records required');
 }
 for(const key of Reflect.ownKeys(value)){
  if(typeof key!=='string')throw new TypeError('Native snapshot string keys required');
  const descriptor=hostInputOwn(value,key);
  if(!descriptor)throw new TypeError('Native snapshot changed during acquisition');
  if(!Object.hasOwn(descriptor,'value')){
   if(clocks&&(key==='utcMs'||key==='paused')&&typeof descriptor.get==='function')continue;
   throw new TypeError('Native snapshot identity must be own data');
  }
  if(graph&&descriptor.enumerable&&descriptor.value===graph.root)graph.enumerableRootReference=true;
  hostNativeDataShape(descriptor.value,false,seen,graph,retained);
 }
}
function hostNativeCurrentSnapshot(state,graph,clocks=null){
 const seen=new WeakSet();hostNativeDataShape(state,true,seen,graph);
 // The first clone also rejects proxies, while observing root UTC/pause once.
 if(clocks===null)return hostInputClone(state);
 // Retain first-traversal identities even if a clock getter removed their edge.
 // Refresh their data edges before probing so a newly added root backreference
 // cannot reacquire a clock. Their original prototype traps need not run again.
 for(const object of graph.objects)if(!seen.has(object))hostNativeDataShape(object,false,seen,graph,true);
 const values=Object.create(null);
 for(const [key,descriptor] of Object.entries(Object.getOwnPropertyDescriptors(state))){
  if(key==='utcMs'||key==='paused'){
   if(Object.hasOwn(descriptor,'value')&&descriptor.value!==clocks[key])throw new TypeError('Native clock/pause changed');
   values[key]=clocks[key];
  }else if(descriptor.enumerable){
   if(!Object.hasOwn(descriptor,'value'))throw new TypeError('Native snapshot identity changed to accessor');
   values[key]=descriptor.value;
  }
 }
 // Probe the original identity of every visited object, including objects found
 // only through nonenumerable data. Do not normalize a proxy into a plain copy.
 // A probe that can reach the original root through an enumerable backreference
 // would observe its clock accessors again; refuse that graph before probing.
 const accessorClock=['utcMs','paused'].some(key=>{const d=hostInputOwn(state,key);return d&&!Object.hasOwn(d,'value');});
 if(accessorClock&&graph.enumerableRootReference)throw new TypeError('Accessor clock root backreference is unsupported');
 // The initial clone already checked the root itself. This shared clone checks
 // all other original objects once, retaining aliases/cycles and hidden values.
 hostInputClone([...graph.objects].filter(object=>object!==state));
 // Keep original clock observations; this copies only the same supplied data.
 return hostInputClone(values);
}

/** Ordinary refined eligibility only. Call after the real lifecycle's ordinary
 * reconciliation. The capture reads existing fields; current(state,nowMs) does
 * not call capture/now/current/observe/invalidate or read a new observation.
 * Held-painted appearance is intentionally outside this adapter.
 */
export function captureNativeRefinedEligibility(input){
 return withHostInput(input,()=>{
  const {lifecycle,job,mode='ordinary'}=input;
  if(mode!=='ordinary'||!hostInputObject(lifecycle)||!hostInputObject(job))throw new TypeError('Ordinary refined lifecycle/job required');
  if(hostInputLifecycles.has(lifecycle))throw new TypeError('Refined observation acquisition reentry');
  hostInputLifecycles.add(lifecycle);
  try{
   const disposed=lifecycle.disposed,epoch=lifecycle.epoch,identity=lifecycle.identity,observed=lifecycle.observed;
   if(!hostInputObject(observed))throw new TypeError('Original reconciled lifecycle observation required');
   const observation=Object.freeze({now:observed.now,utcMs:observed.utcMs,rate:observed.rate,paused:observed.paused});
   const native=job.native,observer=job.observer;
   if(!hostInputObject(native)||!hostInputObject(observer))throw new TypeError('Original native job records required');
   const jobIdentity=native.identity,jobEpoch=native.lifecycleEpoch,utcMs=observer.utcMs;
   if(disposed!==false||!Number.isSafeInteger(epoch)||epoch<0||typeof identity!=='string'||!identity||
    identity!==jobIdentity||jobEpoch!==epoch||![observation.now,observation.utcMs,observation.rate,utcMs].every(Number.isFinite)||
    observation.paused!==false||Math.abs(observation.utcMs-utcMs)>30000)throw new TypeError('Original ordinary refined selection unavailable');
   const originalJob=Object.freeze({native:Object.freeze({identity:jobIdentity}),observer:Object.freeze({utcMs})});
   const identitiesCurrent=()=>hostInputData(lifecycle,'disposed')===false&&hostInputData(lifecycle,'epoch')===epoch&&hostInputData(lifecycle,'identity')===identity&&
    hostInputData(job,'native')===native&&hostInputData(job,'observer')===observer&&hostInputData(native,'identity')===jobIdentity&&
    hostInputData(native,'lifecycleEpoch')===jobEpoch&&hostInputData(observer,'utcMs')===utcMs;
   if(!identitiesCurrent())throw new TypeError('Refined selection changed during acquisition');
   let reading=false;
   const current=(state,nowMs)=>{
    if(reading)return false;reading=true;
    try{
     if(!identitiesCurrent()||!Number.isFinite(nowMs)||!state||typeof state!=='object')return false;
     const graph={root:state,objects:new Set(),enumerableRootReference:false};
     const first=hostNativeCurrentSnapshot(state,graph),paused=first.paused,acceptedUtc=first.utcMs;
     if(paused||!Number.isFinite(acceptedUtc))return false;
     const ordinary=nativeResultCurrent(originalJob,first);
     const continuous=Math.abs((acceptedUtc-observation.utcMs)-(nowMs-observation.now)*observation.rate)<=1000;
     if(!ordinary||!continuous||state.utcMs!==acceptedUtc||state.paused!==paused||!identitiesCurrent())return false;
     // BRI-1: final UTC/pause observations can change generation or other native
     // identity data. Validate that data afterwards, with no further input getter
     // calls, new clock, lifecycle observation, job or held-appearance fallback.
     const finalSnapshot=hostNativeCurrentSnapshot(state,graph,{utcMs:acceptedUtc,paused});
     return nativeResultCurrent(originalJob,finalSnapshot)&&identitiesCurrent();
    }catch{return false;}finally{reading=false;}
   };
   return Object.freeze({schema:'native-refined-eligibility/1',mode:'ordinary',job,epoch,identity,observation,current});
  }finally{hostInputLifecycles.delete(lifecycle);}
 });
}

// Top-level native result/blend metadata is own data. Reject accessors instead
// of sampling one metadata identity here and another inside the parent copy.
// Raster accessors stay supported by the actual parent's field capture/fence.
function hostMetadata(object,label){
 if(!hostInputObject(object))throw new TypeError('Selected '+label+' object required');
 const keys=Object.keys(object),values=Object.fromEntries(keys.map(key=>[key,hostInputData(object,key)]));
 return {object,keys,values};
}
function hostMetadataCurrent(record){
 const keys=Object.keys(record.object);
 return keys.length===record.keys.length&&record.keys.every(key=>hostInputData(record.object,key)===record.values[key]);
}

/** Select the actual blend.result ?? next and call the received parent export.
 * The complete frame/raster is retained, with additional top-level metadata,
 * next/blend and provider fences. This does not derive the host's catalogue,
 * cloud, lunar, geometry, appearance, return or publication eligibility.
 */
export function captureNativePreviewSelection(input){
 return withHostInput(input,()=>{
  const {api,next,blend=null,current:originalCurrent}=input;
  if(!hostInputObject(api)||!Object.isFrozen(api)||hostInputData(api,'schema')!=='native-composition-selection/1'||typeof originalCurrent!=='function')
   throw new TypeError('Current selected bridge and original preview predicate required');
  const capture=hostInputData(api,'captureNativeSelectedFrame'),bridgeCurrent=hostInputData(api,'current');
  if(typeof capture!=='function'||typeof bridgeCurrent!=='function'||hostInputApply(bridgeCurrent,api,[])!==true)
   throw new TypeError('Current selected frame capture unavailable');
  const nextRecord=hostMetadata(next,'next'),blendRecord=blend==null?null:hostMetadata(blend,'blend');
  if(blendRecord&&Reflect.has(blend,'result')&&!Object.hasOwn(blendRecord.values,'result'))throw new TypeError('Selected blend result must be own data');
  const source=blendRecord?.values.result??next,sourceRecord=source===next?nextRecord:hostMetadata(source,'source');
  if(!Object.hasOwn(sourceRecord.values,'raster'))throw new TypeError('Selected source raster required');
  const metadataCurrent=()=>hostMetadataCurrent(nextRecord)&&(!blendRecord||hostMetadataCurrent(blendRecord))&&
   (sourceRecord===nextRecord||hostMetadataCurrent(sourceRecord));
  const selected=hostInputApply(capture,api,[source,{preview:true,current:originalCurrent}]);
  if(!selected||selected.source!==source||!selected.frame||typeof selected.sourceCurrent!=='function'||typeof selected.frame.current!=='function')
   throw new TypeError('Selected parent frame capture malformed');
  const parentSourceCurrent=selected.sourceCurrent,parentFrameCurrent=selected.frame.current,parentFrame=selected.frame;
  if(!metadataCurrent()||hostInputApply(parentSourceCurrent,selected,[])!==true||hostInputApply(bridgeCurrent,api,[])!==true)
   throw new TypeError('Selected preview changed during acquisition');
  let reading=false,readingSource=false;
  const sourceCurrent=()=>{
   if(readingSource)return false;readingSource=true;
   try{return metadataCurrent()&&hostInputApply(parentSourceCurrent,selected,[])===true&&metadataCurrent();}
   catch{return false;}finally{readingSource=false;}
  };
  const current=()=>{
   if(reading)return false;reading=true;
   try{
    if(hostInputApply(bridgeCurrent,api,[])!==true||!sourceCurrent())return false;
    if(hostInputApply(parentFrameCurrent,parentFrame,[])!==true)return false;
    // A caller predicate is required to be pure. These repeated identity reads
    // also refuse explicit reentrant source/provider replacement in unit tests.
    return sourceCurrent()&&hostInputApply(bridgeCurrent,api,[])===true;
   }catch{return false;}finally{reading=false;}
  };
  const frame=Object.freeze({...parentFrame,current});
  return Object.freeze({schema:'native-preview-selection/1',source,next,blend,frame,sourceCurrent,current});
 });
}
