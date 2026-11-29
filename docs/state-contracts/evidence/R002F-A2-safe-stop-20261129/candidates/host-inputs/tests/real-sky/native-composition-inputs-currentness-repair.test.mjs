import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {captureNativeRefinedEligibility} from '../../real-sky/native-composition-host-inputs.mjs';
import {NativeSkyLifecycle} from '../../real-sky/native-lifecycle.mjs';
import {nativeJob,nativeResultCurrent} from '../../real-sky/native-contract.mjs';

function base(){return {utcMs:1700000000000,lat:40,lon:-74,heightM:10,sceneIdentity:'repair-scene',generation:1,
 camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:{src:'accepted-native',temp:12,vis:20000},
 elevationOwner:{generation:1,lat:40,lon:-74},units:'c',timeScale:1,paused:false};}
function ordinary(state=base()){
 const lifecycle=new NativeSkyLifecycle({capture:()=>state,now:()=>0,execute:()=>{throw new Error('unused');}});
 lifecycle.observe(state);const job=nativeJob(state,true);job.native.lifecycleEpoch=lifecycle.epoch;
 return {state,lifecycle,job,record:captureNativeRefinedEligibility({lifecycle,job})};
}
for(const [name,change] of [
 ['generation',s=>s.generation++],['latitude',s=>s.lat++],['camera',s=>s.camera.azDeg++],
 ['weather',s=>s.weather.temp++],['elevation-owner',s=>s.elevationOwner.generation++]
])test('RC1 '+name+' changed on the final same-valued UTC observation refuses',()=>{
 const m=ordinary(),state=structuredClone(m.state);let reads=0;
 Object.defineProperty(state,'utcMs',{get(){if(++reads===2)change(state);return m.state.utcMs;}});
 const result=m.record.current(state,0);assert.equal(reads,2);assert.equal(nativeResultCurrent(m.job,state),false);assert.equal(result,false);
});
test('RC2 identity accessors refuse without invocation under the narrowed data-record contract',()=>{
 const m=ordinary(),state={...m.state};let calls=0;
 Object.defineProperty(state,'units',{enumerable:true,get(){calls++;state.generation++;return 'c';}});
 assert.equal(m.record.current(state,0),false);assert.equal(calls,0);
});
test('RC3 nested toJSON dispatch refuses without invoking the accessor',()=>{
 const m=ordinary(),state=structuredClone(m.state);let calls=0;
 Object.defineProperty(state.camera,'toJSON',{get(){calls++;state.generation++;return ()=>m.state.camera;}});
 assert.equal(m.record.current(state,0),false);assert.equal(calls,0);
});
test('RC4 late clock-side pause and original lifecycle epoch changes still refuse',()=>{
 for(const kind of ['pause','epoch']){
  const m=ordinary(),state=structuredClone(m.state);let reads=0;
  Object.defineProperty(state,'utcMs',{get(){if(++reads===2){if(kind==='pause')state.paused=true;else m.lifecycle.epoch++;}return m.state.utcMs;}});
  assert.equal(m.record.current(state,0),false);assert.equal(reads,2);
 }
});
test('RC5 exact pinned host capture(false) produces compatible data records without helper adoption',()=>{
 const code=readFileSync(new URL('../../real-sky/native-host-hooks.js',import.meta.url),'utf8');
 const utcMs=1700000000000;let sourceReads=0,lunarAdoptions=0;
 const card={classList:{contains:()=>false}};
 const bindings={window:{SalahMoonRuntime:{surface(){lunarAdoptions++;throw new Error('no lunar adoption');}}},document:{hidden:false},
 A2_TRIAL:true,_runtimeGeneration:1,lat:40,lon:-74,simulationReady:()=>true,skySceneIdentity:()=> 'actual-hook-source',
 selectedWeather:()=>{sourceReads++;return {src:'accepted-native',temp:12,rh:50,vis:20000,cloud:0,code:0,wind:1};},
 weatherAppearance:()=>({phase:'current',startAt:0,deadline:0,pendingTransitionAt:null,equivalenceKey:'fixture',refinedBasis:{...base()}}),
 simNow:()=>{sourceReads++;return utcMs;},_cacheTz:'UTC',tz:'UTC',TIMESCALE:1,units:'c',LPOLL:0,isMotionReduced:()=>false,
 q:new URLSearchParams(),$:()=>card,today:{},_pbrFailed:false};
 const host=Function(...Object.keys(bindings),code+'\nreturn window.SalahNativeSkyHost;')(...Object.values(bindings));
 assert.equal(host.acceptedElevation(20,1,40,-74),true);
 const snapshot=host.capture(false),m=ordinary(snapshot),before=sourceReads;
 assert.equal(m.record.current(snapshot,0),true);assert.equal(sourceReads,before);assert.equal(lunarAdoptions,0);
 assert.equal(m.record.current({...snapshot,utcMs:utcMs+30000},30000),true);
 assert.equal(m.record.current({...snapshot,utcMs:utcMs+30000.25},30000.25),false);
});
