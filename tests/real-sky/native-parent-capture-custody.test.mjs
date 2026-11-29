import test from 'node:test';
import assert from 'node:assert/strict';
import {captureNativeSelectedFrame,NativeCompositionPublication} from '../../real-sky/native-composition-selection.mjs';
import {NativeSolarMaskPublication} from '../../real-sky/native-composition.mjs';
let observation;
function input(dispose){
 const surface={};return {capture:{current:()=>true,dispose,cloud:{},cloudFactor:1,lunar:{mode:'unavailable',detail:{current:()=>true}}},frame:captureNativeSelectedFrame({raster:{width:1,height:1,effectiveExposure:2,linear:new Float64Array([1,2,3]),backgroundLinear:new Float64Array([1,2,3]),stellarLinear:new Float64Array(3)}},{current:()=>true}).frame,encode(){},current:()=>true,mask:'linear-gradient(#fff,#fff)',context:{canvas:surface},support:[{surface,space:'canvas',left:0,top:0,width:1,height:1}],write:c=>c.write(()=>true),restore:c=>c.write(()=>true),restored:()=>true,withdraw:c=>c.withdraw(()=>true),retire:c=>c.write(()=>true),retired:()=>true};
}
test('B01 followup: every admitted capture remains releasable through the owning parent API',()=>{
 const publication=new NativeSolarMaskPublication();let p,armed=false,flag=false,inner,outer,innerAdmitted,innerReleased=0,outerReleased=0;
 const innerInput=input(()=>{innerReleased++;return true;}),outerInput=input(()=>{outerReleased++;return true;});
 Object.defineProperty(publication,'disposed',{configurable:true,get(){if(armed){armed=false;innerAdmitted=p.stage(innerInput,handle=>{inner=handle;},()=>{});}return flag;},set(value){flag=value;}});
 p=new NativeCompositionPublication({card:{},publication,owner:{},registered:()=>true});armed=true;
 const outerAdmitted=p.stage(outerInput,handle=>{outer=handle;},()=>{});
 const firstWithdraw=p.withdraw();
 const staleCommit=inner?p.commit(inner):null,staleWithdraw=inner?p.withdraw(inner):false;
 const cancelled=p.cancelPreparation(),retriedRecovery=p.retryRecovery(),retriedCleanup=p.retryCleanup();
 observation={innerAdmitted:innerAdmitted===true,outerAdmitted,innerStatus:inner?.status??null,outerStatus:outer?.status??null,firstWithdraw,staleCommitIsNull:staleCommit===null,staleWithdraw,cancelled,retriedRecovery,retriedCleanup,pendingIsNull:p.pending===null,busy:p.busy,innerReleased,outerReleased};
 assert.equal(innerReleased+outerReleased,Number(observation.innerAdmitted)+Number(observation.outerAdmitted),'Owning recovery API must release every admitted capture');
});
