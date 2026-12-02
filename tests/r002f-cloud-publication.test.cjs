'use strict';
// Actual native scalar owner and both actual composed publishers. The contained
// foreground encodes the producer's scalar identity as alpha; this is an
// ownership test, not a browser/pixel or artistic cloud-raster qualification.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./weather-no-timetable-fixture.cjs');
const {hostRig,WEATHER,productRoot}=require('./r002f-display-fixture.cjs');
const root=productRoot(),nativeSource=fs.readFileSync(path.join(root,'src/native/index.html'),'utf8'),hooks=fs.readFileSync(path.join(root,'real-sky/native-host-hooks.js'),'utf8');
const copy=x=>JSON.parse(JSON.stringify(x));
const target=n=>({cls:n%3===0?'rain':n%3===1?'cloud':'overcast',cloudLayerLow:.12+.13*(n%6),cloudLayerMid:.2+.11*(n%5),cloudLayerHigh:.08+.12*(n%4),windUX:n%2?-.8:.6,windSpeedNorm:.1+.12*(n%7),cloudTint2:[40+n,55+n,70+n],cloudTint:[70+n,85+n,100+n],cloudTintHi:[110+n,125+n,140+n]});
async function integrated(lanes,{source=nativeSource,observeEveryPublication=false,advanceWall=false,initialClear=false,initialTarget=null,tintPixels=false,movingAlpha=false,nativeCanvasCapture=false}={}){
 const h=await fixture({source});
 h.run('TIMESCALE=1;window.SalahNativeCloudLighting=()=>({sun:{altDeg:30,azDeg:90},utcMs:simNow(),sample:()=>null});window.__cloudTemplate=atmosphere(model());');
 h.run(hooks);
 const native=h.ctx.window.SalahNativeSkyHost;
 if(nativeCanvasCapture)h.select('.cloudcanvas').ctx.getImageData=(left,top,width,height)=>{
  const data=new Uint8ClampedArray(width*height*4);data[3]=Math.min(255,h.raster.currentFills);return {data};
 };
 const read=()=>copy(h.run('({displayed:_cloudPresentation.displayed,producer:typeof cloudVisual==="function"?cloudVisual():null,from:_cloudPresentation.transition?.from??null,transition:_cloudPresentation.transition,target:_cloudPresentation.target,population:_cloudMotion.population,phase:_cloudMotion.phase,composed:_cloudPresentation.composed,revision:_cloudPresentation.revision,available:_cloudPresentation.available,key:_cloudPresentation.key,selected:!!selectedWeather(),precip:document.querySelector(".c").dataset.precip,lightning:document.querySelector(".c").dataset.lightning,retained:JSON.stringify(_cloudPresentation).length})'));
 const apply=x=>{h.ctx.__cloudInput=x;h.run('applyCloudState({...__cloudTemplate,...__cloudInput});');};
 const paint=at=>{
  const before=observeEveryPublication?h.run('({published:_cloudPresentation.published,composed:_cloudPresentation.composed,phase:_cloudMotion.phase.slice(),population:_cloudMotion.population,at:_cloudMotion.lastRt,paused:_cloudMotion.paused,wind:_cloudPresentation.composed?(_cloudPresentation.displayed?_cloudPresentation.displayed[12]*_cloudPresentation.displayed[13]:0):cloudState.wx*cloudState.wspd})'):null;
  h.clock.now=at;h.run('paintClouds(simNow()/1000)');
  if(before?.composed){
   assert.equal(h.run('_cloudPresentation.published'),before.published,'A hidden native producer paint cannot acknowledge final displayed values');
   const after=read(),dt=(at-before.at)/1000;assert.equal(after.population,before.population,'The shared cloud population survives publication scheduling');
   if(!before.paused&&dt>0&&dt<=2)for(let d=0;d<3;d++){
    const raw=before.phase[d]-before.wind*dt*(.024+d*.006),expected=((raw%1.25)+1.25)%1.25;
    assert(Math.abs(after.phase[d]-expected)<1e-10,'Displayed motion: the integrator uses the last acknowledged velocity');
   }
  }
 };
 if(initialClear)h.run('resetCloudPresentation(cloudPresentationIdentity());');
 apply(initialTarget??(initialClear?{...target(6),cls:'clear',cloudLayerLow:0,cloudLayerMid:0,cloudLayerHigh:0}:target(6)));paint(0);paint(3000);
 let r;const acknowledgments=[],violations=[],captures=[];
 class Foreground{
  bottom(){return 0;}
  capture(rows){
   const cloudVisual=native.cloudVisual?.(),values=cloudVisual?.values??h.run('cloudScalars()');
   const alpha=nativeCanvasCapture?h.select('.cloudcanvas').ctx.getImageData(0,0,144,232).data[3]:Math.round(values[0]*255);
   captures.push({at:r?.now??0,alpha,cloudVisual});
   const cloudRGBA=new Uint8ClampedArray(325*rows*4),moonRGBA=new Uint8ClampedArray(cloudRGBA.length);
   for(let p=0;p<325*Math.min(rows,180);p++){
    for(let k=0;k<3;k++)cloudRGBA[4*p+k]=tintPixels?values[3+k]:230;cloudRGBA[4*p+3]=alpha;
   }
   // Independently changing alpha geometry prevents a uniform frozen scalar
   // from making every asynchronous resource look like a ready cache hit.
   if(movingAlpha){cloudRGBA.motionTag=alpha?Math.floor((r?.now??0)/100):0;if(alpha)cloudRGBA[4*(325*50+25+cloudRGBA.motionTag%200)+3]=0;}
   return {cloudRGBA,moonRGBA,cloudVisual,cloudAuthority:native.reconcileClouds(),native:{capturedAt:r?.now??0,maxCloudAlpha:alpha/255,meanCloudAlpha:alpha*(325*180-(movingAlpha?1:0))/(255*325*530)}};
  }
  prepareSolarMask(bytes){return bytes[3]?'url("data:image/png;base64,a'+bytes[3]+(movingAlpha?'-m'+bytes.motionTag:'')+'")':'linear-gradient(#fff,#fff)';}
 }
 const hostSource={};
 if(lanes.includes('refined'))hostSource.refined=fs.readFileSync(path.join(root,'real-sky/native-host.mjs'),'utf8')+'\nwindow.__testRestartRefined=()=>startNativeSky({}, "", true);\n';
 r=await hostRig({root,lanes,source:hostSource,workerMs:0,bindings:{NativeForegroundCapture:Foreground}});
 Object.assign(r.window.SalahNativeSkyHost,{
  cloudVisual:()=>native.cloudVisual?.(),
  cloudVisualCurrent:(sample,options)=>native.cloudVisualCurrent?.(sample,options)??true,
  publishCloudVisual(sample,now,options){
   const pair=r.window.SalahSkyDisplay.pairRecord,before=h.run('({transition:_cloudPresentation.transition,candidate:_cloudPresentation.candidate,progress:_cloudPresentation.transition?.progress,clockAt:_cloudPresentation.transition?.clockAt,composed:_cloudPresentation.composed,motion:{phase:_cloudMotion.phase.slice(),at:_cloudMotion.lastRt,paused:_cloudMotion.paused,reduced:_cloudMotion.reduced,wind:_cloudPresentation.composed?(_cloudPresentation.displayed?_cloudPresentation.displayed[12]*_cloudPresentation.displayed[13]:0):cloudState.wx*cloudState.wspd}})');
   const result=native.publishCloudVisual?.(sample,3000+now,options),published=h.run('_cloudPresentation.published');
   if(observeEveryPublication&&result)try{
    assert.equal(published,result,'Every final publication commits its own exact immutable sample');
    assert.deepEqual(copy(result.values),read().displayed,'All14 actual displayed scalars match the published cloud pair');
    assert.equal(Math.round(result.values[0]*255),pair.cloudRGBA[3]??0,'The independent captured coverage marker belongs to this sample');
    if(options.held&&sample){
     assert.equal(h.run('_cloudPresentation.candidate'),before.candidate,'A held old pair cannot consume a newer scalar candidate');
     assert.equal(h.run('_cloudPresentation.transition?.progress'),before.progress,'A held old pair cannot advance the current ease');
     assert.equal(h.run('_cloudPresentation.transition?.clockAt'),before.clockAt,'A held old pair cannot restart the current ease clock');
    }
    if(before.composed){
     const changed=before.motion.wind!==result.values[12]*result.values[13],at=h.clock.now;
     const phase=copy(h.run('_cloudMotion.phase')),lastRt=h.run('_cloudMotion.lastRt');
     if(changed&&before.motion.at!==null){
      const dt=(at-before.motion.at)/1000,advances=!before.motion.paused&&!before.motion.reduced&&dt>0&&dt<=2;
      for(let d=0;d<3;d++){
       const raw=before.motion.phase[d]-(advances?before.motion.wind*dt*(.024+d*.006):0),expected=((raw%1.25)+1.25)%1.25;
       assert(Math.abs(phase[d]-expected)<1e-10,'Displayed motion: acknowledgment closes the preceding interval with its old velocity');
      }
      assert.equal(lastRt,at,'Displayed motion: a changed velocity starts at the actual acknowledgment clock');
     }else{
      assert.deepEqual(phase,copy(before.motion.phase),'An unchanged velocity acknowledgment does not integrate another interval');
      assert.equal(lastRt,before.motion.at,'An unchanged velocity acknowledgment preserves the ordinary integration cadence');
     }
    }
   }catch(error){violations.push(error);}
   acknowledgments.push({at:now,sample,options,result,published,pair,motionBefore:copy(before.motion),nativeAt:h.clock.now});return result;
  },
  cloudsCurrent:value=>native.cloudsCurrent(value)
 });
 // Optional access above permits the saved pre-ack source to reach the behavior
 // assertions; it never changes its scalar owner or invents an acknowledgment.
 async function step(ms=100,{present=true}={}){if(advanceWall)h.clock.wall+=ms;paint(3000+r.now+ms);await r.step(ms,{present});}
 async function run(until){while(r.now<until)await step(Math.min(100,until-r.now));}
 async function replace(n){h.clock.now=3000+r.now;apply(target(n));paint(h.clock.now);r.state.weather=n%2?WEATHER.overcast:WEATHER.wet;r.window.SalahRealSky?.request(true);}
 try{await run(1000);}catch(error){await r.dispose();throw error;}
 return {h,r,native,read,apply,paint,step,run,replace,acknowledgments,violations,captures,dispose:()=>r.dispose()};
}
for(const lane of ['preview','refined']){
 test(`${lane}: a ready retarget during slow decode starts from the actual composed cloud sample`,async t=>{
  const x=await integrated([lane]);t.after(()=>x.dispose());const initial=x.read().displayed,population=x.read().population;
  x.r.state.decodeMs=10000;await x.replace(4);await x.run(2000);
  const pair=x.r.window.SalahSkyDisplay.pairRecord,A=copy(pair.cloudVisual?.values??initial);
  assert.equal(pair.cloudRGBA[3],Math.round(initial[0]*255),'The final publisher still displays the retained cloud pair');
  await x.replace(5);
  assert.deepEqual(x.read().from,A,'The new target must originate at the actual final displayed scalar record');
  assert.deepEqual(x.read().displayed,A,'Hidden native paints are producer samples, not display commits');
  assert.equal(x.read().population,population,'No retarget recreates cloud population');
 });
 test(`${lane}: a held decoded pair cannot invisibly complete the native weather ease`,async t=>{
  const x=await integrated([lane]);t.after(()=>x.dispose());const initial=x.read().displayed;
  x.r.state.decodeMs=10000;await x.replace(4);await x.run(4500);
  const pair=x.r.window.SalahSkyDisplay.pairRecord,A=copy(pair.cloudVisual?.values??initial);
  assert.equal(pair.cloudRGBA[3],Math.round(initial[0]*255));
  assert.deepEqual(x.read().displayed,A,'The actual displayed sample remains the held pair');
  assert(x.read().transition,'Preparation time cannot complete the acknowledged visible ease');
  assert(x.acknowledgments.some(a=>a.options?.held),'The actual host crossed the held-pair publication path');
 });
}
test('a refined-to-preview handover retains the same actual native origin across a pending cloud decode',async t=>{
 const x=await integrated(['preview','refined']);t.after(()=>x.dispose());const initial=x.read().displayed,population=x.read().population;
 assert(x.r.visible('refined'));x.r.state.decodeMs=10000;await x.replace(4);await x.run(2000);
 const A=copy(x.r.window.SalahSkyDisplay.pairRecord.cloudVisual?.values??initial);
 x.r.window.SalahRealSky.dispose();await x.step();assert(x.r.visible('preview'));
 await x.replace(5);assert.deepEqual(x.read().from,A,'The incoming host cannot adopt hidden native progress');assert.equal(x.read().population,population);
});
test('a short hide resumes from the actually acknowledged cloud sample and preserves motion population',async t=>{
 const x=await integrated(['preview']);t.after(()=>x.dispose());await x.replace(4);await x.run(1800);
 const A=x.read().displayed,population=x.read().population;assert(x.read().transition);
 x.h.run('rebaseCloudMotion(true)');await x.r.pause();
 await x.r.step(1000,{present:false});x.h.clock.now=3000+x.r.now;
 x.h.run('rebaseCloudMotion(false)');await x.r.resume();
 x.paint(x.h.clock.now);assert.deepEqual(x.read().producer?.values??x.read().displayed,A,'The first restored producer begins at the actually displayed sample');
 assert.deepEqual(x.read().displayed,A);assert.equal(x.read().population,population);
});

