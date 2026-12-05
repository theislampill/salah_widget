'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {observeFrames}=require('../tools/qa/r0040/native-observation.cjs');
function setup(afterExpiryMutant=false){
  let time=0,authority=true;const styles=[],callbacks=[];let played=0;
  const animation={playState:'running',pause(){this.playState='paused';},play(){this.playState='running';played++;}};
  const card={dataset:{precip:'on',rainLight:'day'},getAnimations:()=>[animation]};
  const props=new Map(),drop={style:{getPropertyValue:k=>props.get(k)?.value||'',getPropertyPriority:k=>props.get(k)?.priority||'',setProperty(k,value,priority){props.set(k,{value,priority});},removeProperty(k){props.delete(k);}}};
  const document={head:{append(s){styles.push(s);s.sheet={disabled:false};}},createElement(){return {sheet:null,textContent:'',remove(){const i=styles.indexOf(this);if(i>=0)styles.splice(i,1);}};},
    querySelector:s=>s==='.c'?card:{title:'Model estimate'},querySelectorAll:()=>[drop]};
  const context=vm.createContext({document,Date,performance:{now:()=>time,timeOrigin:1000},requestAnimationFrame:f=>callbacks.push(f),
    setInterval:()=>1,clearInterval(){},getComputedStyle:()=>({display:'block',visibility:props.get('visibility')?.value||(styles.some(s=>s.textContent.includes('visibility:hidden')&&!s.sheet.disabled)?'hidden':'visible'),opacity:'1'})});
  context.window=context;context.captureMarker={history:[],clock:{start:0}};context.__r40ReleaseProduct=()=>{};
  context.qaState=()=>({wxTruth:{visualPermissions:{rain:authority},current:{},rainPresentation:{}}});
  context.options={expiry:true,afterExpiryMutant};
  vm.runInContext('('+observeFrames.toString()+')(options)',context);
  return {context,styles,animation,drop,played:()=>played,setAuthority:v=>{authority=v;card.dataset.precip=v?'on':'off';},
    frame(id){time=id*16;context.captureMarker.history.push([id,time,1000+time]);const next=callbacks.splice(0);for(const f of next)f(time);}};
}
test('T2 observer keeps rain present until the deliberate B control and restores A',()=>{
  const s=setup();s.frame(1);assert.equal(s.context.__r40Observation.rows[0].domDrawCandidates,1);
  s.frame(2);s.frame(3);s.frame(4);
  const pair=s.context.__r40Observation.pairs[0];assert(pair);assert.equal(pair.frames.present,1);assert.equal(pair.frames.hidden,2);assert.equal(pair.frames.restored,3);
  assert.equal(s.drop.style.getPropertyValue('visibility'),'');
});
test('the A/B/A hide has inline-important precedence over the explicit after-expiry CSS mutant and restores prior style',()=>{
  const s=setup(true);s.drop.style.setProperty('visibility','visible','important');
  for(let i=1;i<=4;i++)s.frame(i);s.setAuthority(false);s.frame(5);s.frame(6);
  assert(s.styles.some(x=>x.textContent.includes('background:#ffffff')));
  assert.equal(s.drop.style.getPropertyValue('visibility'),'hidden');
  assert.equal(s.drop.style.getPropertyPriority('visibility'),'important');
  s.frame(7);assert.equal(s.drop.style.getPropertyValue('visibility'),'visible');
  assert.equal(s.drop.style.getPropertyPriority('visibility'),'important');
});
test('T2 cancellation releases the interrupted held pose and cannot leave animations paused',()=>{
  const s=setup();s.frame(1);assert.equal(s.animation.playState,'paused');s.context.__r40Observation.stop();assert.equal(s.animation.playState,'running');
});
