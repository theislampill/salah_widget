'use strict';
const test=require('node:test');
const {before}=test;
const assert=require('node:assert/strict');
let f;
before(async()=>{f=await import('./r0022-target-epoch-fixture.mjs');});

// Historical source replay:
// R0022_SOURCE_ROOT=/path/to/8fb2-tree node --test --test-name-pattern='R22-E08|R22-E09|R22-E11' tests/r0022-target-epoch.test.cjs
// The selected tree supplies actual native, contract, lifecycle, numerical and
// host functions. The decisive tests fail on wrong output/recovery, not on the
// mere absence of the new field. Browser, decode and worker timing are doubles.

function epoch(h){return f.targetEpoch(h.capture());}
function assertCurrentCommit(record,label){
 const actual=record.owner==='preview'?record.displayed?.moonTargetEpoch:f.jobEpoch(record.job);
 assert.equal(actual,f.targetEpoch(record.current),label+' newly committed target epoch');
}
function assertAdmissions(w,label){
 for(const [kind,records] of [['request',w.requestAdmissions],['accepted result',w.acceptances],['preview',w.previewAdmissions]]){
  for(const {job,current} of records)assert.equal(f.jobEpoch(job),f.targetEpoch(current),`${label}: ${kind} uses current target epoch`);
 }
}

test('R22-E01 actual owner carries an epoch through capture and nativeJob; continuous writes and reads do not replace it',()=>{
 const h=f.native(),a=h.capture();
 assert(Number.isSafeInteger(a.moonTargetEpoch)&&a.moonTargetEpoch>0,'a qualified actual native target has an epoch');
 const job=f.contract.nativeJob(a,true);assert.equal(job.native.moonTargetEpoch,a.moonTargetEpoch);
 assert.equal(f.contract.nativeIdentity(a),f.contract.nativeIdentity({...a,moonTargetEpoch:a.moonTargetEpoch+1}),'target freshness is separate from the scene/age retention fence');
 const first=f.plain(a.moonSlot),transform=h.select('.moon').getAttribute('transform');
 for(let i=0;i<100;i++){h.capture();h.run('qaState()');}
 assert.equal(epoch(h),a.moonTargetEpoch);assert.deepEqual(f.plain(h.capture().moonSlot),first);
 assert.equal(h.select('.moon').getAttribute('transform'),transform);
 h.run('renderMoon();');assert.equal(epoch(h),a.moonTargetEpoch,'an ordinary write preserves the continuous target epoch');
});

for(const timetable of [false,true])test(`R22-E02 public same-minute seek renews legitimate geometry (${timetable?'timetable':'no timetable'})`,()=>{
 const h=f.native();if(timetable)f.installTimetable(h);
 const a=h.capture();h.ctx.__next=a.utcMs+1000;h.run('SalahClock.set({rate:0,utcMs:__next});');
 const b=h.capture();assert(b.moonSlot,'one ordinary public-clock render establishes the target');
 assert.deepEqual([b.moonSlot.x,b.moonSlot.y],[a.moonSlot.x,a.moonSlot.y]);
 assert.equal(b.moonSlot.utcMs,b.utcMs);assert.equal(f.lawAt(b).factor,0,'the detached compact glow stays suppressed');
 assert(b.moonTargetEpoch>a.moonTargetEpoch,'the explicit seek replaces target authority');
});

test('R22-E03 never-painted markup and repeated initial writer failures cannot become target authority',()=>{
 const h=f.native({slot:false});h.select('.moon').setAttribute('transform','translate(250 64) scale(0.62)');
 const restore=f.failGeometry(h);h.run('render();');const failedEpoch=epoch(h);
 for(let i=0;i<12;i++){h.run('render();');assert.equal(h.capture().moonSlot,null);assert.equal(epoch(h),failedEpoch,'one loss, not a new epoch on every failed retry');}
 restore();h.run('render();');assert(h.capture().moonSlot);assert.deepEqual([h.capture().moonSlot.x,h.capture().moonSlot.y],[268.1,55.1]);
 assert(epoch(h)>failedEpoch,'successful recovery establishes fresh authority');
});

