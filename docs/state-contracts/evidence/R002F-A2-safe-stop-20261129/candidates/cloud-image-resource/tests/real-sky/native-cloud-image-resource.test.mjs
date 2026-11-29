import test from 'node:test';
import assert from 'node:assert/strict';
import {loadFactory,request,defaultPlan,alteredPlan,freeze,pngBytes,pngChunk,ImageDouble,contextDouble} from './native-cloud-image-fixtures.mjs';

// Break caught: eager import/construction starts browser work or lacks an owned
// unstarted/cancellable resource, before a caller can retain its disposer.
test('import and construction leave the image unacquired and expose one cancellable promise',async()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'Image');let browserReads=0;
 Object.defineProperty(globalThis,'Image',{configurable:true,get(){browserReads++;throw Error('Unexpected browser acquisition');}});
 try{
  const create=await loadFactory();
  assert.equal(typeof create,'function','The requested resource factory is not implemented');
  const input=request(),resource=create(input);
  assert.equal(resource.schema,'research-native-cloud-image/1');assert.equal(resource.request,input);
  assert.equal(Object.isFrozen(resource),true);
  for(const name of ['start','current','isReady','whenReady','paintUnmasked','dispose','cleanupPending'])assert.equal(typeof resource[name],'function',name);
  assert.equal(resource.current(),true);assert.equal(resource.isReady(),false);assert.equal(resource.cleanupPending(),false);
  const promise=resource.whenReady();assert.equal(resource.whenReady(),promise);
  assert.equal(resource.dispose(),true);
  await assert.rejects(promise,error=>error.code==='CLOUD_IMAGE_CANCELLED');
  assert.equal(resource.dispose(),true);assert.equal(resource.current(),false);assert.equal(resource.isReady(),false);assert.equal(resource.cleanupPending(),false);
  assert.equal(browserReads,0);
 }finally{if(previous)Object.defineProperty(globalThis,'Image',previous);else delete globalThis.Image;}
});

// Break caught: an invalid/mutable/accessor record reaches resource acquisition.
test('rejects non-data or mutable requests without reading their accessors or acquiring an image',async()=>{
 const create=await loadFactory();let reads=0,acquired=0;const options={imageFactory(){acquired++;return new ImageDouble();}};
 const good=request();
 const accessor=Object.freeze(Object.defineProperty({...good},'projectedPNG',{get(){reads++;return good.projectedPNG;}}));
 const bad=[undefined,null,{}, {...good},Object.freeze({...good,schema:'other'}),accessor,
  Object.freeze({...good,extra:true}),request({token:{}}),request({plan:{...defaultPlan}})];
 for(const input of bad)assert.throws(()=>create(input,options),error=>error.code==='CLOUD_IMAGE_REQUEST');
 assert.equal(reads,0);assert.equal(acquired,0);
});

// Break caught: default-axis collapse, unsupported clipping geometry or a budget
// bypass starts a resource that the narrow source profile did not admit.
test('refuses unsupported two-axis geometry and numerical bounds before image acquisition',async()=>{
 const create=await loadFactory();let acquired=0;
 const changes=[
  {schema:'other'},{filterKind:'scalar'},{sigmaY:defaultPlan.sigmaX},{sigmaX:NaN},{sigmaY:Infinity},{sigmaX:-1},{sigmaY:16.0001},
  {coincident:false},{legacyScalar:true},{colourSpace:'display-p3'},{edgeMode:'duplicate'},{maskOrder:'before-filter'},
  {stepX:0},{scaleY:Infinity},{draw:{...defaultPlan.draw,x:1}},{draw:{...defaultPlan.draw,maskBottom:529}},
  {output:{width:325.5,height:530}},{output:{width:325,height:0}},
  {output:{width:1,height:200001},draw:{x:0,y:0,width:1,height:200001,maskTop:0,maskBottom:200001}}
 ];
 for(const change of changes)assert.throws(()=>create(request({plan:alteredPlan(change)}),{imageFactory(){acquired++;return new ImageDouble();}}),error=>error.code==='CLOUD_IMAGE_REQUEST');
 assert.equal(acquired,0);
});

