import test from 'node:test';
import assert from 'node:assert/strict';
import {createResearchNativeCloudImageResource as create} from '../../real-sky/native-cloud-image-resource.mjs';
import {request,ImageDouble} from './native-cloud-image-fixtures.mjs';

// CIR-1 adjacency only: ordinary existing afterSet callbacks. No browser, Proxy,
// alternate module instance, timing/epoch authority or pixel interpretation.
function finish(resource,image){
 image.afterSet=null;
 try{resource.dispose();}catch{
  // Explicit source-double owner handback after assertions; product cleanup is
  // not permitted to clear these foreign fields on the caller's behalf.
  image.values.onload=null;image.values.onerror=null;image.setSource(null);
  assert.equal(resource.dispose(),true);
 }
}

for(const field of ['onload','onerror'])test(`rolling ${field} back to empty at its setter boundary stops the next start stage`,async t=>{
 const image=new ImageDouble();let changed=false;
 image.afterSet=(key,value)=>{if(key===field&&value&&!changed){changed=true;image.values[field]=null;}};
 const resource=create(request(),{imageFactory:()=>image}),promise=resource.whenReady();let caught;
 try{
  try{resource.start();}catch(error){caught=error;}
  t.diagnostic(JSON.stringify({field,error:caught?.code??null,writes:image.writes.map(row=>row.key),sourceAbsent:image.srcAttribute===null}));
  assert.equal(caught?.code,'CLOUD_IMAGE_CUSTODY');
  assert.deepEqual(image.writes.map(row=>row.key),field==='onload'?['onload']:['onload','onerror']);
  assert.equal(image.srcAttribute,null);assert.equal(resource.whenReady(),promise);
  await assert.rejects(promise,error=>error===caught);
  assert.equal(resource.current(),false);assert.equal(resource.start(),false);assert.equal(resource.cleanupPending(),true);
  assert.equal(resource.dispose(),true);assert.equal(resource.cleanupPending(),false);
 }finally{finish(resource,image);}
});

for(const kind of ['raw-only','reflected-only','after-onerror'])test(`the ${kind} source change cannot be overwritten by a later start stage`,async t=>{
 const image=new ImageDouble(),foreign='foreign-'+kind,trigger=kind==='after-onerror'?'onerror':'onload';let changed=false;
 image.afterSet=(key,value)=>{if(key===trigger&&value&&!changed){changed=true;
  if(kind==='raw-only')image.srcAttribute=foreign;
  else if(kind==='reflected-only')image.values.src=foreign;
  else image.setSource(foreign);
 }};
 const resource=create(request(),{imageFactory:()=>image}),promise=resource.whenReady();let caught;
 try{
  try{resource.start();}catch(error){caught=error;}
  t.diagnostic(JSON.stringify({kind,error:caught?.code??null,writes:image.writes.map(row=>row.key),rawPreserved:image.srcAttribute===(kind==='reflected-only'?null:foreign),reflectedPreserved:image.values.src===(kind==='raw-only'?'':foreign)}));
  assert.equal(caught?.code,'CLOUD_IMAGE_CUSTODY');
  assert.deepEqual(image.writes.map(row=>row.key),trigger==='onload'?['onload']:['onload','onerror']);
  assert.equal(image.srcAttribute,kind==='reflected-only'?null:foreign);
  assert.equal(image.values.src,kind==='raw-only'?'':foreign);
  assert.equal(resource.whenReady(),promise);await assert.rejects(promise,error=>error===caught);
  assert.equal(resource.current(),false);assert.equal(resource.start(),false);assert.equal(resource.cleanupPending(),true);
 }finally{finish(resource,image);}
});