for(const change of ['other-minute','other-date','other-location'])test(`R22-E04 failed ${change} geometry cannot renew the prior SVG as current`,()=>{
 const h=f.native(),restore=f.failGeometry(h),a=h.capture();
 if(change==='other-location')h.run('lat=30;resetForNewLocation();render();');
 else {h.ctx.__next=a.utcMs+(change==='other-minute'?60000:86400000);h.run('SalahClock.set({rate:0,utcMs:__next});');}
 for(let i=0;i<5;i++)h.run('render();');
 assert.equal(h.capture().moonSlot,null,'stale minute/date/location geometry is not admitted by renewal');
 restore();h.run('render();');assert(h.capture().moonSlot,'ordinary rendering recovers without a special request');
});

async function pendingSlotless(){
 const h=f.native({slot:false}),restore=f.failGeometry(h);h.run('render();');
 const w=f.world(h),r=f.refined(w);let p;
 try{
  const first=await r.submit();assert.equal(first.execution.job.moonSlot,undefined);
  restore();h.run('render();');p=f.previewHost(w);await p.finishMask();assert.equal(f.factor(p.owner.displayed),0);
  await r.finish(first);assert.equal(r.writes.length,0,'obsolete slotless work cannot overwrite the corrected preview');
  await r.finish(await r.submit());assert.equal(f.factor(r.publicOwner.displayed),0);assert.equal(r.lc.state.requests,2);
  assertAdmissions(w,'slotless pending ordering');
  const count=r.lc.state.requests;for(let i=0;i<5;i++){r.now+=500;await r.submit();}assert.equal(r.lc.state.requests,count,'frozen recovery settles');
 }finally{p?.dispose();r.dispose();restore();}
}
test('R22-E05 pending slotless refinement cannot overwrite the corrected preview and retries at frozen UTC',pendingSlotless);

for(const rate of [0,1])test(`R22-E06 first slotted refinement commits after preview publishes first (rate ${rate})`,async()=>{
 const h=f.native({rate}),w=f.world(h),r=f.refined(w);let p;
 try{
  const first=await r.submit();assert(first.execution.job.moonSlot);
  p=f.previewHost(w);await p.finishMask();assert.equal(f.factor(p.owner.displayed),0);
  await r.finish(first);assert.equal(r.writes.length,1);assert.equal(f.factor(r.publicOwner.displayed),0);
  assert.equal(r.publicOwner.displayed.moonTargetEpoch,epoch(h));assertAdmissions(w,'first refinement');
 }finally{p?.dispose();r.dispose();}
});

for(const timetable of [false,true])test(`R22-E07 ordinary render recovers a failed same-minute geometry write without a sky consumer (${timetable?'timetable':'no timetable'})`,()=>{
 const h=f.native();if(timetable)f.installTimetable(h);const before=h.capture(),restore=f.failGeometry(h);
 h.run('try{renderMoon();}catch{}');assert.equal(h.capture().moonSlot,null,'a failed write withdraws target authority');
 restore();h.run('render();');const recovered=h.capture();
 assert(recovered.moonSlot,'ordinary rendering retries the failed geometry writer even when the previous minute stamp is fresh');
 assert.deepEqual([recovered.moonSlot.x,recovered.moonSlot.y],[before.moonSlot.x,before.moonSlot.y]);
 assert(recovered.moonTargetEpoch>before.moonTargetEpoch);
});