// Break caught: MIME/base64 ambiguity, unchecked chunk framing/CRC or mismatched
// extent reaches the loader. These are framing controls, not a PNG decode proof.
test('rejects malformed PNG framing, MIME, dimensions, animation and excessive bytes before acquisition',async()=>{
 const create=await loadFactory(),png=pngBytes(),badCRC=Buffer.from(png);badCRC[badCRC.length-1]^=1;
 const missingIEND=png.subarray(0,png.length-12),animation=Buffer.concat([png.subarray(0,33),pngChunk('acTL',Buffer.alloc(8)),png.subarray(33)]);
 const asURL=b=>'data:image/png;base64,'+b.toString('base64');let acquired=0;
 const bad=['data:,','data:image/svg+xml;base64,AA==','data:image/png;base64,AA==\n','data:image/png;base64,AB==',
  asURL(pngBytes(1,1)),asURL(badCRC),asURL(missingIEND),asURL(Buffer.concat([png,Buffer.from([0])])),asURL(animation),asURL(Buffer.alloc(800001)),
  'data:image/png;base64,'+'A'.repeat(1066672)];
 for(const value of bad)assert.throws(()=>create(request({png:value}),{imageFactory(){acquired++;return new ImageDouble();}}),error=>error.code==='CLOUD_IMAGE_REQUEST');
 assert.equal(acquired,0);
});

test('captures only a data imageFactory option and does not invoke an option accessor',async()=>{
 const create=await loadFactory();let reads=0;
 const options=Object.defineProperty({},'imageFactory',{get(){reads++;return ()=>new ImageDouble();}});
 assert.throws(()=>create(request(),options),error=>error.code==='CLOUD_IMAGE_REQUEST');assert.equal(reads,0);
 assert.throws(()=>create(request(),{imageFactory:3}),error=>error.code==='CLOUD_IMAGE_REQUEST');
});

// Break caught: CSS-filter URL substitution, rounded/scalar deviations, repeated
// acquisition or drawing with a second scale instead of the ready SVG image.
test('starts one exact self-contained two-axis image and paints the ready image without scaling',async()=>{
 const create=await loadFactory(),input=request(),image=new ImageDouble();let acquired=0;
 const resource=create(input,{imageFactory(){acquired++;return image;}}),promise=resource.whenReady();
 assert.equal(acquired,0);assert.equal(resource.start(),true);assert.equal(acquired,1);assert.equal(resource.start(),false);assert.equal(acquired,1);
 assert.equal(resource.current(),true);assert.equal(resource.isReady(),false);
 const xml=Buffer.from(image.src.slice('data:image/svg+xml;base64,'.length),'base64').toString('ascii');
 const expected='<svg xmlns="http://www.w3.org/2000/svg" width="325" height="530" viewBox="0 0 325 530"><defs><filter id="a2-svg-image-filter" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="0" y="0" width="325" height="530" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="0.553405572755418 0.5520833333333334" edgeMode="none"/></filter></defs><image x="0" y="0" width="325" height="530" preserveAspectRatio="none" href="'+input.projectedPNG+'" filter="url(#a2-svg-image-filter)"/></svg>';
 assert.match(image.src,/^data:image\/svg\+xml;base64,[A-Za-z0-9+/]+={0,2}$/);assert.equal(xml,expected);
 assert.equal(resource.whenReady(),promise);assert.throws(()=>resource.paintUnmasked(contextDouble()),error=>error.code==='CLOUD_IMAGE_NOT_READY');
 image.load();assert.equal(await promise,true);assert.equal(resource.isReady(),true);
 const context=contextDouble();assert.equal(resource.paintUnmasked(context),true);assert.deepEqual(context.calls,[[image,0,0]]);
 assert.equal(context.filter,'none');assert.equal(context.globalAlpha,1);assert.equal(context.globalCompositeOperation,'source-over');
 assert.equal(resource.dispose(),true);assert.equal(image.src,'');assert.equal(image.onload,null);assert.equal(image.onerror,null);
 assert.equal(resource.current(),false);assert.equal(resource.cleanupPending(),false);assert.equal(resource.whenReady(),promise);assert.equal(await promise,true);
});

