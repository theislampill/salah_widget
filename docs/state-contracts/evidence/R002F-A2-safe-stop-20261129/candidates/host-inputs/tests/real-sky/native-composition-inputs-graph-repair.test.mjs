import test from 'node:test';
import assert from 'node:assert/strict';
import {captureNativeRefinedEligibility} from '../../real-sky/native-composition-host-inputs.mjs';
import {NativeSkyLifecycle} from '../../real-sky/native-lifecycle.mjs';
import {nativeJob} from '../../real-sky/native-contract.mjs';

function ordinary(){
 const state={utcMs:1700000000000,lat:40,lon:-74,heightM:10,sceneIdentity:'v3-graph-control',generation:1,
 camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:{src:'accepted-native',temp:12,vis:20000},units:'c',timeScale:1,paused:false};
 const lifecycle=new NativeSkyLifecycle({capture:()=>state,execute:()=>{throw new Error('unused');},now:()=>0});
 lifecycle.observe(state);const job=nativeJob(state,true);job.native.lifecycleEpoch=lifecycle.epoch;
 return {state,lifecycle,job,record:captureNativeRefinedEligibility({lifecycle,job})};
}
test('G01 inert nonenumerable proxy refuses independently of lifecycle mutation',()=>{
 const m=ordinary(),state=structuredClone(m.state);
 Object.defineProperty(state,'diagnostic',{value:new Proxy({},{}),enumerable:false});
 assert.equal(m.record.current(state,0),false);
 assert.equal(m.record.current(m.state,0),true);
});
test('G02 proxy behind two nonenumerable data edges also reaches cloneability refusal',()=>{
 const m=ordinary(),state=structuredClone(m.state),diagnostic=Object.create(null);
 Object.defineProperty(diagnostic,'nested',{value:new Proxy({},{}),enumerable:false});
 Object.defineProperty(state,'diagnostic',{value:diagnostic,enumerable:false});
 assert.equal(m.record.current(state,0),false);
});
test('G03 nonenumerable proxy introduced on the second UTC read refuses without a third read',()=>{
 const m=ordinary(),state=structuredClone(m.state);let reads=0;
 Object.defineProperty(state,'utcMs',{get(){if(++reads===2)Object.defineProperty(state,'diagnostic',{value:new Proxy({},{}),enumerable:false});return m.state.utcMs;}});
 assert.equal(m.record.current(state,0),false);assert.equal(reads,2);
});
test('G04 nonenumerable null-prototype plain data, aliases and cycles with data clocks stay valid',()=>{
 const m=ordinary(),state=Object.assign(Object.create(null),structuredClone(m.state)),diagnostic=Object.assign(Object.create(null),{reason:'data'});
 diagnostic.self=diagnostic;diagnostic.root=state;
 Object.defineProperty(state,'diagnostic',{value:diagnostic,enumerable:false});
 assert.equal(m.record.current(state,0),true);
 assert.equal(Object.getOwnPropertyDescriptor(state,'diagnostic').enumerable,false);
 assert.equal(state.diagnostic,diagnostic);assert.equal(diagnostic.self,diagnostic);assert.equal(diagnostic.root,state);
});
test('G05 accessor clock with an enumerable root backreference refuses before extra clock acquisition',()=>{
 const m=ordinary(),state=structuredClone(m.state);let reads=0;
 Object.defineProperty(state,'utcMs',{get(){reads++;return m.state.utcMs;}});state.loop=state;
 const allowed=m.record.current(state,0);assert.equal(reads,2);assert.equal(allowed,false);
});
test('G06 clock accessor with only a nonenumerable root backreference retains two reads and valid plain data',()=>{
 const m=ordinary(),state=structuredClone(m.state),diagnostic={reason:'data'};let reads=0;
 Object.defineProperty(state,'utcMs',{get(){reads++;return m.state.utcMs;}});
 Object.defineProperty(diagnostic,'root',{value:state,enumerable:false});
 Object.defineProperty(state,'diagnostic',{value:diagnostic,enumerable:false});
 assert.equal(m.record.current(state,0),true);assert.equal(reads,2);
});