async function committedSlotlessRefined(options={}){
 const h=f.native({slot:false}),restore=f.failGeometry(h);h.run('render();');
 const w=f.world(h),r=f.refined(w,options);
 try{
  await r.finish(await r.submit());assert.equal(f.factor(r.publicOwner.displayed),1,'control: actual unattenuated slotless output committed');
  const before=r.s.paintedFrame,utc=r.publicOwner.displayed.utcMs;
  restore();h.run('render();');assert(h.capture().moonSlot);
  for(let i=0;i<12&&f.factor(r.publicOwner.displayed)!==0;i++){
   r.now+=500;h.clock.now+=500;h.run('render();');const q=await r.submit();await r.finish(q);await r.finishOutstanding();
  }
  assert.equal(f.factor(r.publicOwner.displayed),0,'ordinary same-UTC polls replace the committed slotless atmosphere');
  assert.equal(r.publicOwner.displayed.utcMs,utc,'target recovery does not invent a later physics UTC');
  assert.equal(r.publicOwner.displayed.moonTargetEpoch,epoch(h));
  if(!options.execute){const delta=f.byteDelta(f.hostEncoding.encodeNativeDisplay(before.raster.linear,before.raster.effectiveExposure),f.hostEncoding.encodeNativeDisplay(r.s.paintedFrame.raster.linear,r.s.paintedFrame.raster.effectiveExposure));assert(delta.changed>6000&&delta.max>=100,JSON.stringify(delta));}
  const count=r.lc.state.requests;for(let i=0;i<5;i++){r.now+=500;await r.submit();}assert.equal(r.lc.state.requests,count,'no permanent retry after convergence');
 }finally{restore();r.dispose();}
}
test('R22-E08 committed slotless refined output recovers through ordinary render and same-UTC polls',()=>committedSlotlessRefined());

test('R22-E09 committed slotless preview output recovers through ordinary render and present',async()=>{
 const h=f.native({slot:false}),restore=f.failGeometry(h);h.run('render();');
 const w=f.world(h),p=f.previewHost(w);
 try{
  await p.finishMask();assert.equal(f.factor(p.owner.displayed),1);
  const before=p.owner.frame.raster,utc=p.owner.displayed.utcMs;
  restore();h.run('render();');assert(h.capture().moonSlot);
  for(let i=1;i<=12&&f.factor(p.owner.displayed)!==0;i++){h.clock.now+=500;h.run('render();');p.present(i*500);await p.finishMask();}
  assert.equal(f.factor(p.owner.displayed),0,'ordinary same-UTC presentation replaces the committed slotless atmosphere');
  assert.equal(p.owner.displayed.utcMs,utc);assert.equal(p.owner.displayed.moonTargetEpoch,epoch(h));
  const after=p.owner.frame.raster,delta=f.byteDelta(f.encoding.encodeNativeFrame(before.linear,before.effectiveExposure),f.encoding.encodeNativeFrame(after.linear,after.effectiveExposure));
  assert(delta.changed>7000&&delta.max>=70,JSON.stringify(delta));
 }finally{restore();p.dispose();}
});

async function nonnullObsolete(options={}){
 const h=f.native(),w=f.world(h),r=f.refined(w,{execute:f.schedulingResult,...options});let restore;
 try{
  const first=await r.submit(),old=first.execution.job;
  restore=f.failGeometry(h);h.run('try{renderMoon();}catch{}');restore();h.run('render();');
  const current=h.capture();assert(current.moonSlot);assert(old.moonSlot,'this is the previously unprotected non-null case');
  assert.equal(old.native.identity,f.contract.nativeIdentity(current));assert.equal(old.observer.utcMs,current.utcMs,'scene and physics age remain equal');
  assert(current.moonTargetEpoch>f.jobEpoch(old),'loss/recovery replaces the target epoch');
  await r.finish(first);assert.equal(r.writes.length,0,'non-null old target must never reach the framebuffer');
  await r.finish(await r.submit());assert.equal(r.publicOwner.displayed.moonTargetEpoch,current.moonTargetEpoch);
 }finally{restore?.();r.dispose();}
}
test('R22-E10 non-null old-target work is rejected after same-scene loss and recovery, then ordinary polling converges',()=>nonnullObsolete());

