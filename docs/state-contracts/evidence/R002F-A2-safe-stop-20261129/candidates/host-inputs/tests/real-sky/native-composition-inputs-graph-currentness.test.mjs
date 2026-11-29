import test from 'node:test';
import assert from 'node:assert/strict';
import {captureNativeRefinedEligibility} from '../../real-sky/native-composition-host-inputs.mjs';
import {NativeSkyLifecycle} from '../../real-sky/native-lifecycle.mjs';
import {nativeJob,nativeResultCurrent} from '../../real-sky/native-contract.mjs';
function ordinary(){
 const state={utcMs:1700000000000,lat:40,lon:-74,heightM:10,sceneIdentity:'v3-independent-graph',generation:1,
 camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:{src:'review-input',temp:12,vis:20000},units:'c',timeScale:1,paused:false};
 const lifecycle=new NativeSkyLifecycle({capture:()=>state,now:()=>0,execute:()=>{throw new Error('unused');}});
 lifecycle.observe(state);const job=nativeJob(state,true);job.native.lifecycleEpoch=lifecycle.epoch;
 return {state,lifecycle,job,record:captureNativeRefinedEligibility({lifecycle,job})};
}
test('RI1 a proxy that removes its own hidden edge during final shape traversal is still probed by original identity',()=>{
 const m=ordinary(),state=structuredClone(m.state);let visits=0;
 const proxy=new Proxy({}, {getPrototypeOf(target){if(++visits===2)delete state.hidden;return Object.getPrototypeOf(target);}});
 Object.defineProperty(state,'hidden',{enumerable:false,configurable:true,value:proxy});
 assert.equal(m.record.current(state,0),false);assert.equal(visits,2);assert.equal(Object.hasOwn(state,'hidden'),false);
 assert.equal(m.record.current(state,0),true);
});
test('RI2 an enumerable root cycle introduced on the last pause observation refuses without extra clock reads',()=>{
 const m=ordinary(),state=structuredClone(m.state);let pauseReads=0,utcReads=0;
 Object.defineProperty(state,'utcMs',{get(){utcReads++;return m.state.utcMs;}});
 Object.defineProperty(state,'paused',{get(){if(++pauseReads===2)state.loop=state;return false;}});
 assert.equal(m.record.current(state,0),false);assert.equal(pauseReads,2);assert.equal(utcReads,2);
});
test('RI3 valid hidden array aliases and cycles with data clocks remain current',()=>{
 const m=ordinary(),state=structuredClone(m.state),array=[];
 array[0]=array;array[1]={same:array,root:state};
 Object.defineProperty(array,'metadata',{value:{data:true},enumerable:false});
 Object.defineProperty(state,'hidden',{value:array,enumerable:false});
 assert.equal(m.record.current(state,0),true);assert.equal(array[0],array);assert.equal(array[1].root,state);
});
test('RI4 a proxy already visited by the initial shape walk cannot escape declared refusal when the first UTC getter removes it',()=>{
 const m=ordinary(),state=structuredClone(m.state);let visits=0,utcReads=0;
 const proxy=new Proxy({}, {getPrototypeOf(target){visits++;return Object.getPrototypeOf(target);}});
 Object.defineProperty(state,'hidden',{enumerable:false,configurable:true,value:proxy});
 Object.defineProperty(state,'utcMs',{get(){if(++utcReads===1)delete state.hidden;return m.state.utcMs;}});
 const allowed=m.record.current(state,0);
 assert.equal(visits,1);assert.equal(utcReads,2);assert.equal(Object.hasOwn(state,'hidden'),false);
 assert.equal(nativeResultCurrent(m.job,state),true);assert.equal(m.lifecycle.epoch,m.job.native.lifecycleEpoch);
 assert.equal(allowed,false,'an original proxy visited by the first validation graph was dropped before the only cloneability probe');
});