for(const lane of ['preview','refined'])test(`${lane}: a failed native paint cannot expose partial pixels with the prior producer sample`,async t=>{
 const x=await integrated([lane],{nativeCanvasCapture:true});t.after(()=>x.dispose());
 const before=x.read().displayed,visible=x.r.window.SalahSkyDisplay.pairRecord.cloudRGBA[3],receipt=x.h.run('cloudPublicationReceipt()');
 const context=x.h.select('.cloudcanvas').ctx,gradient=context.createRadialGradient;let draws=0;
 context.createRadialGradient=(...args)=>{if(++draws===2)throw Error('Contained second-puff raster failure');return gradient(...args);};
 x.h.clock.now=3000+x.r.now+100;
 assert.throws(()=>x.h.run('paintClouds(simNow()/1000)'),/second-puff raster failure/);context.createRadialGradient=gradient;
 // This boundary reads the actual canvas recorder mutated by the authored
 // painter. Its alpha sentinel is the completed puff count, not browser pixels.
 const partial=context.getImageData(0,0,144,232).data[3];assert(partial>0&&partial!==visible);
 await x.r.step(100);await x.r.resolveDecodes();
 assert(x.captures.some(c=>c.alpha===partial),'The actual host attempted a capture after failure and before another native paint');
 assert.equal(x.r.window.SalahSkyDisplay.pairRecord.cloudRGBA[3],visible,'Fresh partial nonclear capture is rejected; the actual completed pair remains visible');
 assert.equal(x.native.cloudVisual(),null,'Only a successfully completed current canvas can expose a producer sample');
 assert.deepEqual(x.read().displayed,before);assert.equal(x.h.run('cloudPublicationReceipt()'),receipt);assert(x.read().selected,'A display failure cannot withdraw valid factual weather');
 await x.replace(4);assert.deepEqual(x.read().from,before,'The next intention still starts at the actual completed publication');
 await x.step(100);assert(x.native.cloudVisual(),'A successful following paint restores producer availability');
});