test('handles a synchronous load from the first src setter without a second start or promise',async()=>{
 const create=await loadFactory(),image=new ImageDouble();let acquired=0;
 image.afterSet=(key,value)=>{if(key==='src'&&value)image.load();};
 const resource=create(request(),{imageFactory(){acquired++;return image;}}),promise=resource.whenReady();
 assert.equal(resource.start(),true);assert.equal(await promise,true);assert.equal(resource.isReady(),true);assert.equal(resource.whenReady(),promise);assert.equal(acquired,1);resource.dispose();
});

for(const [name,emit] of [
 ['load error',image=>image.error()],
 ['wrong intrinsic extent',image=>image.load(324,530)],
 ['incomplete load',image=>{image.values.naturalWidth=325;image.values.naturalHeight=530;image.onload({target:image});}],
 ['wrong event target',image=>image.load(325,530,{target:{}})]
])test(name+' rejects the original promise and keeps release under the same resource',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),resource=create(request(),{imageFactory:()=>image}),promise=resource.whenReady();
 assert.equal(resource.start(),true);emit(image);
 await assert.rejects(promise);assert.equal(resource.current(),false);assert.equal(resource.isReady(),false);assert.equal(resource.cleanupPending(),true);
 assert.equal(resource.start(),false);assert.equal(resource.dispose(),true);assert.equal(resource.cleanupPending(),false);assert.equal(image.src,'');
});

test('a src setter that throws after assignment keeps its exact image releasable',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),failure=Error('set-src failed after effect');
 image.afterSet=(key,value)=>{if(key==='src'&&value)throw failure;};
 const resource=create(request(),{imageFactory:()=>image}),promise=resource.whenReady();
 assert.throws(()=>resource.start(),error=>error===failure);await assert.rejects(promise,error=>error===failure);
 assert.notEqual(image.src,'');assert.equal(resource.cleanupPending(),true);assert.equal(resource.dispose(),true);assert.equal(image.src,'');
});

test('cancelling a pending image rejects once and ignores retained late event handlers',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),resource=create(request(),{imageFactory:()=>image});
 resource.start();const promise=resource.whenReady(),load=image.onload,error=image.onerror;
 assert.equal(typeof load,'function','start must install its owned load handler');assert.equal(typeof error,'function','start must install its owned error handler');
 assert.equal(resource.dispose(),true);await assert.rejects(promise,e=>e.code==='CLOUD_IMAGE_CANCELLED');
 image.values.complete=true;image.values.naturalWidth=325;image.values.naturalHeight=530;load({target:image});error({target:image});
 assert.equal(resource.current(),false);assert.equal(resource.isReady(),false);assert.equal(resource.start(),false);assert.equal(resource.dispose(),true);assert.equal(image.src,'');
});

// Break caught: a second resource clears or acquires an image still in the first
// resource's custody, even when its mutable public properties look unused.
test('an admitted image identity cannot be acquired by a second resource',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),first=create(request(),{imageFactory:()=>image});first.start();
 const original={src:image.src,onload:image.onload,onerror:image.onerror};
 image.setSource(null);Object.assign(image.values,{onload:null,onerror:null});const writes=image.writes.length;
 const second=create(request(),{imageFactory:()=>image});
 assert.throws(()=>second.start(),error=>error.code==='CLOUD_IMAGE_CUSTODY');
 assert.equal(second.dispose(),true);assert.equal(image.writes.length,writes);
 image.setSource(original.src);Object.assign(image.values,{onload:original.onload,onerror:original.onerror});assert.equal(first.current(),true);assert.equal(first.dispose(),true);
});

