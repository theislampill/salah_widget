import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,dirname} from 'node:path';
import * as parentAPI from '../../real-sky/native-composition-selection.mjs';
import {NativeSolarMaskPublication} from '../../real-sky/native-composition.mjs';
import {NativeSkyLifecycle} from '../../real-sky/native-lifecycle.mjs';
import {nativeJob,nativeAppearanceResultCurrent} from '../../real-sky/native-contract.mjs';

const packet=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const subject=resolve(packet,'../real-sky');
const {installNativeCompositionBridge,selectNativeCompositionBridge}=await import(pathToFileURL(resolve(subject,'native-composition-bridge.mjs')));
const {captureNativeRefinedEligibility,captureNativePreviewSelection}=await import(pathToFileURL(resolve(subject,'native-composition-host-inputs.mjs')));
const schema=parentAPI.nativeCompositionSelectionSchema;
const slot='SalahNativeComposition';
const selectedHost=()=>({compositionSelection:schema});
function documentModel(){const root={};const doc={defaultView:root};root.document=doc;return {root,doc};}
function installed(api=parentAPI){const model=documentModel();return {...model,api:installNativeCompositionBridge(model.root,model.doc,api)};}
function snapshot(overrides={}){
 return {utcMs:1700000000000,lat:40,lon:-74,heightM:10,sceneIdentity:'accepted-scene',generation:1,
 camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:{src:'accepted-native',temp:12,vis:20000,cloud:0,rh:50},
 lp:0,reducedMotion:false,allowEstimates:true,units:'c',tz:'UTC',timeScale:1,paused:false,...overrides};
}
function lifecycleModel(overrides={}){
 let state=snapshot(overrides),now=0;const effects=[];
 const lifecycle=new NativeSkyLifecycle({capture:()=>state,execute:()=>{throw new Error('no execution expected');},now:()=>now,
 onInvalidate:reason=>effects.push(['invalidate',reason]),onAvailability:()=>effects.push(['availability'])});
 lifecycle.observe(state);effects.length=0;
 const job=nativeJob(state,true);job.native.lifecycleEpoch=lifecycle.epoch;
 return {lifecycle,job,state,effects,setState:s=>{state=s;},setNow:n=>{now=n;}};
}
function frame(tag='target',exposure=7){
 const gas=new Float64Array([1,2,3]),stars=new Float64Array([.2,.3,.4]);
 return {tag,utcMs:1700000000000,job:{identity:tag},diagnostics:{kind:tag},quality:{mode:'test-input'},
 raster:{width:1,height:1,effectiveExposure:exposure,linear:new Float64Array([1.2,2.3,3.4]),
 skyBackgroundLinear:gas,backgroundLinear:gas,stellarLinear:stars,diffusePhysicalLinear:new Float64Array([.01,.02,.03]),starPreview:{kind:tag}}};
}
function previewInput(overrides={}){const env=installed();return {...env,input:{api:env.api,next:frame(),blend:null,current:()=>true,...overrides}};}