for(const lane of ['preview','refined'])test(`${lane}: an identical decoded origin acknowledges the new intention before easing`,async t=>{
 const x=await integrated([lane]);t.after(()=>x.dispose());const A=x.read().displayed;
 await x.replace(4);await x.step(100);
 const started=x.read();assert(started.transition&&Number.isFinite(started.transition.start),'The actually published unchanged origin starts this intention');
 assert.deepEqual(started.displayed,A);assert.equal(started.transition.progress,0);
 await x.run(2200);assert(x.read().displayed[0]>A[0],'Actual later publications progress toward the ready target');
});

test('an initially clear composed sky is an established origin for the first wet replacement',async t=>{
 const x=await integrated(['preview'],{initialClear:true});t.after(()=>x.dispose());
 assert.equal(x.read().composed,true);assert.deepEqual(x.read().displayed.slice(0,3),[0,0,0]);
 const before=x.read().displayed;await x.replace(4);
 assert(x.read().transition,'A real clear presentation counts as an established displayed origin');
 assert.deepEqual(x.read().from,before);assert.deepEqual(x.read().producer.values,before,'The first wet candidate begins at visible clear coverage');
});

for(const lane of ['preview','refined'])test(`${lane}: a forced transparent publication becomes the origin and can acknowledge its current zero candidate`,async t=>{
 const x=await integrated([lane],{observeEveryPublication:true});t.after(()=>x.dispose());
 x.r.state.decodeMs=10000;await x.replace(4);
 let forced=null;
 while(!forced&&x.r.now<8000){await x.step();forced=x.acknowledgments.find(a=>a.options.clear&&a.options.held&&!a.sample);}
 assert(forced,'The actual pair deadline publishes an explicit transparent fallback');
 assert.deepEqual(copy(forced.result.values.slice(0,3)),[0,0,0]);
 await x.step(100);await x.step(100);
 assert(x.read().transition&&Number.isFinite(x.read().transition.start),'The fresh transparent origin starts the still-current ready target');
 assert.deepEqual(x.read().from.slice(0,3),[0,0,0]);assert.equal(x.violations.length,0);
});

