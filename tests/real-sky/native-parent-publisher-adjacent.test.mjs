import test from 'node:test';
import assert from 'node:assert/strict';

import {captureNativeSelectedFrame,NativeCompositionPublication} from '../../real-sky/native-composition-selection.mjs';
import {NativeSolarMaskPublication} from '../../real-sky/native-composition.mjs';
const observations=[];
const clear='linear-gradient(#fff,#fff)';
const owned=e=>e instanceof TypeError&&e.code==='NATIVE_COMPOSITION_PUBLISHER_OWNED';
const disposed=e=>e instanceof TypeError&&e.code==='NATIVE_COMPOSITION_PUBLISHER_DISPOSED';
function parent(publication=new NativeSolarMaskPublication(),card={}){return new NativeCompositionPublication({card,publication,owner:{},registered:()=>true});}
function frame(){return captureNativeSelectedFrame({raster:{width:1,height:1,effectiveExposure:2,linear:new Float64Array([1,2,3]),backgroundLinear:new Float64Array([1,2,3]),stellarLinear:new Float64Array(3)}},{current:()=>true}).frame;}
function capture(dispose=()=>true){return {current:()=>true,dispose,cloud:{},cloudFactor:1,lunar:{mode:'unavailable',detail:{current:()=>true}}};}
function stage(p,overrides={}){
 const surface={},errors=[];let handle,inputReads=0;
 const captured=overrides.capture??capture();
 const input={frame:frame(),encode(){},current:()=>true,mask:clear,context:{canvas:surface},support:[{surface,space:'canvas',left:0,top:0,width:1,height:1}],write:c=>c.write(()=>true),restore:c=>c.write(()=>true),restored:()=>true,withdraw:c=>c.withdraw(()=>true),retire:c=>c.write(()=>true),retired:()=>true,complete(){},...overrides};
 Object.defineProperty(input,'capture',{get(){inputReads++;return captured;}});
 const admitted=p.stage(input,e=>{handle=e;},e=>errors.push(String(e?.message??e)));
 return {admitted,handle,inputReads,errors};
}
function active(p,overrides={}){
 const staged=stage(p,overrides);assert.equal(staged.admitted,true);assert.deepEqual(staged.errors,[]);
 const receipt=p.commit(staged.handle);assert.ok(receipt);assert.equal(receipt.complete({retire:()=>true,retired:()=>true}),true);assert.equal(receipt.current(),true);
 return {...staged,receipt};
}
const settle=async()=>{await Promise.resolve();await Promise.resolve();};

test('B01 new disposed admission observation must not admit two stages and orphan one capture on reentry',()=>{
 const publication=new NativeSolarMaskPublication();let p,armed=false,flag=false,inner=null,innerReleases=0,outerReleases=0;
 // This accessor exists before construction. It returns the actual boolean and
 // never mutates publisher state. Its one reentry uses only the parent API.
 Object.defineProperty(publication,'disposed',{configurable:true,get(){
  if(armed){armed=false;inner=stage(p,{capture:capture(()=>{innerReleases++;return true;})});}
  return flag;
 },set(value){flag=value;}});
 p=parent(publication);armed=true;
 const outer=stage(p,{capture:capture(()=>{outerReleases++;return true;})});
 const pendingWasOuter=p.pending===outer.handle,pendingWasInner=p.pending===inner?.handle;
 const withdrew=p.withdraw(),afterCleanup=p.retryCleanup();
 const observation={id:'B01',outerAdmitted:outer.admitted,innerAdmitted:inner?.admitted??false,outerInputReads:outer.inputReads,innerInputReads:inner?.inputReads??0,outerReleases,innerReleases,pendingWasOuter,pendingWasInner,withdrew,afterCleanup,busy:p.busy,outerErrors:outer.errors,innerErrors:inner?.errors??[]};
 observations.push(observation);
 assert.ok(Number(observation.outerAdmitted)+Number(observation.innerAdmitted)<=1,'A reentrant admission must not accept two stages into one pending slot');
 assert.equal(outerReleases+innerReleases,Number(observation.outerAdmitted)+Number(observation.innerAdmitted),'Every admitted capture must retain a reachable release obligation');
 assert.equal(observation.outerInputReads,Number(observation.outerAdmitted));assert.equal(observation.innerInputReads,Number(observation.innerAdmitted));
 assert.equal(withdrew,true);assert.equal(afterCleanup,true);assert.equal(p.busy,false);
});