test('B01 installed API is frozen, permanent and retains exact real parent exports',()=>{
 const {root,doc,api}=installed();assert.ok(api);assert.equal(Object.isFrozen(api),true);
 const descriptor=Object.getOwnPropertyDescriptor(root,slot);assert.equal(descriptor.value,api);assert.equal(descriptor.writable,false);assert.equal(descriptor.configurable,false);
 assert.equal(api.document,doc);assert.equal(api.schema,schema);assert.equal(api.current(),true);
 for(const name of ['NativeCompositionPublication','captureNativeSelectedFrame','captureNativeComposition'])assert.equal(api[name],parentAPI[name]);
 assert.equal(installNativeCompositionBridge(root,doc,parentAPI),api);
 const publisher=new NativeSolarMaskPublication(),card={};
 new api.NativeCompositionPublication({card,publication:publisher,owner:{},registered:()=>true});
 assert.throws(()=>new parentAPI.NativeCompositionPublication({card,publication:publisher,owner:{},registered:()=>true}),{code:'NATIVE_COMPOSITION_PUBLISHER_OWNED'});
});
test('B02 surface IDs are unique for the document lifetime and actual surface binding',()=>{
 const {root,doc,api}=installed();const a=api.allocateSolarSurfaceOwner('preview');
 const b=selectNativeCompositionBridge(root,doc,selectedHost()).api.allocateSolarSurfaceOwner('refined');
 assert.match(a,/^selected-preview-1$/);assert.match(b,/^selected-refined-2$/);
 assert.equal(installNativeCompositionBridge(root,doc,parentAPI).allocateSolarSurfaceOwner('preview'),'selected-preview-3');
 const first=new NativeSolarMaskPublication(undefined,{card:{},canvas:{width:325,height:530},owner:a});
 const second=new NativeSolarMaskPublication(undefined,{card:{},canvas:{width:325,height:530},owner:b});
 assert.notEqual(first.surface.id,second.surface.id);assert.equal('dispose' in api,false);assert.equal('reset' in api,false);
 assert.throws(()=>api.allocateSolarSurfaceOwner('other'));
});
test('B03 missing gate stays legacy without reading a document or bridge',()=>{
 const root={get document(){throw new Error('must not read');},get SalahNativeComposition(){throw new Error('must not read');}};
 assert.deepEqual(selectNativeCompositionBridge(root,{},{}),{mode:'legacy'});
});
test('B04 requested selected gate refuses absent, malformed, accessor and inherited gates',()=>{
 const {root,doc}=documentModel();assert.equal(selectNativeCompositionBridge(root,doc,selectedHost()).mode,'refused');
 const env=installed();
 for(const value of [undefined,null,false,'wrong-version'])assert.equal(selectNativeCompositionBridge(env.root,env.doc,{compositionSelection:value}).mode,'refused');
 let reads=0;const host={get compositionSelection(){reads++;return schema;}};
 assert.equal(selectNativeCompositionBridge(env.root,env.doc,host).mode,'refused');assert.equal(reads,0);
 assert.equal(selectNativeCompositionBridge(env.root,env.doc,Object.create(selectedHost())).mode,'refused');
});
test('B05 conflicting slot is preserved; wrong API/schema/document has no installation',()=>{
 const {root,doc}=documentModel(),foreign={foreign:true};Object.defineProperty(root,slot,{value:foreign});
 assert.equal(installNativeCompositionBridge(root,doc,parentAPI),null);assert.equal(root[slot],foreign);
 const fresh=documentModel();assert.equal(installNativeCompositionBridge(fresh.root,{},parentAPI),null);
 assert.equal(installNativeCompositionBridge(fresh.root,fresh.doc,{...parentAPI,nativeCompositionSelectionSchema:'wrong'}),null);
 assert.equal(Object.hasOwn(fresh.root,slot),false);
});
test('B06 document and source API identity changes refuse old bridge and allocation',()=>{
 const mutable={...parentAPI},env=installed(mutable);
 env.root.document={defaultView:env.root};assert.equal(env.api.current(),false);
 assert.equal(selectNativeCompositionBridge(env.root,env.doc,selectedHost()).mode,'refused');
 assert.throws(()=>env.api.allocateSolarSurfaceOwner('preview'));
 const other=installed({...parentAPI});
 const source={...parentAPI},third=installed(source);source.captureNativeSelectedFrame=()=>{};
 assert.equal(third.api.current(),false);assert.equal(selectNativeCompositionBridge(third.root,third.doc,selectedHost()).mode,'refused');
 assert.equal(other.api.current(),true);
 assert.equal(installNativeCompositionBridge(other.root,other.doc,{...parentAPI,captureNativeSelectedFrame:()=>{}}),null);
});
test('B07 API and slot accessors are refused without invocation',()=>{
 const env=documentModel();let reads=0;
 const api={...parentAPI};Object.defineProperty(api,'captureNativeComposition',{get(){reads++;throw new Error('accessor');}});
 assert.equal(installNativeCompositionBridge(env.root,env.doc,api),null);assert.equal(reads,0);assert.equal(Object.hasOwn(env.root,slot),false);
 Object.defineProperty(env.root,slot,{get(){reads++;throw new Error('slot');}});
 assert.equal(selectNativeCompositionBridge(env.root,env.doc,selectedHost()).mode,'refused');assert.equal(reads,0);
});
test('B08 reentrant document observation refuses nested installation/current lookup',()=>{
 const root={},doc={defaultView:root};let callback=null,nested;
 Object.defineProperty(root,'document',{get(){const fn=callback;callback=null;fn?.();return doc;}});
 callback=()=>{nested=installNativeCompositionBridge(root,doc,parentAPI);};
 const api=installNativeCompositionBridge(root,doc,parentAPI);assert.ok(api);assert.equal(nested,null);
 callback=()=>{nested=api.current();};assert.equal(api.current(),true);assert.equal(nested,false);
 const host=selectedHost();callback=()=>{nested=selectNativeCompositionBridge(root,doc,host);};
 assert.equal(selectNativeCompositionBridge(root,doc,host).mode,'selected');assert.equal(nested.mode,'refused');
});
test('B09 lookup rechecks original gate after material bridge observations',()=>{
 const root={},doc={defaultView:root};let callback=null;
 Object.defineProperty(root,'document',{get(){const fn=callback;callback=null;fn?.();return doc;}});
 assert.ok(installNativeCompositionBridge(root,doc,parentAPI));
 const host=selectedHost();callback=()=>{host.compositionSelection='revoked';};
 assert.equal(selectNativeCompositionBridge(root,doc,host).mode,'refused');
});

