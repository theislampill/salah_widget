import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=process.env.R2FA2_ROOT?path.resolve(process.env.R2FA2_ROOT):path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const {NativeDisplayedSky}=await import(pathToFileURL(path.join(root,'real-sky/native-displayed-state.mjs')));
const {NativeDisplayClient}=await import(pathToFileURL(path.join(root,'real-sky/native-display-client.mjs')));
const {nativeJob,nativeResultCurrent}=await import(pathToFileURL(path.join(root,'real-sky/native-contract.mjs')));
const {nativeClearSolarMask}=await import(pathToFileURL(path.join(root,'real-sky/native-composition.mjs')));
const UTC=1700000000000;
const clear={vis:20000,temp:26,src:'model'},wet={vis:3000,temp:22,src:'model'},overcast={vis:10000,temp:20,src:'model'};
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
const snapshot=(at,weather=clear,extra={})=>({utcMs:UTC+at,generation:1,sceneIdentity:'A',lat:21.42,lon:39.83,heightM:0,
 camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather,units:'c',timeScale:1,paused:false,reducedMotion:false,...extra});
function frame(job,gas,star=0){
 const sky=Float64Array.of(gas,gas,gas),stellar=Float64Array.of(star,star,star);
 return {job,utcMs:job.observer.utcMs,raster:{width:1,height:1,linear:Float64Array.of(gas+star,gas+star,gas+star),
  skyBackgroundLinear:sky,backgroundLinear:sky,stellarLinear:stellar,effectiveExposure:24}};
}
const pair=()=>({cloudRGBA:Uint8ClampedArray.of(230,230,230,120),resource:{mask:'decoded-A',image:{}}});
const gasOf=shown=>shown.raster.skyBackgroundLinear[0];

