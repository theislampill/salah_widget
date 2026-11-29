import test from 'node:test';
import assert from 'node:assert/strict';
import * as parent from '../../real-sky/native-composition-selection.mjs';
import * as bridge from '../../real-sky/native-composition-bridge.mjs';
import {captureNativeRefinedEligibility,captureNativePreviewSelection} from '../../real-sky/native-composition-host-inputs.mjs';
import {NativeSkyLifecycle} from '../../real-sky/native-lifecycle.mjs';
import {nativeJob,nativeResultCurrent} from '../../real-sky/native-contract.mjs';

const schema=parent.nativeCompositionSelectionSchema;
function documentModel(){const root={};const doc={defaultView:root};root.document=doc;return {root,doc};}
function provider(source=parent){const m=documentModel();return {...m,source,api:bridge.installNativeCompositionBridge(m.root,m.doc,source)};}
function snap(overrides={}){return {utcMs:1700000000000,lat:40,lon:-74,heightM:10,sceneIdentity:'accepted-review-scene',generation:1,
 camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:{src:'review-input',temp:12,vis:20000},
 lp:0,reducedMotion:false,allowEstimates:true,units:'c',tz:'UTC',timeScale:1,paused:false,...overrides};}
function ordinary(overrides={},now=0){
 const state=snap(overrides),effects=[];
 const lifecycle=new NativeSkyLifecycle({capture:()=>state,now:()=>now,execute:()=>{throw new Error('unused');},
  onInvalidate:x=>effects.push(x),onAvailability:x=>effects.push(x)});
 lifecycle.observe(state);effects.length=0;
 const job=nativeJob(state,true);job.native.lifecycleEpoch=lifecycle.epoch;
 const record=captureNativeRefinedEligibility({lifecycle,job});
 return {state,lifecycle,job,record,effects};
}
function frame(){const gas=new Float64Array([1,2,3]);return {utcMs:1700000000000,metadata:{tag:'original'},
 raster:{width:1,height:1,effectiveExposure:2,linear:new Float64Array([2,3,4]),skyBackgroundLinear:gas,
 backgroundLinear:gas,stellarLinear:new Float64Array([.1,.2,.3])}};}