test('a held naturally transparent capture preserves its actual positive coverage sample',async t=>{
 const x=await integrated(['preview'],{initialTarget:{...target(6),cloudLayerLow:.001,cloudLayerMid:.001,cloudLayerHigh:.001}});t.after(()=>x.dispose());
 assert.equal(x.r.window.SalahSkyDisplay.pairRecord.cloudRGBA[3],0);assert(x.read().displayed[0]>0);
 x.r.state.decodeMs=Infinity;await x.replace(4);await x.run(2000);
 const held=x.acknowledgments.find(a=>a.options.held&&a.options.clear&&a.sample?.values[0]>0);
 assert(held,'The native capture is naturally transparent while its scalar coverage is positive');
 assert.equal(held.result,held.sample,'Holding that exact decoded clear pair neither invents zero scalars nor revises its intention');
});

test('repeated forced clear publications reuse the same scalar sample while a finite decode remains pending',async t=>{
 const x=await integrated(['preview']);t.after(()=>x.dispose());x.r.state.decodeMs=10000;await x.replace(4);
 let forced=null;while(!forced&&x.r.now<8000){await x.step();forced=x.acknowledgments.find(a=>a.options.clear&&a.options.held&&!a.sample);}
 assert(forced);const clear=forced.result;
 // Intentionally no new native producer paint: these are additional complete
 // sky/Moon publications over the one already visible transparent cloud pair.
 for(let i=0;i<3;i++){x.h.clock.now=3000+x.r.now+200;await x.r.step(200);assert.equal(x.h.run('_cloudPresentation.published'),clear);}
});

for(const lane of ['preview','refined'])test(`${lane}: a ready equal-alpha mask publishes fresh cloud tint while another decode remains pending`,async t=>{
 const x=await integrated([lane],{tintPixels:true,observeEveryPublication:true});t.after(()=>x.dispose());
 x.r.state.decodeMs=Infinity;await x.replace(4);await x.run(1800);assert(x.r.pendingCount>0);
 const visible=x.read().displayed,pair=x.r.window.SalahSkyDisplay.pairRecord,resource=pair.resource,oldColour=pair.cloudRGBA[0],alpha=pair.cloudRGBA[3];
 x.apply({cls:'rain',cloudLayerLow:visible[0],cloudLayerMid:visible[1],cloudLayerHigh:visible[2],windUX:visible[12],windSpeedNorm:(visible[13]-.06)/.6,
  cloudTint2:visible.slice(3,6).map(v=>v+100),cloudTint:visible.slice(6,9).map(v=>v+80),cloudTintHi:visible.slice(9,12).map(v=>v+60)});
 x.paint(3000+x.r.now);await x.run(3200);
 const current=x.r.window.SalahSkyDisplay.pairRecord;assert(x.r.pendingCount>0,'The unrelated resource is still pending');
 assert.equal(current.resource,resource);assert.equal(current.cloudRGBA[3],alpha);assert(current.cloudRGBA[0]>oldColour+5,'The actual captured cloud RGB is refreshed');
 const p=4*(10*325+10),li=3*(10*325+10),raster=lane==='preview'?x.r.inspect('preview').shownPreview.value.raster:x.r.inspect('refined').paintedFrame.raster;
 const decode=code=>{const s=code/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;};
 const encode=value=>Math.round(255*(value<=.0031308?12.92*value:1.055*value**(1/2.4)-.055));
 const canvas=x.r.canvases.find(c=>c.className===(lane==='preview'?'real-sky-preview':'real-sky-canvas')&&!c.removed),a=alpha/255;
 for(let k=0;k<3;k++){
  const gas=lane==='preview'?decode(x.r.inspect('preview').shownPreview.value.rgba[p+k]):-Math.expm1(-raster.effectiveExposure*raster.linear[li+k]);
  const expected=encode(gas*(1-a)+decode(current.cloudRGBA[p+k])*a);
  assert.equal(canvas.bytes[p+k],expected,'Actual final RGB uses fresh tint with the already decoded alpha resource');
 }
 assert.equal(x.violations.length,0);
});

