import test from 'node:test';
import assert from 'node:assert/strict';
import {captureNativeSelectedFrame,NativeCompositionPublication} from '../../real-sky/native-composition-selection.mjs';
import {NativeSolarMaskPublication} from '../../real-sky/native-composition.mjs';
const observations=[];
const clear='linear-gradient(#fff,#fff)';
const keys=['disposed','pending','cancellationPending'];
function parent(publication=new NativeSolarMaskPublication(),card={}){
 return new NativeCompositionPublication({card,publication,owner:{},registered:()=>true});
}
function offer(overrides={}){
 const surface={},trace={inputReads:0,releases:0,errors:[]};
 const captured={current:()=>true,dispose(){trace.releases++;return true;},cloud:{},cloudFactor:1,lunar:{mode:'unavailable',detail:{current:()=>true}},...overrides.capture};
 const {capture:ignored,...rest}=overrides;
 const input={frame:captureNativeSelectedFrame({raster:{width:1,height:1,effectiveExposure:2,linear:new Float64Array([1,2,3]),backgroundLinear:new Float64Array([1,2,3]),stellarLinear:new Float64Array(3)}},{current:()=>true}).frame,
  encode(){},current:()=>true,mask:clear,context:{canvas:surface},support:[{surface,space:'canvas',left:0,top:0,width:1,height:1}],
  write:c=>c.write(()=>true),restore:c=>c.write(()=>true),restored:()=>true,withdraw:c=>c.withdraw(()=>true),retire:c=>c.write(()=>true),retired:()=>true,...rest};
 Object.defineProperty(input,'capture',{get(){trace.inputReads++;return captured;}});
 return {input,trace};
}
function stage(p,item=offer()){
 let handle;
 const admitted=p.stage(item.input,value=>{handle=value;},error=>item.trace.errors.push(String(error?.message??error)));
 return {admitted,handle,...item};
}
function active(p,item=offer()){
 const prepared=stage(p,item);assert.equal(prepared.admitted,true);assert.deepEqual(prepared.trace.errors,[]);
 const receipt=p.commit(prepared.handle);assert.ok(receipt);assert.equal(receipt.complete({retire:()=>true,retired:()=>true}),true);
 return {...prepared,receipt};
}
// Preserve the actual publisher value and setter behavior. The extra callback
// is the only injection; it is installed before parent construction and armed
// explicitly afterward. No publisher state is fabricated by this helper.
function observe(publication,key){
 const own=Object.getOwnPropertyDescriptor(publication,key);
 const inherited=own??Object.getOwnPropertyDescriptor(Object.getPrototypeOf(publication),key);
 let stored=own?.value,action=null;
 const descriptor={configurable:true,get(){const next=action;action=null;if(next)next();return inherited.get?inherited.get.call(this):stored;}};
 if(own&&'value' in own)descriptor.set=value=>{stored=value;};
 Object.defineProperty(publication,key,descriptor);
 return callback=>{action=callback;};
}

test('F01 all three publisher observations refuse reentrant stage before nested input custody',()=>{
 const cases=[];
 for(const key of keys){
  const publication=new NativeSolarMaskPublication(),arm=observe(publication,key),p=parent(publication),inner=offer(),outer=offer();let nested;
  arm(()=>{nested=stage(p,inner);});
  const first=stage(p,outer),withdrew=p.withdraw(),cleaned=p.retryCleanup();
  cases.push({key,outerAdmitted:first.admitted,innerAdmitted:nested.admitted,outerReads:outer.trace.inputReads,innerReads:inner.trace.inputReads,outerReleases:outer.trace.releases,innerReleases:inner.trace.releases,withdrew,cleaned,busy:p.busy});
 }
 observations.push({id:'F01',cases});
 for(const row of cases)assert.deepEqual(row,{key:row.key,outerAdmitted:true,innerAdmitted:false,outerReads:1,innerReads:0,outerReleases:1,innerReleases:0,withdrew:true,cleaned:true,busy:false});
});