test('connected or preloaded image candidates remain borrowed and are never cleared',async()=>{
 const create=await loadFactory();
 for(const changed of [{isConnected:true,parentNode:{}},{src:'data:image/png;base64,borrowed'},{onload:()=>{}}]){
  const image=new ImageDouble();Object.assign(image.values,changed);if(Object.hasOwn(changed,'src'))image.setSource(changed.src);const resource=create(request(),{imageFactory:()=>image});
  assert.throws(()=>resource.start(),error=>error.code==='CLOUD_IMAGE_CUSTODY');assert.equal(resource.dispose(),true);assert.deepEqual(image.writes,[]);
 }
});

test('an observed image identity failure cannot revive after the public fields are restored',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),resource=create(request(),{imageFactory:()=>image});resource.start();image.load();
 const source=image.src;image.setSource('changed');assert.equal(resource.current(),false);image.setSource(source);
 assert.equal(resource.current(),false);assert.equal(resource.isReady(),false);assert.throws(()=>resource.paintUnmasked(contextDouble()));assert.equal(resource.dispose(),true);
});

test('throwing image observations revoke without escaping the observation or reviving later',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),resource=create(request(),{imageFactory:()=>image});resource.start();image.load();
 image.beforeGet=key=>{if(key==='naturalWidth')throw Error('getter failure');};
 let observed;assert.doesNotThrow(()=>{observed=resource.current();});assert.equal(observed,false);image.beforeGet=null;assert.equal(resource.current(),false);assert.equal(resource.dispose(),true);
});

test('disposal from an image getter cannot leave an observation using a dropped pointer',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),resource=create(request(),{imageFactory:()=>image});resource.start();image.load();let once=false;
 image.beforeGet=key=>{if(key==='isConnected'&&!once){once=true;resource.dispose();}};
 let observed;assert.doesNotThrow(()=>{observed=resource.current();});assert.equal(observed,false);assert.equal(resource.isReady(),false);assert.equal(resource.cleanupPending(),false);
});

// Break caught: cleanup mutates a connected/foreign owner instead of retaining
// the exact quarantined resource, or a failed first step skips safe later steps.
test('changed private-node custody blocks release writes until the same image is private again',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),resource=create(request(),{imageFactory:()=>image});resource.start();image.load();
 image.values.isConnected=true;image.values.parentNode={};const writes=image.writes.length;
 assert.throws(()=>resource.dispose());assert.equal(image.writes.length,writes);assert.equal(resource.cleanupPending(),true);
 image.values.isConnected=false;image.values.parentNode=null;assert.equal(resource.dispose(),true);assert.equal(resource.cleanupPending(),false);
});

test('a foreign handler is preserved while independently owned handler and source are released',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),resource=create(request(),{imageFactory:()=>image});resource.start();const foreign=()=>{};image.values.onload=foreign;
 assert.throws(()=>resource.dispose());assert.equal(image.onload,foreign);assert.equal(image.onerror,null);assert.equal(image.src,'');assert.equal(resource.cleanupPending(),true);
 image.values.onload=null;assert.equal(resource.dispose(),true);
});

test('an unowned changed source is quarantined rather than overwritten by release',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),resource=create(request(),{imageFactory:()=>image});resource.start();image.setSource('foreign-source');
 assert.throws(()=>resource.dispose());assert.equal(image.src,'foreign-source');assert.equal(image.onload,null);assert.equal(image.onerror,null);assert.equal(resource.cleanupPending(),true);
 image.setSource(null);assert.equal(resource.dispose(),true);
});