class ControlledPreparation {
 constructor(){this.endpoints=null;this.requests=[];this.disposed=false;}
 setEndpoints(value){this.endpoints=value;}
 request(request){return new Promise(resolve=>this.requests.push({request,endpoints:this.endpoints,resolve}));}
 invalidate(){}
 upgrade(){}
 dispose(){this.disposed=true;}
 get state(){return {mode:'controlled',pending:this.requests.length};}
 async reply(gas,stellarAt,star=0,index=this.requests.length-1){
  assert(index>=0,'A real coordinator request must precede the controlled reply');
  const entry=this.requests.splice(index,1)[0],{request}=entry;
  const prepared=frame(request.job,gas,star);
  entry.resolve({status:'ready',result:{epoch:request.epoch,revision:request.revision,weight:request.weight,
   stellarIdentity:request.job.native.identity,stellarUtcMs:UTC+stellarAt,stellarAtmosphere:request.visualAtmosphere,stellarQuality:'controlled-sample',sources:[],
   raster:{...prepared.raster,atmosphere:request.visualAtmosphere}}});
  await flush();return entry;
 }
}
function fixture(Owner=NativeDisplayedSky,initialExtra={}){
 const client=new ControlledPreparation(),window={SalahCreateDisplayClient:()=>client},display=new Owner(window);
 const initial=snapshot(0,clear,initialExtra),job=nativeJob(initial,true),first=frame(job,1),resource=pair();
 const shown=display.offer('preview',first,job,initial,0);
 assert.equal(shown,first,'Ordinary publication preserves the actual producer frame');
 assert.equal(display.commit('preview',shown,job,resource,initial,0),true);
 return {display,client,initial,job,first,resource};
}
async function begin(f,at=100,weather=wet,lane='preview',gas=9){
 const state=snapshot(at,weather),job=nativeJob(state,true),target=frame(job,gas);
 f.display.offer(lane,target,job,state,at);
 await f.client.reply(1,at);
 const shown=f.display.offer(lane,target,job,state,at);
 assert(f.display.commit(lane,shown,job,f.resource,state,at));
 return {state,job,target,lane};
}
async function prepared(f,target,at,gas,star=0){
 const state={...target.state,utcMs:UTC+at};
 f.display.offer(target.lane,target.target,target.job,state,at);
 await f.client.reply(gas,at,star);
 const shown=f.display.offer(target.lane,target.target,target.job,state,at);
 assert(f.display.commit(target.lane,shown,target.job,f.resource,state,at,{held:true}));
 return shown;
}
async function handoverCase(Owner=NativeDisplayedSky){
 const f=fixture(Owner);try{
  const target=await begin(f);const committed=await prepared(f,target,1600,4),displayedGas=gasOf(committed);
  const state=snapshot(1700,overcast),job=nativeJob(state,true),next=frame(job,6);
  const shown=f.display.offer('refined',next,job,state,1700);
  assert.equal(gasOf(shown),displayedGas,'Handover displays the last committed endpoint while preparation is pending');
  assert.equal(f.client.endpoints.from.gasLinear[0],displayedGas,'Handover preparation starts from the committed gas, not a producer target');
  assert.equal(f.client.endpoints.from.utcMs,UTC,'Flattening preserves original contributing UTC');
 }finally{f.display.dispose();}
}
async function floorCase(Owner=NativeDisplayedSky){
 const f=fixture(Owner);try{
  const target=await begin(f);await prepared(f,target,3100,9,31);
  assert.equal(f.display.state.transition,null,'The tested transition actually completed');
  const state=snapshot(3200,wet),shown=f.display.offer('preview',target.target,target.job,state,3200);
  assert.equal(shown.raster.stellarLinear[0],31,'Completion preserves the actual newer stellar plane');
  assert.equal(shown.nativeDisplay.stellarUtcMs,UTC+3100,'Disclosure remains bound to that plane');
 }finally{f.display.dispose();}
}
async function deadlineCase(Owner=NativeDisplayedSky){
 const f=fixture(Owner);try{
  assert.equal(f.display.pair(snapshot(100),100).deadline,5000,'The original capture fixes the retained-pair deadline');
  for(const at of [1000,2000,4000]){
   const state=snapshot(at),job=nativeJob(state,true),next=frame(job,1);
   const shown=f.display.offer('refined',next,job,state,at),held=f.display.pair(state,at);
   assert(f.display.commit('refined',shown,job,held,state,at,{held:true}));
   assert.equal(f.display.pair(state,at).deadline,5000,'A current producer commit must not renew a retained-pair deadline');
  }
  const retired=f.display.pair(snapshot(5000),5000);
  assert.equal(retired.resource,nativeClearSolarMask,'The pair retires exactly at its original deadline');
  assert.equal(retired.cloudRGBA.length,0,'Retirement supplies zero clouds with the clear mask');
 }finally{f.display.dispose();}
}
async function originCase(Owner=NativeDisplayedSky){
 const f=fixture(Owner);try{
  const target=await begin(f,29900,null);
  const state=snapshot(30001,null),shown=f.display.offer('preview',target.target,target.job,state,30001);
  assert(shown,'A current target remains available when its outgoing gas expires');
  assert.equal(gasOf(shown),9,'The original gas contribution must disappear at the 30-second cap');
  assert(f.display.commit('preview',shown,target.job,f.resource,state,30001));
  assert.equal(f.display.state.gasOriginUtcMs,UTC+29900,'After the cap only current target provenance remains');
 }finally{f.display.dispose();}
}
async function finalPairCase(Owner=NativeDisplayedSky,{reduced=false}={}){
 const f=fixture(Owner,{reducedMotion:reduced});let receiptCurrent=true;
 f.display.window.SalahNativeSkyHost={cloudsCurrent:()=>receiptCurrent};
 try{
  const selectedAt=reduced?100:4999,selectedState=snapshot(selectedAt,clear,{reducedMotion:reduced});
  const selected=f.display.pair(selectedState,selectedAt);
  assert.equal(selected.resource.mask,'decoded-A');
  const at=reduced?120:5000,state=snapshot(at,clear,{reducedMotion:reduced});
  if(reduced)receiptCurrent=false;
  const shown=f.display.offer('preview',f.first,f.job,state,at);
  assert.equal(f.display.pairAdmissible(selected,state,at,{held:true}),false,'Final candidate-pair permission must reject the now-expired or revoked nonclear pair');
  assert.equal(f.display.commit('preview',shown,f.job,selected,state,at,{held:true}),false,'Commit cannot bypass final candidate-pair permission');
  const replacement=f.display.pair(state,at);
  assert.equal(replacement.resource,nativeClearSolarMask);
  assert(f.display.commit('preview',shown,f.job,replacement,state,at,{held:true}));
  assert.equal(f.display.pairRecord.cloudRGBA.length,0,'The same publication opportunity can install its matched clear replacement');
 }finally{f.display.dispose();}
}
function retainedArrayCount(value){
 const seen=new Set(),arrays=new Set();
 function walk(item){if(!item||typeof item!=='object'||seen.has(item))return;seen.add(item);if(ArrayBuffer.isView(item)){arrays.add(item);return;}for(const child of Object.values(item))walk(child);}
 walk(value);return arrays.size;
}
test('a ready mask admits fresh colour/scalars while another decode is pending, with its own fresh deadline',()=>{
 const f=fixture(),receipt={},sample={values:[.2,.3,.4]};
 f.display.window.SalahNativeSkyHost={cloudsCurrent:r=>r===receipt,cloudVisualCurrent:s=>s===sample};
 try{
  const cloudRGBA=Uint8ClampedArray.of(12,85,210,120),capture={cloudRGBA,cloudVisual:sample,cloudAuthority:receipt,native:{maxCloudAlpha:120/255,meanCloudAlpha:120/255}};
  const ready=f.display.pairForCapture(capture,snapshot(6000),6000);
  assert.equal(ready.resource,f.resource.resource,'Decoded mask readiness survives its old capture deadline only through a fresh matching alpha');
  assert.equal(ready.cloudRGBA,cloudRGBA,'The caller must paint full fresh colour, never relabel old RGB');
  assert.equal(ready.cloudVisual,sample);assert.equal(ready.cloudAuthority,receipt);
  assert.equal(ready.capturedAt,6000);assert.equal(ready.deadline,undefined);
  assert(f.display.pairAdmissible(ready,snapshot(6000),6000));
  assert.equal(f.display.pairForCapture({...capture,cloudRGBA:Uint8ClampedArray.of(12,85,210,121)},snapshot(6000),6000),null,'A different obstruction still needs a decode');
  assert.equal(f.display.pairForCapture({...capture,cloudAuthority:{}},snapshot(6000),6000),null,'A ready resource grants no factual receipt');
  const clear=f.display.pairForCapture({...capture,cloudRGBA:Uint8ClampedArray.of(10,20,30,0)},snapshot(6100),6100);
  assert.equal(clear.resource,nativeClearSolarMask);assert.equal(clear.cloudVisual,sample,'Naturally transparent fresh samples retain their own scalars');
 }finally{f.display.dispose();}
});
async function flatCase(Owner=NativeDisplayedSky){
 const f=fixture(Owner);try{
  let baseline=0;
  for(let i=0;i<40;i++){
   const at=100+i*100,state=snapshot(at,i%2?wet:overcast),job=nativeJob(state,true),target=frame(job,9+i);
   f.display.offer(i%2?'preview':'refined',target,job,state,at);await f.client.reply(2+i,at);
   const shown=f.display.offer(i%2?'preview':'refined',target,job,state,at);
   assert(f.display.commit(i%2?'preview':'refined',shown,job,f.resource,state,at,{held:true}));
   const count=retainedArrayCount({record:f.display.record,from:f.display.from,target:f.display.target,ready:f.display.ready});
   if(i===3)baseline=count;
   if(i>3)assert(count<=baseline+4,'Retained numerical arrays must stay bounded across interruptions');
  }
 }finally{f.display.dispose();}
}