for(const lane of ['preview','refined'])for(const delay of [300,1000])test(`${lane}: moving cloud alpha recovers after forced clear with finite${delay}ms decoding`,async t=>{
 const x=await integrated([lane],{movingAlpha:true,observeEveryPublication:true});t.after(()=>x.dispose());
 x.r.state.decodeMs=Infinity;x.apply(target(4));x.paint(3000+x.r.now);
 // Preserve the sky/weather job identity. This exercises the ordinary delayed
 // completion path as well as the independently current cloud sample guard.
 await x.run(7500);assert.deepEqual(x.read().displayed.slice(0,3),[0,0,0]);assert.equal(x.r.latest(lane).maskAlpha,0);assert(x.r.pendingCount>0);
 const releasedAt=x.r.now;x.r.state.decodeMs=delay;await x.r.resolveDecodes();
 let first=null,progressed=false,stellarUtc=-Infinity,publicationIndex=0;
 while(x.r.now<releasedAt+2*(delay+200)+400){
  await x.step(100);assert(x.r.visible(lane),'A finite decode never removes the complete foreground owner');
  for(const publication of x.r.commits.slice(publicationIndex)){
   assert(publication.planeUtc>=stellarUtc,'Recovery cannot reverse actual stellar-plane UTC');stellarUtc=publication.planeUtc;
   assert(Math.abs(publication.acceptedUtc-publication.gasOriginUtc)<=30000,'Recovery never re-dates old gas');
  }
  publicationIndex=x.r.commits.length;
  const current=x.read(),published=x.r.latest(lane);
  if(!first&&published.maskAlpha>0)first={at:x.r.now,coverage:current.displayed[0]};
  else if(first&&current.displayed[0]>first.coverage+1e-12){progressed=true;break;}
 }
 assert(first&&first.at-releasedAt<=delay+200,'A valid finite decode resumes visible cloud progress within its delay and two presentation opportunities');
 assert(progressed,'A later independently moving-alpha resource also publishes progress; the first sample does not strand the ease');
 assert.equal(x.violations.length,0);assert.equal(x.r.window.SalahSkyDisplay.pairRecord.cloudVisual,x.h.run('_cloudPresentation.published'));
 t.diagnostic(JSON.stringify({lane,decodeMs:delay,recoveryMs:first.at-releasedAt,secondProgressAt:x.r.now-releasedAt}));
});

