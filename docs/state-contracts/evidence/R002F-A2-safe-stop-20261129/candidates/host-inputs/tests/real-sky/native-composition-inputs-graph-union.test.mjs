import test from 'node:test';
import assert from 'node:assert/strict';
import {captureNativeRefinedEligibility} from '../../real-sky/native-composition-host-inputs.mjs';
import {NativeSkyLifecycle} from '../../real-sky/native-lifecycle.mjs';
import {nativeJob} from '../../real-sky/native-contract.mjs';

function ordinary(){
 const state={utcMs:1700000000000,lat:40,lon:-74,heightM:10,sceneIdentity:'v4-union-control',generation:1,
 camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:{src:'accepted-native',temp:12,vis:20000},units:'c',timeScale:1,paused:false};
 const lifecycle=new NativeSkyLifecycle({capture:()=>state,execute:()=>{throw new Error('unused');},now:()=>0});
 lifecycle.observe(state);const job=nativeJob(state,true);job.native.lifecycleEpoch=lifecycle.epoch;
 return {state,lifecycle,job,record:captureNativeRefinedEligibility({lifecycle,job})};
}
test('U01 removed nonenumerable plain data remains supported with the original two UTC and pause observations',()=>{
 const m=ordinary(),state=structuredClone(m.state),hidden=Object.assign(Object.create(null),{data:'plain'});let utcReads=0,pauseReads=0;
 Object.defineProperty(state,'hidden',{value:hidden,enumerable:false,configurable:true});
 Object.defineProperty(state,'utcMs',{get(){if(++utcReads===1)delete state.hidden;return m.state.utcMs;}});
 Object.defineProperty(state,'paused',{get(){pauseReads++;return false;}});
 assert.equal(m.record.current(state,0),true);assert.equal(utcReads,2);assert.equal(pauseReads,2);
 assert.equal(Object.hasOwn(state,'hidden'),false);assert.equal(hidden.data,'plain');
});
test('U02 an enumerable root backreference visited only by the first traversal still refuses without extra UTC acquisition',()=>{
 const m=ordinary(),state=structuredClone(m.state),hidden={root:state};let utcReads=0;
 Object.defineProperty(state,'hidden',{value:hidden,enumerable:false,configurable:true});
 Object.defineProperty(state,'utcMs',{get(){if(++utcReads===1)delete state.hidden;return m.state.utcMs;}});
 const allowed=m.record.current(state,0);
 assert.equal(utcReads,2);assert.equal(allowed,false);assert.equal(hidden.root,state);
 assert.equal(Object.hasOwn(state,'hidden'),false);assert.equal(m.record.current(state,0),true);assert.equal(utcReads,4);
});
test('U03 a retained plain object gaining a root backreference during removal cannot make the final probe reacquire UTC',()=>{
 const m=ordinary(),state=structuredClone(m.state),hidden={data:'plain'};let utcReads=0;
 Object.defineProperty(state,'hidden',{value:hidden,enumerable:false,configurable:true});
 Object.defineProperty(state,'utcMs',{get(){if(++utcReads===1){delete state.hidden;hidden.root=state;}return m.state.utcMs;}});
 const allowed=m.record.current(state,0);
 assert.equal(utcReads,2);assert.equal(allowed,false);assert.equal(hidden.root,state);assert.equal(Object.hasOwn(state,'hidden'),false);
});
