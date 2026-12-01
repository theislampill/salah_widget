import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeJob,nativeResultCurrent,nativeMoonPublicationCurrent} from '../../real-sky/native-contract.mjs';
const base={utcMs:Date.parse('2026-09-07T20:30Z'),lat:24.47,lon:39.61,heightM:610,generation:1,sceneIdentity:'A',tz:'Asia/Riyadh',timeScale:1,weather:null,lp:0,reducedMotion:true,paused:false,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0}};
const module=await import('../../real-sky/native-lifecycle.mjs').catch(()=>({}));
const tick=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
function harness(){
 assert.equal(typeof module.NativeSkyLifecycle,'function','Native lifecycle fence must exist');
 let state={...base},now=0;const jobs=[],painted=[],cleared=[],errors=[];
 const c=new module.NativeSkyLifecycle({capture:()=>state,now:()=>now,execute:job=>new Promise((resolve,reject)=>jobs.push({job,resolve,reject})),onResult:(r,id,j)=>painted.push(j),onInvalidate:r=>cleared.push(r),onError:e=>errors.push(String(e)),physical:true});
 return {c,jobs,painted,cleared,errors,get state(){return state;},set:patch=>{state={...state,...patch};},advance:(wall,mono=wall)=>{state={...state,utcMs:state.utcMs+wall};now+=mono;},finish:async(i=jobs.length-1)=>{jobs[i].resolve({status:'ready',raster:{}});await tick();},tick};
}
test('an unchanged scene cannot admit a frame two minutes out of date',()=>assert.equal(nativeResultCurrent(nativeJob(base,true),{...base,utcMs:base.utcMs+120000}),false));
test('ordinary short worker latency remains eligible',()=>assert.equal(nativeResultCurrent(nativeJob(base,true),{...base,utcMs:base.utcMs+2000}),true));
test('frozen preview result at the exact accepted time is eligible',()=>assert.equal(nativeResultCurrent(nativeJob({...base,timeScale:0},true),{...base,timeScale:0}),true));
test('initial request renders once and retains captured input',async()=>{const h=harness();h.c.request();assert.equal(h.jobs.length,1);await h.finish();assert.equal(h.painted.length,1);assert.equal(h.painted[0].observer.utcMs,base.utcMs);h.c.dispose();});
test('A→B obsolete successful completion cannot paint A',async()=>{const h=harness();h.c.request();h.set({lat:28.5,sceneIdentity:'B',generation:2});h.c.request();await h.finish(0);assert.equal(h.painted.length,0);assert.equal(h.jobs.length,2);await h.finish(1);assert.equal(h.painted[0].observer.latDeg,28.5);h.c.dispose();});
test('A→B→A coalesces to newest A generation without painting first A',async()=>{const h=harness();h.c.request();h.set({sceneIdentity:'B',generation:2});h.c.request();h.set({sceneIdentity:'A',generation:3});h.c.request();await h.finish(0);assert.equal(h.painted.length,0);assert.equal(h.jobs.length,2);assert.equal(h.jobs[1].job.native.generation,3);await h.finish(1);assert.equal(h.painted.length,1);h.c.dispose();});
test('obsolete rejection cannot report error over newer target',async()=>{const h=harness();h.c.request();h.set({sceneIdentity:'B',generation:2});h.c.request();h.jobs[0].reject(new Error('obsolete error'));await tick();assert.deepEqual(h.errors,[]);await h.finish(1);assert.equal(h.painted.length,1);h.c.dispose();});
test('explicit invalidation fences a pending completion even when identity is reused',async()=>{const h=harness();h.c.request();h.c.invalidate('reset');await h.finish();assert.equal(h.painted.length,0);h.c.request(true);await h.finish();assert.equal(h.painted.length,1);h.c.dispose();});
test('wall-clock forward discontinuity fences late completion with same scene identity',async()=>{const h=harness();h.c.request();h.advance(120000,100);h.c.request();await h.finish(0);assert.equal(h.painted.length,0);await h.finish(1);assert.equal(h.painted[0].observer.utcMs,base.utcMs+120000);h.c.dispose();});
test('wall-clock backward discontinuity is caught even without a timer poll',async()=>{const h=harness();h.c.request();h.advance(-30000,100);await h.finish();assert.equal(h.painted.length,0);h.c.request();await h.finish();assert.equal(h.painted[0].observer.utcMs,base.utcMs-30000);h.c.dispose();});
test('short explicit seek changing native anchor also fences',async()=>{const h=harness();h.c.request();h.set({utcMs:base.utcMs+100,sceneIdentity:'anchor-changed'});h.c.request();await h.finish(0);assert.equal(h.painted.length,0);await h.finish(1);assert.equal(h.painted[0].observer.utcMs,base.utcMs+100);h.c.dispose();});
test('normal wall time and monotonic time advancement does not repeatedly supersede slow job',async()=>{const h=harness();h.c.request();for(let i=0;i<10;i++){h.advance(500);h.c.request();}assert.equal(h.jobs.length,1);await h.finish();assert.equal(h.painted.length,1);h.c.dispose();});
test('invalid input clears and cannot retain old diagnostic authority',async()=>{const h=harness();h.c.request();await h.finish();h.set({lat:null});h.c.request();assert.equal(h.c.current(h.painted[0]),false);assert.ok(h.c.state.invalidations>0);h.set({lat:base.lat});h.c.request();await h.finish();assert.equal(h.painted.length,2);h.c.dispose();});
test('hidden state refuses forced work and obsolete completions',async()=>{const h=harness();h.c.request();h.set({paused:true});h.c.request(true);await h.finish();assert.equal(h.painted.length,0);assert.equal(h.jobs.length,1);h.advance(120000);h.set({paused:false});h.c.request(true);await h.finish();assert.equal(h.painted.length,1);assert.equal(h.painted[0].observer.utcMs,base.utcMs+120000);h.c.dispose();});
test('reduced motion invalidates but does not freeze accepted astronomical time',async()=>{const h=harness();h.c.request();await h.finish();h.advance(2000);h.set({reducedMotion:false});h.c.request();await h.finish();assert.equal(h.painted.length,2);assert.equal(h.painted[1].observer.utcMs,base.utcMs+2000);h.c.dispose();});
test('timezone-only update invalidates even with unchanged coordinates',async()=>{const h=harness();h.c.request();h.set({tz:'UTC'});h.c.request();await h.finish(0);assert.equal(h.painted.length,0);await h.finish(1);assert.equal(h.painted.length,1);h.c.dispose();});
test('expired accepted frame clears before a refresh',async()=>{const h=harness();h.c.request();await h.finish();const job=h.painted[0];h.advance(60001);assert.equal(h.c.current(job),false);h.c.request();await h.finish();assert.equal(h.painted.length,2);h.c.dispose();});
test('dispose fences all callbacks and never restarts',async()=>{const h=harness();h.c.request();h.c.dispose();await h.finish();assert.equal(h.painted.length,0);h.c.request(true);assert.equal(h.jobs.length,1);assert.equal(h.c.state.disposed,true);});

