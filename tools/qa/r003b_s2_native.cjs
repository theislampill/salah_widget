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
async function sampleSynthetic(subject,{jump=20,xJump=0,retarget=false,mutant=null,snap=null,durationMs=retarget?3700:2900}={}){
 await ready(subject);
 const trace=await subject.frame.evaluate(async({reader,jump,xJump,retarget,mutant,snap,durationMs})=>{
  const read=(0,eval)('('+reader+')'),c=document.querySelector('.c');
  const original=paintSolarPresentation;paintSolarPresentation=function(){};
  const forced=document.createElement('style');forced.dataset.r003b='synthetic-only';forced.textContent='.sunhalo,.sundogs,.sunpillar,.godray{opacity:.8!important}';document.head.append(forced);
  const originalClass=c.className,anchorUnits=c.style.getPropertyValue('--sunvy').trim().endsWith('%')?'percentage':'px';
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
  try{
   await new Promise(resolve=>requestAnimationFrame(t=>{started=t;events.push({type:'target',t,x:20+xJump,y:120+jump});target(20+xJump,120+jump);
    function sample(now){const elapsedMs=now-started;
     if(retarget&&!retargeted&&elapsedMs>=700){const before=read(),nextY=retarget==='reverse'?120:110;target(20,nextY);const after=read();events.push({type:'retarget',t:now,elapsedMs,before,after,x:20,y:nextY});lastTarget=elapsedMs;retargeted=true;}
     frames.push({...read(),t:now,elapsedMs,settled:elapsedMs-lastTarget>=2500});
     if(elapsedMs>=durationMs)resolve();else requestAnimationFrame(sample);
    }sample(t);
   }));
  }finally{paintSolarPresentation=original;forced.remove();c.className=originalClass;}
  return {schema:'r003b-s2-trace/1',clock:'native-performance-and-rAF',completed:true,fixture:'synthetic style target; native writer held only for this test',representation,stimulus:{jump,xJump,retarget,snap,mutant,start:{x:20,y:120},end:{x:20+xJump,y:120+jump}},frames,events};
 },{reader:q.readCentresInPage.toString(),jump,xJump,retarget,mutant,snap,durationMs});
 return {...trace,identity:subject.identity};
}
function assessRetarget(trace){
 const event=trace.events?.find(e=>e.type==='retarget');if(!event)return {verdict:'NOT RUN',reason:'missing in-flight retarget event'};
 let discontinuity=0,anchorStartError=0;
 for(const key of ['body',...q.OPTICS]){const a=key==='body'?event.before.body:event.before.optics[key],b=key==='body'?event.after.body:event.after.optics[key];discontinuity=Math.max(discontinuity,Math.hypot(a.x-b.x,a.y-b.y));if(key!=='body')anchorStartError=Math.max(anchorStartError,Math.hypot(b.x-event.after.body.x,b.y-event.after.body.y));}
 const continued=q.assessRegistration(trace);
 return {verdict:continued.verdict==='PASS'&&discontinuity<=.05&&anchorStartError<=.5?'PASS':'FAIL',reason:'same-task before/after retarget centres and subsequent native frames',discontinuity,anchorStartError,continued};
}
async function startLiveTrace(subject,{durationMs=3400,settledAfter=2600,composeSamples=false}={}){
 const result=subject.frame.evaluate(({reader,durationMs,settledAfter,composeSamples})=>new Promise(resolve=>{
  const read=(0,eval)('('+reader+')');window.__r003bLiveSampling=true;const frames=[];let start;
  function step(t){if(start===undefined)start=t;frames.push({...read(),t,elapsedMs:t-start,settled:t-start>=settledAfter});if(composeSamples)window.__r003bComposeSampler.sample(t,t-start);if(t-start>=durationMs){window.__r003bLiveSampling=false;resolve({schema:'r003b-s2-trace/1',clock:'native-performance-and-rAF',completed:true,fixture:'unaltered live painter and native frame clock',frames,events:window.__r003bTargetWrites?.events??[],targetObserverOverflow:window.__r003bTargetWrites?.overflow??false});}else requestAnimationFrame(step);}requestAnimationFrame(step);
 }),{reader:q.readCentresInPage.toString(),durationMs,settledAfter,composeSamples});
 await subject.frame.waitForFunction(()=>window.__r003bLiveSampling===true,{}, {timeout:10000});
 return {result};
}
async function sampleNatural(subject,{frozen=false,captureAureole=false,onTrace=()=>{}}={}){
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
 const live=await startLiveTrace(subject,{durationMs:4200,settledAfter:3200,composeSamples:captureAureole});
 await subject.page.evaluate(()=>window.scrollTo(0,0));
 await subject.frame.waitForFunction(()=>!document.querySelector('.c').classList.contains('paused'),{},{timeout:10000});
 const trace=await live.result,after=trace.frames.at(-1);
 const jump={x:parseFloat(after.targets['--sunx2'])-parseFloat(before.targets['--sunx2']),y:parseFloat(after.targets['--sunlift'])-parseFloat(before.targets['--sunlift'])};
 const targetAdoption=trace.targetObserverOverflow?null:trace.events.find(e=>e.type==='body-target-write'&&['--sunlift','--sunx2'].some(key=>e.targets[key]!==before.targets[key]))??null;
 const observed={...trace,identity:subject.identity,stimulus:{kind:frozen?'frozen negative control':'natural IntersectionObserver return after Date-only +30min',frozen,before,paused,jump,nonzeroJump:Math.hypot(jump.x,jump.y)>.5,targetAdoption}};
 onTrace(observed);
 const aureole=captureAureole?await subject.frame.evaluate(()=>{const samples=window.__r003bComposeSampler.finish();return {...samples,result:window.__r003bAssay.qualifyComposeSamples(samples)};}):null;
 return {...observed,...(aureole?{aureole:{...aureole,moduleIdentity}}:{})};
 }finally{await subject.frame.evaluate(()=>{delete window.__r003bComposeSampler;window.__r003bTargetWrites?.dispose();const disposed=window.__r003bPublication?.dispose();delete window.__r003bPublication;window.__r003bPublicationBootstrap?.dispose();delete window.__r003bPublicationBootstrap;if(disposed&&disposed.restored!==true)throw new Error('publication observer ownership changed during cleanup');});}
}
async function sampleClockSeek(subject){
 await ready(subject);await rafDelay(subject.frame,2700);
 const before=await subject.frame.evaluate(q.readCentresInPage),live=await startLiveTrace(subject,{durationMs:3500});
 const event=await subject.frame.evaluate(()=>{const before=performance.now(),from=window.SalahNativeSkyHost.capture(false).utcMs,result=window.SalahClock.set({utcMs:from+6*60*60*1000,rate:0});return {before,after:performance.now(),from,result,classes:document.querySelector('.c').className};});
 const trace=await live.result;return {...trace,identity:subject.identity,stimulus:{kind:'SalahClock.set explicit scene seek',before,event}};
}
function firstPaintScript(){
 return {content:`(()=>{const read=${q.readCentresInPage.toString()};const state=window.__r003bFirstPaint={frames:[],completed:false};let visibleAt=null;function step(t){try{const f=read();if(!f.classes.includes('sky-pending')){if(visibleAt===null)visibleAt=t;state.frames.push({...f,t,elapsedMs:t-visibleAt,settled:t-visibleAt>=2500});}}catch{}if(visibleAt!==null&&t-visibleAt>=2900)state.completed=true;else requestAnimationFrame(step);}requestAnimationFrame(step);})()`};
}
async function readFirstPaint(subject){
 await subject.frame.waitForFunction(()=>window.__r003bFirstPaint?.completed,{}, {timeout:45000});
 const data=await subject.frame.evaluate(()=>window.__r003bFirstPaint);return {schema:'r003b-s2-trace/1',clock:'native-performance-and-rAF',fixture:'pre-navigation first-paint native rAF sampler',identity:subject.identity,...data};
}
function assessBaselineCurve(trace){
 const errors=q.traceProblems(trace);if(errors.length)return {verdict:'NOT RUN',reason:errors.join('; ')};
 const s=trace.stimulus;if(!s?.start||!s?.end)return {verdict:'NOT RUN',reason:'missing exact synthetic targets'};
 const first=trace.frames[0];let maxResidual=0,peakRaw=0,peakTimingOnly=0,atPeak=0;
 for(const f of trace.frames){const model=q.exactModel({start:s.start,end:s.end,time:f.elapsedMs,reduced:f.reduced});for(const o of Object.values(f.optics)){const ex=o.x-f.body.x,ey=o.y-f.body.y;maxResidual=Math.max(maxResidual,Math.hypot(ex-model.error.x,ey-model.error.y));peakRaw=Math.max(peakRaw,Math.hypot(ex,ey));const d0=q.exactTargets({...s.start}).static,d1=q.exactTargets({...s.end}).static,op=f.reduced?1:q.cubicProgress(f.elapsedMs,1100,'linear');const timingY=ey-(d0.y+op*(d1.y-d0.y));if(Math.abs(timingY)>peakTimingOnly){peakTimingOnly=Math.abs(timingY);atPeak=f.elapsedMs;}}}
 const ideal=Math.abs(s.jump)*(first.reduced?1:q.cubicProgress(1100,1100,'linear')-q.cubicProgress(1100,2400,'ease'));
 const ratio=ideal?peakTimingOnly/ideal:null;
 return {verdict:maxResidual<=.5&&ratio!==null&&ratio>=.8&&ratio<=1.2?'PASS':'FAIL',reason:'raw exact rounded model checked separately; ±20% applies to timing-only derivation (PROPOSED measurement clarification)',maxRawResidual:maxResidual,peakRaw,peakTimingOnly,idealTimingPeak:ideal,timingPeakRatio:ratio,timingPeakMs:atPeak};
}
function assessNaturalStimulus(trace,{baseline=false}={}){
 const errors=q.traceProblems(trace);if(errors.length)return {verdict:'NOT RUN',reason:errors.join('; ')};
 const before=trace.stimulus?.before,last=trace.frames.at(-1),jump=trace.stimulus?.jump;
 if(!before||!jump||!trace.stimulus.nonzeroJump)return {verdict:'INCONCLUSIVE',reason:'natural return did not establish a nonzero target change'};
 const middle=trace.frames.filter(f=>Math.hypot(f.body.x-before.body.x,f.body.y-before.body.y)>.25&&Math.hypot(f.body.x-last.body.x,f.body.y-last.body.y)>.25);
 if(middle.length<2||middle.some(f=>/(?:^|\s)(?:fast|sky-initializing)(?:\s|$)/.test(f.classes)))return {verdict:'INCONCLUSIVE',reason:'target changed but an eased presented-body path was not observed'};
 const adoption=trace.stimulus.targetAdoption;if(adoption?.type!=='body-target-write'||!Number.isFinite(adoption.t))return {verdict:'NOT RUN',reason:'native body target-write event was not observed'};
 if(!baseline)return {verdict:'PASS',reason:'nonzero observed target write and intermediate native body centres establish an eased return',intermediateFrames:middle.length};
 const firstChanged=trace.frames.find(f=>f.t>=adoption.t);if(!firstChanged)return {verdict:'INCONCLUSIVE',reason:'no sampled frame after target adoption'};
 const reduced=firstChanged.reduced,d0=before.optics.sunhalo.y-before.body.y,d1=last.optics.sunhalo.y-last.body.y;let peak=0,rawResidual=0;
 for(const f of trace.frames){if(f.t<adoption.t)continue;const t=f.t-adoption.t,progress=reduced?1:q.cubicProgress(t,1100,'linear'),raw=f.optics.sunhalo.y-f.body.y,timing=raw-(d0+progress*(d1-d0));peak=Math.max(peak,Math.abs(timing));const prediction=d0+progress*(d1-d0)+q.timingOnly({jump:jump.y,time:t,reduced});rawResidual=Math.max(rawResidual,Math.abs(raw-prediction));}
 const expected=Math.abs(jump.y)*(reduced?1:.2423521601),ratio=expected?peak/expected:null;
 return {verdict:ratio!==null&&ratio>=.8&&ratio<=1.2&&rawResidual<=.5?'PASS':'FAIL',reason:'natural raw curve and separate timing-only baseline lead; no snapped path substituted',intermediateFrames:middle.length,peakTimingOnly:peak,expectedTimingPeak:expected,ratio,maxRawResidual:rawResidual};
}
function sourceBoundClipIdentity(subject,fixture,nonce){
 if(!/^[a-f0-9]{40,64}$/.test(subject.identity?.commit??'')||!/^[a-f0-9]{40,64}$/.test(subject.identity?.tree??'')||!/^[a-f0-9]{64}$/.test(subject.identity?.runtimeDigest??''))throw new Error('clip requires exact commit, tree and runtime digest');
 return {schema:'r003b-s2-native-clip/1',identity:subject.identity,fixture,nonce,clock:'native-performance-and-rAF',codec:'ffv1',capture:'Windows gdigrab; fresh recording; never Playwright recordVideo'};
}
function assessClipAcquisition({codecOkay,cadence,nativeCadence,hostCadence,markerMatch}){
 const results=[cadence,nativeCadence,hostCadence,markerMatch];
 if(results.some(x=>x?.verdict==='FAIL'))return {verdict:'FAIL',reason:results.filter(x=>x?.verdict==='FAIL').map(x=>x.reason??'capture criterion failed').join('; ')};
 if(!markerMatch)return {verdict:'NOT RUN',reason:'decoded video markers were not matched to the live panel log'};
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
async function assayAureole(subject,{onObservation=()=>{},publicationTimeoutMs=60000}={}){
 let moduleIdentity,before,recompose,freshStart;const observations=[],observe=result=>{observations.push(result);onObservation(result);};
 try{
  await ready(subject,{refined:true});await rafDelay(subject.frame,3000);moduleIdentity=await loadAureoleModule(subject);
  before=await subject.frame.evaluate(()=>window.__r003bAssay.assayCurrentCanvas());
  const beforeResult=await subject.frame.evaluate(record=>window.__r003bAssay.qualifyPublishedFit(record),before);observe(beforeResult);
  const composeStart=await subject.frame.evaluate(()=>{window.__r003bComposeFrame=window.realSkyFrame();const state=window.realSkyState(),start={beforeRenders:state.renders,beforeDraws:state.presentationDraws,beforeSkips:state.presentationSkips,writeSequenceBefore:window.__r003bPublication.sequence,at:performance.now()};window.SalahRealSky.compose();return start;});
  await subject.frame.waitForFunction(start=>{const s=window.realSkyState();return window.realSkyFrame()!==window.__r003bComposeFrame||s.presentationDraws>start.beforeDraws||s.presentationSkips>start.beforeSkips;},composeStart,{timeout:publicationTimeoutMs});
  recompose=await subject.frame.evaluate(start=>{const state=window.realSkyState();return {...start,afterRenders:state.renders,sameFrame:window.__r003bComposeFrame===window.realSkyFrame(),writeSequenceAfter:window.__r003bPublication.sequence,observation:window.__r003bAssay.assayCurrentCanvas()};},composeStart);
  const recomposeResult=await subject.frame.evaluate(record=>window.__r003bAssay.qualifyPublishedFit(record),recompose.observation);observe(recomposeResult);
  freshStart=await subject.frame.evaluate(()=>{window.__r003bBeforeFresh=window.realSkyFrame();const beforeRenders=window.realSkyState().renders,beforeFrameId=window.__r003bAssay.frameIdentifier(window.__r003bBeforeFresh),beforeWriteSequence=window.__r003bPublication.sequence;window.SalahRealSky.request(true);return {beforeRenders,beforeFrameId,beforeWriteSequence,at:performance.now()};});
  await subject.frame.waitForFunction(n=>window.realSkyState().renders>n&&window.realSkyFrame()!==window.__r003bBeforeFresh,freshStart.beforeRenders,{timeout:publicationTimeoutMs});
  const wanted=await subject.frame.evaluate(()=>{window.__r003bWantedPublication=window.realSkyFrame();return {frameId:window.__r003bAssay.frameIdentifier(window.__r003bWantedPublication),renders:window.realSkyState().renders};});
  await subject.frame.waitForFunction(()=>window.realSkyFrame()!==window.__r003bWantedPublication||window.__r003bPublication.read(window.__r003bWantedPublication).verdict==='PASS',{}, {timeout:publicationTimeoutMs});
  const after=await subject.frame.evaluate(()=>{
   if(window.realSkyFrame()!==window.__r003bWantedPublication)throw new Error('fresh accepted frame superseded before its canvas publication');
   const measured=window.__r003bAssay.assayCurrentCanvas();if(!measured.presentationMatchesAccepted)throw new Error('fresh pixel readback has no matching canvas publication');
   return {...measured,fresh:{afterRenders:window.realSkyState().renders,sameFrame:window.__r003bBeforeFresh===window.realSkyFrame(),frameId:measured.frameId,writeSequence:measured.publication.writeSequence,at:performance.now()}};
  });
  const freshAccepted={...freshStart,...after.fresh},freshResult=await subject.frame.evaluate(({after,freshAccepted})=>window.__r003bAssay.qualifyAssay({...after,freshAccepted}),{after,freshAccepted});
  observe(freshResult);const controls=[beforeResult,recomposeResult,freshResult];if(!recompose.sameFrame||recompose.afterRenders!==recompose.beforeRenders)controls.push({verdict:'NOT RUN',reason:'recompose-only control did not retain exactly the same accepted frame'});
  const order=['FAIL','NOT RUN','INCONCLUSIVE','PASS'],result={verdict:order.find(v=>controls.some(c=>c.verdict===v)),reason:controls.map(c=>c.reason).join('; '),routed:[...new Set(controls.flatMap(c=>c.routed?[c.routed]:[]))]};
  const delta=(a,b)=>a?.offset&&b?.offset?{x:b.offset.x-a.offset.x,y:b.offset.y-a.offset.y,normChange:b.offset.norm-a.offset.norm}:null;
  observe(result);return {before,beforeResult,recompose,recomposeResult,after,freshAccepted,freshResult,wanted,comparison:{recompose:delta(before,recompose.observation),fresh:delta(before,after)},result,moduleIdentity,identity:subject.identity};
 }catch(e){const failures=observations.filter(r=>r.verdict==='FAIL'),incomplete='fresh accepted-frame publication/readback incomplete: '+String(e.message||e),result={verdict:failures.length?'FAIL':'NOT RUN',reason:[...failures.map(r=>r.reason),incomplete].join('; ')};return {before,recompose,freshStart,observations,result,completion:{status:'INCOMPLETE',reason:incomplete},moduleIdentity,identity:subject.identity};}
 finally{await subject.frame.evaluate(()=>{const disposed=window.__r003bPublication?.dispose();delete window.__r003bPublication;delete window.__r003bBeforeFresh;delete window.__r003bWantedPublication;delete window.__r003bComposeFrame;window.__r003bPublicationBootstrap?.dispose();delete window.__r003bPublicationBootstrap;if(disposed&&disposed.restored!==true)throw new Error('publication observer ownership changed during cleanup');});}
}
async function startNativeClip(subject,{outputDir,ffmpeg,ffprobe,fps=60,fixture,headed,onObservation=()=>{}}){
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
  return {async finish(trace){try{
   await stopProcess(true);
   if(spawnError||exit!==0||!fs.existsSync(filename))throw spawnError??new Error('FFmpeg capture failed: '+stderr);
   const hostEnd=await dispose();
   const probe=JSON.parse(execFileSync(ffprobe,['-v','error','-select_streams','v:0','-show_streams','-show_frames','-show_entries','stream=codec_name,width,height,pix_fmt:frame=best_effort_timestamp_time,pkt_duration_time','-of','json',filename],{encoding:'utf8',timeout:20000,maxBuffer:20*1024*1024}));
   const pts=probe.frames.map(f=>Number(f.best_effort_timestamp_time)*1000),cadence=q.captureCadence(pts),nativeCadence=q.captureCadence(trace.frames);
   const codecOkay=probe.streams?.[0]?.codec_name==='ffv1';
   const hostFrames=hostEnd.frames.slice(hostStart.count).filter(f=>Number.isFinite(f.hostTime??f.t));
   const hostCadence=q.captureCadence(hostFrames.map(f=>f.hostTime??f.t));onObservation(assessClipAcquisition({codecOkay,cadence,nativeCadence,hostCadence}));
   const decodedFrames=await clipPixels.decodeClipFrames({ffmpeg,filename,probe});
   const markerMatch=clipPixels.qualifyClipFrames({nonce,decodedFrames,hostFrames:hostEnd.frames,paintLog:hostEnd.paintLog,traceFrames:trace.frames});onObservation(assessClipAcquisition({codecOkay,cadence,nativeCadence,hostCadence,markerMatch}));
   const markerFile=path.join(outputDir,'markers-'+nonce+'.json'),markerBytes=Buffer.from(JSON.stringify({schema:'r003b-s2-video-markers/1',nonce,identity:subject.identity,fixture,decodedFrames,hostFrames:hostEnd.frames,paintLog:hostEnd.paintLog,result:markerMatch}));
   fs.writeFileSync(markerFile,markerBytes,{flag:'wx'});
   const traceBytes=Buffer.from(JSON.stringify(trace)),traceFile=path.join(outputDir,'trace-'+nonce+'.json');fs.writeFileSync(traceFile,traceBytes,{flag:'wx'});
   const clipHash=crypto.createHash('sha256');for await(const chunk of fs.createReadStream(filename))clipHash.update(chunk);
   const record={...binding,title,filename:path.basename(filename),trace:path.basename(traceFile),markers:path.basename(markerFile),sha256:clipHash.digest('hex'),traceSha256:digest(traceBytes),markersSha256:digest(markerBytes),nativeCadence,cadence,hostCadence,markerMatch,hostStart,hostEnd:{t:hostEnd.t,count:hostEnd.frames.length},probe,...assessClipAcquisition({codecOkay,cadence,nativeCadence,hostCadence,markerMatch})};
   fs.writeFileSync(path.join(outputDir,'clip-'+nonce+'.json'),JSON.stringify(record,null,2),{flag:'wx'});return record;
  }finally{await abort();}},abort};
 }catch(e){await abort();throw e;}
}
module.exports={ready,rafDelay,installTargetWriteObserver,sampleSynthetic,assessRetarget,startLiveTrace,sampleNatural,sampleClockSeek,firstPaintScript,readFirstPaint,assessBaselineCurve,assessNaturalStimulus,startNativeClip,sourceBoundClipIdentity,assessClipAcquisition,revertAnchorOnly,aureolePublicationScript,assayAureole};
