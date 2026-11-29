import test from 'node:test';
import assert from 'node:assert/strict';

import {captureNativeSelectedFrame,NativeCompositionPublication} from '../../real-sky/native-composition-selection.mjs';
import {NativeSolarMaskPublication} from '../../real-sky/native-composition.mjs';
const clear='linear-gradient(#fff,#fff)';
const owned=error=>error instanceof TypeError&&error.code==='NATIVE_COMPOSITION_PUBLISHER_OWNED';
const disposed=error=>error instanceof TypeError&&error.code==='NATIVE_COMPOSITION_PUBLISHER_DISPOSED';
function frame(){return captureNativeSelectedFrame({raster:{width:1,height:1,effectiveExposure:2,linear:new Float64Array([1,2,3]),backgroundLinear:new Float64Array([1,2,3]),stellarLinear:new Float64Array(3)}},{current:()=>true}).frame;}
function capture(dispose=()=>true){return {current:()=>true,dispose,cloud:{},cloudFactor:1,lunar:{mode:'unavailable',detail:{current:()=>true}}};}
function parent(card={},publication=new NativeSolarMaskPublication(()=>{throw Error('Unplanned image');}),registered=()=>true){return new NativeCompositionPublication({card,publication,owner:{},registered});}
function stage(p,overrides={}){
 let handle;const errors=[],surface={};
 const input={capture:capture(),frame:frame(),encode(){},current:()=>true,mask:clear,context:{canvas:surface},support:[{surface,space:'canvas',left:0,top:0,width:1,height:1}],
  write:c=>c.write(()=>true),restore:c=>c.write(()=>true),restored:()=>true,withdraw:c=>c.withdraw(()=>true),retire:c=>c.write(()=>true),retired:()=>true,complete(){},...overrides};
 const admitted=p.stage(input,e=>{handle=e;},e=>errors.push(String(e?.message??e)));
 return {admitted,handle,errors,input};
}
function active(p,overrides={}){
 const result=stage(p,overrides);assert.equal(result.admitted,true);assert.deepEqual(result.errors,[]);
 const receipt=p.commit(result.handle);assert.ok(receipt);assert.equal(receipt.complete({retire:()=>true,retired:()=>true}),true);assert.equal(receipt.current(),true);
 return {...result,receipt};
}
const settle=async()=>{await Promise.resolve();await Promise.resolve();};

test('O01 changed Q06 contract: explicit alias rejection before mutation OR a safe admitted shared sequence',async()=>{
 let resolve,images=0,foreignWithdrawals=0,pendingReleased=0,visible='none';
 const publication=new NativeSolarMaskPublication(()=>{images++;return {decode:()=>new Promise(done=>{resolve=done;})};}),card={},a=parent(card,publication);
 const old=active(a,{write:c=>c.write(()=>{visible='A';}),withdraw:c=>c.withdraw(()=>{foreignWithdrawals++;visible='none';})});
 const originalCompleted=publication.completed,originalRevision=publication.revision;
 let b,error;try{b=parent(card,publication);}catch(caught){error=caught;}
 if(error){
  assert.ok(owned(error),'Only the explicit exclusive-owner refusal satisfies this branch');
  assert.equal(images,0);assert.equal(publication.revision,originalRevision);assert.equal(publication.completed,originalCompleted);
  assert.equal(publication.pending,null);assert.equal(foreignWithdrawals,0);assert.equal(visible,'A');assert.equal(old.receipt.current(),true);
  assert.equal(a.receipt,old.receipt);assert.equal(a.withdraw(),true);return;
 }
 const pending=stage(b,{mask:'url("fixture:B-pending")',capture:capture(()=>{pendingReleased++;return true;})});
 assert.equal(pending.admitted,true);assert.equal(old.receipt.current(),true);
 const withdrew=b.withdraw();resolve();await settle();
 const observation={withdrew,foreignWithdrawals,pendingReleased,visible,oldCurrent:old.receipt.current(),stillNamesOld:a.receipt===old.receipt,completed:publication.completed!==null};
 a.withdraw();
 assert.deepEqual(observation,{withdrew:true,foreignWithdrawals:0,pendingReleased:1,visible:'A',oldCurrent:true,stillNamesOld:true,completed:true});
});