async function interleavings(seed,{source=nativeSource,events=28}={}){
 const x=await integrated(['preview','refined'],{source,observeEveryPublication:true,advanceWall:true});
 let randomState=seed>>>0,ackIndex=0,publicationIndex=0,stellarUtc=-Infinity;
 const random=()=>{randomState=(Math.imul(randomState,1664525)+1013904223)>>>0;return randomState/4294967296;};
 const population=x.read().population;
 function check(){
  if(x.violations.length)throw x.violations[0];
  for(const ack of x.acknowledgments.slice(ackIndex)){
   assert(ack.result,'An admitted final publication must receive its scalar acknowledgment');
   assert.equal(ack.result,ack.published,'The actual publication and native owner share one immutable sample');
   assert.equal(ack.pair.cloudVisual,ack.published,'The shared pair retains that same sample, including clear fallback');
   assert.equal(ack.result.values.length,14);assert(Object.isFrozen(ack.result)&&Object.isFrozen(ack.result.values));
  }
  ackIndex=x.acknowledgments.length;
  for(const publication of x.r.commits.slice(publicationIndex)){
   assert(Number.isFinite(publication.planeUtc),'Every actual publication has an independently observed stellar plane');
   assert(publication.planeUtc>=stellarUtc,'A handover cannot reverse stellar time');stellarUtc=publication.planeUtc;
   assert(Math.abs(publication.acceptedUtc-publication.gasOriginUtc)<=30000,'Each published gas origin retains its independent age bound');
   assert(Math.abs(publication.acceptedUtc-publication.planeUtc)<=30000,'Each published stellar plane remains current');
  }
  publicationIndex=x.r.commits.length;
  const s=x.read(),pair=x.r.window.SalahSkyDisplay.pairRecord;
  if(x.r.shown()&&pair){assert.equal(pair.cloudVisual,x.h.run('_cloudPresentation.published'));assert.deepEqual(copy(pair.cloudVisual.values),s.displayed);}
  assert.equal(s.population,population,'Retargets, failures and host replacement never reseed cloud population');
  assert(s.phase.every(p=>p>=0&&p<1.25),'The original phase accumulator remains bounded');
  assert(s.retained<8192,'Only fixed scalar records are retained; no transition ancestry grows');
 }
 function currentOrigin(before,after){
  if(after.revision!==before.revision&&after.transition&&!after.transition.toNone)
   assert.deepEqual(after.from,before.displayed,'Every new intention copies the last actual published14-scalar sample');
 }
 async function successor(n){
  // The real loader's minimum retry spacing is honored by elapsed time. The
  // fixture controls transport, not admission or the current weather model.
  await x.step(60001);x.h.freshAtNow();
  const before=x.read();
  await x.h.refresh({weather_code:[1,3,63][n%3],cloud_cover:20+10*(n%7),cloud_cover_low:10+12*(n%7),cloud_cover_mid:15+10*(n%8),cloud_cover_high:8+9*(n%9),
   wind_speed_10m:2+n%20,wind_direction_10m:(n*37)%360,temperature_2m:15+n%16,visibility:3000+1000*(n%16),precipitation:n%3===2?2:0,rain:n%3===2?2:0});
  x.h.run('render();paintClouds(simNow()/1000);');
  const after=x.read();assert(after.selected,'The successor is accepted through the real provider boundary');currentOrigin(before,after);
  x.r.state.weather=copy(x.h.run('({vis:weather.vis,temp:weather.temp})'));x.r.window.SalahRealSky?.request(true);
 }
 try{
  for(let i=0;i<events;i++){
   const event=i<9?i:Math.floor(random()*9),n=1+Math.floor(random()*17);
   if(event===0){x.r.state.decodeMs=10000;const before=x.read();await x.replace(n);currentOrigin(before,x.read());}
   else if(event===1){await x.r.rejectDecodes();}
   else if(event===2){x.r.state.decodeMs=0;await x.r.resolveDecodes();}
   else if(event===3){
    if(x.read().selected)x.h.clock.wall=x.h.run('weather.currentValidAt')+900001;
    x.h.run('render();paintClouds(simNow()/1000);');x.r.state.weather=null;x.r.window.SalahRealSky?.request(true);
    const s=x.read();assert.equal(s.selected,false);assert.equal(s.available,false);assert.equal(s.precip,'off');assert.equal(s.lightning,'off');
   }else if(event===4){await successor(n);}
   else if(event===5){
    const displayed=x.read().displayed,phase=x.read().phase;
    x.h.run('rebaseCloudMotion(true)');await x.r.pause();
    const hidden=1+Math.floor(random()*1600);x.h.clock.wall+=hidden;await x.r.step(hidden,{present:false});x.h.clock.now=3000+x.r.now;
    x.h.run('rebaseCloudMotion(false)');await x.r.resume();
    assert.equal(x.read().population,population);assert.deepEqual(x.read().phase,phase,'Hidden time creates no motion backlog');
    if(x.read().transition&&!x.read().transition.toNone&&x.read().displayed?.some(v=>v!==0))assert.deepEqual(x.read().from,displayed);
   }else if(event===6){
    if(x.r.visible('refined'))x.r.window.SalahRealSky.dispose();
    else if(!x.r.window.SalahRealSky)x.r.window.__testRestartRefined();
   }else if(event===7){x.r.state.decodeMs=Infinity;await x.run(x.r.now+700);}
   else{await x.run(x.r.now+400);}
   await x.step(80+Math.floor(random()*180));check();
  }
  assert(ackIndex>events,'The trace checks actual publications, including held opportunities');
  return {publications:publicationIndex,acknowledgments:ackIndex};
 }finally{await x.dispose();}
}
for(const seed of [271828,0xdeadbeef])test(`seeded actual cloud publications preserve ownership through interruption and handover (${seed})`,async t=>{
 const counts=await interleavings(seed);t.diagnostic(JSON.stringify({seed,events:28,...counts}));
});