async function resumeOrdering({mutateProducer=false,reversed=false,numerical=false}={}){
 const start=Date.parse('2026-11-28T15:43:00Z'),h=f.native({utcMs:start,hash:f.POLAR,rate:1});
 h.run('FOLLOW_WALL_CLOCK=true;renderMoon();render();');const setHidden=f.visibility(h),w=f.world(h),r=f.refined(w,numerical?{execute:f.schedulingResult}:{});
 try{
  await r.finish(await r.submit());const originalEpoch=epoch(h);
  h.clock.now=1000;h.clock.wall=start+1000;r.now=1000;setHidden(true);await r.submit();
  h.clock.now=120001;h.clock.wall=start+120001;r.now=120001;
  if(mutateProducer)h.run('preparePaintedMoonTarget=()=>{};');
  if(reversed){h.ctx.document.hidden=false;h.ctx.document.visibilityState='visible';const count=r.executions.length;const before=await r.submit(true);assert.equal(r.executions.length,count,'an earlier consumer listener cannot admit work while native pause is still held');await before.promise;}
  setHidden(false);
  const q=await r.submit(true);assert(q.execution,'resumed ordinary request executes');
  const submitted=q.execution.job;
  assert(submitted.moonSlot,'the producer establishes a qualified target before resume request capture');
  assert.equal(submitted.moonSlot.utcMs,start+120001,'newly admitted resume job cannot carry the pre-hide painted receipt');
  assert.deepEqual([submitted.moonSlot.x,submitted.moonSlot.y],[266.5,57.7]);
  assert(f.jobEpoch(submitted)>originalEpoch,'declared lifecycle reset has a new target epoch');
  assert(h.advanceFrame(),'ordinary native rAF remains scheduled');
  const current=h.capture();assert.equal(submitted.observer.utcMs,current.utcMs);
  await r.finish(q);assert.equal(r.publicOwner.displayed.moonTargetEpoch,epoch(h));
  assert(Math.abs(f.factor(r.publicOwner.displayed)-f.lawAt(current).factor)<1e-12,'committed resume output uses the current target');
  assertAdmissions(w,'resume ordering');
 }finally{r.dispose();}
}
test('R22-E11 actual setVis establishes geometry before resumed refined admission, even before the queued native rAF',()=>resumeOrdering());
test('R22-E12 reversed visibility-listener order cannot admit a pre-resume target',()=>resumeOrdering({reversed:true,numerical:true}));

for(const gap of [120000,120001,126000,600000])test(`R22-E13 uninterrupted geometry write remains continuous across ${gap} accepted ms`,()=>{
 const t=Date.parse('2026-11-28T15:43:10.805Z'),h=f.native({utcMs:t-gap,hash:f.POLAR});
 h.run('FOLLOW_WALL_CLOCK=true;renderMoon();');const a=h.capture();h.clock.wall=t;const before=h.capture(),factorBefore=f.lawAt(before).factor;
 h.run('renderMoon();');const after=h.capture();
 assert.notEqual(after.moonSlot.x,before.moonSlot.x,'fixture crosses the real wrapped slot boundary');
 assert.equal(after.moonTargetEpoch,a.moonTargetEpoch,'elapsed time alone is not a discontinuity');
 assert(Math.abs(f.lawAt(after).factor-factorBefore)<1e-12,'same-UTC geometry write cannot introduce the old two-minute snap');
});

test('R22-E14 public 1800x clock and a 70ms native frame gap no longer create an elapsed-time target snap',()=>{
 const start=Date.parse('2026-11-28T15:43:00Z'),h=f.native({utcMs:start,hash:f.POLAR});h.ctx.__start=start;
 h.run('SalahClock.set({rate:1800,utcMs:__start});startRenderLoop();');const initial=h.capture();
 h.clock.now+=70;h.clock.wall+=70;const before=h.capture();assert(h.advanceFrame());const after=h.capture();
 assert.equal(after.utcMs-initial.utcMs,126000);assert.equal(after.moonTargetEpoch,initial.moonTargetEpoch);
 assert(Math.abs(f.lawAt(after).factor-f.lawAt(before).factor)<1e-12,'actual accelerated scheduling preserves the same-UTC target');
});

