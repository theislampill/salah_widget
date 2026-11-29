import test from 'node:test';
import assert from 'node:assert/strict';
import {createResearchNativeCloudImageResource as create} from '../../real-sky/native-cloud-image-resource.mjs';
import {request,ImageDouble} from './native-cloud-image-fixtures.mjs';

test('a partial-start refusal retains the one-image owner through failed cleanup and exact retry',async()=>{
 const image=new ImageDouble(),foreign='partial-start-foreign-source';let changed=false;
 image.afterSet=(key,value)=>{if(key==='onload'&&value&&!changed){changed=true;image.setSource(foreign);}};
 const resource=create(request(),{imageFactory:()=>image}),promise=resource.whenReady();let primary;
 try{resource.start();}catch(e){primary=e;}
 assert.equal(primary?.code,'CLOUD_IMAGE_CUSTODY');await assert.rejects(promise,e=>e===primary);
 const ownedLoad=image.values.onload;assert.equal(typeof ownedLoad,'function');
 assert.deepEqual(image.writes.map(x=>x.key),['onload']);
 const releaseFailure=Error('partial-start handler release failure');let failOnce=true;
 image.afterSet=null;image.beforeSet=(key,value)=>{if(key==='onload'&&value===null&&failOnce){failOnce=false;throw releaseFailure;}};
 assert.throws(()=>resource.dispose(),e=>e.code==='CLOUD_IMAGE_RELEASE_PENDING'&&e.errors.includes(releaseFailure));
 assert.equal(image.values.onload,ownedLoad);assert.equal(image.srcAttribute,foreign);assert.equal(resource.cleanupPending(),true);
 assert.equal(resource.whenReady(),promise);await assert.rejects(promise,e=>e===primary);
 // Source-double owner handback makes the public surface unused. The map must
 // still prevent admission until the original resource verifies its release.
 image.values.onload=null;image.setSource(null);const writes=image.writes.length;
 const alias=create(request(),{imageFactory:()=>image});
 assert.throws(()=>alias.start(),e=>e.code==='CLOUD_IMAGE_CUSTODY');assert.equal(alias.dispose(),true);
 assert.equal(image.writes.length,writes);
 image.values.onload=ownedLoad;image.beforeSet=null;
 assert.equal(resource.dispose(),true);assert.deepEqual(image.writes.slice(writes).map(x=>x.key),['onload']);
 assert.equal(resource.cleanupPending(),false);assert.equal(resource.current(),false);assert.equal(resource.start(),false);
 const successor=create(request(),{imageFactory:()=>image});assert.equal(successor.start(),true);image.load();
 assert.equal(await successor.whenReady(),true);assert.equal(successor.dispose(),true);
 assert.equal(resource.current(),false);assert.equal(resource.whenReady(),promise);await assert.rejects(promise,e=>e===primary);
});

test('cancellation from the new post-handler guard cannot permit a later start assignment',async()=>{
 const image=new ImageDouble();let resource,armed=false,cancelled=false,releaseResult,acquisitions=0;
 image.afterSet=(key,value)=>{if(key==='onload'&&value)armed=true;};
 image.beforeGet=key=>{if(armed&&key==='onerror'&&!cancelled){cancelled=true;releaseResult=resource.dispose();}};
 resource=create(request(),{imageFactory(){acquisitions++;return image;}});const promise=resource.whenReady();let primary;
 try{resource.start();}catch(e){primary=e;}
 assert.equal(primary?.code,'CLOUD_IMAGE_CANCELLED');await assert.rejects(promise,e=>e===primary);
 assert.equal(releaseResult,true);assert.equal(acquisitions,1);
 assert.deepEqual(image.writes.map(x=>x.key),['onload','onload']);
 assert.equal(image.values.onload,null);assert.equal(image.values.onerror,null);assert.equal(image.srcAttribute,null);
 assert.equal(resource.current(),false);assert.equal(resource.isReady(),false);assert.equal(resource.cleanupPending(),false);
 assert.equal(resource.dispose(),true);assert.equal(resource.start(),false);
});

test('a final guard read failure after provisional synchronous load rejects the original promise',async()=>{
 const image=new ImageDouble(),failure=Error('post-load start guard read failed');let raised=false,acquisitions=0;
 image.afterSet=(key,value)=>{if(key==='src'&&value){
  image.load();
  image.beforeGet=property=>{if(property==='onerror'&&!raised){raised=true;throw failure;}};
 }};
 const resource=create(request(),{imageFactory(){acquisitions++;return image;}}),promise=resource.whenReady();
 assert.throws(()=>resource.start(),e=>e===failure);await assert.rejects(promise,e=>e===failure);
 assert.equal(resource.whenReady(),promise);assert.equal(resource.current(),false);assert.equal(resource.isReady(),false);
 assert.equal(resource.cleanupPending(),true);assert.equal(resource.start(),false);assert.equal(acquisitions,1);
 image.beforeGet=null;image.afterSet=null;assert.equal(resource.dispose(),true);
 assert.equal(image.srcAttribute,null);assert.equal(image.values.onload,null);assert.equal(image.values.onerror,null);
 assert.equal(resource.cleanupPending(),false);await assert.rejects(promise,e=>e===failure);
});