test('B02 each late constructor acquisition failure releases only its failed provisional claim',()=>{
 for(const key of ['prepare','cancel','retryCancellation']){
  const publication=new NativeSolarMaskPublication(),original=publication[key],failure=new Error('controlled acquisition failure: '+key);let nested=null,nestedError=null,gets=0;
  Object.defineProperty(publication,key,{configurable:true,get(){gets++;try{nested=parent(publication);}catch(error){nestedError=error;}throw failure;}});
  let thrown=null;try{parent(publication);}catch(error){thrown=error;}
  assert.equal(thrown,failure);assert.equal(nested,null);assert.ok(owned(nestedError));assert.equal(gets,1);
  Object.defineProperty(publication,key,{configurable:true,writable:true,value:original});
  const retry=parent(publication),done=active(retry);assert.equal(retry.withdraw(),true);assert.throws(()=>parent(publication),owned);
  observations.push({id:'B02',method:key,gets,outerErrorIdentityPreserved:thrown===failure,nestedRefusal:nestedError.code,retryCompleted:done.receipt.status==='withdrawn',retryReleased:true});
 }
});

test('B03 failed outer acquisition cannot erase a different publisher acquired during that getter',()=>{
 const first=new NativeSolarMaskPublication(),second=new NativeSolarMaskPublication(),original=first.cancel;let nested;
 const failure=new Error('controlled outer acquisition failure');
 Object.defineProperty(first,'cancel',{configurable:true,get(){nested=parent(second);throw failure;}});
 assert.throws(()=>parent(first),e=>e===failure);assert.ok(nested);assert.throws(()=>parent(second),owned);
 Object.defineProperty(first,'cancel',{configurable:true,writable:true,value:original});
 const retry=parent(first),doneFirst=active(retry),doneSecond=active(nested);
 assert.equal(doneFirst.receipt.current(),true);assert.equal(doneSecond.receipt.current(),true);assert.equal(retry.withdraw(),true);assert.equal(nested.withdraw(),true);
 assert.throws(()=>parent(first),owned);assert.throws(()=>parent(second),owned);
 observations.push({id:'B03',independentClaimPreserved:true,failedClaimRetryOperated:true,bothFinalClaimsExclusive:true});
});

test('B04 rejected alias cannot read any publisher getter or change the foreign completed owner',()=>{
 const publication=new NativeSolarMaskPublication();let deny=false,reads=0,flag=false,withdrawals=0,visible='none';
 Object.defineProperty(publication,'disposed',{configurable:true,get(){reads++;if(deny)throw Error('Alias read disposed state');return flag;},set(value){flag=value;}});
 for(const key of ['prepare','cancel','retryCancellation']){
  const original=publication[key];Object.defineProperty(publication,key,{configurable:true,get(){reads++;if(deny)throw Error('Alias acquired '+key);return original;}});
 }
 const card={},a=parent(publication,card),old=active(a,{write:c=>c.write(()=>{visible='A';}),withdraw:c=>c.withdraw(()=>{withdrawals++;visible='none';})});
 const initial={completed:publication.completed,revision:publication.revision,pending:publication.pending,reads};
 deny=true;let error;try{parent(publication,{});}catch(caught){error=caught;}deny=false;
 const beforeCheckingCurrent=reads,stillCurrent=old.receipt.current();
 observations.push({id:'B04',rejectionCode:error?.code??null,aliasGetterReads:beforeCheckingCurrent-initial.reads,completedSame:publication.completed===initial.completed,revisionSame:publication.revision===initial.revision,pendingSame:publication.pending===initial.pending,visible,withdrawals,stillCurrent,receiptStillNamed:a.receipt===old.receipt});
 assert.ok(owned(error));assert.equal(beforeCheckingCurrent,initial.reads);assert.equal(publication.completed,initial.completed);assert.equal(publication.revision,initial.revision);assert.equal(publication.pending,initial.pending);assert.equal(visible,'A');assert.equal(withdrawals,0);assert.equal(stillCurrent,true);assert.equal(a.receipt,old.receipt);assert.equal(a.withdraw(),true);
});

