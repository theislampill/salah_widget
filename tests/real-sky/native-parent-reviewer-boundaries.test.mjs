import test from 'node:test';
import assert from 'node:assert/strict';
import {captureNativeSelectedFrame,NativeCompositionPublication} from '../../real-sky/native-composition-selection.mjs';
import {NativeSolarMaskPublication} from '../../real-sky/native-composition.mjs';
const observations=[];
function parent(publication=new NativeSolarMaskPublication(),card={}){return new NativeCompositionPublication({card,publication,owner:{},registered:()=>true});}
function offer(){
 const surface={},trace={reads:0,releases:0,errors:[]},capture={current:()=>true,dispose(){trace.releases++;return true;},cloud:{},cloudFactor:1,lunar:{mode:'unavailable',detail:{current:()=>true}}};
 const input={frame:captureNativeSelectedFrame({raster:{width:1,height:1,effectiveExposure:2,linear:new Float64Array([1,2,3]),backgroundLinear:new Float64Array([1,2,3]),stellarLinear:new Float64Array(3)}},{current:()=>true}).frame,encode(){},current:()=>true,mask:'linear-gradient(#fff,#fff)',context:{canvas:surface},support:[{surface,space:'canvas',left:0,top:0,width:1,height:1}],write:c=>c.write(()=>true),restore:c=>c.write(()=>true),restored:()=>true,withdraw:c=>c.withdraw(()=>true),retire:c=>c.write(()=>true),retired:()=>true};
 Object.defineProperty(input,'capture',{get(){trace.reads++;return capture;}});return {input,trace};
}
function stage(p,item=offer()){let handle;const admitted=p.stage(item.input,h=>{handle=h;},e=>item.trace.errors.push(String(e)));return {admitted,handle,...item};}
function observe(publication,key){
 const own=Object.getOwnPropertyDescriptor(publication,key),original=own??Object.getOwnPropertyDescriptor(Object.getPrototypeOf(publication),key);let stored=own?.value,action;
 const descriptor={configurable:true,get(){const callback=action;action=null;if(callback)callback();return original.get?original.get.call(this):stored;}};
 if(own&&'value' in own)descriptor.set=value=>{stored=value;};
 Object.defineProperty(publication,key,descriptor);return next=>{action=next;};
}

test('C01 disposal completed inside its observation refuses input and preserves permanent ownership',()=>{
 const publication=new NativeSolarMaskPublication(),arm=observe(publication,'disposed'),p=parent(publication),item=offer();let laterPublisherReads=0;
 const pending=Object.getOwnPropertyDescriptor(publication,'pending');let stored=pending.value;
 Object.defineProperty(publication,'pending',{configurable:true,get(){laterPublisherReads++;return stored;},set(value){stored=value;}});
 arm(()=>publication.dispose());
 const refused=stage(p,item),disposed=publication.disposed,busy=p.busy;let aliasCode;
 try{parent(publication);}catch(error){aliasCode=error.code;}
 observations.push({id:'C01',admitted:refused.admitted,inputReads:item.trace.reads,releases:item.trace.releases,disposed,busy,aliasCode,publisherPendingReads:laterPublisherReads});
 assert.equal(refused.admitted,false);assert.equal(item.trace.reads,0);assert.equal(item.trace.releases,0);assert.equal(disposed,true);assert.equal(busy,true);assert.equal(aliasCode,'NATIVE_COMPOSITION_PUBLISHER_OWNED');
 assert.equal(laterPublisherReads,1,'Only the actual dispose/cancel path reads pending; the disposed busy guard short-circuits');
});

test('C02 getter exception preserves a foreign commit reservation while clearing only its own reading guard',()=>{
 const card={},publication=new NativeSolarMaskPublication(),arm=observe(publication,'disposed'),a=parent(publication,card),b=parent(new NativeSolarMaskPublication(),card),foreign=stage(b),firstInput=offer(),blockedInput=offer();let receipt,caught;
 const failure=new Error('controlled exception after foreign commit');
 arm(()=>{receipt=b.commit(foreign.handle);throw failure;});
 try{stage(a,firstInput);}catch(error){caught=error;}
 const foreignStatus=receipt?.status,blocked=stage(a,blockedInput),busyWhileForeignReserved=a.busy;
 const completed=receipt.complete({retire:()=>true,retired:()=>true}),busyAfterForeignCompletion=a.busy,later=stage(a),ownWithdraw=a.withdraw(),foreignCurrentAfterOwnWithdraw=receipt.current(),foreignWithdraw=b.withdraw();
 const row={id:'C02',exactException:caught===failure,firstInputReads:firstInput.trace.reads,foreignStatus,blockedAdmitted:blocked.admitted,blockedInputReads:blockedInput.trace.reads,busyWhileForeignReserved,completed,busyAfterForeignCompletion,laterAdmitted:later.admitted,laterReleased:later.trace.releases,ownWithdraw,foreignCurrentAfterOwnWithdraw,foreignWithdraw,foreignReleased:foreign.trace.releases,finalBusy:a.busy};observations.push(row);
 assert.deepEqual(row,{id:'C02',exactException:true,firstInputReads:0,foreignStatus:'committed',blockedAdmitted:false,blockedInputReads:0,busyWhileForeignReserved:true,completed:true,busyAfterForeignCompletion:false,laterAdmitted:true,laterReleased:1,ownWithdraw:true,foreignCurrentAfterOwnWithdraw:true,foreignWithdraw:true,foreignReleased:1,finalBusy:false});
});

test('C03 recursive busy and nested stage remain guarded when the final publisher observation then throws',()=>{
 const publication=new NativeSolarMaskPublication(),arm=observe(publication,'cancellationPending'),p=parent(publication),inner=offer(),outer=offer();let nestedBusy,nested,caught;
 const failure=new Error('controlled error after nested admission attempt');
 arm(()=>{nestedBusy=p.busy;nested=stage(p,inner);throw failure;});
 try{stage(p,outer);}catch(error){caught=error;}
 const busyAfterException=p.busy,cleanup=p.withdraw(),later=stage(p),laterWithdraw=p.withdraw();
 const row={id:'C03',exactException:caught===failure,nestedBusy,nestedAdmitted:nested.admitted,innerReads:inner.trace.reads,innerReleases:inner.trace.releases,outerReads:outer.trace.reads,outerReleases:outer.trace.releases,busyAfterException,cleanup,laterAdmitted:later.admitted,laterReleases:later.trace.releases,laterWithdraw,finalBusy:p.busy};observations.push(row);
 assert.deepEqual(row,{id:'C03',exactException:true,nestedBusy:true,nestedAdmitted:false,innerReads:0,innerReleases:0,outerReads:0,outerReleases:0,busyAfterException:false,cleanup:true,laterAdmitted:true,laterReleases:1,laterWithdraw:true,finalBusy:false});
});