test('R22-E15 actual native QA stays with committed refined output while a newer result waits and fails',async()=>{
 const h=f.native({utcMs:Date.parse('2026-11-28T15:43:00Z'),hash:f.POLAR,rate:1});
 h.run('FOLLOW_WALL_CLOCK=true;renderMoon();render();');const w=f.world(h),r=f.refined(w,{execute:f.schedulingResult});
 try{
  await r.finish(await r.submit());const a=r.s.status.displayed,qaA=h.run('qaState().moonTruth.compactAureole'),shown=r.pixels.slice(),draws=r.writes.length;
  h.clock.wall+=2000;h.clock.now+=2000;r.now=h.clock.now;r.changeMask();
  const q=await r.submit(true);await q.execution.resolve();await q.promise;await f.turns();
  assert(r.solarPublication.pending,'the replacement is genuinely waiting for browser decode');
  assert.notEqual(r.s.status.last.utcMs,a.utcMs,'a newer numerical result was accepted');
  assert.notEqual(Number(r.s.status.last.moonAureole.factor.toFixed(4)),qaA.factor,'factor change survives QA rounding and distinguishes the observations');
  assert.equal(r.writes.length,draws);assert.deepEqual(r.pixels,shown);
  let qa=h.run('qaState().moonTruth.compactAureole');
  assert.equal(qa.frameUtcMs,a.utcMs,'QA must keep the original committed UTC during pending decode');
  assert.equal(qa.factor,qaA.factor,'QA must keep the original committed factor during pending decode');
  w.window.SalahMoonDetail={compose(){throw Error('controlled detail failure after acceptance');},clear(){}};
  await r.resolveMask();qa=h.run('qaState().moonTruth.compactAureole');
  assert.equal(r.writes.length,draws);assert.deepEqual(r.pixels,shown);
  assert.equal(qa.frameUtcMs,a.utcMs,'failed replacement does not alter observed committed UTC');
  assert.equal(qa.factor,qaA.factor,'failed replacement does not alter observed committed factor');
 }finally{r.dispose();}
});

for(const timetable of [false,true])test(`R22-E16 backward accepted UTC within the held geometry minute establishes a new target epoch (${timetable?'timetable':'no timetable'})`,()=>{
 const start=Date.parse('2026-11-28T15:43:00Z'),h=f.native({utcMs:start,hash:f.POLAR,rate:1});
 h.run('FOLLOW_WALL_CLOCK=true;renderMoon();render();');if(timetable)f.installTimetable(h);
 h.clock.wall=start+60000;h.run('render();');const moving=h.capture();
 assert(Math.hypot(moving.moonSlot.x-moving.moonSlot.registration.x,moving.moonSlot.y-moving.moonSlot.registration.y)>2.9,'actual wrapped geometry is still slewing');
 h.clock.wall=start+65000;h.run('render();');const later=h.capture(),job=f.contract.nativeJob(later,true),oldEpoch=epoch(h);
 h.clock.wall=start+63000;h.capture();h.run('qaState();');assert.equal(epoch(h),oldEpoch,'capture and diagnostics do not adopt a clock reset');
 h.run('render();');const reset=h.capture();
 assert(reset.moonTargetEpoch>oldEpoch,'a backward producer observation resets even when UTC stays after the last geometry write');
 assert.deepEqual(f.plain(reset.moonSlot.registration),{x:reset.moonSlot.x,y:reset.moonSlot.y},'declared backward reset snaps the target to actual geometry');
 assert.equal(f.contract.nativeResultCurrent(job,reset),true,'the old numerical scene/age fence alone still permits retention');
 assert.equal(f.contract.nativeMoonPublicationCurrent(job,reset),false,'the old target epoch cannot authorize a new publication');
});

for(const boundary of [
 {name:'polar wrap',utcMs:Date.parse('2026-11-28T15:43:10.804Z'),hash:()=>f.POLAR,axis:'x'},
 {name:'ordinary tenth-pixel rounding',utcMs:Date.parse('2026-11-29T11:20:02.060Z'),hash:()=>f.ORLANDO,axis:'y'}
])test(`R22-E17 historical ${boundary.name} never forecasts geometry ahead of the actual SVG write`,()=>{
 const h=f.native({utcMs:boundary.utcMs,hash:boundary.hash(),rate:1});h.run('FOLLOW_WALL_CLOCK=true;renderMoon();render();');
 const a=h.capture(),transform=h.select('.moon').getAttribute('transform');h.clock.wall++;
 const beforeWrite=h.capture();assert.equal(h.select('.moon').getAttribute('transform'),transform);
 assert.equal(beforeWrite.moonSlot[boundary.axis],a.moonSlot[boundary.axis],'a capture cannot forecast the unpainted rounded slot');
 assert(Math.abs(f.lawAt(beforeWrite).factor-f.lawAt(a).factor)<.00001,'physical one-millisecond motion has no target step');
 h.run('renderMoon();');const afterWrite=h.capture();assert.notEqual(h.select('.moon').getAttribute('transform'),transform);
 assert(Math.abs(f.lawAt(afterWrite).factor-f.lawAt(beforeWrite).factor)<1e-12,'the actual geometry write preserves the evaluated target');
});