for(const key of ['onload','onerror','src'])for(const timing of ['before','after']){
 // Break caught: early disposed/pointer drop, skipping independent release, or
 // replaying already completed setters after a single fallible step.
 test(`release ${key} failure ${timing} its mutation retains custody and retries only unfinished work`,async()=>{
  const create=await loadFactory(),image=new ImageDouble(),resource=create(request(),{imageFactory:()=>image});resource.start();image.load();
  const failure=Error('injected '+key+' '+timing),empty=null;let armed=true;
  image[timing==='before'?'beforeSet':'afterSet']=(property,value)=>{if(armed&&property===key&&value===empty){armed=false;throw failure;}};
  assert.throws(()=>resource.dispose(),error=>error===failure||error.errors?.includes(failure));
  assert.equal(resource.current(),false);assert.equal(resource.cleanupPending(),true);
  for(const other of ['onload','onerror','src'].filter(value=>value!==key))assert.equal(image[other],other==='src'?'':null,other+' release must be attempted');
  image.beforeSet=null;image.afterSet=null;const writes=image.writes.length;
  assert.equal(resource.dispose(),true);assert.equal(resource.cleanupPending(),false);
  assert.deepEqual(image.writes.slice(writes).map(row=>row.key),timing==='before'?[key]:[]);
  const completed=image.writes.length;assert.equal(resource.dispose(),true);assert.equal(image.writes.length,completed);
 });
}

test('reentrant dispose during src assignment cannot report release before the outer setter returns',async()=>{
 const create=await loadFactory(),image=new ImageDouble();let resource,innerResult,innerError,once=false,acquired=0;
 image.beforeSet=(key,value)=>{if(key==='src'&&value&&!once){once=true;try{innerResult=resource.dispose();}catch(error){innerError=error;}}};
 resource=create(request(),{imageFactory(){acquired++;return image;}});const promise=resource.whenReady();
 assert.throws(()=>resource.start());await assert.rejects(promise,error=>error.code==='CLOUD_IMAGE_CANCELLED');
 assert.notEqual(innerResult,true);assert.equal(innerError?.code,'CLOUD_IMAGE_RELEASE_IN_FLIGHT');assert.notEqual(image.src,'');assert.equal(resource.cleanupPending(),true);
 image.beforeSet=null;assert.equal(resource.dispose(),true);assert.equal(image.src,'');assert.equal(resource.start(),false);assert.equal(acquired,1);
});

test('reentrant dispose during acquisition prevents adopting or starting the returned image',async()=>{
 const create=await loadFactory(),image=new ImageDouble();let resource,innerResult,innerError;
 resource=create(request(),{imageFactory(){try{innerResult=resource.dispose();}catch(error){innerError=error;}return image;}});
 assert.throws(()=>resource.start());await assert.rejects(resource.whenReady());
 assert.notEqual(innerResult,true);assert.equal(innerError?.code,'CLOUD_IMAGE_RELEASE_IN_FLIGHT');assert.deepEqual(image.writes,[]);assert.equal(resource.dispose(),true);
});

test('reentrant dispose inside a release setter does not complete the outer release early',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),resource=create(request(),{imageFactory:()=>image});resource.start();image.load();let once=false,innerResult,innerError;
 image.beforeSet=(key,value)=>{if(key==='onload'&&value===null&&!once){once=true;try{innerResult=resource.dispose();}catch(error){innerError=error;}}};
 let released;assert.doesNotThrow(()=>{released=resource.dispose();});assert.equal(released,true);assert.notEqual(innerResult,true);assert.equal(innerError?.code,'CLOUD_IMAGE_RELEASE_IN_FLIGHT');assert.equal(image.src,'');assert.equal(resource.cleanupPending(),false);
});

test('synchronous load cannot expose painting while its outer src setter is still running',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),context=contextDouble();let resource,paintError;
 image.afterSet=(key,value)=>{if(key==='src'&&value){image.load();try{resource.paintUnmasked(context);}catch(error){paintError=error;}}};
 resource=create(request(),{imageFactory:()=>image});assert.equal(resource.start(),true);assert.equal(paintError?.code,'CLOUD_IMAGE_NOT_READY');assert.deepEqual(context.calls,[]);
 assert.equal(resource.isReady(),true);assert.equal(resource.paintUnmasked(context),true);resource.dispose();
});