test('B05 repeated disposed-constructor refusal does not become a false permanent owned claim',()=>{
 const publication=new NativeSolarMaskPublication();publication.dispose();let methodReads=0;
 for(const key of ['prepare','cancel','retryCancellation'])Object.defineProperty(publication,key,{configurable:true,get(){methodReads++;throw Error('Disposed method acquisition');}});
 const codes=[];
 for(let i=0;i<3;i++){let error;try{parent(publication);}catch(caught){error=caught;}codes.push(error?.code??null);assert.ok(disposed(error));}
 assert.equal(methodReads,0);assert.equal(publication.disposed,true);
 observations.push({id:'B05',codes,methodReads,disposed:publication.disposed});
});

test('B06 distinct publisher pending-cancel retry preserves a foreign completed receipt and its capture',async()=>{
 let resolve,stopFails=true,stops=0,aReleased=0,bReleased=0,aWithdrawals=0,visible='none';const card={};
 const publicationA=new NativeSolarMaskPublication(),publicationB=new NativeSolarMaskPublication(()=>({decode:()=>new Promise(done=>{resolve=done;}),set src(value){if(value===''){stops++;if(stopFails){stopFails=false;throw Error('Controlled private B cancellation failure');}}}}));
 const a=parent(publicationA,card),b=parent(publicationB,card);
 const old=active(a,{capture:capture(()=>{aReleased++;return true;}),write:c=>c.write(()=>{visible='A';}),withdraw:c=>c.withdraw(()=>{aWithdrawals++;visible='none';})});
 const completedA=publicationA.completed;
 assert.equal(stage(b,{mask:'url("fixture:B-pending")',capture:capture(()=>{bReleased++;return true;})}).admitted,true);
 const first=b.withdraw(),blockedA=a.withdraw();
 const during={first,blockedA,aCompletedSame:publicationA.completed===completedA,visible,aWithdrawals,aReleased,bReleased,bBusy:b.busy,stops};
 const retried=b.retryRecovery();resolve();await settle();
 const after={retried,aCompletedSame:publicationA.completed===completedA,aCurrent:old.receipt.current(),aStillNamed:a.receipt===old.receipt,visible,aWithdrawals,aReleased,bReleased,bBusy:b.busy,stops};
 observations.push({id:'B06',during,after});
 assert.deepEqual(during,{first:false,blockedA:false,aCompletedSame:true,visible:'A',aWithdrawals:0,aReleased:0,bReleased:0,bBusy:true,stops:1});
 assert.deepEqual(after,{retried:true,aCompletedSame:true,aCurrent:true,aStillNamed:true,visible:'A',aWithdrawals:0,aReleased:0,bReleased:1,bBusy:false,stops:2});
 assert.throws(()=>parent(publicationA,card),owned);assert.throws(()=>parent(publicationB,card),owned);assert.equal(a.withdraw(),true);
});

test('B07 successful reentrant disposed-state acquisition retains its one owner for normal operation',()=>{
 const publication=new NativeSolarMaskPublication();let once=true,flag=false,nested=null,nestedError=null;
 Object.defineProperty(publication,'disposed',{configurable:true,get(){if(once){once=false;try{nested=parent(publication);}catch(error){nestedError=error;}}return flag;},set(value){flag=value;}});
 const outer=parent(publication);assert.equal(nested,null);assert.ok(owned(nestedError));const done=active(outer);assert.equal(done.receipt.current(),true);assert.equal(outer.withdraw(),true);publication.dispose();
 assert.equal(outer.busy,true);assert.throws(()=>parent(publication),owned);
 observations.push({id:'B07',nestedRefusal:nestedError.code,outerCompletedThenWithdrew:true,disposed:publication.disposed,postDisposeBusy:outer.busy});
});
