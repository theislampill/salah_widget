import test from 'node:test';
import assert from 'node:assert/strict';
import {captureNativeSelectedFrame, NativeCompositionPublication} from '../../real-sky/native-composition-selection.mjs';
import {NativeSolarMaskPublication} from '../../real-sky/native-composition.mjs';

// Independent adjacent source controls. The candidate and publisher are the
// exact sealed modules; all surfaces/images below are browser-free models.
const observations=[];
const clear='linear-gradient(#fff,#fff)';
function frame(){return captureNativeSelectedFrame({raster:{width:1,height:1,effectiveExposure:2,linear:new Float64Array([1,2,3]),backgroundLinear:new Float64Array([1,2,3]),stellarLinear:new Float64Array(3)}},{current:()=>true}).frame;}
function capture({dispose=()=>true,detail=false,bounds={left:0,top:0,width:1,height:1,dpr:1}}={}){
 return {current:()=>true,dispose,cloud:{},cloudFactor:1,lunar:{mode:detail?'detail':'unavailable',detail:{current:()=>true}},detail:{compose(){return {schema:'staged-lunar-composition/1',current:()=>true,bounds,commit:control=>control.write(()=>true)};}}};
}
function parent(card={},publication=new NativeSolarMaskPublication(()=>{throw Error('Unplanned resource');})){
 return new NativeCompositionPublication({card,publication,owner:{},registered:()=>true});
}
function stage(p,overrides={}){
 let handle;const errors=[],surface={};
 const input={capture:capture(),frame:frame(),encode(){},current:()=>true,mask:clear,context:{canvas:surface},support:[{surface,space:'canvas',left:0,top:0,width:1,height:1}],
  write:c=>c.write(()=>true),restore:c=>c.write(()=>true),restored:()=>true,withdraw:c=>c.withdraw(()=>true),retire:c=>c.write(()=>true),retired:()=>true,complete(){},...overrides};
 const admitted=p.stage(input,e=>{handle=e;},e=>errors.push(String(e?.message??e)));
 return {admitted,handle,errors,input};
}
function active(p,overrides={}){
 const made=stage(p,overrides);assert.equal(made.admitted,true);assert.deepEqual(made.errors,[]);
 const receipt=p.commit(made.handle);assert.ok(receipt);assert.equal(receipt.complete({retire:()=>true,retired:()=>true}),true);assert.equal(receipt.current(),true);
 return {...made,receipt};
}
const settle=async()=>{await Promise.resolve();await Promise.resolve();};

test('Q01 retirement method acquisition reentry cannot activate an aborted candidate',()=>{
 const p=parent(),old=active(p),next=stage(p),receipt=p.commit(next.handle);let extraRetirement=0,abortResult;
 const result=receipt.complete({get retire(){abortResult=receipt.abort();return ()=>{extraRetirement++;return true;};},retired:()=>true});
 const observed={id:'Q01',result,abortResult,extraRetirement,candidateStatus:receipt.status,oldCurrent:old.receipt.current(),activeIsOld:p.receipt===old.receipt};observations.push(observed);
 assert.equal(abortResult,true);assert.equal(result,false);assert.equal(extraRetirement,0);assert.equal(receipt.status,'aborted');assert.equal(observed.oldCurrent,true);assert.equal(observed.activeIsOld,true);
});

test('Q02 late readiness after owned withdrawal cannot revoke or release the successor',async()=>{
 let resolve,oldReleased=0,pendingReleased=0,newReleased=0;
 const publication=new NativeSolarMaskPublication(()=>({decode:()=>new Promise(done=>{resolve=done;})})),p=parent({},publication);
 const old=active(p,{capture:capture({dispose:()=>{oldReleased++;return true;}})});
 stage(p,{mask:'url("fixture:pending")',capture:capture({dispose:()=>{pendingReleased++;return true;}})});
 assert.equal(p.cancelPreparation(),false);assert.equal(old.receipt.current(),true);assert.equal(p.withdraw(),true);
 const next=active(p,{capture:capture({dispose:()=>{newReleased++;return true;}})});resolve();await settle();
 const observed={id:'Q02',oldReleased,pendingReleased,newReleased,newCurrent:next.receipt.current(),busy:p.busy};observations.push(observed);
 assert.deepEqual(observed,{id:'Q02',oldReleased:1,pendingReleased:1,newReleased:0,newCurrent:true,busy:false});
});

test('Q03 failed private image cancellation retains reservation and does not replay visible withdrawal',async()=>{
 let resolve,failStop=true,stops=0,withdrawals=0,releases=0;
 const publication=new NativeSolarMaskPublication(()=>({decode:()=>new Promise(done=>{resolve=done;}),set src(value){if(value===''){stops++;if(failStop){failStop=false;throw Error('Controlled stop failure');}}}}));
 const card={},p=parent(card,publication),other=parent(card);
 active(p,{capture:capture({dispose:()=>{releases++;return true;}}),withdraw:c=>c.withdraw(()=>{withdrawals++;})});
 stage(p,{mask:'url("fixture:pending")',capture:capture({dispose:()=>{releases++;return true;}})});
 const first=p.withdraw(),blocked=stage(other).admitted;
 const during={first,blocked,busy:p.busy,cancellationPending:publication.cancellationPending,withdrawals,releases,stops};
 const retry=p.retryRecovery();resolve();await settle();
 const observed={id:'Q03',during,after:{retry,busy:p.busy,cancellationPending:publication.cancellationPending,withdrawals,releases,stops,active:p.receipt!==null}};observations.push(observed);
 assert.deepEqual(during,{first:false,blocked:false,busy:true,cancellationPending:true,withdrawals:1,releases:0,stops:1});
 assert.deepEqual(observed.after,{retry:true,busy:false,cancellationPending:false,withdrawals:1,releases:2,stops:2,active:false});
});

test('Q04 malformed prepared Moon bounds and failed capture release keep shared admission closed',()=>{
 const card={},p=parent(card),other=parent(card);let releases=0,writes=0;
 const made=stage(p,{capture:capture({detail:true,bounds:{left:0,top:0,width:1,height:1,dpr:0},dispose(){releases++;if(releases===1)throw Error('Controlled capture release failure');return true;}}),write:c=>c.write(()=>{writes++;})});
 const blocked=stage(other).admitted,duringBusy=p.busy,retry=p.retryCleanup();
 const observed={id:'Q04',admitted:made.admitted,errors:made.errors,blocked,duringBusy,retry,releases,writes,busy:p.busy};observations.push(observed);
 assert.equal(made.admitted,false);assert.match(made.errors[0],/support rectangle/);assert.equal(blocked,false);assert.equal(duringBusy,true);assert.equal(retry,true);assert.equal(releases,2);assert.equal(writes,0);assert.equal(p.busy,false);
});

test('Q05 stale exact withdrawal handles cannot clear the completed successor',()=>{
 const p=parent(),old=active(p),made=stage(p),next=p.commit(made.handle);assert.equal(next.complete(),true);
 const staleReceipt=old.receipt.withdraw(),staleEntry=p.withdraw(old.handle);
 const observed={id:'Q05',staleReceipt,staleEntry,newCurrent:next.current(),activeIsNew:p.receipt===next};observations.push(observed);
 assert.deepEqual(observed,{id:'Q05',staleReceipt:false,staleEntry:false,newCurrent:true,activeIsNew:true});
});
