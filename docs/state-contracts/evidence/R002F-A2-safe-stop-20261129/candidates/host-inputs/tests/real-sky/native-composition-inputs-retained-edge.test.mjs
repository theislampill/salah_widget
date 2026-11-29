import test from 'node:test';
import assert from 'node:assert/strict';
import {captureNativeRefinedEligibility} from '../../real-sky/native-composition-host-inputs.mjs';
import {NativeSkyLifecycle} from '../../real-sky/native-lifecycle.mjs';
import {nativeJob} from '../../real-sky/native-contract.mjs';
function ordinary(){
 const state={utcMs:1700000000000,lat:40,lon:-74,heightM:10,sceneIdentity:'v4-independent-retained-edges',generation:1,
 camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:{src:'review-input',temp:12,vis:20000},units:'c',timeScale:1,paused:false};
 const lifecycle=new NativeSkyLifecycle({capture:()=>state,now:()=>0,execute:()=>{throw new Error('unused');}});
 lifecycle.observe(state);const job=nativeJob(state,true);job.native.lifecycleEpoch=lifecycle.epoch;
 return {state,lifecycle,job,record:captureNativeRefinedEligibility({lifecycle,job})};
}
function removedOnFirstUtc(m,change){
 const state=structuredClone(m.state),hidden={data:'retained'};let reads=0;
 Object.defineProperty(state,'hidden',{enumerable:false,configurable:true,value:hidden});
 Object.defineProperty(state,'utcMs',{get(){if(++reads===1){delete state.hidden;change(hidden,state);}return m.state.utcMs;}});
 return {state,hidden,reads:()=>reads};
}
test('E01 a removed plain record gaining a proxy through a new hidden edge still refuses',()=>{
 const m=ordinary();let visits=0;
 const x=removedOnFirstUtc(m,hidden=>Object.defineProperty(hidden,'nested',{enumerable:false,value:new Proxy({}, {getPrototypeOf(t){visits++;return Object.getPrototypeOf(t);}})}));
 assert.equal(m.record.current(x.state,0),false);assert.equal(x.reads(),2);assert.equal(visits,1);
 assert.equal(Object.hasOwn(x.state,'hidden'),false);assert.equal(m.record.current(m.state,0),true);
});
test('E02 retained refresh finds a root backreference behind two newly introduced hidden edges without extra UTC',()=>{
 const m=ordinary();
 const x=removedOnFirstUtc(m,(hidden,state)=>{
  const middle=Object.create(null),last={root:state};
  Object.defineProperty(middle,'last',{value:last,enumerable:false});
  Object.defineProperty(hidden,'middle',{value:middle,enumerable:false});
 });
 assert.equal(m.record.current(x.state,0),false);assert.equal(x.reads(),2);
 assert.equal(x.hidden.middle.last.root,x.state);
});
test('E03 a non-clock accessor introduced into a removed retained record refuses without invocation',()=>{
 const m=ordinary();let calls=0;
 const x=removedOnFirstUtc(m,hidden=>Object.defineProperty(hidden,'late',{enumerable:false,get(){calls++;return {root:x.state};}}));
 assert.equal(m.record.current(x.state,0),false);assert.equal(x.reads(),2);assert.equal(calls,0);
});
test('E04 reentry during retained descriptor refresh refuses and the per-call graph clears for a valid later call',()=>{
 const m=ordinary(),state=structuredClone(m.state);let keys=0,prototypes=0,utcReads=0,nested;
 const proxy=new Proxy({}, {getPrototypeOf(t){prototypes++;return Object.getPrototypeOf(t);},ownKeys(t){if(++keys===2)nested=m.record.current(m.state,0);return Reflect.ownKeys(t);}});
 Object.defineProperty(state,'hidden',{enumerable:false,configurable:true,value:proxy});
 Object.defineProperty(state,'utcMs',{get(){if(++utcReads===1)delete state.hidden;return m.state.utcMs;}});
 assert.equal(m.record.current(state,0),false);assert.equal(nested,false);assert.equal(keys,2);assert.equal(prototypes,1);assert.equal(utcReads,2);
 assert.equal(m.record.current(m.state,0),true);
});
test('E05 epoch invalidation during retained descriptor refresh remains invalid after the bad edge is gone',()=>{
 const m=ordinary(),state=structuredClone(m.state),originalEpoch=m.lifecycle.epoch;let keys=0,utcReads=0;
 const proxy=new Proxy({}, {ownKeys(t){if(++keys===2)m.lifecycle.epoch++;return Reflect.ownKeys(t);}});
 Object.defineProperty(state,'hidden',{enumerable:false,configurable:true,value:proxy});
 Object.defineProperty(state,'utcMs',{get(){if(++utcReads===1)delete state.hidden;return m.state.utcMs;}});
 assert.equal(m.record.current(state,0),false);assert.equal(keys,2);assert.equal(utcReads,2);
 assert.equal(m.lifecycle.epoch,originalEpoch+1);assert.equal(m.job.native.lifecycleEpoch,originalEpoch);
 assert.equal(m.record.current(m.state,0),false);assert.equal(m.record.epoch,originalEpoch);assert.equal(m.record.job,m.job);
});