test('O02 exclusive lifetime claim precedes alias method acquisition and survives withdraw, unregister and disposal',()=>{
 let reads=0,registered=true;const publication=new NativeSolarMaskPublication(),prepare=publication.prepare,card={};
 Object.defineProperty(publication,'prepare',{configurable:true,get(){reads++;return prepare;}});
 const a=parent(card,publication,()=>registered);assert.equal(reads,1);active(a);
 for(const targetCard of [card,{}])assert.throws(()=>parent(targetCard,publication),owned);
 assert.equal(reads,1,'Rejected aliases never acquire publisher methods');
 registered=false;assert.throws(()=>parent(card,publication),owned);
 assert.equal(a.withdraw(),true);assert.equal(a.busy,false);assert.throws(()=>parent(card,publication),owned);
 publication.dispose();assert.equal(publication.disposed,true);assert.throws(()=>parent(card,publication),owned);assert.equal(reads,1);
});

test('O03 method acquisition reentry cannot construct a usable publisher alias',()=>{
 const publication=new NativeSolarMaskPublication(),prepare=publication.prepare;let entered=false,nested=null,nestedError=null;
 Object.defineProperty(publication,'prepare',{configurable:true,get(){
  if(!entered){entered=true;try{nested=parent({},publication);}catch(error){nestedError=error;}}
  return prepare;
 }});
 const outer=parent({},publication);assert.ok(outer);assert.equal(nested,null);assert.ok(owned(nestedError));
 assert.equal(publication.revision,0);assert.equal(publication.pending,null);assert.equal(publication.completed,null);
});

test('O04 failed constructor method validation rolls back only its own uncompleted claim',()=>{
 const publication=new NativeSolarMaskPublication(),prepare=publication.prepare;
 Object.defineProperty(publication,'prepare',{configurable:true,value:undefined});
 assert.throws(()=>parent({},publication),/Explicit composition method required: prepare/);
 Object.defineProperty(publication,'prepare',{configurable:true,value:prepare});
 const a=parent({},publication);const ready=active(a);assert.equal(ready.receipt.current(),true);assert.equal(a.withdraw(),true);
});

test('O05 cancellation failure retains exclusivity and exact retry without replaying visible withdrawal',async()=>{
 let resolve,failStop=true,stops=0,withdrawals=0,releases=0;
 const publication=new NativeSolarMaskPublication(()=>({decode:()=>new Promise(done=>{resolve=done;}),set src(value){if(value===''){stops++;if(failStop){failStop=false;throw Error('Controlled cancellation failure');}}}}));
 const card={},a=parent(card,publication),other=parent(card);
 active(a,{capture:capture(()=>{releases++;return true;}),withdraw:c=>c.withdraw(()=>{withdrawals++;})});
 stage(a,{mask:'url("fixture:pending")',capture:capture(()=>{releases++;return true;})});
 assert.equal(a.withdraw(),false);assert.equal(a.busy,true);assert.equal(publication.cancellationPending,true);
 assert.equal(withdrawals,1);assert.equal(releases,0);assert.throws(()=>parent(card,publication),owned);
 assert.equal(stage(other).admitted,false);assert.equal(a.retryRecovery(),true);resolve();await settle();
 assert.equal(withdrawals,1);assert.equal(releases,2);assert.equal(stops,2);assert.equal(a.busy,false);
 assert.equal(a.receipt,null);assert.throws(()=>parent(card,publication),owned);
});

test('O06 visible withdrawal is separate from unfinished capture cleanup and neither releases publisher ownership',()=>{
 let fail=true,releases=0,withdrawals=0;const publication=new NativeSolarMaskPublication(),card={},a=parent(card,publication),other=parent(card);
 active(a,{capture:capture(()=>{releases++;if(fail)throw Error('Controlled capture release failure');return true;}),withdraw:c=>c.withdraw(()=>{withdrawals++;})});
 assert.equal(a.withdraw(),true,'Visible withdrawal finished; private cleanup remains separately busy');
 assert.equal(a.receipt,null);assert.equal(a.busy,true);assert.equal(releases,1);assert.equal(withdrawals,1);
 assert.throws(()=>parent(card,publication),owned);assert.equal(stage(other).admitted,false);
 fail=false;assert.equal(a.retryCleanup(),true);assert.equal(a.busy,false);assert.equal(releases,2);assert.equal(withdrawals,1);
 publication.dispose();assert.equal(publication.disposed,true);assert.throws(()=>parent(card,publication),owned);
});