test('R22-E18 a downstream Moon material failure cannot revoke successfully written geometry or churn its target epoch',()=>{
 const h=f.native({rate:1});h.run('FOLLOW_WALL_CLOCK=true;renderMoon();render();');
 h.run('window.__materialCalls=0;renderMoonPBR=()=>{window.__materialCalls++;throw Error("controlled post-geometry material failure");};');h.clock.wall+=60000;
 h.ctx.SalahNativeSkyHost.prepareMoonTarget();const first=h.capture();
 assert.equal(h.run('window.__materialCalls'),0,'preparation writes only geometry; the ordinary presenter retains its request cadence');
 h.run('try{renderMoon();}catch{}');assert.equal(h.run('window.__materialCalls'),1,'the ordinary writer actually reaches the controlled downstream material failure');
 assert.equal(h.run('moonGeometryObservation({nowMin:nowParts().h*60+nowParts().mi+nowParts().s/60}).fresh'),true,'the actual geometry writer completed before the material fault');
 assert(first.moonSlot,'successful geometry stays established after a downstream material failure');
 assert.equal(first.moonSlot.utcMs,first.utcMs);
 const job=f.contract.nativeJob(first,true);
 for(let i=0;i<5;i++){
  h.ctx.SalahNativeSkyHost.prepareMoonTarget();const current=h.capture();
  assert(current.moonSlot);assert.equal(current.moonTargetEpoch,first.moonTargetEpoch,'material failure does not manufacture target changes');
  assert.equal(f.contract.nativeMoonPublicationCurrent(job,current),true,'unchanged valid geometry still authorizes the captured job');
 }
});

for(const reversed of [false,true])test(`R22-E19 actual pagehide/pageshow target recovery tolerates ${reversed?'consumer-first':'native-first'} restoration`,async()=>{
 const start=Date.parse('2026-11-28T15:43:00Z'),h=f.native({utcMs:start,hash:f.POLAR,rate:1});h.run('FOLLOW_WALL_CLOCK=true;renderMoon();render();');f.visibility(h);
 const w=f.world(h),r=f.refined(w,{execute:f.schedulingResult});
 try{
  await r.finish(await r.submit());const old=epoch(h);h.dispatchWindow('pagehide',{persisted:true});assert.equal(h.capture().moonSlot,null);assert(epoch(h)>old);
  h.clock.wall=start+120001;h.clock.now=120001;r.now=120001;
  let q;if(reversed)q=await r.submit();h.dispatchWindow('pageshow',{persisted:true});if(!reversed)q=await r.submit();
  assert(q.execution?.job.moonSlot,'restoration admits only a prepared native target');
  assert.equal(q.execution.job.moonSlot.utcMs,start+120001);assert.equal(f.jobEpoch(q.execution.job),epoch(h));
  await r.finish(q);assert.equal(r.publicOwner.displayed.moonTargetEpoch,epoch(h));assertAdmissions(w,'page lifecycle');
 }finally{r.dispose();}
});

test('R22-E21 DPR and CSS resizing preserve the logical target, epoch and distance law',()=>{
 const h=f.native({utcMs:Date.parse('2026-11-28T15:43:00Z'),hash:f.POLAR}),a=h.capture(),expected=f.lawAt(a).factor;
 h.ctx.devicePixelRatio=3;h.select('.c').getBoundingClientRect=()=>({x:10,y:20,left:10,top:20,right:497.5,bottom:815,width:487.5,height:795});
 h.run('renderMoon();');const b=h.capture(true);
 assert.equal(b.moonTargetEpoch,a.moonTargetEpoch);assert.deepEqual(f.plain(b.moonSlot),f.plain(a.moonSlot));
 assert.equal(f.lawAt(b).factor,expected,'logical 325x530 target is not scaled by device pixels or CSS bounds');
});