async function failedPreparationCase(Owner=NativeDisplayedSky,mode='unavailable'){
 let calls=0,notifications=0,executions=0;
 class ObservedClient extends NativeDisplayClient{request(value){calls++;return super.request(value);}}
 const window={SalahCreateDisplayClient:()=>new ObservedClient({}, {workerFactory:()=>{
  if(mode==='unavailable')throw new Error('controlled startup failure');
  const worker={terminate(){},postMessage(message){queueMicrotask(()=>{
   if(message.kind==='boot')worker.onmessage?.({data:{kind:'ready'}});
   else{executions++;worker.onmessage?.({data:{kind:'error',id:message.id,error:'controlled preparation error'}});}
  });}};return worker;
 }})},display=new Owner(window),state=snapshot(0,clear,{timeScale:0}),job=nativeJob(state,true),first=frame(job,1);
 try{
  assert(display.commit('preview',display.offer('preview',first,job,state,0),job,null,state,0));
  display.listen('refined',()=>{notifications++;});
  const current=snapshot(0,wet,{timeScale:0}),nextJob=nativeJob(current,true),next=frame(nextJob,9,7);
  display.offer('refined',next,nextJob,current,100);await flush();
  const shown=display.offer('refined',next,nextJob,current,100);
  assert.equal(gasOf(shown),9,'Failed preparation must offer the complete current target even at fixed UTC');
  assert.equal(shown.raster.stellarLinear[0],7,'The direct fallback uses actual current target stars');
  assert.equal(display.state.transition.startedAt,null,'Failure alone cannot commit or end the displayed ease');
  assert(display.commit('refined',shown,nextJob,null,current,100));
  assert.equal(display.state.transition,null);assert.equal(display.state.stellarUtcMs,UTC);
  assert.equal(display.state.gasOriginUtcMs,UTC);assert.equal(nativeResultCurrent(job,current),false);
  assert.equal(display.state.preparationFailure,mode==='unavailable'?'unavailable':'error');
  assert.equal(display.inflight,null);assert.equal(notifications,1,'Failure schedules one publication, never a retry loop');
  for(const at of [5000,60000,86400000]){
   const fresh=display.offer('refined',next,nextJob,current,at);
   assert.equal(fresh,next);assert(display.commit('refined',fresh,nextJob,null,current,at));
  }
  assert.equal(calls,1,'A failed revision has a bounded preparation attempt');
  assert.equal(executions,mode==='unavailable'?0:1);
 }finally{display.dispose();}
}
test('display owner: unavailable worker truthfully settles a changed-weather target at fixed UTC',()=>failedPreparationCase());
test('display owner: preparation error truthfully settles a changed-weather target at fixed UTC',()=>failedPreparationCase(NativeDisplayedSky,'error'));
test('display owner: failed preparation cannot restore a complete target behind the stellar floor',async()=>{
 const f=fixture();try{
  const target=await begin(f);await prepared(f,target,3100,9,31);
  const current=snapshot(3200,overcast),job=nativeJob(current,true),next=frame(job,6,30);
  next.raster.starPreview={utcMs:UTC+3000};
  f.display.offer('refined',next,job,current,3200);
  f.client.requests.at(-1).resolve({status:'error'});await flush();
  const shown=f.display.offer('refined',next,job,current,3200);
  assert.equal(shown.raster.stellarLinear[0],31,'Failure retains the newer actual displayed sample');
  assert(f.display.commit('refined',shown,job,f.resource,current,3200,{held:true}));
  assert.equal(f.display.state.stellarUtcMs,UTC+3100);
  const freshState=snapshot(3300,overcast),freshJob=nativeJob(freshState,true),fresh=frame(freshJob,6,33);
  f.display.offer('refined',fresh,freshJob,freshState,3300);
  assert.equal(f.display.state.preparationFailure,null,'A genuinely new producer owns a new bounded attempt');
  f.client.requests.at(-1).resolve({status:'unavailable'});await flush();
  const recovered=f.display.offer('refined',fresh,freshJob,freshState,3300);
  assert.equal(recovered,fresh);assert(f.display.commit('refined',recovered,freshJob,f.resource,freshState,3300));
  assert.equal(f.display.state.stellarUtcMs,UTC+3300);assert.equal(f.display.state.gasOriginUtcMs,UTC+3300);
 }finally{f.display.dispose();}
});
test('display owner: an old revision failure cannot degrade its current successor',async()=>{
 const f=fixture();try{
  const oldState=snapshot(100,wet),oldJob=nativeJob(oldState,true),oldFrame=frame(oldJob,9);
  f.display.offer('preview',oldFrame,oldJob,oldState,100);const old=f.client.requests.at(-1);
  const state=snapshot(200,overcast),job=nativeJob(state,true),fresh=frame(job,6);
  f.display.offer('refined',fresh,job,state,200);old.resolve({status:'unavailable'});await flush();
  assert.equal(f.display.state.preparationFailure,null);
  await f.client.reply(1,200);const shown=f.display.offer('refined',fresh,job,state,200);
  assert(f.display.commit('refined',shown,job,f.resource,state,200));
  assert.equal(gasOf(shown),1,'A successful current preparation still starts from actual displayed gas');
  assert.equal(f.display.state.transition.startedAt,200);
 }finally{f.display.dispose();}
});
test('defect seed: ignoring settled worker failure is detected at fixed UTC',async()=>{
 class IgnoredFailure extends NativeDisplayedSky{failPreparation(){}}
 await assert.rejects(()=>failedPreparationCase(IgnoredFailure),/Failed preparation must offer the complete current target/);
});

