import test from 'node:test';
import assert from 'node:assert/strict';
import {captureNativeRefinedEligibility} from '../../real-sky/native-composition-host-inputs.mjs';
import {NativeSkyLifecycle} from '../../real-sky/native-lifecycle.mjs';
import {nativeJob} from '../../real-sky/native-contract.mjs';

function ordinary(){
 const state={utcMs:1700000000000,lat:40,lon:-74,heightM:10,sceneIdentity:'review-v2-shape',generation:1,
 camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:{src:'review-input',temp:12,vis:20000},units:'c',timeScale:1,paused:false};
 const lifecycle=new NativeSkyLifecycle({capture:()=>state,execute:()=>{throw new Error('unused');},now:()=>0});
 lifecycle.observe(state);const job=nativeJob(state,true);job.native.lifecycleEpoch=lifecycle.epoch;
 return {state,lifecycle,job,record:captureNativeRefinedEligibility({lifecycle,job})};
}
test('RN1 enumerable proxy introduced on the final UTC read is refused',()=>{
 const m=ordinary(),state=structuredClone(m.state);let reads=0;
 Object.defineProperty(state,'utcMs',{get(){if(++reads===2)state.diagnostic=new Proxy({},{});return m.state.utcMs;}});
 assert.equal(m.record.current(state,0),false);assert.equal(reads,2);
});
test('RN2 a nonenumerable nested proxy cannot mutate the original epoch during final shape acquisition and still pass',()=>{
 const m=ordinary(),state=structuredClone(m.state),epoch=m.lifecycle.epoch;let shapeReads=0;
 const hidden=new Proxy({}, {getPrototypeOf(target){if(++shapeReads===2)m.lifecycle.epoch++;return Object.getPrototypeOf(target);}});
 Object.defineProperty(state,'diagnostic',{enumerable:false,value:hidden});
 const allowed=m.record.current(state,0);
 assert.equal(shapeReads,2);assert.equal(m.lifecycle.epoch,epoch+1);assert.notEqual(m.job.native.lifecycleEpoch,m.lifecycle.epoch);
 assert.equal(allowed,false,'a hidden proxy survived the declared proxy refusal and invalidated the original epoch after its final check');
});
test('RN3 valid null-prototype and nonenumerable plain data remain supported',()=>{
 const m=ordinary(),state=Object.assign(Object.create(null),structuredClone(m.state));
 state.camera=Object.assign(Object.create(null),state.camera);
 Object.defineProperty(state,'diagnostic',{value:Object.assign(Object.create(null),{reason:'data'}),enumerable:false});
 assert.equal(m.record.current(state,0),true);
});