test('target epoch is captured even without a slot and is the sole target publication fence',()=>{
 const s={...base,moonTargetEpoch:4},job=nativeJob(s,true);
 assert.equal(job.native.moonTargetEpoch,4);
 assert.equal(nativeMoonPublicationCurrent(job,s),true);
 assert.equal(nativeMoonPublicationCurrent(job,{...s,moonTargetEpoch:5}),false);
 const slotted=nativeJob({...s,moonSlot:{x:268,y:55}},true);
 assert.equal(nativeMoonPublicationCurrent(slotted,{...s,moonTargetEpoch:5,moonSlot:{x:268,y:55}}),false,'a non-null old slot has no exemption');
 assert.equal(nativeMoonPublicationCurrent(slotted,s),true,'epoch, not slot presence, defines authority');
 for(const moonTargetEpoch of [-1,NaN,1.2,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>nativeJob({...s,moonTargetEpoch},true),/epoch/i);
});

test('same UTC target replacement requests while the original pixels remain retainable',async()=>{
 const h=harness();h.set({timeScale:0,moonTargetEpoch:1});h.c.request();await h.finish();
 const original=h.painted[0],withdrawals=h.cleared.length;
 h.set({moonTargetEpoch:2,moonSlot:{x:268,y:55}});
 assert.equal(h.c.current(original),true,'physical age and scene still permit retention');
 h.c.request();assert.equal(h.jobs.length,2,'epoch change bypasses unchanged UTC and throttle');
 assert.equal(h.cleared.length,withdrawals,'target replacement does not blank retained pixels');
 await h.finish();assert.equal(h.painted.at(-1).native.moonTargetEpoch,2);h.c.dispose();
});

test('epoch replacement queues at the same UTC while an older request is pending',async()=>{
 const h=harness();h.set({timeScale:0,moonTargetEpoch:1});h.c.request();
 h.set({moonTargetEpoch:2});h.c.request();
 await h.finish(0);assert.equal(h.painted.length,0,'obsolete completion never reaches host');
 assert.equal(h.jobs.length,2,'latest epoch is queued despite identical UTC');
 await h.finish(1);assert.equal(h.painted[0].native.moonTargetEpoch,2);h.c.dispose();
});

test('a target change after request is fenced even without an intervening poll',async()=>{
 const h=harness();h.set({timeScale:0,moonTargetEpoch:1,moonSlot:{x:268,y:55}});h.c.request();
 h.set({moonTargetEpoch:2});await h.finish();assert.equal(h.painted.length,0);
 h.c.request();await h.finish();assert.equal(h.painted[0].native.moonTargetEpoch,2);h.c.dispose();
});

test('a throwing numerical acceptance retracts its tentative same-UTC scheduling memo',async()=>{
 const h=harness();h.set({timeScale:0});const accept=h.c.hooks.onResult;
 h.c.hooks.onResult=()=>{throw Error('acceptance boundary failed');};
 h.c.request();await h.finish();assert.equal(h.c.displayed,null);
 assert.match(h.errors[0],/acceptance boundary failed/);
 h.c.hooks.onResult=accept;h.advance(0,4000);h.c.request();await h.finish();
 assert.equal(h.painted.length,1);h.c.dispose();
});

test('successful recomposition restores the scheduling memo only for the current target epoch',async()=>{
 const h=harness();h.set({timeScale:0,moonTargetEpoch:1});h.c.request();await h.finish();
 const job=h.painted[0];h.c.retract(job);assert.equal(h.c.displayed,null);
 assert.equal(h.c.commit(job,h.state),true);assert.equal(h.c.displayed,job);
 h.advance(0,4000);assert.equal((await h.c.request()).status,'unchanged');
 h.set({moonTargetEpoch:2});h.c.retract(job);
 assert.equal(h.c.commit(job,h.state),false);assert.equal(h.c.displayed,null);h.c.dispose();
});

test('late old-epoch rejection cannot release the replacement fault throttle at frozen UTC',async()=>{
 const h=harness();try{
  h.set({timeScale:0,moonTargetEpoch:1});h.c.request();await h.finish();
  const old=h.painted[0];h.set({moonTargetEpoch:2});h.c.request();await h.finish();
  h.c.retract(h.painted.at(-1));h.c.retract(old,true);
  const retry=h.c.request();
  assert.equal(h.jobs.length,2,'an old target cannot lift the current failed publication throttle');
  assert.equal((await retry).status,'throttled');
 }finally{h.c.dispose();}
});

test('an obsolete target worker error cannot publish a current failure before the next poll',async()=>{
 const h=harness();try{
  h.set({timeScale:0,moonTargetEpoch:1});const pending=h.c.request();
  h.set({moonTargetEpoch:2});h.jobs[0].reject(Error('obsolete epoch one failure'));await pending;await tick();
  assert.deepEqual(h.errors,[],'an old target error has no current diagnostic authority');
  assert.equal(h.c.state.rejected,1);
  h.c.request();await h.finish();assert.equal(h.painted[0].native.moonTargetEpoch,2);
 }finally{h.c.dispose();}
});

test('an obsolete target cannot attribute its expired success to current rate throughput',async()=>{
 const h=harness();try{
  h.set({timeScale:20,moonTargetEpoch:1});h.c.request();
  h.advance(31000,1550);h.set({moonTargetEpoch:2});await h.finish();
  assert.equal(h.painted.length,0);
  assert.notEqual(h.c.state.availability.reason,'rate-throughput','obsolete target latency is not a current throughput failure');
 }finally{h.c.dispose();}
});