test('R22-E22 retained geometry renewal accepts the complete supported SVG number and separator grammar',()=>{
 for(const transform of ['translate(268.1 55.1) scale(1.130)','translate(268.1,55.1) scale(1.130)','translate(268.1  55.1) scale(1.130)','translate(268.1\t55.1) scale(1.130)','translate(2.681e2 +5.51e1) scale(1.13)']){
  const h=f.native();h.select('.moon').setAttribute('transform',transform);h.ctx.__next=h.capture().utcMs+1000;
  h.run('SalahClock.set({rate:0,utcMs:__next});');const current=h.capture();
  assert(current.moonSlot,`supported retained transform must renew: ${transform}`);
  assert.deepEqual([current.moonSlot.x,current.moonSlot.y],[268.1,55.1]);
 }
});

test('R22-E23 renewal rejects extra transforms, hexadecimal numbers and nonfinite geometry, then ordinary rendering repairs it',()=>{
 for(const transform of ['translate(268.1 55.1) scale(1.130) translate(10 0)','translate(0x10 55.1) scale(1.130)','translate(Infinity 55.1) scale(1.130)','translate(NaN 55.1) scale(1.130)','translate(1e309 55.1) scale(1.130)','translate(268.1 55.1) rotate(45 100 100)','translate(268.1 55.1) invalid']){
  const h=f.native();h.select('.moon').setAttribute('transform',transform);h.ctx.__next=h.capture().utcMs+1000;
  h.run('SalahClock.set({rate:0,utcMs:__next});');
  assert.equal(h.capture().moonSlot,null,`unsupported transform cannot establish target authority: ${transform}`);
  h.run('render();');assert(h.capture().moonSlot,'the sole native writer recovers on the next ordinary render');
  assert.deepEqual([h.capture().moonSlot.x,h.capture().moonSlot.y],[268.1,55.1]);
 }
});

test('R22-MA legacy non-null admission is killed by an obsolete-target publication witness',async()=>{
 const options=await f.admissionMutant();
 await assert.rejects(()=>nonnullObsolete(options),error=>error.code==='ERR_ASSERTION'&&error.message.includes('non-null old target must never reach the framebuffer'));
});

test('R22-MB epoch-blind frozen scheduling is killed by committed slotless recovery',async()=>{
 const options=await f.schedulingMutant();
 await assert.rejects(()=>committedSlotlessRefined({...options,execute:f.schedulingResult}),error=>error.code==='ERR_ASSERTION'&&error.message.includes('ordinary same-UTC polls replace the committed slotless atmosphere'));
});

test('R22-MC missing producer preparation is killed by real resume admission before the native rAF',async()=>{
 await assert.rejects(()=>resumeOrdering({mutateProducer:true,numerical:true}),error=>error.code==='ERR_ASSERTION'&&error.message.includes('the producer establishes a qualified target before resume request capture'));
});