test('painting refuses partial extents, transforms and altered compositing without drawing',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),resource=create(request(),{imageFactory:()=>image});resource.start();image.load();
 const contexts=[contextDouble(325,100),Object.assign(contextDouble(),{filter:'blur(2px)'}),Object.assign(contextDouble(),{globalAlpha:.5}),
  Object.assign(contextDouble(),{globalCompositeOperation:'destination-in'}),Object.assign(contextDouble(),{getTransform(){return {is2D:true,a:2,b:0,c:0,d:1,e:0,f:0};}})];
 for(const context of contexts){assert.throws(()=>resource.paintUnmasked(context),error=>error.code==='CLOUD_IMAGE_CONTEXT');assert.deepEqual(context.calls,[]);}
 assert.equal(resource.isReady(),true);resource.dispose();
});

test('a drawing method getter that disposes the resource cannot cause a later draw',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),resource=create(request(),{imageFactory:()=>image});resource.start();image.load();const context=contextDouble();let calls=0;
 Object.defineProperty(context,'drawImage',{get(){resource.dispose();return ()=>{calls++;};}});
 assert.throws(()=>resource.paintUnmasked(context));assert.equal(calls,0);assert.equal(resource.cleanupPending(),false);
});

test('drawing failure revokes this image without another attempt or lost cleanup',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),resource=create(request(),{imageFactory:()=>image});resource.start();image.load();const failure=Error('draw failure'),context=contextDouble();
 context.drawImage=()=>{throw failure;};assert.throws(()=>resource.paintUnmasked(context),error=>error===failure);
 assert.equal(resource.current(),false);assert.equal(resource.cleanupPending(),true);assert.equal(resource.start(),false);assert.equal(resource.dispose(),true);
});

test('disposal inside drawing keeps the image owned until the drawing call unwinds',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),resource=create(request(),{imageFactory:()=>image});resource.start();image.load();let innerResult,innerError;const context=contextDouble();
 context.drawImage=()=>{try{innerResult=resource.dispose();}catch(error){innerError=error;}};
 assert.throws(()=>resource.paintUnmasked(context));assert.notEqual(innerResult,true);assert.equal(innerError?.code,'CLOUD_IMAGE_RELEASE_IN_FLIGHT');assert.equal(resource.cleanupPending(),true);
 assert.equal(resource.dispose(),true);assert.equal(image.src,'');
});

test('callables with poisoned own call and bind properties still use the captured protocol',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),factory=()=>image;
 for(const key of ['call','bind'])Object.defineProperty(factory,key,{get(){throw Error('own '+key+' read');}});
 const options={imageFactory:factory},resource=create(request(),options);options.imageFactory=()=>{throw Error('reread factory');};resource.start();image.load();
 const context=contextDouble();for(const key of ['call','bind'])Object.defineProperty(context.drawImage,key,{get(){throw Error('own '+key+' read');}});
 assert.equal(resource.paintUnmasked(context),true);assert.deepEqual(context.calls,[[image,0,0]]);resource.dispose();
});

// Break caught: treating assignment of an empty URL as proof that no src
// attribute/resource remains. The injected double separates raw attributes from
// URL reflection; this is source-contract evidence, not an observed browser run.
test('release removes the owned src attribute without assigning any empty or alternate URL',async()=>{
 const create=await loadFactory(),image=new ImageDouble({reflectEmpty:true}),resource=create(request(),{imageFactory:()=>image});resource.start();image.load();
 const writes=image.writes.length;let disposed;assert.doesNotThrow(()=>{disposed=resource.dispose();});assert.equal(disposed,true);
 assert.equal(image.getAttribute('src'),null);assert.equal(image.src,'');
 assert.deepEqual(image.writes.slice(writes).filter(row=>row.key==='src'),[{key:'src',value:null,operation:'removeAttribute'}]);
});

test('an existing empty src attribute is not an unused image even if its reflected src looks empty',async()=>{
 const create=await loadFactory(),image=new ImageDouble();image.setSource('');const resource=create(request(),{imageFactory:()=>image});
 assert.throws(()=>resource.start(),error=>error.code==='CLOUD_IMAGE_CUSTODY');assert.equal(resource.dispose(),true);assert.equal(image.getAttribute('src'),'');assert.deepEqual(image.writes,[]);
});

