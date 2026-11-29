import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,resolve} from 'node:path';
import * as parentAPI from '../../real-sky/native-composition-selection.mjs';
import {NativeSkyLifecycle} from '../../real-sky/native-lifecycle.mjs';
import {nativeJob} from '../../real-sky/native-contract.mjs';
const packet=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const subject=resolve(packet,'../real-sky');
const bridgeURL=pathToFileURL(resolve(subject,'native-composition-bridge.mjs'));
const first=await import(bridgeURL),second=await import(bridgeURL+'?independent-consumer-unit=1');
const {captureNativeRefinedEligibility}=await import(pathToFileURL(resolve(subject,'native-composition-host-inputs.mjs')));
function model(){
 const state={utcMs:1700000000000,lat:40,lon:-74,heightM:10,sceneIdentity:'scene',generation:1,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:null,units:'c',timeScale:1,paused:false};
 const lifecycle=new NativeSkyLifecycle({capture:()=>state,execute:()=>{throw new Error('unused');},now:()=>0});
 lifecycle.observe(state);const job=nativeJob(state,true);job.native.lifecycleEpoch=lifecycle.epoch;
 return {state,lifecycle,job,record:captureNativeRefinedEligibility({lifecycle,job})};
}
test('A01 separate bridge module evaluations consume one exact installed provider (unit only)',()=>{
 const root={},doc={defaultView:root};root.document=doc;
 const api=first.installNativeCompositionBridge(root,doc,parentAPI);
 const observed=second.selectNativeCompositionBridge(root,doc,{compositionSelection:parentAPI.nativeCompositionSelectionSchema});
 assert.equal(observed.mode,'selected');assert.equal(observed.api,api);
 assert.equal(second.installNativeCompositionBridge(root,doc,parentAPI),api);
 assert.equal(api.allocateSolarSurfaceOwner('preview'),'selected-preview-1');
 assert.equal(observed.api.allocateSolarSurfaceOwner('refined'),'selected-refined-2');
});
test('A02 one UTC cannot satisfy continuity while another borrows numerical age',()=>{
 const m=model();let reads=0;
 const state={...m.state,get utcMs(){return ++reads===1?m.state.utcMs+40000:m.state.utcMs+1;}};
 assert.equal(m.record.current(state,40000),false);
});
test('A03 pause changing during current snapshot reads refuses before eligibility returns',()=>{
 const m=model();const state={...m.state};
 Object.defineProperty(state,'utcMs',{enumerable:true,get(){state.paused=true;return m.state.utcMs;}});
 assert.equal(m.record.current(state,0),false);
});