test('F02 a direct busy query guards recursive busy and stage for every publisher observation',()=>{
 const cases=[];
 for(const key of keys){
  const publication=new NativeSolarMaskPublication(),arm=observe(publication,key),p=parent(publication),inner=offer();let nestedBusy,nested;
  arm(()=>{nestedBusy=p.busy;nested=stage(p,inner);});
  const outerBusy=p.busy,initialWithdraw=p.withdraw(),later=stage(p),laterWithdraw=p.withdraw();
  cases.push({key,outerBusy,nestedBusy,innerAdmitted:nested.admitted,innerReads:inner.trace.inputReads,innerReleases:inner.trace.releases,initialWithdraw,laterAdmitted:later.admitted,laterReads:later.trace.inputReads,laterReleases:later.trace.releases,laterWithdraw,busy:p.busy});
 }
 observations.push({id:'F02',cases});
 for(const row of cases)assert.deepEqual(row,{key:row.key,outerBusy:false,nestedBusy:true,innerAdmitted:false,innerReads:0,innerReleases:0,initialWithdraw:true,laterAdmitted:true,laterReads:1,laterReleases:1,laterWithdraw:true,busy:false});
});

test('F03 throwing publisher observations preserve the exact error, acquire no input and clear their guard',()=>{
 const cases=[];
 for(const key of keys)for(const route of ['stage','busy']){
  const publication=new NativeSolarMaskPublication(),arm=observe(publication,key),p=parent(publication),input=offer(),failure=new Error('controlled '+key+' '+route);let caught;
  arm(()=>{throw failure;});
  try{if(route==='stage')stage(p,input);else void p.busy;}catch(error){caught=error;}
  const afterErrorBusy=p.busy,later=stage(p),withdrew=p.withdraw();
  cases.push({key,route,exactError:caught===failure,inputReads:input.trace.inputReads,inputReleases:input.trace.releases,afterErrorBusy,laterAdmitted:later.admitted,laterReleases:later.trace.releases,withdrew,busy:p.busy});
 }
 observations.push({id:'F03',cases});
 for(const row of cases)assert.deepEqual(row,{key:row.key,route:row.route,exactError:true,inputReads:0,inputReleases:0,afterErrorBusy:false,laterAdmitted:true,laterReleases:1,withdrew:true,busy:false});
});

test('F04 successful nested active withdrawal finishes before subsequent outer admission',()=>{
 const publication=new NativeSolarMaskPublication(),arm=observe(publication,'disposed'),p=parent(publication),old=active(p);let nestedWithdraw;
 arm(()=>{nestedWithdraw=p.withdraw();});
 const outer=stage(p),finalWithdraw=p.withdraw();
 const row={id:'F04',nestedWithdraw,oldStatus:old.receipt.status,oldReleases:old.trace.releases,outerAdmitted:outer.admitted,outerReads:outer.trace.inputReads,outerReleases:outer.trace.releases,finalWithdraw,busy:p.busy};observations.push(row);
 assert.deepEqual(row,{id:'F04',nestedWithdraw:true,oldStatus:'withdrawn',oldReleases:1,outerAdmitted:true,outerReads:1,outerReleases:1,finalWithdraw:true,busy:false});
});

test('F05 nested own withdrawal with failed capture cleanup refuses outer input until cleanup is retried',()=>{
 const publication=new NativeSolarMaskPublication(),arm=observe(publication,'disposed'),p=parent(publication);let attempts=0,releases=0,nestedWithdraw;
 const old=active(p,offer({capture:{dispose(){attempts++;if(attempts===1)throw Error('controlled own cleanup failure');releases++;return true;}}}));
 arm(()=>{nestedWithdraw=p.withdraw();});
 const outer=stage(p),during={nestedWithdraw,oldStatus:old.receipt.status,attempts,releases,outerAdmitted:outer.admitted,outerReads:outer.trace.inputReads,busy:p.busy};
 const retried=p.retryCleanup(),cancelled=p.cancelPreparation(),later=stage(p),finalWithdraw=p.withdraw();
 const after={retried,cancelled,attempts,releases,outerReleases:outer.trace.releases,laterAdmitted:later.admitted,laterReleases:later.trace.releases,finalWithdraw,busy:p.busy};observations.push({id:'F05',during,after});
 assert.deepEqual(during,{nestedWithdraw:true,oldStatus:'withdrawn',attempts:1,releases:0,outerAdmitted:false,outerReads:0,busy:true});
 assert.deepEqual(after,{retried:true,cancelled:true,attempts:2,releases:1,outerReleases:0,laterAdmitted:true,laterReleases:1,finalWithdraw:true,busy:false});
});