test('display owner: a presenter handover starts from the actually committed endpoint',()=>handoverCase());
test('display owner: a same-goal retarget preserves progress and its original completion time',async()=>{
 const f=fixture();try{
  const target=await begin(f);const committed=await prepared(f,target,1600,4),displayedGas=gasOf(committed);
  const end=f.display.state.transition.endAt,state=snapshot(1700,wet),job=nativeJob(state,true),next=frame(job,9);
  f.display.offer('preview',next,job,state,1700);
  assert.equal(f.client.endpoints.from.gasLinear[0],displayedGas,'A current worker accept starts from displayed progress');
  await f.client.reply(4,1700);
  const shown=f.display.offer('preview',next,job,state,1700);assert(f.display.commit('preview',shown,job,f.resource,state,1700));
  assert.equal(f.display.state.transition.endAt,end,'Same-goal producer refresh cannot restart the complete ease');
 }finally{f.display.dispose();}
});
test('display owner: completed easing cannot restore older actual stellar data',()=>floorCase());
test('display owner: routine accepted jobs cannot renew the held-pair deadline',()=>deadlineCase());
test('display owner: a current job cannot re-date an old outgoing gas component',()=>originCase());
test('display owner: the selected pair deadline is enforced again at final publication',()=>finalPairCase());
test('display owner: M0 receipt revocation is enforced again at final publication',()=>finalPairCase(NativeDisplayedSky,{reduced:true}));
test('display owner: interruption history does not retain a raster ancestry chain',()=>flatCase());
test('display owner: short resume can ease changed gas with unchanged weather identity',async()=>{
 const f=fixture();try{
  f.display.pause(snapshot(250,clear,{paused:true}),250);f.display.resume(snapshot(750),750);
  const state=snapshot(750),job=nativeJob(state,true),next=frame(job,2);
  const shown=f.display.offer('preview',next,job,state,750,{resume:true});
  assert.equal(gasOf(shown),1,'First resume output continues from the pre-hide displayed gas');
  assert.equal(f.client.endpoints.from.gasLinear[0],1);
  assert.equal(f.client.endpoints.to.gasLinear[0],2);
 }finally{f.display.dispose();}
});
test('display owner: incompatible scene reset rejects an earlier prepared response',async()=>{
 const f=fixture();try{
  const state=snapshot(100,wet),job=nativeJob(state,true),next=frame(job,9);
  const waiting=f.display.offer('preview',next,job,state,100);
  const changed=snapshot(200,wet,{generation:2,sceneIdentity:'B'}),newJob=nativeJob(changed,true),newFrame=frame(newJob,7);
  f.display.offer('preview',newFrame,newJob,changed,200);await f.client.reply(4,100);
  assert.equal(f.display.state.prepared,false,'An old preparation cannot enter the new scene');
  assert.equal(f.display.commit('preview',waiting,job,f.resource,changed,200),false,'Old displayed intentions cannot commit in the new scene');
  assert.equal(f.display.pair(changed,200).resource,nativeClearSolarMask,'The incompatible old pair is unavailable');
 }finally{f.display.dispose();}
});
test('display owner: a current scene replacement can publish over a clear pair while its new mask decodes',()=>{
 const cold=new NativeDisplayedSky({});
 assert.equal(cold.pair(snapshot(0),0),null,'Initial construction retains its independent first-paint contract');cold.dispose();
 const f=fixture();try{
  const state=snapshot(100,clear,{generation:2,sceneIdentity:'B'}),job=nativeJob(state,true),fresh=frame(job,7,3);
  const shown=f.display.offer('preview',fresh,job,state,100),clearPair=f.display.pair(state,100);
  assert.equal(shown,fresh,'The incompatible scene has a genuinely current complete sky');
  assert.equal(clearPair.resource,nativeClearSolarMask);assert.equal(clearPair.cloudRGBA.length,0);
  assert.equal(f.display.bridgeNeeded(shown,100,100),true,'A prior displayed scene establishes the replacement obligation');
  assert(f.display.commit('preview',shown,job,clearPair,state,100,{held:true}));
  assert.equal(f.display.record.frame.raster.stellarLinear[0],3,'The new scene commits its actual new stellar plane');
  assert.equal(f.display.commit('refined',f.first,f.job,f.resource,state,100),false,'An old prepared intention cannot restore the retired scene');
 }finally{f.display.dispose();}
});
test('display owner: late successful publication starts a complete ease without extending the original gas or pair lifetime',async()=>{
 const f=fixture();try{
  const offered=snapshot(100,null),job=nativeJob(offered,true),target=frame(job,9);
  const waiting=f.display.offer('refined',target,job,offered,100);
  assert.equal(gasOf(waiting),1);assert.equal(f.display.state.transition.startedAt,null);
  assert.equal(f.display.pair(snapshot(4999,null),4999).resource,f.resource.resource);
  const expired=f.display.pair(snapshot(5000,null),5000);
  assert.equal(expired.resource,nativeClearSolarMask,'Waiting for preparation cannot extend the original captured pair');
  assert.equal(expired.deadline,5000);
  // This is the reply to the request captured at100. Delayed arrival cannot
  // relabel its astronomical sample as if it had been calculated at6100.
  await f.client.reply(1,100);
  const state=snapshot(6100,null),shown=f.display.offer('refined',target,job,state,6100),clear=f.display.pair(state,6100);
  assert.equal(shown.nativeDisplay.stellarUtcMs,UTC+100);
  assert(f.display.commit('refined',shown,job,clear,state,6100,{held:true}));
  assert.equal(f.display.state.gasOriginUtcMs,UTC,'The actual outgoing gas keeps its original source UTC');
  assert.deepEqual(f.display.state.transition,{startedAt:6100,endAt:9100},'The complete three-second ease starts at the first successful publication, excluding the offered but unpainted interval');
  for(const [at,gas] of [[7600,5],[9100,9]]){
   const current=snapshot(at,null);f.display.offer('refined',target,job,current,at);await f.client.reply(gas,at);
   const next=f.display.offer('refined',target,job,current,at),pair=f.display.pair(current,at);
   assert.equal(pair.resource,nativeClearSolarMask);assert.equal(pair.deadline,5000);
   assert(f.display.commit('refined',next,job,pair,current,at,{held:true}));
   if(at===7600){assert.equal(next.nativeDisplay.weight,.5);assert.notEqual(gasOf(next),1,'The actual shared gas operator has progressed');assert.notEqual(gasOf(next),9,'A half-progress publication is not an uneased endpoint');}
   else assert.equal(gasOf(next),9,'The actual target endpoint remains exact at completion');
  }
  assert.equal(f.display.state.transition,null);assert.equal(f.display.state.gasOriginUtcMs,UTC+100);
 }finally{f.display.dispose();}
});
test('display owner: easing never makes the old weather job authoritative',async()=>{
 const f=fixture();try{
  const state=snapshot(100,wet);f.display.observe(state,100);
  assert.equal(nativeResultCurrent(f.job,state),false);
  assert.equal(f.display.retain(f.job,state,100),true,'Display-only retention remains a separate permission');
  assert.equal(nativeResultCurrent(f.job,state),false);
 }finally{f.display.dispose();}
});