test('RB1 two installer evaluations reenter without creating a second provider or ID sequence',async()=>{
 const other=await import('../../real-sky/native-composition-bridge.mjs?reviewer-second-install=1');
 const root={},doc={defaultView:root};let nested,once=true;
 Object.defineProperty(root,'document',{get(){if(once){once=false;nested=other.installNativeCompositionBridge(root,doc,parent);}return doc;}});
 const received=bridge.installNativeCompositionBridge(root,doc,parent);
 assert.ok(received);assert.equal(received,nested);assert.equal(root.SalahNativeComposition,received);
 assert.equal(received.allocateSolarSurfaceOwner('preview'),'selected-preview-1');
 assert.equal(other.selectNativeCompositionBridge(root,doc,{compositionSelection:schema}).api.allocateSolarSurfaceOwner('refined'),'selected-refined-2');
});
test('RB2 post-install document revocation retains one permanent stale slot and does not reinstall',()=>{
 const root={},doc={defaultView:root};let live=true;
 Object.defineProperty(root,'document',{get(){if(Object.hasOwn(root,'SalahNativeComposition'))live=false;return live?doc:null;}});
 assert.equal(bridge.installNativeCompositionBridge(root,doc,parent),null);
 const slot=Object.getOwnPropertyDescriptor(root,'SalahNativeComposition');
 assert.equal(slot.configurable,false);assert.equal(slot.writable,false);assert.equal(slot.value.current(),false);
 assert.equal(bridge.installNativeCompositionBridge(root,doc,parent),null);
 assert.equal(root.SalahNativeComposition,slot.value);assert.throws(()=>slot.value.allocateSolarSurfaceOwner('preview'));
});
test('RB3 reentrant allocation is refused without spending an identity',()=>{
 const root={},doc={defaultView:root};let action=null,nested;
 Object.defineProperty(root,'document',{get(){const fn=action;action=null;fn?.();return doc;}});
 const api=bridge.installNativeCompositionBridge(root,doc,parent);
 action=()=>{try{api.allocateSolarSurfaceOwner('refined');}catch(e){nested=e;}};
 assert.equal(api.allocateSolarSurfaceOwner('preview'),'selected-preview-1');assert.ok(nested);
 assert.equal(api.allocateSolarSurfaceOwner('refined'),'selected-refined-2');
});
test('RB4 lookup uses captured current directly and never acquires function-owned call/bind',()=>{
 const m=provider();let acquisitions=0;
 for(const key of ['call','bind'])Object.defineProperty(m.api.current,key,{get(){acquisitions++;throw new Error('do not acquire');}});
 assert.equal(bridge.selectNativeCompositionBridge(m.root,m.doc,{compositionSelection:schema}).mode,'selected');
 assert.equal(acquisitions,0);
});
test('RL1 zero rate and nonzero original observation obey original boundaries without a preview lease',()=>{
 const m=ordinary({timeScale:0},1200);
 assert.equal(m.record.current({...m.state},86401200),true);
 assert.equal(m.record.current({...m.state,utcMs:m.state.utcMs+1000},86401200),true);
 assert.equal(m.record.current({...m.state,utcMs:m.state.utcMs+1000.01},86401200),false);
 assert.deepEqual(m.effects,[]);
});
test('RL2 changing original job observer during native identity reads is refused, with no lifecycle action',()=>{
 const m=ordinary(),original=m.job.observer;
 const state={...m.state,get units(){m.job.observer={...original};return 'c';}};
 assert.equal(m.record.current(state,0),false);assert.deepEqual(m.effects,[]);
 m.job.observer=original;assert.equal(m.record.current(m.state,0),true);
});
test('RL3 negative rate keeps the same original anchor after later reconciled observations',()=>{
 const m=ordinary({timeScale:-3},2500);
 assert.equal(m.record.current({...m.state,utcMs:m.state.utcMs-30000},12500),true);
 assert.equal(m.record.current({...m.state,utcMs:m.state.utcMs-30000.01},12500+.01/3),false);
 m.lifecycle.observed={now:9999,utcMs:m.state.utcMs+9999,rate:1,paused:false};
 assert.equal(m.record.observation.now,2500);assert.equal(m.record.observation.rate,-3);
 assert.equal(m.record.current({...m.state,utcMs:m.state.utcMs+9999},9999),false);
});
test('RL4 a final UTC getter cannot invalidate current native identity after its earlier validation',()=>{
 const m=ordinary();let reads=0;const state={...m.state};
 Object.defineProperty(state,'utcMs',{get(){if(++reads===2)state.generation++;return m.state.utcMs;}});
 const eligible=m.record.current(state,0);
 assert.equal(reads,2);
 assert.equal(nativeResultCurrent(m.job,state),false);
 assert.equal(eligible,false,'snapshot generation changed during the final UTC observation, but ordinary eligibility returned true');
});
test('RP1 original preview callback must be strictly true and a thrown callback leaves subsequent checks usable',()=>{
 const m=provider(),next=frame();let mode='truthy';
 const record=captureNativePreviewSelection({api:m.api,next,current:()=>{if(mode==='throw')throw new Error('fault');return mode==='true'?true:1;}});
 assert.equal(record.current(),false);mode='throw';assert.equal(record.current(),false);mode='true';assert.equal(record.current(),true);
});
test('RP2 actual lazy raster acquisition changing source metadata is refused before original callback',()=>{
 const m=provider(),next=frame(),field=next.raster.linear;let callbacks=0;
 Object.defineProperty(next.raster,'linear',{enumerable:true,get(){next.metadata={changed:true};return field;}});
 assert.throws(()=>captureNativePreviewSelection({api:m.api,next,current:()=>{callbacks++;return true;}}));
 assert.equal(callbacks,0);
});
test('RP3 inherited or nonenumerable blend result refuses without invoking it',()=>{
 const m=provider(),next=frame();let reads=0;
 const inherited=Object.create({get result(){reads++;return next;}});
 assert.throws(()=>captureNativePreviewSelection({api:m.api,next,blend:inherited,current:()=>true}));
 const hidden={};Object.defineProperty(hidden,'result',{get(){reads++;return next;}});
 assert.throws(()=>captureNativePreviewSelection({api:m.api,next,blend:hidden,current:()=>true}));
 assert.equal(reads,0);
});
test('RP4 a post-callback metadata accessor or source API replacement refuses without metadata acquisition',()=>{
 for(const mode of ['metadata','provider']){
  const source={...parent},m=provider(source),next=frame();let reads=0;
  const record=captureNativePreviewSelection({api:m.api,next,current:()=>{
   if(mode==='metadata')Object.defineProperty(next,'metadata',{enumerable:true,get(){reads++;return {};}});
   else source.captureNativeComposition=()=>null;
   return true;
  }});
  assert.equal(record.current(),false);assert.equal(reads,0);
 }
});