test('attribute capability methods are captured once and invoked without their own call or bind',async()=>{
 const create=await loadFactory(),image=new ImageDouble();let getReads=0,removeReads=0;
 const get=ImageDouble.prototype.getAttribute,remove=ImageDouble.prototype.removeAttribute;
 const getMethod=function(...args){return Reflect.apply(get,this,args);},removeMethod=function(...args){return Reflect.apply(remove,this,args);};
 for(const fn of [getMethod,removeMethod])for(const key of ['call','bind'])Object.defineProperty(fn,key,{get(){throw Error('own call/bind read');}});
 Object.defineProperty(image,'getAttribute',{configurable:true,get(){getReads++;return getMethod;}});
 Object.defineProperty(image,'removeAttribute',{configurable:true,get(){removeReads++;return removeMethod;}});
 const resource=create(request(),{imageFactory:()=>image});resource.start();image.load();
 Object.defineProperty(image,'getAttribute',{get(){throw Error('getter reread');}});Object.defineProperty(image,'removeAttribute',{get(){throw Error('remover reread');}});
 assert.equal(resource.current(),true);assert.equal(resource.dispose(),true);assert.equal(image.srcAttribute,null);assert.equal(getReads,1);assert.equal(removeReads,1);
});

// Break caught: synchronous load settles success before the enclosing source
// assignment itself has completed and can still fail.
test('a synchronous load followed by setter failure rejects readiness rather than leaving a fulfilled promise',async()=>{
 const create=await loadFactory(),image=new ImageDouble(),failure=Error('failure after synchronous load');
 image.afterSet=(key,value)=>{if(key==='src'&&value){image.load();throw failure;}};
 const resource=create(request(),{imageFactory:()=>image}),promise=resource.whenReady();
 assert.throws(()=>resource.start(),error=>error===failure);await assert.rejects(promise,error=>error===failure);
 assert.equal(resource.current(),false);assert.equal(resource.cleanupPending(),true);assert.equal(resource.dispose(),true);
});

test('a capability getter that connects the candidate cannot transfer ownership or cause setters',async()=>{
 const create=await loadFactory(),image=new ImageDouble();
 Object.defineProperty(image,'removeAttribute',{get(){image.values.isConnected=true;image.values.parentNode={};return ImageDouble.prototype.removeAttribute;}});
 const resource=create(request(),{imageFactory:()=>image});assert.throws(()=>resource.start(),error=>error.code==='CLOUD_IMAGE_CUSTODY');
 assert.deepEqual(image.writes,[]);assert.equal(resource.dispose(),true);assert.deepEqual(image.writes,[]);
});

test('a handler setter that changes private custody prevents every later start effect',async()=>{
 const create=await loadFactory(),image=new ImageDouble();
 image.afterSet=(key,value)=>{if(key==='onload'&&value){image.values.isConnected=true;image.values.parentNode={};}};
 const resource=create(request(),{imageFactory:()=>image});assert.throws(()=>resource.start(),error=>error.code==='CLOUD_IMAGE_CUSTODY');
 assert.deepEqual(image.writes.map(row=>row.key),['onload']);assert.equal(image.srcAttribute,null);assert.equal(resource.cleanupPending(),true);
 assert.throws(()=>resource.dispose());image.values.isConnected=false;image.values.parentNode=null;image.afterSet=null;assert.equal(resource.dispose(),true);
});

test('the default Image capability is first consulted by start and still follows the same owned protocol',async()=>{
 const create=await loadFactory(),previous=Object.getOwnPropertyDescriptor(globalThis,'Image'),image=new ImageDouble();let calls=0;
 Object.defineProperty(globalThis,'Image',{configurable:true,value:function(){calls++;return image;}});
 try{const resource=create(request());assert.equal(calls,0);assert.equal(resource.start(),true);assert.equal(calls,1);image.load();assert.equal(await resource.whenReady(),true);assert.equal(resource.dispose(),true);}
 finally{if(previous)Object.defineProperty(globalThis,'Image',previous);else delete globalThis.Image;}
});