test('display owner: prepared planes do not materialize overwritten lazy producer planes on the presentation path',async()=>{
 const f=fixture();try{
  const state=snapshot(100,wet),job=nativeJob(state,true),target=frame(job,9);
  for(const key of ['linear','backgroundLinear'])Object.defineProperty(target.raster,key,{enumerable:true,configurable:true,
   get(){throw new Error('Unnecessary full producer plane materialization: '+key);}});
  f.display.offer('preview',target,job,state,100);await f.client.reply(1,100);
  assert.equal(f.display.state.prepared,true,'Worker planes supersede lazy producer planes without reading them');
  const shown=f.display.offer('preview',target,job,state,100);
  assert(f.display.commit('preview',shown,job,f.resource,state,100));
  assert.equal(gasOf(shown),1);
  assert.deepEqual(f.display.state.errors,[]);
 }finally{f.display.dispose();}
});

// Each seed alters an actual production method at the owning boundary, then
// reuses the same invariant scenario. No replacement display state model exists.
test('defect seed: using the target as the outgoing handover endpoint is detected',async()=>{
 class TargetOrigin extends NativeDisplayedSky {setTarget(...args){super.setTarget(...args);if(this.from)this.from=this.target.endpoint;}}
 await assert.rejects(()=>handoverCase(TargetOrigin),/Handover preparation starts from the committed gas/);
});
test('defect seed: renewing the pair deadline on each read is detected',async()=>{
 class RenewedPair extends NativeDisplayedSky {pair(state,now){if(this.pairRecord){this.pairHeldAt=now;this.pairRecord={...this.pairRecord,capturedAt:now};}return super.pair(state,now);}}
 await assert.rejects(()=>deadlineCase(RenewedPair),/retained-pair deadline/);
});
test('defect seed: bypassing the final candidate-pair permission is detected at both boundaries',async()=>{
 class UncheckedPair extends NativeDisplayedSky {pairAdmissible(){return true;}}
 await assert.rejects(()=>finalPairCase(UncheckedPair),/Final candidate-pair permission/);
 await assert.rejects(()=>finalPairCase(UncheckedPair,{reduced:true}),/Final candidate-pair permission/);
});
test('defect seed: restoring worker stars after completion is detected',async()=>{
 class RestoredStars extends NativeDisplayedSky {offer(...args){const shown=super.offer(...args);return this.record&&!this.ease?args[1]:shown;}}
 await assert.rejects(()=>floorCase(RestoredStars),/Completion preserves the actual newer stellar plane/);
});
test('defect seed: re-dating the committed gas endpoint is detected',async()=>{
 class RedatedGas extends NativeDisplayedSky {commit(...args){const committed=super.commit(...args);if(committed){this.record.endpoint={...this.record.endpoint,utcMs:args[4].utcMs};if(this.from)this.from={...this.from,utcMs:args[4].utcMs};}return committed;}}
 await assert.rejects(()=>originCase(RedatedGas),/original gas contribution must disappear|After the cap only current target provenance remains/);
});
test('defect seed: retaining prior displayed frames as ancestors is detected',async()=>{
 class Ancestry extends NativeDisplayedSky {commit(...args){const before=this.record?.frame,committed=super.commit(...args);if(committed&&before&&this.record.frame!==before)this.record.frame.nativeTransition={source:before};return committed;}}
 await assert.rejects(()=>flatCase(Ancestry),/Retained numerical arrays must stay bounded/);
});
