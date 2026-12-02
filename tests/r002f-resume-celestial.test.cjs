'use strict';
// Actual authored runtime, with browser event/DOM boundaries contained. The
// native lunar snapshot and shared physical Sun are the current-clock oracles.
// These task-end checks do not claim a browser compositor or real BFCache paint.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./weather-no-timetable-fixture.cjs');
const sourcePath=process.env.R2FA2_RESUME_AUTHORED||path.join(__dirname,'../src/native/index.html');
const source=fs.readFileSync(sourcePath,'utf8');
const copy=value=>JSON.parse(JSON.stringify(value));

async function prepared(){
 const h=await fixture({source});
 const {physicalSkyState}=await import('../real-sky/core/src/sky-state.mjs');
 h.ctx.__currentSun=()=>physicalSkyState({utcMs:h.clock.wall,latDeg:24.47,lonDeg:39.61,heightM:0,temperatureC:10,pressureHpa:0}).sun;
 const events=new Map();let intersect;
 h.ctx.addEventListener=(name,handler)=>{if(!events.has(name))events.set(name,[]);events.get(name).push(handler);};
 h.ctx.IntersectionObserver=class {constructor(handler){intersect=handler;}observe(){}};
 h.run(`window.__resumeOrder=[];window.__geometryUtc=[];window.__solarInputs=[];window.__restored=[];window.__moonCalls=0;window.__previewThrows=false;
  window.SalahNativeSkyHost.cloudLighting=()=>({sun:__currentSun(),utcMs:simNow(),sample:()=>null});
  const __lunarSnapshot=nativeLunarSnapshot;nativeLunarSnapshot=function(date,...args){__geometryUtc.push(date.getTime());return __lunarSnapshot(date,...args);};
  const __solarPaint=paintSolarPresentation;paintSolarPresentation=function(card,a,...args){__solarInputs.push(a.solarElevationDeg);return __solarPaint(card,a,...args);};
  const __resumePrayer=publishResumePrayer;publishResumePrayer=function(...args){try{return __resumePrayer(...args);}finally{__resumeOrder.push('prayer');}};
  const __weatherFacts=publishWeatherFacts;publishWeatherFacts=function(stage){__resumeOrder.push(stage);return __weatherFacts(stage);};
  window.SalahMoonRuntime={request(){__moonCalls++;__resumeOrder.push('moon');return false;},surface(){return null;},observe(){return null;},invalidate(){},finishInitialDocument(){},get state(){return {};}};
  window.SalahSkyPreview={pause(){__resumeOrder.push('preview-pause');},resume(){__resumeOrder.push('preview-resume');__restored.push({utcMs:simNow(),deferred:typeof _skyPresentationDeferred!=='undefined'&&_skyPresentationDeferred,moon:document.querySelector('.moon').getAttribute('transform'),mask:document.querySelector('.moon-mask-geometry').getAttribute('transform'),sun:document.querySelector('.c').style.getPropertyValue('--sunamt'),precip:document.querySelector('.c').dataset.precip,lightning:document.querySelector('.c').dataset.lightning});if(__previewThrows)throw new Error('preview resume fault');},present(){__resumeOrder.push('preview-present');}};
  window.SalahRealSky={pausePresentation(){__resumeOrder.push('refined-pause');}};
  startRenderLoop();`);
 const event=name=>{for(const handler of events.get(name)||[])handler({type:name,persisted:name==='pageshow'});};
 const visibility=state=>{h.ctx.document.visibilityState=state;h.ctx.document.dispatchEvent({type:'visibilitychange'});};
 return {h,hide(route){if(route==='visibility')visibility('hidden');else if(route==='intersection')intersect([{isIntersecting:false}]);else event('pagehide');},
  show(route){if(route==='visibility')visibility('visible');else if(route==='intersection')intersect([{isIntersecting:true}]);else event('pageshow');}};
}

