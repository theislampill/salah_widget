'use strict';
// Browser collectors only. Importing or listing a campaign never starts a browser.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {spawn,execFile,execFileSync}=require('node:child_process');
const execFileAsync=require('node:util').promisify(execFile);
const q=require('./r003b_s2_registration.cjs');
const clipPixels=require('./r003b_s2_clip.cjs');
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
// One publication boundary for inner measurements and outer required rows.
// Acquisition is asynchronous; admission/adjudication and its failure sink are
// synchronous. A later unavailable sibling or postwork error cannot replace an
// admitted FAIL. Completion is recorded separately and never grants PASS.
function createMeasurementPublication({adjudicate,sink}={}){
 if(typeof adjudicate!=='function'||typeof sink!=='function')throw new Error('measurement publication requires an adjudicator and synchronous sink');
 const failures=new Map(),errors=[];let observations=0;
 const snapshot=()=>({schema:'r003b-s2-measurement-publication/1',observations,failures:Array.from(failures.values(),r=>({...r})),completion:{status:errors.length?'INCOMPLETE':'OBSERVING',errors:errors.slice()}});
 const incomplete=error=>{errors.push(String(error?.message??error));return snapshot();};
 function publish(measurement){
  try{
   const adjudicated=adjudicate(measurement);if(adjudicated?.then)throw new Error('measurement adjudication must be synchronous');
   const many=Array.isArray(adjudicated),results=many?adjudicated:[adjudicated];
   const delivered=[];
   for(const result of results){
    if(!result||!['PASS','FAIL','NOT RUN','INCONCLUSIVE','OWNER'].includes(result.verdict))throw new Error('measurement adjudication returned no valid verdict');
    const key=result.id??'measurement';if(result.verdict==='FAIL'&&!failures.has(key))failures.set(key,Object.freeze({...result}));
    const known=failures.get(key),value=known?{...known}:{...result};observations++;
    const returned=sink(value,measurement);if(returned?.then)throw new Error('measurement failure sink must be synchronous');
    delivered.push({...result}); // retain the individual adjudication separately from sticky failure authority
   }
   return many?delivered:delivered[0];
  }catch(error){error.measurementPublication=incomplete(error);throw error;}
 }
 return Object.freeze({publish,snapshot,incomplete,resolve(result){return {...(failures.get(result.id??'measurement')??result)};}});
}
function deliverMeasurement(sink,measurement){
 if(typeof sink!=='function')throw new Error('measurement delivery requires a synchronous sink');
 const result=sink(measurement);if(result?.then)throw new Error('measurement delivery sink must be synchronous');return result;
}
async function loadAureoleQualifiers(){return import(require('node:url').pathToFileURL(path.join(__dirname,'r003b_s2_aureole.mjs')).href);}
async function ready(subject,{refined=false}={}){
 await subject.frame.waitForFunction(refined?()=>document.querySelector('.c.real-sky-composed')&&window.realSkyFrame?.()?.raster&&window.realSkyState?.().status==='ready':()=>document.querySelector('.sunbody')&&!document.querySelector('.c').classList.contains('sky-pending'),{},{timeout:45000});
}
async function rafDelay(frame,ms){await frame.evaluate(ms=>new Promise(resolve=>{const start=performance.now();function step(t){if(t-start>=ms)resolve();else requestAnimationFrame(step);}requestAnimationFrame(step);}),ms);}
function installTargetWriteObserver(){
 const style=document.querySelector('.c').style,descriptor=Object.getOwnPropertyDescriptor(style,'setProperty'),original=style.setProperty;
 if(window.__r003bTargetWrites)throw new Error('target-write observer already installed');
 const targets=()=>({'--sunx2':style.getPropertyValue('--sunx2'),'--sunlift':style.getPropertyValue('--sunlift')}),state=window.__r003bTargetWrites={events:[],overflow:false};
 function observed(name,value,priority){const relevant=this===style&&(name==='--sunlift'||name==='--sunx2'),before=relevant?targets():null,result=original.call(this,name,value,priority);
  if(relevant&&before[name]!==style.getPropertyValue(name)){const event={type:'body-target-write',clock:'native-performance',t:performance.now(),property:name,beforeTargets:before,targets:targets()};if(state.events.length<2048)state.events.push(event);else state.overflow=true;}
  return result;
 }
 style.setProperty=observed;state.dispose=()=>{if(style.setProperty!==observed)throw new Error('target-write observer ownership changed');if(descriptor)Object.defineProperty(style,'setProperty',descriptor);else delete style.setProperty;delete window.__r003bTargetWrites;};
}
async function sampleSynthetic(subject,{jump=20,xJump=0,retarget=false,mutant=null,snap=null,durationMs=retarget?3700:2900,onTrace}={}){
 if(typeof onTrace!=='function')throw new Error('synthetic acquisition requires a synchronous measurement sink');
 await ready(subject);
 try{
 const trace=await subject.frame.evaluate(async({reader,jump,xJump,retarget,mutant,snap,durationMs})=>{
  const read=(0,eval)('('+reader+')'),c=document.querySelector('.c');
  const original=paintSolarPresentation;paintSolarPresentation=function(){};
  const forced=document.createElement('style');forced.dataset.r003b='synthetic-only';forced.textContent='.sunhalo,.sundogs,.sunpillar,.godray{opacity:.8!important}';document.head.append(forced);
  const originalClass=c.className,anchorUnits=c.style.getPropertyValue('--sunvy').trim().endsWith('%')?'percentage':'px';
  window.__r003bSyntheticCleanup=()=>{paintSolarPresentation=original;forced.remove();c.className=originalClass;};
  const representation=mutant==='percentage'?'percentage':anchorUnits;
  if(mutant==='old-timing')forced.textContent+=' .c{transition:--sunvx 1.1s linear,--sunvy 1.1s linear!important}';
  if(mutant==='wrong-easing')forced.textContent+=' .c{transition:--sunvx 2.4s ease-in-out,--sunvy 2.4s ease-in-out!important}';
  if(mutant==='reduced-scope')forced.textContent+=' @media(prefers-reduced-motion:reduce){.c{transition:none!important}}';
  if(mutant==='body-timing')forced.textContent+=' .atmo .sunbody,.atmo .suncorner{transition:opacity 1.5s ease,transform 1.1s linear!important}';
  if(mutant==='snap-scope')forced.textContent+=' .c.fast,.c.sky-initializing{transition:--sunvx 2.4s ease,--sunvy 2.4s ease!important}';
  function target(x,y){c.style.setProperty('--sunx2',x.toFixed(1)+'px');c.style.setProperty('--sunlift',y.toFixed(1)+'px');c.style.setProperty('--sunvx',representation==='px'?x.toFixed(1)+'px':(x/325*100).toFixed(1)+'%');c.style.setProperty('--sunvy',representation==='px'?y.toFixed(1)+'px':(y/530*100).toFixed(1)+'%');}
  c.classList.add('sky-initializing');target(20,120);void document.querySelector('.sunbody').getBoundingClientRect();void getComputedStyle(c).getPropertyValue('--sunvy');
  c.classList.remove('sky-initializing');if(snap)c.classList.add(snap);void c.offsetWidth;
  const frames=[],events=[];let started,lastTarget=0,retargeted=false;
   await new Promise(resolve=>requestAnimationFrame(t=>{started=t;events.push({type:'target',t,x:20+xJump,y:120+jump});target(20+xJump,120+jump);
    function sample(now){const elapsedMs=now-started;
     if(retarget&&!retargeted&&elapsedMs>=700){const before=read(),nextY=retarget==='reverse'?120:110;target(20,nextY);const after=read();events.push({type:'retarget',t:now,elapsedMs,before,after,x:20,y:nextY});lastTarget=elapsedMs;retargeted=true;}
     frames.push({...read(),t:now,elapsedMs,settled:elapsedMs-lastTarget>=2500});
     if(elapsedMs>=durationMs)resolve();else requestAnimationFrame(sample);
    }sample(t);
   }));
  return {schema:'r003b-s2-trace/1',clock:'native-performance-and-rAF',completed:true,fixture:'synthetic style target; native writer held only for this test',representation,stimulus:{jump,xJump,retarget,snap,mutant,start:{x:20,y:120},end:{x:20+xJump,y:120+jump}},frames,events};
 },{reader:q.readCentresInPage.toString(),jump,xJump,retarget,mutant,snap,durationMs});
 const observed={...trace,identity:subject.identity};deliverMeasurement(onTrace,observed);return observed;
 }finally{await subject.frame.evaluate(()=>{window.__r003bSyntheticCleanup?.();delete window.__r003bSyntheticCleanup;});}
}
function assessRetarget(trace){
 const admission=q.traceAdmission(trace);if(!admission.bound)return {verdict:'NOT RUN',reason:admission.globalProblems.join('; ')};
 const continued=q.assessRegistration(trace),event=Array.isArray(trace.events)?trace.events.find(e=>e?.type==='retarget'):null,missing=[],violations=[];
 const readable=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);let discontinuity=0,anchorStartError=0;
 if(!event)missing.push('missing in-flight retarget event');
 else for(const key of ['body',...q.OPTICS]){
  const a=key==='body'?event.before?.body:event.before?.optics?.[key],b=key==='body'?event.after?.body:event.after?.optics?.[key];
  if(readable(a)&&readable(b))discontinuity=Math.max(discontinuity,Math.hypot(a.x-b.x,a.y-b.y));else missing.push('unreadable before/after retarget '+key);
  if(key!=='body'){if(readable(b)&&readable(event.after?.body))anchorStartError=Math.max(anchorStartError,Math.hypot(b.x-event.after.body.x,b.y-event.after.body.y));else missing.push('unreadable retarget start registration '+key);}
 }
 if(discontinuity>.05)violations.push('observed same-task retarget discontinuity exceeds0.05px');
 if(anchorStartError>.5)violations.push('observed retarget start registration exceeds0.5px');
 if(continued.verdict==='FAIL')violations.push(continued.reason);
 const verdict=violations.length?'FAIL':missing.length?'NOT RUN':continued.verdict;
 return {verdict,reason:violations.length?violations.join('; '):missing.length?missing.join('; '):verdict==='PASS'?'same-task before/after retarget centres and subsequent native frames':continued.reason,discontinuity,anchorStartError,continued,missing};
}
async function startLiveTrace(subject,{durationMs=3400,settledAfter=2600,composeSamples=false,onTrace}={}){
 if(typeof onTrace!=='function')throw new Error('live trace acquisition requires a synchronous measurement sink');
 const result=subject.frame.evaluate(({reader,durationMs,settledAfter,composeSamples})=>new Promise(resolve=>{
  const read=(0,eval)('('+reader+')');window.__r003bLiveSampling=true;const frames=[];let start;
  function step(t){if(start===undefined)start=t;frames.push({...read(),t,elapsedMs:t-start,settled:t-start>=settledAfter});if(composeSamples)window.__r003bComposeSampler.sample(t,t-start);if(t-start>=durationMs){window.__r003bLiveSampling=false;resolve({schema:'r003b-s2-trace/1',clock:'native-performance-and-rAF',completed:true,fixture:'unaltered live painter and native frame clock',frames,events:window.__r003bTargetWrites?.events??[],targetObserverOverflow:window.__r003bTargetWrites?.overflow??false});}else requestAnimationFrame(step);}requestAnimationFrame(step);
 }),{reader:q.readCentresInPage.toString(),durationMs,settledAfter,composeSamples}).then(value=>{deliverMeasurement(onTrace,value);return value;});
 result.catch(()=>{}); // the returned promise retains rejection; the concurrent start barrier owns no verdict
 await subject.frame.waitForFunction(()=>window.__r003bLiveSampling===true,{}, {timeout:10000});
 return {result};
}
async function sampleNatural(subject,{frozen=false,captureAureole=false,onTrace,onAureoleObservation}={}){
 if(typeof onTrace!=='function')throw new Error('natural acquisition requires a synchronous measurement sink');
 if(captureAureole&&typeof onAureoleObservation!=='function')throw new Error('natural aureole acquisition requires a synchronous failure sink');
 const qualifiers=captureAureole?await loadAureoleQualifiers():null;
 const publication=captureAureole?createMeasurementPublication({adjudicate:value=>value.kind==='sample'?qualifiers.qualifyComposeSample(value.sample):qualifiers.qualifyComposeSamples(value.series),sink:onAureoleObservation}):null;
 await ready(subject,{refined:captureAureole});const moduleIdentity=captureAureole?await loadAureoleModule(subject):null;await rafDelay(subject.frame,2700);
 const before=await subject.frame.evaluate(q.readCentresInPage);
 // The host is extended by the fixture, outside the fixed product iframe.
 await subject.page.evaluate(()=>{document.body.style.minHeight='2400px';window.scrollTo(0,1900);});
 await subject.frame.waitForFunction(()=>document.querySelector('.c').classList.contains('paused'),{},{timeout:10000});
 const paused=await subject.frame.evaluate(q.readCentresInPage);
 await subject.frame.evaluate(installTargetWriteObserver);
 try{
 await subject.frame.evaluate(()=>window.__r003bFixtureClock.advance(30*60*1000));
 if(captureAureole)await subject.frame.evaluate(()=>{window.__r003bComposeSampler=window.__r003bAssay.createComposeSampler();});
 let receivedRaw,receivedObserved;
 const publishTrace=trace=>{if(receivedRaw===trace)return receivedObserved;const after=trace.frames.at(-1),jump={x:parseFloat(after.targets['--sunx2'])-parseFloat(before.targets['--sunx2']),y:parseFloat(after.targets['--sunlift'])-parseFloat(before.targets['--sunlift'])};
  const targetAdoption=trace.targetObserverOverflow?null:trace.events.find(e=>e.type==='body-target-write'&&['--sunlift','--sunx2'].some(key=>e.targets[key]!==before.targets[key]))??null;
  const observed={...trace,identity:subject.identity,stimulus:{kind:frozen?'frozen negative control':'natural IntersectionObserver return after Date-only +30min',frozen,before,paused,jump,nonzeroJump:Math.hypot(jump.x,jump.y)>.5,targetAdoption}};receivedRaw=trace;receivedObserved=observed;deliverMeasurement(onTrace,observed);return observed;
 };
 const live=await startLiveTrace(subject,{durationMs:4200,settledAfter:3200,composeSamples:captureAureole,onTrace:publishTrace});
 await subject.page.evaluate(()=>window.scrollTo(0,0));
 await subject.frame.waitForFunction(()=>!document.querySelector('.c').classList.contains('paused'),{},{timeout:10000});
 const observed=publishTrace(await live.result);
 let aureole=null;
 if(captureAureole){
  const header=await subject.frame.evaluate(()=>window.__r003bComposeSampler.seal());
  if(!Number.isSafeInteger(header?.count)||header.count<0||header.count>24)throw new Error('invalid sealed compose sample count');
  const samples=[];
  for(let i=0;i<header.count;i++){
   const sample=await subject.frame.evaluate(()=>window.__r003bComposeSampler.next());
   publication.publish({kind:'sample',sample}); // before requesting a sibling or writing its pixels
   if(sample?.pixelIndex!==undefined){if(sample.pixelIndex!==i)throw new Error('compose pixel index differs from the fitted sample');sample.pixels=await subject.frame.evaluate(index=>window.__r003bComposeSampler.pixels(index),sample.pixelIndex);}
   samples.push(sample);
  }
  aureole={...header,samples,moduleIdentity};aureole.result=publication.publish({kind:'series',series:aureole});aureole.publication=publication.snapshot();
 }
 const result={...observed,...(aureole?{aureole}:{})};deliverMeasurement(onTrace,result);return result;
 }catch(error){if(publication)error.measurementPublication=publication.incomplete(error);throw error;}
 finally{try{await subject.frame.evaluate(()=>{delete window.__r003bComposeSampler;window.__r003bTargetWrites?.dispose();const disposed=window.__r003bPublication?.dispose();delete window.__r003bPublication;window.__r003bPublicationBootstrap?.dispose();delete window.__r003bPublicationBootstrap;if(disposed&&disposed.restored!==true)throw new Error('publication observer ownership changed during cleanup');});}catch(error){if(publication)error.measurementPublication=publication.incomplete(error);throw error;}}
}
async function sampleClockSeek(subject,{onTrace}={}){
 if(typeof onTrace!=='function')throw new Error('clock-seek acquisition requires a synchronous measurement sink');
 await ready(subject);await rafDelay(subject.frame,2700);
 const before=await subject.frame.evaluate(q.readCentresInPage);let trace,event,observed;
 const publish=()=>{if(!trace||!event)return;if(!observed){observed={...trace,identity:subject.identity,stimulus:{kind:'SalahClock.set explicit scene seek',before,event}};deliverMeasurement(onTrace,observed);}return observed;};
 const live=await startLiveTrace(subject,{durationMs:3500,onTrace:value=>{trace=value;publish();}});
 event=await subject.frame.evaluate(()=>{const before=performance.now(),from=window.SalahNativeSkyHost.capture(false).utcMs,result=window.SalahClock.set({utcMs:from+6*60*60*1000,rate:0});return {before,after:performance.now(),from,result,classes:document.querySelector('.c').className};});publish();
 trace=await live.result;return publish();
}
function firstPaintScript(){
 return {content:`(()=>{const read=${q.readCentresInPage.toString()};const state=window.__r003bFirstPaint={frames:[],completed:false};let visibleAt=null;function step(t){try{const f=read();if(!f.classes.includes('sky-pending')){if(visibleAt===null)visibleAt=t;state.frames.push({...f,t,elapsedMs:t-visibleAt,settled:t-visibleAt>=2500});}}catch{}if(visibleAt!==null&&t-visibleAt>=2900)state.completed=true;else requestAnimationFrame(step);}requestAnimationFrame(step);})()`};
}
async function readFirstPaint(subject){
 await subject.frame.waitForFunction(()=>window.__r003bFirstPaint?.completed,{}, {timeout:45000});
 const data=await subject.frame.evaluate(()=>window.__r003bFirstPaint);return {schema:'r003b-s2-trace/1',clock:'native-performance-and-rAF',fixture:'pre-navigation first-paint native rAF sampler',identity:subject.identity,...data};
}
function adjudicateBaselinePeak({maxRawResidual,ratio,cadence,missing=[]}){
 if(maxRawResidual>.5||ratio>1.2)return {verdict:'FAIL',reason:maxRawResidual>.5?'observed raw rounded-model residual exceeds0.5px':'observed timing-only peak exceeds the upper20% bound (PROPOSED measurement clarification)'};
 if(missing.length||!Number.isFinite(maxRawResidual))return {verdict:'NOT RUN',reason:missing.join('; ')||'missing raw rounded-model observations'};
 if(!Number.isFinite(ratio))return {verdict:'INCONCLUSIVE',reason:'no nonzero vertical timing-only peak was established'};
 if(cadence.verdict!=='PASS')return {verdict:cadence.verdict,reason:'sampled timing peak cannot qualify continuous peak/curve coverage: '+cadence.reason};
 if(ratio<.8)return {verdict:'FAIL',reason:'complete admitted capture is below the lower20% timing-only peak bound (PROPOSED measurement clarification)'};
 return {verdict:'PASS',reason:'raw exact rounded model and timing-only peak qualified separately with complete native cadence (PROPOSED measurement clarification)'};
}
function assessBaselineCurve(trace){
 const admitted=q.traceAdmission(trace);if(!admitted.bound)return {verdict:'NOT RUN',reason:admitted.globalProblems.join('; ')};
 const s=trace.stimulus,validTarget=p=>p&&Number.isFinite(p.y)&&(p.x===undefined||Number.isFinite(p.x));if(!validTarget(s?.start)||!validTarget(s?.end)||!Number.isFinite(s.jump))return {verdict:'NOT RUN',reason:'missing exact synthetic targets'};
 const missing=admitted.problems.slice(),observed=[],modes=new Set(),d0=q.exactTargets(s.start).static,d1=q.exactTargets(s.end).static;let maxResidual=0,peakRaw=0,peakTimingOnly=0,atPeak=0;
 for(const u of admitted.units){if(!u.timed||!u.body)continue;const f=u.frame;if(!Number.isFinite(f.elapsedMs)||typeof f.reduced!=='boolean'){missing.push('missing elapsed stimulus or motion-mode observation');continue;}const optics=Object.values(u.optics).filter(o=>o.displayed);if(!optics.length){missing.push('no displayed baseline optic observation');continue;}
  const model=q.exactModel({start:s.start,end:s.end,time:f.elapsedMs,reduced:f.reduced}),op=f.reduced?1:q.cubicProgress(f.elapsedMs,1100,'linear');observed.push(f);modes.add(f.reduced);
  for(const o of optics){const ex=o.x-u.body.x,ey=o.y-u.body.y;maxResidual=Math.max(maxResidual,Math.hypot(ex-model.error.x,ey-model.error.y));peakRaw=Math.max(peakRaw,Math.hypot(ex,ey));const timingY=ey-(d0.y+op*(d1.y-d0.y));if(Math.abs(timingY)>peakTimingOnly){peakTimingOnly=Math.abs(timingY);atPeak=f.elapsedMs;}}
 }
 const first=observed[0],last=observed.at(-1);if(!first||first.elapsedMs>1000/30+1||last.elapsedMs<2500)missing.push('missing initial or settled synthetic timing window');if(modes.size!==1)missing.push('missing or inconsistent motion-mode inputs');
 const ideal=first?Math.abs(s.jump)*(first.reduced?1:q.cubicProgress(1100,1100,'linear')-q.cubicProgress(1100,2400,'ease')):null,ratio=ideal&&modes.size===1?peakTimingOnly/ideal:null,cadence=admitted.problems.length?{verdict:'NOT RUN',reason:'whole-trace coverage is incomplete'}:q.captureCadence(trace.frames);
 return {...adjudicateBaselinePeak({maxRawResidual:maxResidual,ratio,cadence,missing}),maxRawResidual:maxResidual,peakRaw,peakTimingOnly,idealTimingPeak:ideal,timingPeakRatio:ratio,timingPeakMs:atPeak,cadence,coverageProblems:[...new Set(missing)]};
}
function assessNaturalStimulus(trace,{baseline=false}={}){
 const admitted=q.traceAdmission(trace);if(!admitted.bound)return {verdict:'NOT RUN',reason:admitted.globalProblems.join('; ')};const missing=admitted.problems.slice(),before=trace.stimulus?.before,jump=trace.stimulus?.jump,bodyUnits=admitted.units.filter(u=>u.timed&&u.body),last=bodyUnits.at(-1);
 if(!q.readablePoint(before?.body)||!q.readablePoint(jump)||!last)return {verdict:'NOT RUN',reason:'missing natural initial/returned body or target observations'};
 if(!trace.stimulus.nonzeroJump)return {verdict:'INCONCLUSIVE',reason:'natural return did not establish a nonzero target change'};
 const middle=bodyUnits.filter(u=>Math.hypot(u.body.x-before.body.x,u.body.y-before.body.y)>.25&&Math.hypot(u.body.x-last.body.x,u.body.y-last.body.y)>.25),eased=middle.length>=2&&!middle.some(u=>/(?:^|\s)(?:fast|sky-initializing)(?:\s|$)/.test(u.frame.classes));
 const adoption=trace.stimulus.targetAdoption;if(adoption?.type!=='body-target-write'||!Number.isFinite(adoption.t))return {verdict:eased?'NOT RUN':'INCONCLUSIVE',reason:eased?'native body target-write event was not observed':'target changed but an eased presented-body path was not observed'};
 if(!baseline)return {verdict:missing.length?'NOT RUN':eased?'PASS':'INCONCLUSIVE',reason:missing.length?missing.join('; '):eased?'nonzero observed target write and intermediate native body centres establish an eased return':'target changed but an eased presented-body path was not observed',intermediateFrames:middle.length};
 const initial=before.optics?.sunhalo;if(!q.readablePoint(initial)||!Number.isFinite(initial.opacity)||initial.displayed!==true)return {verdict:'NOT RUN',reason:'missing initial displayed halo reference for raw static displacement'};
 const observed=[];for(const u of bodyUnits){if(u.frame.t<adoption.t)continue;if(!u.optics.sunhalo?.displayed||typeof u.frame.reduced!=='boolean'){missing.push('missing displayed halo or motion-mode observation');continue;}observed.push(u);}
 const firstChanged=observed[0],settled=observed.findLast(u=>u.frame.t-adoption.t>=2500);if(!firstChanged||!settled)return {verdict:'NOT RUN',reason:'missing readable natural initial/settled halo references'};
 const modes=new Set(observed.map(u=>u.frame.reduced)),d0=initial.y-before.body.y,d1=settled.optics.sunhalo.y-settled.body.y;let peak=0,rawResidual=0;
 for(const u of observed){const f=u.frame,t=f.t-adoption.t,progress=f.reduced?1:q.cubicProgress(t,1100,'linear'),raw=u.optics.sunhalo.y-u.body.y,timing=raw-(d0+progress*(d1-d0));peak=Math.max(peak,Math.abs(timing));const prediction=d0+progress*(d1-d0)+q.timingOnly({jump:jump.y,time:t,reduced:f.reduced});rawResidual=Math.max(rawResidual,Math.abs(raw-prediction));}
 const expected=Math.abs(jump.y)*(firstChanged.frame.reduced?1:.2423521601),ratio=expected&&modes.size===1?peak/expected:null,cadence=admitted.problems.length?{verdict:'NOT RUN',reason:'whole-trace coverage is incomplete'}:q.captureCadence(trace.frames);if(firstChanged.frame.t-adoption.t>1000/30+1)missing.push('missing initial natural timing window after the observed target write');if(modes.size!==1)missing.push('inconsistent motion-mode inputs');
 const result=adjudicateBaselinePeak({maxRawResidual:rawResidual,ratio,cadence,missing});if(result.verdict==='PASS'&&!eased){result.verdict='INCONCLUSIVE';result.reason='target changed but an eased presented-body path was not observed';}
 return {...result,intermediateFrames:middle.length,peakTimingOnly:peak,expectedTimingPeak:expected,ratio,maxRawResidual:rawResidual,cadence,coverageProblems:[...new Set(missing)]};
}
function sourceBoundClipIdentity(subject,fixture,nonce){
 if(!/^[a-f0-9]{40,64}$/.test(subject.identity?.commit??'')||!/^[a-f0-9]{40,64}$/.test(subject.identity?.tree??'')||!/^[a-f0-9]{64}$/.test(subject.identity?.runtimeDigest??''))throw new Error('clip requires exact commit, tree and runtime digest');
 return {schema:'r003b-s2-native-clip/1',identity:subject.identity,fixture,nonce,clock:'native-performance-and-rAF',codec:'ffv1',capture:'Windows gdigrab; fresh recording; never Playwright recordVideo'};
}
function assessClipAcquisition({codecOkay,cadence,nativeCadence,hostCadence,markerMatch}){
 const results=[cadence,nativeCadence,hostCadence,markerMatch];
 if(results.some(x=>x?.verdict==='FAIL'))return {verdict:'FAIL',reason:results.filter(x=>x?.verdict==='FAIL').map(x=>x.reason??'capture criterion failed').join('; ')};
 if(results.some(x=>!x||x.verdict==='NOT RUN'))return {verdict:'NOT RUN',reason:'required video, native/host cadence or decoded marker observations are missing'};
 return {verdict:codecOkay&&results.every(x=>x?.verdict==='PASS')?'PASS':'INCONCLUSIVE',reason:'fresh lossless video with decoded nonce/index/native-time custody; viewing remains OWNER'};
}
async function revertAnchorOnly(subject){
 return subject.frame.evaluate(()=>{
  const original=paintSolarPresentation.toString();let source=original.replace('setProperty("--sunvx",sunX2)','setProperty("--sunvx",(sunX2Px/325*100).toFixed(1)+"%")').replace('setProperty("--sunvy",sunLift)','setProperty("--sunvy",(sunLiftPx/530*100).toFixed(1)+"%")');
  if(source===original||!source.includes('sunLiftPx/530')||!source.includes('sunX2Px/325'))throw new Error('anchor-reversion control does not match actual B writer');
  window.__r003bRetainedSolarWriter=paintSolarPresentation;paintSolarPresentation=(0,eval)('('+source+')');
  paint(atmosphere(model()));return {control:'only the two authored anchor writes restored to parent representation',source,original,at:performance.now()};
 });
}
async function aureolePublicationScript(){
 const module=await import(require('node:url').pathToFileURL(path.join(__dirname,'r003b_s2_aureole.mjs')).href);
 return {content:'('+module.installPublicationBeforeNavigation.toString()+')('+JSON.stringify({observerSource:module.observeCanvasPublications.toString(),identifierSource:module.frameIdentifier.toString()})+');'};
}
async function loadAureoleModule(subject){
 const file=path.join(__dirname,'r003b_s2_aureole.mjs'),source=fs.readFileSync(file,'utf8');
 const moduleIdentity={path:'tools/qa/r003b_s2_aureole.mjs',sha256:digest(source)};
 await subject.frame.evaluate(async source=>{
  source=source.replaceAll("'../../real-sky/", "'"+new URL('/real-sky/',location.href).href);
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));try{window.__r003bAssay=await import(url);if(!window.__r003bPublication)throw new Error('pre-navigation publication observer unavailable: '+(window.__r003bPublicationSetupError??'not installed'));}finally{URL.revokeObjectURL(url);}
 },source);
 await subject.frame.waitForFunction(()=>window.__r003bPublication?.read(window.realSkyFrame?.()).verdict==='PASS',{}, {timeout:60000});
 return moduleIdentity;
}
async function assayAureole(subject,{onObservation,publicationTimeoutMs=60000}={}){
 if(typeof onObservation!=='function')throw new Error('aureole acquisition requires a synchronous failure sink');
 let moduleIdentity,before,recompose,freshStart,qualifiers;const observations=[];
 const publication=createMeasurementPublication({adjudicate:value=>value.kind==='published'?qualifiers.qualifyPublishedFit(value.record):value.kind==='fresh'?qualifiers.qualifyAssay(value.record):value.result,sink:result=>{observations.push(result);return onObservation(result);}});
 try{
  qualifiers=await loadAureoleQualifiers();
  await ready(subject,{refined:true});await rafDelay(subject.frame,3000);moduleIdentity=await loadAureoleModule(subject);
  before=await subject.frame.evaluate(()=>window.__r003bAssay.assayCurrentCanvas());
  const beforeResult=publication.publish({kind:'published',record:before});
  const composeStart=await subject.frame.evaluate(()=>{window.__r003bComposeFrame=window.realSkyFrame();const state=window.realSkyState(),start={beforeRenders:state.renders,beforeDraws:state.presentationDraws,beforeSkips:state.presentationSkips,writeSequenceBefore:window.__r003bPublication.sequence,at:performance.now()};window.SalahRealSky.compose();return start;});
  await subject.frame.waitForFunction(start=>{const s=window.realSkyState();return window.realSkyFrame()!==window.__r003bComposeFrame||s.presentationDraws>start.beforeDraws||s.presentationSkips>start.beforeSkips;},composeStart,{timeout:publicationTimeoutMs});
  recompose=await subject.frame.evaluate(start=>{const state=window.realSkyState();return {...start,afterRenders:state.renders,sameFrame:window.__r003bComposeFrame===window.realSkyFrame(),writeSequenceAfter:window.__r003bPublication.sequence,observation:window.__r003bAssay.assayCurrentCanvas()};},composeStart);
  const recomposeResult=publication.publish({kind:'published',record:recompose.observation});
  freshStart=await subject.frame.evaluate(()=>{window.__r003bBeforeFresh=window.realSkyFrame();const beforeRenders=window.realSkyState().renders,beforeFrameId=window.__r003bAssay.frameIdentifier(window.__r003bBeforeFresh),beforeWriteSequence=window.__r003bPublication.sequence;window.SalahRealSky.request(true);return {beforeRenders,beforeFrameId,beforeWriteSequence,at:performance.now()};});
  await subject.frame.waitForFunction(n=>window.realSkyState().renders>n&&window.realSkyFrame()!==window.__r003bBeforeFresh,freshStart.beforeRenders,{timeout:publicationTimeoutMs});
  const wanted=await subject.frame.evaluate(()=>{window.__r003bWantedPublication=window.realSkyFrame();return {frameId:window.__r003bAssay.frameIdentifier(window.__r003bWantedPublication),renders:window.realSkyState().renders};});
  await subject.frame.waitForFunction(()=>window.realSkyFrame()!==window.__r003bWantedPublication||window.__r003bPublication.read(window.__r003bWantedPublication).verdict==='PASS',{}, {timeout:publicationTimeoutMs});
  const after=await subject.frame.evaluate(()=>{
   if(window.realSkyFrame()!==window.__r003bWantedPublication)throw new Error('fresh accepted frame superseded before its canvas publication');
   const measured=window.__r003bAssay.assayCurrentCanvas();if(!measured.presentationMatchesAccepted)throw new Error('fresh pixel readback has no matching canvas publication');
   return {...measured,fresh:{afterRenders:window.realSkyState().renders,sameFrame:window.__r003bBeforeFresh===window.realSkyFrame(),frameId:measured.frameId,writeSequence:measured.publication.writeSequence,at:performance.now()}};
  });
  const freshAccepted={...freshStart,...after.fresh},freshResult=publication.publish({kind:'fresh',record:{...after,freshAccepted}});
  const controls=[beforeResult,recomposeResult,freshResult];if(!recompose.sameFrame||recompose.afterRenders!==recompose.beforeRenders)controls.push({verdict:'NOT RUN',reason:'recompose-only control did not retain exactly the same accepted frame'});
  const order=['FAIL','NOT RUN','INCONCLUSIVE','PASS'],result={verdict:order.find(v=>controls.some(c=>c.verdict===v)),reason:controls.map(c=>c.reason).join('; '),routed:[...new Set(controls.flatMap(c=>c.routed?[c.routed]:[]))]};
  const delta=(a,b)=>a?.offset&&b?.offset?{x:b.offset.x-a.offset.x,y:b.offset.y-a.offset.y,normChange:b.offset.norm-a.offset.norm}:null;
  const delivered=publication.publish({kind:'result',result});return {before,beforeResult,recompose,recomposeResult,after,freshAccepted,freshResult,wanted,comparison:{recompose:delta(before,recompose.observation),fresh:delta(before,after)},result:delivered,publication:publication.snapshot(),moduleIdentity,identity:subject.identity};
 }catch(e){const receipt=publication.incomplete(e),incomplete='fresh accepted-frame publication/readback incomplete: '+String(e.message||e),result=publication.resolve({verdict:'NOT RUN',reason:incomplete});return {before,recompose,freshStart,observations,result,publication:receipt,completion:{status:'INCOMPLETE',reason:incomplete},moduleIdentity,identity:subject.identity};}
 finally{try{await subject.frame.evaluate(()=>{const disposed=window.__r003bPublication?.dispose();delete window.__r003bPublication;delete window.__r003bBeforeFresh;delete window.__r003bWantedPublication;delete window.__r003bComposeFrame;window.__r003bPublicationBootstrap?.dispose();delete window.__r003bPublicationBootstrap;if(disposed&&disposed.restored!==true)throw new Error('publication observer ownership changed during cleanup');});}catch(error){error.measurementPublication=publication.incomplete(error);throw error;}}
}
async function startNativeClip(subject,{outputDir,ffmpeg,ffprobe,fps=60,fixture,headed,onObservation}){
 const publication=createMeasurementPublication({adjudicate:assessClipAcquisition,sink:onObservation});
 if(process.platform!=='win32')throw new Error('native clip acquisition requires the Windows host');
 if(!headed||!ffmpeg||!ffprobe)throw new Error('clips require --headed --capture-ffmpeg and --capture-ffprobe');
 if(!Number.isFinite(fps)||fps<30)throw new Error('capture FPS must be at least30');
 const nonce=crypto.randomBytes(10).toString('hex'),binding=sourceBoundClipIdentity(subject,fixture,nonce),title='R003B_S2_'+nonce;
 let proc=null,finished=null,exit=null,closed=false,spawnError=null,disposed=false,stderr='';
 async function dispose(){if(disposed)return null;disposed=true;return subject.page.evaluate(clipPixels.disposePanelMarker);}
 async function stopProcess(graceful=false){
  if(!proc||closed)return;let timer;
  if(graceful&&!proc.stdin.destroyed)proc.stdin.end('q\n');else proc.kill();
  try{await Promise.race([finished,new Promise((_,reject)=>{timer=setTimeout(()=>{proc.kill();reject(new Error('FFmpeg capture did not terminate before deadline'));},graceful?10000:3000);})]);}finally{clearTimeout(timer);}
 }
 async function abort(){try{await dispose();}catch{}finally{await stopProcess();}}
 try{
  await subject.page.evaluate(title=>{document.title=title;const p=document.querySelector('#r003b-capture-binding')??Object.assign(document.createElement('div'),{id:'r003b-capture-binding'});p.style.cssText='position:fixed;left:350px;top:5px;font:12px monospace;color:#fff;background:#000;z-index:2147483647';p.textContent=title;document.body.append(p);},title);
  await subject.page.evaluate(clipPixels.installPanelMarker,{nonce,encodeSource:clipPixels.encodePanelMarker.toString(),drawSource:clipPixels.drawPanelMarker.toString()});
  await subject.page.waitForFunction(()=>window.__r003bClipMarker?.log.length>=2,{}, {timeout:5000});
  const ownedWindow=await clipPixels.waitForOwnedWindow({title,readWindows:async remaining=>{
   const value=await execFileAsync('powershell',['-NoProfile','-NonInteractive','-Command','Get-Process | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object Id,MainWindowTitle | ConvertTo-Json -Compress'],{encoding:'utf8',timeout:Math.min(2000,Math.max(1,Math.floor(remaining))),maxBuffer:1024*1024,windowsHide:true});
   return value.stdout.trim()?JSON.parse(value.stdout):[];
  }});
  const filename=path.join(outputDir,'native-'+nonce+'.mkv');if(fs.existsSync(filename))throw new Error('refusing stale native clip output');
  const args=['-hide_banner','-nostats','-f','gdigrab','-framerate',String(fps),'-draw_mouse','0','-i','title='+ownedWindow.MainWindowTitle,'-an','-c:v','ffv1','-level','3','-pix_fmt','bgr0','-fps_mode','passthrough',filename];
  proc=spawn(ffmpeg,args,{stdio:['pipe','ignore','pipe'],windowsHide:true});proc.stderr.on('data',b=>{stderr=(stderr+b).slice(-20000);});proc.stdin.on('error',e=>{spawnError=e;});
  proc.on('error',e=>{spawnError=e;});finished=new Promise(resolve=>proc.once('close',code=>{exit=code;closed=true;resolve(code);}));
  await subject.page.waitForTimeout(750);if(spawnError||closed)throw spawnError??new Error('FFmpeg capture ended before stimulus: '+stderr);
  const hostStart=await subject.page.evaluate(()=>({t:performance.now(),count:window.__r003bFrames?.length??0}));
  const observeTrace=trace=>publication.publish({nativeCadence:clipPixels.assessPanelCadence(trace.frames)});
  return {observeTrace,async finish(trace){try{
   observeTrace(trace);
   await stopProcess(true);
   if(spawnError||exit!==0||!fs.existsSync(filename))throw spawnError??new Error('FFmpeg capture failed: '+stderr);
   const hostEnd=await subject.page.evaluate(()=>({t:performance.now(),frames:window.__r003bFrames??[],paintLog:window.__r003bClipMarker?.log??[]}));
   const nativeCadence=clipPixels.assessPanelCadence(trace.frames),hostFrames=hostEnd.frames.slice(hostStart.count),hostCadence=clipPixels.assessPanelCadence(hostFrames.map(f=>f.hostTime??f.t));
   const frameAdmission=clipPixels.createClipFrameAdmission({nonce,hostFrames:hostEnd.frames,paintLog:hostEnd.paintLog});
   publication.publish({nativeCadence,hostCadence,markerMatch:frameAdmission.current()});
   await dispose();
   const probe=JSON.parse(execFileSync(ffprobe,['-v','error','-select_streams','v:0','-show_streams','-show_frames','-show_entries','stream=codec_name,width,height,pix_fmt:frame=best_effort_timestamp_time,pkt_duration_time','-of','json',filename],{encoding:'utf8',timeout:20000,maxBuffer:20*1024*1024}));
   const pts=probe.frames.map(f=>Number(f.best_effort_timestamp_time)*1000),cadence=q.captureCadence(pts);
   const codecOkay=probe.streams?.[0]?.codec_name==='ffv1';
   publication.publish({codecOkay,cadence,nativeCadence,hostCadence});
   const decodedFrames=await clipPixels.decodeClipFrames({ffmpeg,filename,probe,onFrame:frame=>publication.publish({codecOkay,cadence,nativeCadence,hostCadence,markerMatch:frameAdmission.accept(frame)})});
   const markerMatch=clipPixels.qualifyClipFrames({nonce,decodedFrames,hostFrames:hostEnd.frames,paintLog:hostEnd.paintLog,traceFrames:trace.frames});const result=publication.publish({codecOkay,cadence,nativeCadence,hostCadence,markerMatch});
   const markerFile=path.join(outputDir,'markers-'+nonce+'.json'),markerBytes=Buffer.from(JSON.stringify({schema:'r003b-s2-video-markers/1',nonce,identity:subject.identity,fixture,decodedFrames,hostFrames:hostEnd.frames,paintLog:hostEnd.paintLog,result:markerMatch}));
   fs.writeFileSync(markerFile,markerBytes,{flag:'wx'});
   const traceBytes=Buffer.from(JSON.stringify(trace)),traceFile=path.join(outputDir,'trace-'+nonce+'.json');fs.writeFileSync(traceFile,traceBytes,{flag:'wx'});
   const clipHash=crypto.createHash('sha256');for await(const chunk of fs.createReadStream(filename))clipHash.update(chunk);
   const record={...binding,title,filename:path.basename(filename),trace:path.basename(traceFile),markers:path.basename(markerFile),sha256:clipHash.digest('hex'),traceSha256:digest(traceBytes),markersSha256:digest(markerBytes),nativeCadence,cadence,hostCadence,markerMatch,hostStart,hostEnd:{t:hostEnd.t,count:hostEnd.frames.length},probe,...result,publication:publication.snapshot()};
   fs.writeFileSync(path.join(outputDir,'clip-'+nonce+'.json'),JSON.stringify(record,null,2),{flag:'wx'});return record;
  }catch(error){error.measurementPublication=publication.incomplete(error);throw error;}finally{try{await abort();}catch(error){error.measurementPublication=publication.incomplete(error);throw error;}}},abort};
 }catch(e){e.measurementPublication=publication.incomplete(e);await abort();throw e;}
}
module.exports={createMeasurementPublication,deliverMeasurement,loadAureoleQualifiers,ready,rafDelay,installTargetWriteObserver,sampleSynthetic,assessRetarget,startLiveTrace,sampleNatural,sampleClockSeek,firstPaintScript,readFirstPaint,assessBaselineCurve,assessNaturalStimulus,startNativeClip,sourceBoundClipIdentity,assessClipAcquisition,revertAnchorOnly,aureolePublicationScript,assayAureole};