test('F06 a distinct publisher retaining shared-card cleanup refuses outer input without acquiring foreign custody',()=>{
 const card={},publication=new NativeSolarMaskPublication(),arm=observe(publication,'disposed'),a=parent(publication,card),b=parent(new NativeSolarMaskPublication(),card);let attempts=0,releases=0,nestedWithdraw;
 const old=active(b,offer({capture:{dispose(){attempts++;if(attempts===1)throw Error('controlled foreign cleanup failure');releases++;return true;}}}));
 arm(()=>{nestedWithdraw=b.withdraw();});
 const outer=stage(a),during={nestedWithdraw,oldStatus:old.receipt.status,attempts,releases,outerAdmitted:outer.admitted,outerReads:outer.trace.inputReads,aBusy:a.busy,bBusy:b.busy};
 const retried=b.retryCleanup(),cancelled=a.cancelPreparation(),later=stage(a),finalWithdraw=a.withdraw();
 const after={retried,cancelled,attempts,releases,outerReleases:outer.trace.releases,laterAdmitted:later.admitted,laterReleases:later.trace.releases,finalWithdraw,aBusy:a.busy,bBusy:b.busy};observations.push({id:'F06',during,after});
 assert.deepEqual(during,{nestedWithdraw:true,oldStatus:'withdrawn',attempts:1,releases:0,outerAdmitted:false,outerReads:0,aBusy:true,bBusy:true});
 assert.deepEqual(after,{retried:true,cancelled:true,attempts:2,releases:1,outerReleases:0,laterAdmitted:true,laterReleases:1,finalWithdraw:true,aBusy:false,bBusy:false});
});

test('F07 a distinct publisher committing during observation retains its shared-card reservation before outer input',()=>{
 const card={},publication=new NativeSolarMaskPublication(),arm=observe(publication,'disposed'),a=parent(publication,card),b=parent(new NativeSolarMaskPublication(),card),prepared=stage(b);let foreignReceipt;
 arm(()=>{foreignReceipt=b.commit(prepared.handle);});
 const outer=stage(a),during={foreignCommitted:foreignReceipt?.status==='committed',outerAdmitted:outer.admitted,outerReads:outer.trace.inputReads,foreignReleases:prepared.trace.releases,aBusy:a.busy};
 const completed=foreignReceipt.complete({retire:()=>true,retired:()=>true}),cancelled=a.cancelPreparation(),later=stage(a),ownWithdraw=a.withdraw(),foreignCurrent=foreignReceipt.current(),foreignWithdraw=b.withdraw();
 const after={completed,cancelled,outerReleases:outer.trace.releases,laterAdmitted:later.admitted,laterReleases:later.trace.releases,ownWithdraw,foreignCurrent,foreignWithdraw,foreignReleases:prepared.trace.releases,aBusy:a.busy,bBusy:b.busy};observations.push({id:'F07',during,after});
 assert.deepEqual(during,{foreignCommitted:true,outerAdmitted:false,outerReads:0,foreignReleases:0,aBusy:true});
 assert.deepEqual(after,{completed:true,cancelled:true,outerReleases:0,laterAdmitted:true,laterReleases:1,ownWithdraw:true,foreignCurrent:true,foreignWithdraw:true,foreignReleases:1,aBusy:false,bBusy:false});
});

test('F08 a failed nested visible withdrawal keeps its recovery reservation ahead of outer input',()=>{
 const publication=new NativeSolarMaskPublication(),arm=observe(publication,'disposed'),p=parent(publication);let withdrawalCalls=0,nestedWithdraw;
 const old=active(p,offer({withdraw:control=>control.withdraw(()=>{withdrawalCalls++;return withdrawalCalls>1;})}));
 arm(()=>{nestedWithdraw=p.withdraw();});
 const outer=stage(p),during={nestedWithdraw,withdrawalCalls,oldReleases:old.trace.releases,outerAdmitted:outer.admitted,outerReads:outer.trace.inputReads,busy:p.busy};
 const recovered=p.retryRecovery(),cancelled=p.cancelPreparation(),later=stage(p),finalWithdraw=p.withdraw();
 const after={recovered,cancelled,withdrawalCalls,oldReleases:old.trace.releases,outerReleases:outer.trace.releases,laterAdmitted:later.admitted,laterReleases:later.trace.releases,finalWithdraw,busy:p.busy};observations.push({id:'F08',during,after});
 assert.deepEqual(during,{nestedWithdraw:false,withdrawalCalls:1,oldReleases:0,outerAdmitted:false,outerReads:0,busy:true});
 assert.deepEqual(after,{recovered:true,cancelled:true,withdrawalCalls:2,oldReleases:1,outerReleases:0,laterAdmitted:true,laterReleases:1,finalWithdraw:true,busy:false});
});