test('L01 ordinary capture/observation uses real lifecycle without acting methods',()=>{
 const m=lifecycleModel();const record=captureNativeRefinedEligibility({lifecycle:m.lifecycle,job:m.job});
 for(const name of ['observe','current','invalidate','capture','now'])m.lifecycle[name]=()=>{throw new Error('acting method '+name);};
 assert.equal(record.mode,'ordinary');assert.equal(Object.isFrozen(record.observation),true);
 assert.equal(record.current({...m.state,utcMs:m.state.utcMs+5000},5000),true);assert.deepEqual(m.effects,[]);
});
test('L02 original observation is copied and later observe data cannot rebase it',()=>{
 const m=lifecycleModel(),original={...m.lifecycle.observed};const record=captureNativeRefinedEligibility({lifecycle:m.lifecycle,job:m.job});
 Object.assign(m.lifecycle.observed,{now:5000,utcMs:m.state.utcMs+10000,rate:2,paused:false});
 m.lifecycle.observed={now:5000,utcMs:m.state.utcMs+10000,rate:2,paused:false};
 assert.deepEqual(record.observation,original);assert.equal(record.current({...m.state,utcMs:m.state.utcMs+10000},5000),false);
});
test('L03 exact original 1000ms discontinuity and 30000ms numerical boundaries',()=>{
 const m=lifecycleModel(),record=captureNativeRefinedEligibility({lifecycle:m.lifecycle,job:m.job});
 assert.equal(record.current({...m.state,utcMs:m.state.utcMs+1000},0),true);
 assert.equal(record.current({...m.state,utcMs:m.state.utcMs+1000.25},0),false);
 assert.equal(record.current({...m.state,utcMs:m.state.utcMs+30000},30000),true);
 assert.equal(record.current({...m.state,utcMs:m.state.utcMs+30000.25},30000.25),false);
 assert.equal(record.current({...m.state,utcMs:m.state.utcMs+201},201),true);
 const reverse=lifecycleModel({timeScale:-2}),back=captureNativeRefinedEligibility({lifecycle:reverse.lifecycle,job:reverse.job});
 assert.equal(back.current({...reverse.state,utcMs:reverse.state.utcMs-10000},5000),true);
});
test('L04 exact native identity minimality, pause, epoch, disposal and original job fences',()=>{
 const m=lifecycleModel(),record=captureNativeRefinedEligibility({lifecycle:m.lifecycle,job:m.job});
 assert.equal(record.current({...m.state,weather:{...m.state.weather,cloud:1,rh:99}},0),true);
 assert.equal(record.current({...m.state,weather:{...m.state.weather,temp:13}},0),false);
 assert.equal(record.current({...m.state,paused:true},0),false);
 m.job.observer.utcMs++;assert.equal(record.current(m.state,0),false);m.job.observer.utcMs--;
 const observer=m.job.observer;m.job.observer={...observer};assert.equal(record.current(m.state,0),false);m.job.observer=observer;
 m.lifecycle.epoch++;assert.equal(record.current(m.state,0),false);m.lifecycle.epoch--;
 m.lifecycle.disposed=true;assert.equal(record.current(m.state,0),false);
});
test('L05 held appearance remains separate and cannot promote ordinary eligibility',()=>{
 const m=lifecycleModel(),record=captureNativeRefinedEligibility({lifecycle:m.lifecycle,job:m.job});
 const held={...m.state,sceneIdentity:'new-scene',generation:2,appearance:{phase:'held',refinedBasis:{...m.state}}};
 assert.equal(nativeAppearanceResultCurrent(m.job,held),true);assert.equal(record.current(held,0),false);
 m.lifecycle.observe(held);assert.throws(()=>captureNativeRefinedEligibility({lifecycle:m.lifecycle,job:m.job}));
 assert.throws(()=>captureNativeRefinedEligibility({lifecycle:m.lifecycle,job:m.job,mode:'held'}));
});
test('L06 getter reentry, throw and epoch mutation refuse safely without acting',()=>{
 const m=lifecycleModel();let record=captureNativeRefinedEligibility({lifecycle:m.lifecycle,job:m.job}),nested;
 const reentrant={...m.state,get utcMs(){nested=record.current(m.state,0);return m.state.utcMs;}};
 assert.equal(record.current(reentrant,0),true);assert.equal(nested,false);
 assert.equal(record.current({...m.state,get utcMs(){throw new Error('UTC unavailable');}},0),false);
 const changed={...m.state,get camera(){m.lifecycle.epoch++;return m.state.camera;}};
 assert.equal(record.current(changed,0),false);assert.deepEqual(m.effects,[]);
});
test('L07 capture getter reentry and thrown acquisition leave a later capture usable',()=>{
 const m=lifecycleModel(),observed=m.lifecycle.observed;let nested,first=true;
 Object.defineProperty(m.lifecycle,'observed',{configurable:true,get(){if(first){first=false;try{captureNativeRefinedEligibility({lifecycle:m.lifecycle,job:m.job});}catch(error){nested=error;}}return observed;}});
 assert.ok(captureNativeRefinedEligibility({lifecycle:m.lifecycle,job:m.job}));assert.ok(nested);
 const marker=new Error('original observation failed');Object.defineProperty(m.lifecycle,'observed',{configurable:true,get(){throw marker;}});
 assert.throws(()=>captureNativeRefinedEligibility({lifecycle:m.lifecycle,job:m.job}),error=>error===marker);
 Object.defineProperty(m.lifecycle,'observed',{configurable:true,value:observed});assert.ok(captureNativeRefinedEligibility({lifecycle:m.lifecycle,job:m.job}));
});