function defect(before,after){assert.equal(nativeSource.split(before).length,2,'One actual native owner mutation');return nativeSource.replace(before,after);}
test('seeded fault rejected: a hidden native producer paint acknowledges displayed scalars',async()=>{
 const source=defect('if(P.composed){\n    if(P.transition','if(P.composed){\n    acknowledgeCloudVisual(visual,sample.at);\n    if(P.transition');
 await assert.rejects(()=>interleavings(17,{source,events:9}),error=>error instanceof assert.AssertionError);
});
test('seeded fault rejected: a held pair consumes the current scalar candidate',async()=>{
 const source=defect('const T=P.transition,candidate=P.candidate;','const T=P.transition,candidate=P.candidate;\n  if(held&&T&&candidate&&!T.toNone){P.candidate=null;T.start??=now;T.progress=candidate.progress;T.clockAt=now;}');
 await assert.rejects(()=>interleavings(271828,{source,events:9}),error=>error instanceof assert.AssertionError);
});
async function displayedVelocityBoundary(lane,source=nativeSource){
 const x=await integrated([lane],{source,observeEveryPublication:true});
 const motion=()=>copy(x.h.run('({phase:_cloudMotion.phase,at:_cloudMotion.lastRt,displayed:_cloudPresentation.displayed,producer:cloudScalars()})'));
 const check=()=>{if(x.violations.length)throw x.violations[0];};
 try{
  // A real same-velocity publication between native paints must preserve the
  // original integration cadence and floating-point operation order.
  const unchanged=motion(),count=x.acknowledgments.length;
  x.h.clock.now+=200;await x.r.step(200);check();
  assert(x.acknowledgments.length>count,'a real unchanged-velocity publication was reached');
  assert.deepEqual(motion().phase,unchanged.phase);assert.equal(motion().at,unchanged.at);
  x.r.state.decodeMs=10000;x.apply(target(1));x.paint(x.h.clock.now);
  for(let i=0;i<5&&x.read().transition?.start===null;i++)await x.step(100);
  assert.notEqual(x.read().transition?.start,null,'the ready origin was actually acknowledged');
  await x.step(600);const held=motion();
  assert.notEqual(held.producer[12]*held.producer[13],held.displayed[12]*held.displayed[13],'pending candidate velocity differs from the displayed velocity');
  assert(x.r.pendingCount>0);await x.step(100);check();
  // Interrupt that unseen candidate. The one phase accumulator must continue
  // under the same published velocity until a current successor is exposed.
  const origin=x.read().displayed;x.apply(target(5));assert.deepEqual(x.read().from,origin);
  x.paint(x.h.clock.now);
  for(let i=0;i<5&&x.read().transition?.start===null;i++)await x.step(100);
  assert.notEqual(x.read().transition?.start,null,'the interrupted target origin was actually acknowledged');
  await x.step(600);await x.step(100);check();
  const beforeAck=motion(),ackStart=x.acknowledgments.length;
  assert.notEqual(beforeAck.producer[12]*beforeAck.producer[13],beforeAck.displayed[12]*beforeAck.displayed[13]);
  // Resolve the actual resource after a nonzero interval with no native paint.
  // The obsolete decode retires first; ordinary host retry opportunities may
  // prepare the current one while the native painter remains idle.
  x.h.clock.now+=37;await x.r.step(37,{present:false});x.r.state.decodeMs=0;
  for(let i=0;i<6&&x.read().displayed[12]*x.read().displayed[13]===beforeAck.displayed[12]*beforeAck.displayed[13];i++){
   await x.r.resolveDecodes();
   if(x.read().displayed[12]*x.read().displayed[13]===beforeAck.displayed[12]*beforeAck.displayed[13]){x.h.clock.now+=100;await x.r.step(100);}
  }
  check();
  const changed=x.acknowledgments.slice(ackStart).filter(ack=>ack.result&&ack.motionBefore.wind!==ack.result.values[12]*ack.result.values[13]);
  assert(changed.some(ack=>ack.nativeAt>ack.motionBefore.at),'a current velocity-changing actual acknowledgment occurred between native paints');
  const afterAck=motion();assert.equal(afterAck.at,x.h.clock.now);
  const wind=afterAck.displayed[12]*afterAck.displayed[13];await x.step(63);check();
  for(let d=0;d<3;d++){
   const raw=afterAck.phase[d]-wind*.063*(.024+d*.006),expected=((raw%1.25)+1.25)%1.25;
   assert(Math.abs(motion().phase[d]-expected)<1e-10,'Displayed motion: only the subsequent interval uses the new acknowledged velocity');
  }
 }finally{await x.dispose();}
}
for(const lane of ['preview','refined'])test(`${lane}: displayed wind owns delayed decode, retarget and acknowledgment intervals`,()=>displayedVelocityBoundary(lane));
test('seeded fault rejected: hidden producer velocity drives composed motion',async()=>{
 const source=defect('const wind=cloudMotionVelocity();','const wind=cloudState.wx*cloudState.wspd;');
 await assert.rejects(()=>displayedVelocityBoundary('preview',source),error=>error instanceof assert.AssertionError&&/Displayed motion:/.test(error.message));
});
test('seeded fault rejected: acknowledged wind acts retroactively on the preceding interval',async()=>{
 const source=defect('  if(P.composed&&_cloudMotion.lastRt!==null&&cloudMotionVelocity()!==sample.values[12]*sample.values[13])\n    advanceCloudMotion(simNow()/1000);','  /* seeded defect: the changed velocity is installed without closing its old interval */');
 await assert.rejects(()=>displayedVelocityBoundary('refined',source),error=>error instanceof assert.AssertionError&&/Displayed motion:/.test(error.message));
});
test('the first composed acknowledgment closes the prior velocity and incompatible or absent displays supply no wind',async()=>{
 const h=await fixture();h.ctx.__velocityTarget=target(1);
 h.run('applyCloudState({...atmosphere(model()),...__velocityTarget});paintClouds(simNow()/1000)');
 h.clock.now+=600;h.run('paintClouds(simNow()/1000)');h.ctx.__firstCapturedVelocity=h.run('cloudVisual()');
 h.clock.now+=300;h.run('paintClouds(simNow()/1000)');
 const before=copy(h.run('({phase:_cloudMotion.phase,wind:cloudState.wx*cloudState.wspd})'));
 assert.notEqual(h.run('__firstCapturedVelocity.values[12]*__firstCapturedVelocity.values[13]'),before.wind);
 h.clock.now+=37;assert(h.run('publishCloudVisual(__firstCapturedVelocity,_RAFNOW())'));
 const after=copy(h.run('_cloudMotion.phase'));
 for(let d=0;d<3;d++){
  const raw=before.phase[d]-before.wind*.037*(.024+d*.006),expected=((raw%1.25)+1.25)%1.25;
  assert(Math.abs(after[d]-expected)<1e-10,'the first composition uses the preceding completed record for its old interval');
 }
 for(const boundary of ['generation','long-hide']){
  const x=await fixture();x.run('publishCloudVisual(cloudVisual(),_RAFNOW())');
  x.clock.now+=1000;x.run('paintClouds(simNow()/1000)');const phase=copy(x.run('_cloudMotion.phase'));
  if(boundary==='generation')x.run('beginRuntimeGeneration()');
  else{x.run('rebaseCloudMotion(true)');x.clock.now+=5001;x.run('rebaseCloudMotion(false)');}
  x.clock.now+=100;x.run('advanceCloudMotion(simNow()/1000)');
  assert.deepEqual(copy(x.run('_cloudMotion.phase')),phase,'no compatible displayed record supplies zero velocity after '+boundary);
 }
});
async function presentationCompatibility(source=nativeSource){
 const changes=[
  ['generation','beginRuntimeGeneration()'],
  ['coordinates','lat=40;lon=-74'],
  ['sky hint','_cacheTz="UTC"'],
  ['authority mode','_clockPreview=true'],
  ['motion seed','q.set("seed","2")'],
  ['missing target','lat=null'],
  ['invalid clock','FOLLOW_WALL_CLOCK=false;_simValid=false']
 ];
 for(const held of [false,true])for(const [kind,change] of changes){
  const h=await fixture({source});assert.equal(h.run('cloudEaseAllowed()'),true,'the compatibility case remains full motion');
  h.ctx.__compatibilitySample=h.run('cloudVisual()');
  const before=copy(h.run('cloudScalars()')),scene=h.run('_cloudPresentation.scene');
  assert.ok(before[0]+before[1]+before[2]>.05);assert.ok(h.raster.currentFills>0);
  assert.equal(h.run('cloudVisualCurrent(__compatibilitySample,{held:true})'),true);
  if(held){
   h.at(900001);h.run('reconcileCloudPublication()');
   assert.equal(h.run('_cloudPresentation.scene'),scene,'weather expiry preserves presentation compatibility');
   assert.equal(h.run('_cloudPresentation.transition?.toNone'),true,'weather-only expiry keeps its declared visual hold');
   assert.equal(h.run('_cloudPresentation.transition.start'),h.clock.now+5000);
   assert.deepEqual(copy(h.run('cloudScalars()')),before);assert.ok(h.raster.currentFills>0);
   assert.equal(h.run('cloudVisualCurrent(__compatibilitySample,{held:true})'),true,'same-scene held pixels remain admissible');
   assert.equal(h.run('selectedWeather()'),null);assert.equal(h.run('_cloudReady'),false);
  }
  h.run(change);
  assert.equal(h.run('cloudVisualCurrent(__compatibilitySample,{held:true})'),false,'presentation compatibility: '+kind+' rejects a held old sample');
  assert.equal(h.run('cloudVisualCurrent(__compatibilitySample)'),false,'presentation compatibility: '+kind+' rejects a late fresh old sample');
  assert.notEqual(h.run('cloudPresentationIdentity()'),scene,kind+' changes the presentation identity');
  if(h.run('cloudPresentationIdentity()')===null)assert.equal(h.run('cloudVisualCurrent(null,{clear:true})'),false,'an invalid scene cannot admit a composed clear sample');
  h.run('reconcileCloudPublication()');
  assert.deepEqual(copy(h.run('cloudScalars().slice(0,3)')),[0,0,0],'presentation compatibility: '+kind+' cannot hold incompatible coverage');
  assert.equal(h.raster.currentFills,0,'presentation compatibility: '+kind+' clears the actual native raster');
  assert.equal(h.run('_cloudPresentation.transition'),null,'presentation compatibility: '+kind+' has no inherited weather grace');
  assert.equal(h.run('_cloudPresentation.scene===cloudPresentationIdentity()'),true);
  assert.equal(h.run('_cloudReady'),false);assert.deepEqual(copy(h.run('[cloudState.tgtLow,cloudState.tgtMid,cloudState.tgtHigh]')),[0,0,0]);
 }
}
test('the native presentation identity rejects incompatible ready and held scenes while retaining weather-only grace',()=>presentationCompatibility());
test('seeded fault rejected: incompatible presentation inherits the previous weather hold',async()=>{
 const source=defect('  if(scene===null||P.scene!==scene)resetCloudPresentation(scene);','  /* seeded defect: incompatible presentation retains its old origin */');
 await assert.rejects(()=>presentationCompatibility(source),error=>error instanceof assert.AssertionError&&/presentation compatibility:/.test(error.message));
});
module.exports={integrated,target,interleavings};