for(const route of ['visibility','intersection','persisted-pageshow'])for(const hiddenMs of [1,8*3600000]){
 test(`current Sun and Moon geometry precede ${route} preview restoration after ${hiddenMs} ms`,async()=>{
  const f=await prepared(),{h}=f;f.hide(route);
  assert.equal(h.select('.c').classList.contains('paused'),true,'the real lifecycle event pauses the card');
  assert.equal(h.rafs.length,0,'hide cancels the pending native frame');
  h.clock.wall+=hiddenMs;h.clock.now+=hiddenMs;
  const moon=copy(h.run('nativeLunarSnapshot(simDate(),lat,lon,SIM)')),sun=h.ctx.__currentSun();
  h.run('__resumeOrder=[];__geometryUtc=[];__solarInputs=[];__restored=[];__moonCalls=0;');
  f.show(route);
  assert.equal(h.rafs.length,1,'restoration schedules exactly one native frame without running it');
  const record=copy(h.run('({order:__resumeOrder,geometryUtc:__geometryUtc,solar:__solarInputs,restored:__restored,moonCalls:__moonCalls,deferred:typeof _skyPresentationDeferred!="undefined"&&_skyPresentationDeferred})'));
  assert(record.geometryUtc.includes(h.clock.wall),'resume produces geometry at the current UTC even within the same local minute');
  assert(record.solar.includes(sun.altDeg),'resume publishes the shared current physical Sun');
  assert.equal(record.restored.length,1,'a fresh preview is requested in the restoring task');
  assert.equal(record.restored[0].deferred,true,'the designated resume preview runs inside the geometry publication guard');
  assert.equal(record.restored[0].moon,moon.transform);assert.equal(record.restored[0].mask,moon.transform);
  assert.equal(record.restored[0].sun,Math.max(0,Math.min(1,(sun.altDeg+1.5)/7)).toFixed(3));
  assert.equal(record.moonCalls,1,'the geometry-only stage must not dispatch a second Moon request');
  assert(record.order.indexOf('prayer')<record.order.indexOf('resume-before-exposure'));
  assert(record.order.indexOf('resume-before-exposure')<record.order.indexOf('moon'));
  assert(record.order.indexOf('moon')<record.order.indexOf('preview-resume'));
  assert.equal(record.order.at(-1),'resume-final','the weather-fact final fence survives the new celestial stages');
  assert.equal(record.deferred,false,'the publication guard is released before the restoring task returns');
  assert.equal(h.select('.c').classList.contains('sky-resuming'),false);
  if(hiddenMs>30000){assert.equal(record.restored[0].precip,'off');assert.equal(record.restored[0].lightning,'off');}
 });
}

test('hiding pauses both sky presenters without moving factual ownership into a renderer',async()=>{
 const f=await prepared();f.h.run('__resumeOrder=[];');f.hide('visibility');
 const calls=copy(f.h.run('__resumeOrder'));
 assert.equal(calls.filter(x=>x==='preview-pause').length,1);assert.equal(calls.filter(x=>x==='refined-pause').length,1);
 f.hide('visibility');assert.deepEqual(copy(f.h.run('__resumeOrder')),calls,'duplicate hidden notifications do not repeat renderer pause');
});

test('a preview resume fault cannot strand the deferred gate or skip final weather publication',async()=>{
 const f=await prepared(),{h}=f;f.hide('visibility');h.clock.wall+=8*3600000;h.clock.now+=8*3600000;
 h.run('__resumeOrder=[];__previewThrows=true;');assert.doesNotThrow(()=>f.show('visibility'));
 assert.equal(h.run('typeof _skyPresentationDeferred!="undefined"&&_skyPresentationDeferred'),false);
 assert.equal(h.select('.c').classList.contains('sky-resuming'),false);
 assert.equal(copy(h.run('__resumeOrder')).at(-1),'resume-final');
 assert.equal(h.run('qaState().renderFaults["sky-preview"]?.count'),1,'the attempted resume records its contained preview fault');
 assert.equal(h.rafs.length,1,'optional failure does not strand the native clock');
});
