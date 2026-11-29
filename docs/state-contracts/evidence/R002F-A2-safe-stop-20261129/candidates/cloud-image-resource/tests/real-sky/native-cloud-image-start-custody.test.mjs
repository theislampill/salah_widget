import test from 'node:test';
import assert from 'node:assert/strict';
import {createResearchNativeCloudImageResource as create} from '../../real-sky/native-cloud-image-resource.mjs';
import {request,ImageDouble} from './native-cloud-image-fixtures.mjs';

// These use the proposal's existing synchronous setter-hook double. No Proxy,
// global mutation, duplicated module, native image, browser or decoder is used.
// Each callback changes one ordinary image field and leaves node custody private.
function finish(resource,image){
 image.afterSet=null;
 try{resource.dispose();}catch{
  image.values.onload=null;image.values.onerror=null;image.setSource(null);
  assert.equal(resource.dispose(),true);
 }
}

test('a source installed by the onload setter callback must be quarantined before start overwrites it',t=>{
 const image=new ImageDouble(),foreign='foreign-source-during-start';let changed=false;
 image.afterSet=(key,value)=>{if(key==='onload'&&value&&!changed){changed=true;image.setSource(foreign);}};
 const resource=create(request(),{imageFactory:()=>image});let returned,caught;
 try{
  try{returned=resource.start();}catch(e){caught=e;}
  t.diagnostic(JSON.stringify({returned,error:caught?.code??null,foreignSourcePreserved:image.srcAttribute===foreign,writes:image.writes.map(x=>x.key),current:resource.current()}));
  assert.equal(Boolean(caught),true,'Start must refuse a changed source at the handler callback boundary');
  assert.equal(image.srcAttribute,foreign,'The later src assignment must not overwrite a foreign source');
  assert.deepEqual(image.writes.map(x=>x.key),['onload'],'No later start effect after changed source custody');
 }finally{finish(resource,image);}
});

test('an onerror handler installed by the onload setter callback must not be overwritten',t=>{
 const image=new ImageDouble(),foreign=()=>{};let changed=false;
 image.afterSet=(key,value)=>{if(key==='onload'&&value&&!changed){changed=true;image.values.onerror=foreign;}};
 const resource=create(request(),{imageFactory:()=>image});let returned,caught;
 try{
  try{returned=resource.start();}catch(e){caught=e;}
  t.diagnostic(JSON.stringify({returned,error:caught?.code??null,foreignHandlerPreserved:image.values.onerror===foreign,writes:image.writes.map(x=>x.key),current:resource.current()}));
  assert.equal(Boolean(caught),true,'Start must refuse a changed handler at the callback boundary');
  assert.equal(image.values.onerror,foreign,'The next onerror setter must not replace a foreign handler');
  assert.deepEqual(image.writes.map(x=>x.key),['onload'],'No source or later-handler assignment after changed custody');
 }finally{finish(resource,image);}
});

test('replacement of the first handler during the second setter must stop source assignment',t=>{
 const image=new ImageDouble(),foreign=()=>{};let changed=false;
 image.afterSet=(key,value)=>{if(key==='onerror'&&value&&!changed){changed=true;image.values.onload=foreign;}};
 const resource=create(request(),{imageFactory:()=>image});let returned,caught;
 try{
  try{returned=resource.start();}catch(e){caught=e;}
  t.diagnostic(JSON.stringify({returned,error:caught?.code??null,foreignHandlerPreserved:image.values.onload===foreign,writes:image.writes.map(x=>x.key),current:resource.current()}));
  assert.equal(caught?.code,'CLOUD_IMAGE_CUSTODY');
  assert.equal(image.values.onload,foreign);
  assert.equal(image.writes.some(x=>x.key==='src'),false,'No source assignment after an earlier owned handler was replaced');
 }finally{finish(resource,image);}
});