const EVENT_NAMES=['geometry','renewal','reset','seek','hide-resume','preview-publish','refined-request','refined-complete','refined-reject','slot-loss','slot-recovery','mask-complete','mask-reject'];
async function interleaving(seed){
 const h=f.native(),setHidden=f.visibility(h),w=f.world(h),p=f.previewHost(w,{numerical:true}),r=f.refined(w,{execute:f.schedulingResult});
 const next=f.random(seed),history=[],seen=new Set();let restore=null,hidden=false,commitIndex=0;
 const verify=label=>{
  for(;commitIndex<w.commits.length;commitIndex++)assertCurrentCommit(w.commits[commitIndex],label);
  assertAdmissions(w,label);
 };
 const verifyRetained=label=>{
  const current=h.capture(),displayed=w.card.classList.contains('real-sky-composed')?r.publicOwner.displayed:w.card.classList.contains('real-sky-preview-ready')?p.owner.displayed:null;
  if(!displayed||displayed.moonTargetEpoch===f.targetEpoch(current))return;
  const candidates=[r.lc.pending,r.solarPublication.pendingContext?.acceptedJob,p.solarPublication.pendingContext?.next?.job];
  assert(candidates.some(job=>job&&f.jobEpoch(job)===f.targetEpoch(current)&&f.contract.nativeResultCurrent(job,current)),`${label}: retained old-epoch pixels require an actual current replacement pending`);
 };
 try{
  await p.finishMask();verify('initial preview');
  for(let i=0;i<80;i++){
   // Every event is guaranteed once; the subsequent order and completions are
   // independently shuffled by the seed. Fixed UTC makes reuse bugs decisive.
   const name=i<EVENT_NAMES.length?EVENT_NAMES[i]:EVENT_NAMES[Math.floor(next()*EVENT_NAMES.length)];
   history.push(name);seen.add(name);h.clock.now+=500;r.now=h.clock.now;
   if(name==='geometry')h.run('try{renderMoon();}catch{}');
   else if(name==='renewal')h.run('renewPaintedMoonSlot();');
   else if(name==='reset'){h.ctx.__next=h.capture().utcMs;h.run('SalahClock.set({rate:0,utcMs:__next});');}
   else if(name==='seek'){
    h.ctx.__next=h.capture().utcMs+(next()<.5?1000:-1000);h.run('SalahClock.set({rate:0,utcMs:__next});');
   }else if(name==='hide-resume'){hidden=!hidden;setHidden(hidden);await r.submit();}
   else if(name==='preview-publish'){p.present(h.clock.now);if(next()<.5)await p.finishMask();}
   else if(name==='refined-request')await r.submit();
   else if(name==='refined-complete'){const item=r.executions.find(x=>!x.settled);if(item)await item.resolve();await f.turns();}
   else if(name==='refined-reject'){r.executions.find(x=>!x.settled)?.reject();await f.turns();}
   else if(name==='slot-loss'){restore??=f.failGeometry(h);h.run('try{renderMoon();}catch{}');}
   else if(name==='slot-recovery'){restore?.();restore=null;h.run('render();');}
   else if(name==='mask-complete'){if(next()<.5)await r.resolveMask();else await p.finishMask();}
   else if(name==='mask-reject'){if(next()<.5)await r.rejectMask();else await p.rejectMask();}
   await f.turns();p.record();verify(`seed ${seed} event ${i} ${name}`);
   // Each randomized event advances 500ms, so execute the ordinary refined
   // poll and preview presentation opportunity that are now due. No force or
   // worker completion is supplied to manufacture pending replacement state.
   await r.submit();p.present(h.clock.now);await f.turns();p.record();verify(`seed ${seed} poll ${i}`);verifyRetained(`seed ${seed} poll ${i}`);
  }
  restore?.();restore=null;if(hidden){setHidden(false);hidden=false;}h.run('render();');
  // Quiescence supplies ordinary scheduled opportunities only. Forced requests
  // would hide the frozen-UTC reuse defect and are deliberately absent here.
  for(let i=0;i<12;i++){
   h.clock.now+=500;r.now=h.clock.now;p.present(h.clock.now);await p.finishMask();await r.submit();await r.finishOutstanding();
   p.record();verify(`seed ${seed} recovery ${i}`);verifyRetained(`seed ${seed} recovery ${i}`);
   if(r.publicOwner.displayed?.moonTargetEpoch===epoch(h)&&!r.lc.pending&&!r.solarPublication.pending)break;
  }
  assert(r.publicOwner.displayed,'stable supported input eventually publishes refinement');
  assert.equal(r.publicOwner.displayed.moonTargetEpoch,epoch(h),'settled display cannot keep an obsolete target epoch');
  assert.equal(f.factor(r.publicOwner.displayed),f.lawAt(h.capture()).factor);
  const count=r.lc.state.requests;
  for(let i=0;i<3;i++){h.clock.now+=500;r.now=h.clock.now;await r.submit();}
  assert.equal(r.lc.state.requests,count,'current frozen display does not start redundant work');
  assert.equal(seen.size,EVENT_NAMES.length);return {seed,events:history.length,commits:w.commits.length,requests:r.lc.state.requests};
 }catch(error){error.message+=`\nseed=${seed}; events=${history.join(',')}`;throw error;}
 finally{restore?.();p.dispose();r.dispose();}
}

for(const seed of [1,0x22,0x179,0x8fb2,0x953f,0xf090,0x5eed,0x6a09e667])test(`R22-E20 randomized real-owner interleavings preserve target currentness and converge (seed ${seed})`,async()=>{
 console.log('R22 interleaving',JSON.stringify(await interleaving(seed)));
});