test('S01 actual selected blend source and all fields/exposure/metadata survive real PS3 capture',()=>{
 const selected=frame('actual-blend',11),next=frame('endpoint',3),blend={result:selected,target:next,plan:{deadline:123},weight:.4};
 const {input}=previewInput({next,blend});const capture=captureNativePreviewSelection(input);
 assert.equal(capture.source,selected);assert.equal(capture.next,next);assert.equal(capture.blend,blend);assert.equal(capture.frame.preview,true);
 assert.equal(capture.frame.tag,'actual-blend');assert.deepEqual(capture.frame.diagnostics,selected.diagnostics);
 assert.equal(capture.frame.raster.effectiveExposure,11);
 for(const name of ['linear','skyBackgroundLinear','backgroundLinear','stellarLinear','diffusePhysicalLinear']){
  assert.deepEqual(capture.frame.raster[name],selected.raster[name]);assert.notEqual(capture.frame.raster[name],selected.raster[name]);
 }
 assert.equal(capture.current(),true);
});
test('S02 nullish blend result selects next; malformed selected source refuses',()=>{
 const {input}=previewInput();assert.equal(captureNativePreviewSelection(input).source,input.next);
 input.blend={result:null};assert.equal(captureNativePreviewSelection(input).source,input.next);
 input.blend={result:undefined};assert.equal(captureNativePreviewSelection(input).source,input.next);
 input.blend={result:false};assert.throws(()=>captureNativePreviewSelection(input));
});
test('S03 metadata, selected fields, next and blend identities retain original fences',()=>{
 for(const change of [
  ({input,selected})=>{selected.diagnostics={...selected.diagnostics};},
  ({input,selected})=>{selected.raster.stellarLinear=new Float64Array(selected.raster.stellarLinear);},
  ({input})=>{input.next.job={...input.next.job};},
  ({input})=>{input.blend.result=frame('other');},
  ({input})=>{input.blend.plan={};},
  ({input,selected})=>{selected.addedMetadata=true;}
 ]){
  const selected=frame('blend'),next=frame(),env=previewInput({next,blend:{result:selected,target:next,plan:{}}});
  const capture=captureNativePreviewSelection(env.input);assert.equal(capture.current(),true);change({...env,selected});assert.equal(capture.current(),false);
 }
});
test('S04 original callbacks remain distinct when real PS3 reuses one raster copy',()=>{
 const source=frame(),env=installed();let a=true,b=false,calledA=0,calledB=0;
 const first=captureNativePreviewSelection({api:env.api,next:source,current:()=>{calledA++;return a;}});
 const second=captureNativePreviewSelection({api:env.api,next:source,current:()=>{calledB++;return b;}});
 assert.equal(calledA,0);assert.equal(calledB,0);assert.equal(first.frame.raster,second.frame.raster);
 assert.equal(first.current(),true);assert.equal(second.current(),false);a=false;b=true;
 assert.equal(first.current(),false);assert.equal(second.current(),true);
});
test('S05 metadata accessors and malformed APIs refuse without hidden source adoption',()=>{
 const {input}=previewInput();let reads=0;Object.defineProperty(input.next,'diagnostics',{enumerable:true,get(){reads++;return {};}});
 assert.throws(()=>captureNativePreviewSelection(input));assert.equal(reads,0);
 const other=previewInput();other.input.api={...other.api,get captureNativeSelectedFrame(){reads++;return parentAPI.captureNativeSelectedFrame;}};
 assert.throws(()=>captureNativePreviewSelection(other.input));assert.equal(reads,0);
});
test('S06 original callback reentry is bounded and post-callback mutations refuse',()=>{
 const env=previewInput();let capture,nested;
 env.input.current=()=>{nested=capture.current();return true;};capture=captureNativePreviewSelection(env.input);
 assert.equal(capture.current(),true);assert.equal(nested,false);
 const changed=previewInput();changed.input.current=()=>{changed.input.next.diagnostics={replaced:true};return true;};
 assert.equal(captureNativePreviewSelection(changed.input).current(),false);
 const failed=previewInput({current:()=>{throw new Error('lost eligibility');}});assert.equal(captureNativePreviewSelection(failed.input).current(),false);
});
test('S07 stale bridge and extra source key during original callback refuse',()=>{
 const env=previewInput(),capture=captureNativePreviewSelection(env.input);env.root.document={defaultView:env.root};assert.equal(capture.current(),false);
 const changed=previewInput();changed.input.current=()=>{changed.input.next.raster.other=1;return true;};
 assert.equal(captureNativePreviewSelection(changed.input).current(),false);
});
test('S08 actual lazy raster fields remain supported; payloads are not deep-frozen arrays',()=>{
 const env=previewInput();const field=env.input.next.raster.skyBackgroundLinear;let reads=0;
 Object.defineProperty(env.input.next.raster,'skyBackgroundLinear',{enumerable:true,get(){reads++;return field;}});
 const capture=captureNativePreviewSelection(env.input);assert.equal(capture.current(),true);assert.ok(reads>0);
 assert.equal(Object.isFrozen(capture.frame.raster),true);assert.equal(Object.isFrozen(capture.frame.raster.linear),false);
});