test('O07 disposed publisher refuses construction and existing-owner admission before input custody',()=>{
 let methodReads=0;const fresh=new NativeSolarMaskPublication();fresh.dispose();
 Object.defineProperty(fresh,'prepare',{get(){methodReads++;return NativeSolarMaskPublication.prototype.prepare;}});
 assert.throws(()=>parent({},fresh),disposed);assert.equal(methodReads,0);
 const publication=new NativeSolarMaskPublication(),a=parent({},publication);active(a);assert.equal(a.withdraw(),true);publication.dispose();
 let inputReads=0;const input={get capture(){inputReads++;throw Error('Disposed admission touched caller input');}};
 assert.equal(a.stage(input,()=>{},()=>{}),false);assert.equal(inputReads,0);assert.equal(publication.disposed,true);
});

test('O08 existing publisher disposal failure remains owned and retryable without replaying parent release',()=>{
 let registered=true,withdrawals=0,releases=0,disposals=0;const publication=new NativeSolarMaskPublication(),a=parent({},publication,()=>registered);
 active(a,{capture:capture(()=>{releases++;return true;}),withdraw:c=>c.withdraw(()=>{withdrawals++;})});
 registered=false;assert.equal(a.withdraw(),true);assert.equal(a.busy,false);
 publication.surface={dispose(){disposals++;if(disposals===1)throw Error('Controlled surface release failure');}};
 assert.throws(()=>publication.dispose(),/Controlled surface release failure/);assert.equal(publication.disposed,false);
 assert.throws(()=>parent({},publication),owned);assert.equal(withdrawals,1);assert.equal(releases,1);
 publication.dispose();assert.equal(publication.disposed,true);assert.equal(disposals,2);assert.equal(withdrawals,1);assert.equal(releases,1);
 assert.throws(()=>parent({},publication),owned);
});

test('O09 supported same-card distinct publishers keep the foreign completed display current',async()=>{
 let resolve,foreignWithdrawals=0,pendingReleased=0,visible='none';const card={};
 const publicationA=new NativeSolarMaskPublication(),publicationB=new NativeSolarMaskPublication(()=>({decode:()=>new Promise(done=>{resolve=done;})}));
 const a=parent(card,publicationA),b=parent(card,publicationB);
 const old=active(a,{write:c=>c.write(()=>{visible='A';}),withdraw:c=>c.withdraw(()=>{foreignWithdrawals++;visible='none';})});
 const completed=publicationA.completed;
 assert.equal(stage(b,{mask:'url("fixture:B-pending")',capture:capture(()=>{pendingReleased++;return true;})}).admitted,true);
 assert.equal(b.withdraw(),true);resolve();await settle();
 assert.equal(pendingReleased,1);assert.equal(foreignWithdrawals,0);assert.equal(visible,'A');assert.equal(old.receipt.current(),true);
 assert.equal(publicationA.completed,completed);assert.equal(a.receipt,old.receipt);assert.equal(b.busy,false);a.withdraw();
});

test('O10 disposed-state acquisition reentry is refused and a throwing constructor leaves no usable alias or retained claim',()=>{
 const publication=new NativeSolarMaskPublication();let nested=null,nestedError=null;
 Object.defineProperty(publication,'disposed',{configurable:true,get(){
  try{nested=parent({},publication);}catch(error){nestedError=error;}
  throw Error('Controlled disposed-state acquisition failure');
 }});
 assert.throws(()=>parent({},publication),/Controlled disposed-state acquisition failure/);
 assert.equal(nested,null);assert.ok(owned(nestedError));
 Object.defineProperty(publication,'disposed',{configurable:true,writable:true,value:false});
 const a=parent({},publication);active(a);assert.equal(a.withdraw(),true);
 assert.throws(()=>parent({},publication),owned);
});
