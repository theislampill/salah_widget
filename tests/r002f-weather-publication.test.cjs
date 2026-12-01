'use strict';
// Real native publisher in a controlled VM. A callback boundary does not measure browser paint.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const {prayerForDate}=require('./r001d-harness.cjs');
const {loadPublisher,writerFaultMatrix}=require('./r002f-weather-publisher-vm.cjs');
const defaultSource=readFileSync(process.env.R2F_A2_CANDIDATE_SOURCE||path.join(__dirname,'..','index.html'),'utf8');
const baseHash='#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia%2FRiyadh&units=c&seed=1';
const start=Date.parse('2026-09-08T09:00:00Z'),ttl=900000;
const rain={weather_code:63,temperature_2m:24,precipitation:1.5,rain:1.5,cloud_cover:95,cloud_cover_low:90};
const clear={weather_code:0,temperature_2m:27,precipitation:0,rain:0,cloud_cover:0,cloud_cover_low:0};
const snow={weather_code:73,temperature_2m:-2,precipitation:1.5,snowfall:1.5,cloud_cover:95,cloud_cover_low:90};
function fixture(hash=baseHash,source=defaultSource){
  const h=loadPublisher({hash,source});h.clock.wall=start;
  const queryAll=h.ctx.document.querySelectorAll;
  h.ctx.document.querySelectorAll=selector=>selector==='.wfx .drop,.wfx .flake'?h.select('#wxfx').children.filter(el=>el.className==='drop'||el.className==='flake'):queryAll(selector);
  h.run('buildWeather()');
  h.visibility=state=>{
    h.ctx.document.visibilityState=state;
    h.ctx.document.dispatchEvent({type:'visibilitychange'});
  };
  const prayerStub=h.ctx.fetch;h.weatherRequests=0;
  h.ctx.fetch=async raw=>{const url=new URL(raw);
    if(url.hostname==='api.aladhan.com')return prayerStub(raw);
    assert.equal(url.hostname,'api.open-meteo.com');h.weatherRequests++;
    return h.response||{ok:false,status:503};
  };
  return h;
}
function current(h,v,time='2026-09-08T12:00'){return {...h.ctx.__fixtureWeatherCurrent,time,cloud_cover_mid:0,cloud_cover_high:0,...v};}
function establish(h,v,time){
  h.ctx.__prior=current(h,v,time);
  h.run('weather=admitWeatherRecord(__prior,{lat,lon,units,zone:tz,target:currentWeatherTarget(),retrievedAt:Date.now()}); render(); startRenderLoop()');
  frame(h);assert.equal(h.run('selectedWeather()===weather'),true);assert.equal(h.run('cloudPublicationReceipt().state'),'eligible-published');
}
async function receive(h,v,time){
  const body={current:current(h,v,time),timezone:'Asia/Riyadh'};
  h.response={ok:true,status:200,json:async()=>body};const before=h.weatherRequests;
  await h.run('fetchWeather()');assert.equal(h.weatherRequests,before+1);assert.equal(h.run('selectedWeather()?.temp'),v.temperature_2m);
}
function frame(h){assert.equal(h.advanceFrame(),true);}
function advance(h,ms){h.clock.wall+=ms;h.clock.now+=ms;}
function header(h){return {temperature:h.select('#wt').textContent,condition:h.select('#wi').title.split(' — ')[0]};}
function effects(h){const c=h.select('.c');return {fx:c.dataset.fx,type:c.dataset.precipType,precip:c.dataset.precip,opacity:Number(c.style.getPropertyValue('--rain-op'))};}
function assertUnavailable(h){assert.equal(h.select('#wt').textContent,'');assert.match(h.select('#wi').title,/^Weather unavailable/);assert.equal(effects(h).precip,'off');assert.equal(effects(h).opacity,0);}
function assertCurrent(h,temperature,condition,precip){
  assert.deepEqual(header(h),{temperature,condition});assert.equal(effects(h).precip,precip);
  assert.equal(h.select('#wi').getAttribute('aria-label'),h.select('#wi').title);
  assert.match(h.select('#weather-information').textContent,new RegExp(condition,'i'));
}
function intercept(obj,key,predicate,action){
  const prior=obj[key];let hits=0;
  obj[key]=function(...args){if(!hits&&predicate(...args)){hits++;action();}return prior.apply(this,args);};
  return ()=>assert.equal(hits,1,key);
}
function fault(site){throw Error('fixture fault at '+site);}
function styleFault(h,k){return intercept(h.select('.c').style,'setProperty',key=>key===k,()=>fault(k));}
function currentPublisher(h){return h.run('publishWeatherFacts("verification")');}
function tokens(el){return (el.getAttribute('aria-describedby')||'').trim().split(/\s+/).filter(Boolean);}
function settingsReferences(h){
  h.run('_cfgMode="local"');const icon=h.select('#wi'),buckle=h.select('.buckle');
  icon.setAttribute('aria-describedby','humidity-note');buckle.setAttribute('aria-describedby','settings-note');buckle.setAttribute('role','button');
  buckle.setAttribute('aria-label','Widget settings — session only');h.run('render()');
  return {icon,buckle,info:h.select('#weather-information')};
}
async function clearDespiteCorona(source=defaultSource){
  const h=fixture(baseHash,source);establish(h,rain);const hit=styleFault(h,'--mcorona');await receive(h,clear);
  for(const ms of [16,16]){advance(h,ms);frame(h);assertCurrent(h,'27°','Clear','off');}hit();
}
test('Clear 27 replaces Rain 24 across two same-second callbacks despite one corona failure',()=>clearDespiteCorona());
test('the same Snow record and clock permit Snow at both early and late optional fault sites',async()=>{
  for(const site of ['--accent','--mcorona']){
    const h=fixture();establish(h,clear);const hit=styleFault(h,site);await receive(h,snow);
    advance(h,16);frame(h);hit();assertCurrent(h,'-2°','Snow','on');assert.equal(effects(h).type,'snow');assert.equal(effects(h).opacity,0.56);
  }
});
test('adopting New York spring gap withdraws both the old SIM header and its precipitation authority',async()=>{
  const h=fixture(baseHash+'&simTime=02:30&simWx=3&simTemp=20');h.clock.wall=Date.parse('2026-03-08T12:00:00Z');
  h.run('today=null;tomorrow=null;lastDate=null;initSim();startWeather(true);render()');assert.match(h.select('#wi').title,/SIM weather preview: Overcast/);assert.equal(h.select('#wt').textContent,'20°');
  const requests=[];h.ctx.fetch=async raw=>{const u=new URL(raw);assert.equal(u.hostname,'api.aladhan.com');const date=u.pathname.split('/').pop();requests.push(date);const data=prayerForDate(date);data.meta.timezone='America/New_York';return {ok:true,status:200,json:async()=>({code:200,status:'OK',data})};};
  await h.run('loadPrayerData()');assert.deepEqual(requests,['08-03-2026']);assert.equal(h.run('Number.isNaN(simNow())'),true);assert.equal(h.select('.left').textContent,'Simulation time unavailable');assertUnavailable(h);
});
async function timezoneBeforeCorrectedDay(source=defaultSource){
  const h=fixture(baseHash,source);
  h.clock.wall=Date.parse('2026-09-07T21:00:00Z');
  establish(h,rain,'2026-09-08T00:00');
  const info=h.select('#weather-information'),card=h.select('.c');
  assert.match(info.textContent,/source valid 2026-09-08 00:00 Asia\/Riyadh/);
  assert.equal(card.dataset.precip,'on');
  const requests=[];
  let duringCorrection;
  h.ctx.fetch=async raw=>{
    const url=new URL(raw),day=url.pathname.split('/').pop();
    assert.equal(url.hostname,'api.aladhan.com');
    requests.push(day);
    if(day==='07-09-2026')duringCorrection={zone:h.run('tz'),info:info.textContent,precip:card.dataset.precip};
    const data=prayerForDate(day);data.meta.timezone='America/New_York';
    return {ok:true,status:200,json:async()=>({code:200,status:'OK',data})};
  };
  await h.run('loadPrayerData()');
  assert.deepEqual(requests,['08-09-2026','07-09-2026']);
  assert.equal(duringCorrection.zone,'America/New_York');
  assert.match(duringCorrection.info,/source valid 2026-09-07 17:00 America\/New_York/,'first network adoption updates the source time before the corrected-day await');
  assert.equal(duringCorrection.precip,'off','the hint-day timetable cannot permit particles after zone adoption');
}
test('first network timezone adoption publishes weather before the corrected-day await',()=>timezoneBeforeCorrectedDay());
function expiryAfterLightningFence(source=defaultSource){
  const h=fixture(baseHash,source);establish(h,rain);advance(h,ttl);
  h.ctx.__crossExpiry=()=>{
    assertCurrent(h,'24°','Rain','on');
    advance(h,1);
  };
  h.run(`{
    const stage=runRenderStage;
    runRenderStage=(name,work)=>stage(name,name==='lightning'?()=>{work();__crossExpiry();}:work);
    render();
  }`);
  assert.equal(h.clock.wall,start+ttl+1,'crossed expiry during the final optional stage');
  assert.equal(h.select('#wt').textContent,'','render return withdrew expired temperature');
  assertUnavailable(h);
}
test('direct render withdraws weather that expires during its last optional stage',()=>expiryAfterLightningFence());
test('expiration during final header DOM lookup is withdrawn by direct render and returned loop callback',()=>{
  for(const route of ['direct','frame']){
    const h=fixture();establish(h,rain);advance(h,ttl);assert.equal(h.run('selectedWeather()===weather'),true);
    const hit=intercept(h.ctx.document,'querySelector',s=>s==='#wt',()=>advance(h,1));if(route==='direct')h.run('render()');else frame(h);hit();assertUnavailable(h);
  }
});
test('passing TTL during a 100ms palette write withdraws information and effect before render returns',()=>{
  const h=fixture();establish(h,rain);advance(h,ttl-50);const hit=intercept(h.select('.c').style,'setProperty',k=>k==='--accent',()=>advance(h,100));h.run('render()');hit();assertUnavailable(h);
});
for(const ready of [false,true])test('resume-task end publishes '+(ready?'a ready successor':'unavailable after a 503')+' before the first callback',async()=>{
  const h=fixture();establish(h,rain);h.visibility('hidden');assert.equal(h.rafs.length,0);advance(h,ttl+1);
  if(ready)await receive(h,clear,'2026-09-08T12:15');else await h.run('fetchWeather()');
  h.visibility('visible');assert.equal(h.rafs.length,1);assert.equal(h.run('_prayerResume.published'),true);
  for(const position of ['task end','callback']){if(position==='callback')frame(h);if(ready)assertCurrent(h,'27°','Clear','off');else assertUnavailable(h);}
});
test('a long last sky-preview call crossing TTL is rechecked before its callback returns',()=>{
  const h=fixture();establish(h,rain);advance(h,ttl);let calls=0;h.ctx.SalahSkyPreview={present(){calls++;advance(h,1);}};frame(h);assert.equal(calls,1);assertUnavailable(h);
});
test('generated real-publisher traces combine visibility, accepted successor and optional failure',async t=>{
  let cells=0;
  for(const hidden of [false,true])for(const next of [snow,clear])for(const site of ['--accent','--mcorona']){
    const h=fixture();establish(h,rain);if(hidden)h.visibility('hidden');await receive(h,next);
    const expected=next===snow?['-2°','Snow','on']:['27°','Clear','off'];const hit=styleFault(h,site);
    if(hidden){h.visibility('visible');assertCurrent(h,...expected);}advance(h,16);frame(h);hit();assertCurrent(h,...expected);advance(h,16);frame(h);assertCurrent(h,...expected);cells++;
  }t.diagnostic(cells+' full VM traces');
});
test('a failed provider request retains current weather and never renews its freshness lease',async()=>{
  const h=fixture();establish(h,rain);const original=h.run('selectedWeather()');await h.run('fetchWeather()');assert.equal(h.weatherRequests,1);assert.equal(h.run('selectedWeather()'),original);assertCurrent(h,'24°','Rain','on');advance(h,ttl);frame(h);assertCurrent(h,'24°','Rain','on');advance(h,1);frame(h);assertUnavailable(h);
});
test('a wet observation can populate the header without a timetable; particles wait',async()=>{
  const h=fixture();h.run('today=null;tomorrow=null');await receive(h,rain);h.run('render()');assertCurrent(h,'24°','Rain','off');assert.equal(effects(h).opacity,0);assert.equal(h.select('.left').textContent,'Prayer times unavailable');
});
test('qaState observes live mismatches without repairing them; last publication and full render retain their own samples',()=>{
  const h=fixture();establish(h,rain);const initial=h.run('qaState()'),receipt=h.run('_weatherFactsPublication');advance(h,ttl+1);
  const previous={header:header(h),effects:effects(h)},requests=h.weatherRequests,store=[...h.storage];
  h.run('window.__qaPublishCalls=0;const __qaNativePublish=publishWeatherFacts;publishWeatherFacts=function(...args){__qaPublishCalls++;return __qaNativePublish(...args);};');
  for(let i=0;i<2;i++){const q=h.run('qaState()');assert.equal(q.weatherCandidate.record,null);assert.equal(q.weatherHeader,null);assert.equal(q.weatherPublication.complete,false);assert.ok(Array.from(q.weatherPublication.pending).includes('#wt.textContent'));assert.equal(q.lastWeatherPublication.sampledAt,initial.lastWeatherPublication.sampledAt);assert.equal(q.lastWeatherPublication.header.temperature,24);assert.equal(q.render.weather.header.temperature,24);}
  assert.equal(h.run('__qaPublishCalls'),0);assert.equal(h.run('_weatherFactsPublication'),receipt);assert.deepEqual({header:header(h),effects:effects(h)},previous);assert.equal(h.weatherRequests,requests);assert.deepEqual([...h.storage],store);frame(h);assertUnavailable(h);
});
test('optional theme failure leaves its render.fx absent while the render factual receipt confirms Snow',async()=>{
  const h=fixture();establish(h,clear);await receive(h,snow);const hit=styleFault(h,'--mcorona');advance(h,16);frame(h);hit();
  const q=h.run('qaState()');assert.equal(q.render.fx,null);assert.equal(q.render.weather.complete,true);assert.equal(q.render.weather.header.temperature,-2);assert.equal(q.render.weather.precip,true);assert.equal(q.weatherPublication.type,'snow');
});
test('a failed cloud raster keeps the last completed particle-origin masks',()=>{
  const h=fixture();establish(h,rain);advance(h,100);frame(h);const p=h.ctx.document.querySelectorAll('.wfx .drop,.wfx .flake');const masks=()=>p.map(el=>el.style.display||'');const before=masks();assert.ok(before.includes('none')&&before.includes(''));
  h.run('window.__rasterFaults=0;_drawPuff=function(){__rasterFaults++;throw Error("fixture interrupted cloud raster");};_cloudDirty=true');advance(h,100);frame(h);assert.ok(h.run('__rasterFaults')>0);assert.deepEqual(masks(),before);assertCurrent(h,'24°','Rain','on');
});
async function successorWithFailedCloudDraw(wet,source=defaultSource){
  const h=fixture(baseHash,source);establish(h,wet);advance(h,100);frame(h);
  const particles=()=>h.ctx.document.querySelectorAll('.wfx .drop,.wfx .flake');
  const masks=()=>particles().map(el=>el.style.display||'');
  const priorMasks=masks();
  assert.ok(priorMasks.includes('none')&&priorMasks.includes(''),'previous authority has a discriminating mask');
  h.run('window.__goodPaintClouds=paintClouds;window.__failedCloudDraws=0;paintClouds=()=>{__failedCloudDraws++;throw Error("fixture persistent raster fault");}');
  advance(h,ttl-99); // 900001 ms since the source and receipt
  h.run('render()');assertUnavailable(h);
  const successor={...wet,temperature_2m:wet===rain?25:-3};
  await receive(h,successor,'2026-09-08T12:15');
  const kind=wet===rain?'rain':'snow';
  const assertFallback=()=>{
    const card=h.select('.c');
    assert.equal(effects(h).precip,'on','successor precipitation without a completed current profile');
    assert.equal(card.getAttribute('data-weather-effects-suppressed'),null);
    assertCurrent(h,`${successor.temperature_2m}°`,wet===rain?'Rain':'Snow','on');
    assert.deepEqual({type:effects(h).type,opacity:effects(h).opacity,light:card.dataset.rainLight},{type:kind,opacity:0.56,light:'day'});
    assert.ok(masks().every(mask=>mask===''),'successor uses the no-profile mask, never the stale columns');
  };
  h.run('render()');assertFallback();
  for(let i=0;i<3;i++){advance(h,100);frame(h);assertFallback();}
  assert.ok(h.run('__failedCloudDraws')>=3,'persistent fault hit across visible callbacks');
  return {h,particles,masks};
}
for(const [kind,wet] of [['rain',rain],['snow',snow]])test('current '+kind+' uses the no-profile fallback during persistent cloud failure',()=>successorWithFailedCloudDraw(wet));
for(const [kind,wet] of [['rain',rain],['snow',snow]])test('returning '+kind+' profile masks columns without closing the active effect',async()=>{
  const {h,particles,masks}=await successorWithFailedCloudDraw(wet);
  const before=particles(),phases=before.map(el=>[el.style.animationDelay,el.style.animationDuration]);
  const card=h.select('.c'),closures=[];
  h.watchAttribute(card,(name,old,value)=>{
    if((name==='data-precip'&&value!=='on')||(name==='data-weather-effects-suppressed'&&value==='true'))closures.push([name,value]);
  });
  h.run('paintClouds=__goodPaintClouds');advance(h,100);frame(h);
  const columns=Array.from(h.run('_weatherParticleProfile.columns')),max=Math.max(...columns);
  assert.ok(max>=2,'recovery drew a usable profile');
  const wanted=before.map(el=>columns[Math.floor(parseFloat(el.style.left)*columns.length/100)]/max>0.16?'':'none');
  assert.ok(wanted.includes('none')&&wanted.includes(''),'recovered mask both hides and retains particles');
  assert.deepEqual(masks(),wanted);
  assert.deepEqual(closures,[],'restrictive recovery does not close the active precipitation gate');
  assert.ok(particles().every((el,i)=>el===before[i]),'recovery retains the animated elements');
  assert.deepEqual(particles().map(el=>[el.style.animationDelay,el.style.animationDuration]),phases);
});
async function profileExpiryDuringPublication(source=defaultSource){
  const h=fixture(baseHash,source);establish(h,rain);advance(h,100);frame(h);
  const masks=()=>h.ctx.document.querySelectorAll('.wfx .drop,.wfx .flake').map(el=>el.style.display||'');
  advance(h,ttl-100);
  await receive(h,{...rain,temperature_2m:25},'2026-09-08T12:15');
  h.run('render()');assertCurrent(h,'25°','Rain','on');assert.ok(masks().includes('none'),'overlapping eligible origins retain the completed profile');
  const hit=intercept(h.ctx.document,'querySelectorAll',selector=>selector==='.wfx .drop,.wfx .flake'&&/at weatherFactSinks/.test(new Error().stack),()=>advance(h,1));
  const result=currentPublisher(h);
  hit();assert.equal(result.complete,true);assertCurrent(h,'25°','Rain','on');
  assert.ok(masks().every(mask=>mask===''),'terminal revalidation withdraws the expired mask independently of the current effect');
}
test('expiry of just the completed profile is revalidated within the same publication',()=>profileExpiryDuringPublication());
test('persistent icon association read fault leaves its siblings current and QA readable',async()=>{
  const h=fixture();establish(h,rain);const {icon,buckle,info}=settingsReferences(h),read=icon.getAttribute;let hits=0;
  icon.getAttribute=function(k){if(k==='aria-describedby'){hits++;throw Error('fixture unreadable icon association');}return read.call(this,k);};
  await receive(h,clear);const r=currentPublisher(h);assert.ok(hits>0);assert.deepEqual(Array.from(r.pending),['#wi.aria-describedby']);assertCurrent(h,'27°','Clear','off');assert.match(info.textContent,/clear/i);assert.deepEqual(tokens(buckle),['settings-note','weather-information']);assert.deepEqual(Array.from(h.run('qaState()').weatherPublication.pending),['#wi.aria-describedby']);icon.getAttribute=read;assert.equal(currentPublisher(h).complete,true);assert.ok(tokens(icon).includes('humidity-note'));
});
test('expiry records both text and visibility suppression errors in last-publication QA',()=>{
  const h=fixture();establish(h,rain);const wt=h.select('#wt'),desc=Object.getOwnPropertyDescriptor(h.ctx.Node.prototype,'textContent');
  Object.defineProperty(wt,'textContent',{get(){return desc.get.call(this);},set(){throw Error('fixture temperature write failed');}});h.watchStyleWrite(wt,k=>{if(k==='visibility')throw Error('fixture temperature visibility suppression failed');});
  advance(h,ttl+1);const r=currentPublisher(h),q=h.run('qaState()');assert.equal(wt.textContent,'');for(const pub of [r,q.lastWeatherPublication]){const m=pub.errors.filter(e=>e.sink==='#wt.textContent').map(e=>e.message).join('\n');assert.match(m,/fixture temperature write failed/);assert.match(m,/fixture temperature visibility suppression failed/);}assert.ok(q.lastWeatherPublication.reason);
});
for(const stage of ['review-last-capture','frame-final'])test('expiry during last geometry capture withdraws before '+stage+' returns',()=>{
  const h=fixture();establish(h,rain);h.run('const __reviewOriginalPublish=publishWeatherFacts;window.__reviewStage=null;publishWeatherFacts=function(stage){__reviewStage=stage;try{return __reviewOriginalPublish(stage);}finally{__reviewStage=null;}};');
  const query=h.ctx.document.querySelectorAll;let captures=0,lastCapture=null;
  h.ctx.document.querySelectorAll=function(sel){if(sel==='.wfx .drop,.wfx .flake'&&h.ctx.__reviewStage===stage&&/at captureWeatherFactInputs/.test(new Error().stack)){captures++;if(captures===lastCapture)advance(h,1);}return query(sel);};
  const publish=()=>stage==='frame-final'?frame(h):h.run('publishWeatherFacts("review-last-capture")');publish();lastCapture=captures;assert.ok(lastCapture>=1);captures=0;advance(h,ttl);publish();assert.ok(captures>=lastCapture);assertUnavailable(h);const last=h.run('_weatherFactsPublication');assert.equal(last.stage,stage);assert.equal(last.complete,true);assert.equal(last.sample.realUtcMs,h.clock.wall);
});
test('direct expiry withdrawal publishes facts even if the optional cloud clear throws',()=>{
  // Reduced motion retains the immediate-clear obligation. Full motion holds
  // the optical deck at expiry; its separate case below checks the same facts.
  const h=fixture();h.ctx.matchMedia=()=>({matches:true});assert.equal(h.run('isMotionReduced()'),true);
  establish(h,rain);advance(h,100);frame(h);assertCurrent(h,'24°','Rain','on');h.run('_cloudCtx.clearRect=()=>{throw Error("fixture cloud raster clear failed");}');advance(h,ttl);assert.throws(()=>h.run('reconcileCloudPublication()'),/fixture cloud raster clear failed/);assertUnavailable(h);assert.equal(h.run('_weatherFactsPublication.complete'),true);
});
test('full-motion expiry withdraws facts throughout the optical hold and a later actual cloud clear failure',()=>{
  const h=fixture();assert.equal(h.run('isMotionReduced()'),false);
  establish(h,rain);advance(h,100);frame(h);assertCurrent(h,'24°','Rain','on');
  const scalars=()=>Array.from(h.run('cloudScalars()')),before=scalars();
  assert.ok(before[0]+before[1]+before[2]>.05,'a completed cloud deck precedes expiry');
  const ctx=h.run('_cloudCtx'),clearRect=ctx.clearRect;let clears=0,failClear=false;
  ctx.clearRect=function(...args){clears++;if(failClear)throw Error('fixture later cloud raster clear failed');return clearRect.apply(this,args);};
  const factsWithdrawn=()=>{
    // Read the actual last receipt; no verification publisher repairs it.
    assertUnavailable(h);assert.equal(h.run('selectedWeather()'),null);
    assert.equal(h.run('_cloudReady'),false);assert.equal(h.run('cloudPublicationReceipt().state'),'withdrawn-unavailable');
    assert.equal(h.select('.c').dataset.lightning,'off');
    const publication=h.run('_weatherFactsPublication');
    assert.equal(publication.complete,true);assert.deepEqual(Array.from(publication.pending),[]);
    assert.equal(publication.sample.realUtcMs,h.clock.wall);
  };
  advance(h,ttl);const expiredAt=h.clock.now;h.run('reconcileCloudPublication()');
  factsWithdrawn();assert.equal(clears,0,'full-motion expiry establishes the hold without an immediate raster clear');
  assert.equal(h.run('_cloudPresentation.transition?.toNone'),true);
  assert.equal(h.run('_cloudPresentation.transition.start'),expiredAt+5000);
  assert.deepEqual(scalars(),before);
  for(const delta of [0,1000,1500,2499]){
    advance(h,delta);h.run('paintClouds(simNow()/1000)');factsWithdrawn();
    assert.deepEqual(scalars(),before,'every actual held paint retains the completed scalars');
  }
  advance(h,1501);h.run('paintClouds(simNow()/1000)');factsWithdrawn();
  const halfway=scalars();
  for(let i=0;i<3;i++)assert.equal(halfway[i],before[i]/2,'actual halfway withdrawal coverage');
  advance(h,1501);failClear=true;const priorClears=clears;
  assert.throws(()=>h.run('paintClouds(simNow()/1000)'),/fixture later cloud raster clear failed/);
  assert.equal(clears,priorClears+1,'the real painter reached the failing clear after the hold and ease deadline');
  factsWithdrawn();assert.equal(h.run('cloudVisual()'),null,'a failed optional raster has no completed producer sample');
  ctx.clearRect=clearRect;h.run('paintClouds(simNow()/1000)');factsWithdrawn();
  assert.deepEqual(scalars().slice(0,3),[0,0,0]);assert.equal(h.run('_cloudPresentation.transition'),null);
});
function enterMovingForecast(h,{hourly={},offset=300000,rate=12}={}){
  h.ctx.__hourly={time:['2026-09-08T12:00','2026-09-08T13:00'],weather_code:[3,3],temperature_2m:[16,20],cloud_cover:[60,90],wind_speed_10m:[4,21],wind_direction_10m:[90,150],...hourly};h.ctx.__previewClock={utcMs:start+offset,rate};
  h.run('weatherTrack=admitWeatherTrack(__hourly,{units,zone:tz,retrievedAt:Date.now(),target:currentWeatherTarget()});if(!weatherTrack)throw Error("fixture hourly track rejected");SalahClock.set(__previewClock);syncWeather();render();');assert.equal(h.run('selectedWeather().src'),'forecast');
}
test('live return uses eligible cache without transient unavailable header',async()=>{
  const h=fixture();establish(h,rain);await receive(h,clear);assert.equal(h.run('JSON.parse(localStorage.getItem(wxKey())).w.temp'),27);enterMovingForecast(h);h.ctx.fetch=()=>new Promise(()=>{});
  const writes=[];for(const [el,field,proto] of [[h.select('#wt'),'textContent',h.ctx.Node.prototype],[h.select('#wi'),'title',h.ctx.HTMLElement.prototype]]){const d=Object.getOwnPropertyDescriptor(proto,field);Object.defineProperty(el,field,{get(){return d.get.call(this);},set(v){writes.push([field,v]);d.set.call(this,v);}});}
  h.run('SalahClock.set({live:true})');assertCurrent(h,'27°','Clear','off');assert.ok(writes.some(([k,v])=>k==='textContent'&&v==='27°'));assert.ok(writes.every(([k,v])=>k==='textContent'?v==='27°':!/^Weather unavailable/.test(v)));
});
test('continuously interpolating Snow preserves complete display and updates opacity',()=>{
  const h=fixture();establish(h,rain);enterMovingForecast(h,{hourly:{weather_code:[73,73],precipitation:[1,5]},rate:600});const before=h.run('wxAt(simNow()).cloud'),values=[];const query=h.ctx.document.querySelectorAll;
  h.ctx.document.querySelectorAll=function(sel){if(sel==='.wfx .drop,.wfx .flake'&&/at captureWeatherFactInputs/.test(new Error().stack))advance(h,10);return query(sel);};
  for(let i=0;i<3;i++){const r=currentPublisher(h);assert.equal(r.complete,true);assert.deepEqual(Array.from(r.pending),[]);assert.equal(h.select('#wt').textContent,'16°');assert.match(h.select('#wi').title,/SIM weather preview: Snow/);values.push(h.select('.c').style.getPropertyValue('--rain-op'));assert.equal(h.select('#wt').getAttribute('data-weather-text-suppressed'),null);}
  assert.ok(new Set(values).size>1);assert.ok(h.run('wxAt(simNow()).cloud')>before);
});
for(const [name,code,amount] of [['hourly category midpoint',[0,73],[1,1]],['model amount threshold',[73,73],[0,.1]]])test('moving forecast crosses '+name+' during capture',()=>{
  const h=fixture();establish(h,rain);enterMovingForecast(h,{hourly:{weather_code:code,precipitation:amount},offset:1800000-1,rate:1});assert.equal(h.run('weatherFactsFromInputs(captureWeatherFactInputs()).evidence.visualPermissions.snow'),false);
  const query=h.ctx.document.querySelectorAll;let crossed=false;h.ctx.document.querySelectorAll=function(s){if(!crossed&&s==='.wfx .drop,.wfx .flake'&&/at captureWeatherFactInputs/.test(new Error().stack)){crossed=true;advance(h,2);}return query(s);};
  const r=currentPublisher(h);assert.ok(crossed);assert.equal(r.complete,true);assert.equal(r.decision.evidence.visualPermissions.snow,true);assert.equal(h.select('.c').dataset.precipType,'snow');assert.equal(h.select('.c').dataset.precip,'on');
});
test('whole icon getter fault leaves sibling facts and QA current',async()=>{
  const h=fixture();establish(h,rain);const {icon,buckle,info}=settingsReferences(h),original=icon.getAttribute;let hits=0;icon.getAttribute=function(){hits++;throw Error('fixture icon attribute reader unavailable');};await receive(h,clear);
  const p=currentPublisher(h);assert.ok(hits);assert.equal(h.select('#wt').textContent,'27°');assert.match(icon.title,/^Clear/);assert.match(info.textContent,/clear/i);assert.ok(tokens(buckle).includes('weather-information'));const ids=['#wi.aria-describedby','#wi.aria-label','#wi.role'];assert.deepEqual(Array.from(p.pending).sort(),ids);const q=h.run('qaState()');assert.deepEqual(Array.from(q.weatherPublication.pending).sort(),ids);assert.equal(q.weatherCandidate.record.temp,27);icon.getAttribute=original;assert.equal(currentPublisher(h).complete,true);
});
for(const [property,attribute] of [['precip','data-precip'],['lightning','data-lightning'],['precipType','data-precip-type']])test('pending '+property+' read preserves successor header',async()=>{
  const h=fixture();establish(h,rain);const c=h.select('.c');let hits=0;
  Object.defineProperty(c.dataset,property,{configurable:true,get(){hits++;throw Error('fixture '+attribute);},set(v){c.setAttribute(attribute,String(v));}});
  await receive(h,clear);const p=currentPublisher(h);assert.ok(hits);assert.deepEqual(Array.from(p.pending),[attribute]);assert.deepEqual(header(h),{temperature:'27°',condition:'Clear'});const q=h.run('qaState()');assert.deepEqual(Array.from(q.weatherPublication.pending),[attribute]);assert.equal(q.weatherHeader.temperature,27);assert.equal(q.weatherPublication.precip,c.getAttribute('data-precip')==='on'&&!q.weatherPublication.suppressed);assert.equal(q.weatherPublication.lightning,c.getAttribute('data-lightning')==='on'&&!q.weatherPublication.suppressed);assert.equal(q.weatherPublication.type,c.getAttribute('data-precip-type'));delete c.dataset[property];assert.equal(currentPublisher(h).complete,true);
});

const migratedPaintSites=new Set(['--rain-slant','--rain-angle','dataset.rainLight','--snow-slant','--rain-op','dataset.precip','dataset.lightning','rememberWeatherEffects']);
function injectOptionalPaint(h,site){
  if(site.startsWith('--')){
    const style=h.select(site==='--mgo'?'.mglow':'.c').style;let hits=0;
    for(const method of ['setProperty','removeProperty']){const prior=style[method];style[method]=function(key,...args){if(!hits&&key===site){hits++;fault(site);}return prior.call(this,key,...args);};}
    return ()=>assert.equal(hits,1,site);
  }
  if(site==='dataset.fx'||site==='.dbglayers.textContent'){
    const obj=site==='dataset.fx'?h.select('.c').dataset:h.select('.dbglayers'),key=site==='dataset.fx'?'fx':'textContent';let stored=obj[key],hits=0;
    Object.defineProperty(obj,key,{configurable:true,get(){return stored;},set(v){if(!hits){hits++;fault(site);}stored=v;}});
    return ()=>assert.equal(hits,1,site);
  }
  if(site==='Moon.request'||site==='Moon.surface'){
    const moon=h.ctx.SalahMoonRuntime={request(){},surface(){return null;}};return intercept(moon,site.split('.')[1],()=>true,()=>fault(site));
  }
  if(site==='SkyHost.notify'){const host=h.ctx.SalahNativeSkyHost={notify(){}};return intercept(host,'notify',()=>true,()=>fault(site));}
  if(site==='isMotionReduced')return intercept(h.ctx,'matchMedia',()=>/\bat paint \(/.test(new Error().stack),()=>fault(site));
  if(site==='beginSkyScene')h.run('_skySceneKey=null');
  h.ctx.__optionalSite=site;
  h.run(`{const prior=globalThis[__optionalSite],site=__optionalSite;globalThis.__optionalHits=0;
    globalThis[site]=function(...args){if(!__optionalHits&&/\\bat paint \\(/.test(new Error().stack.split('\\n')[2]||'')){__optionalHits++;throw Error('fixture '+site);}return prior.apply(this,args);};}`);
  return ()=>assert.equal(h.run('__optionalHits'),1,site);
}
test('every retained optional paint boundary can fault after a physically supported Snow successor',async t=>{
  const {optionalPaintSites}=require('./r002f-weather-baseline-probe.cjs');
  const retained=optionalPaintSites.filter(site=>!migratedPaintSites.has(site));assert.equal(retained.length,66);
  for(const site of retained){
    const h=fixture(baseHash+'&debugLayers=1');establish(h,rain);await receive(h,snow);assertCurrent(h,'-2°','Snow','on');
    const hit=injectOptionalPaint(h,site);advance(h,16);frame(h);hit();assert.equal(h.run('renderFaultSnapshot()["theme-paint"]?.count'),1,site);
    assertCurrent(h,'-2°','Snow','on');assert.equal(effects(h).type,'snow');assert.equal(effects(h).opacity,.56);assert.equal(h.run('_weatherFactsPublication.complete'),true,site);
  }
  t.diagnostic(retained.length+' distinct optional faults at reached generated boundaries');
});
test('bounded real-publisher plan projects every ordered pair of evidence/clock changes and targeted triples',t=>{
  const h=fixture();establish(h,rain);
  const kinds={Rain:rain,Snow:snow,Clear:clear};
  const possible=['origin','Rain','Snow','Clear','absent','TTL','TTL+1','one-ms','source-future','older-source','older-receipt'];
  const triplePaths=[['TTL','Snow','TTL+1'],['source-future','origin','one-ms'],['older-source','one-ms','Clear'],['older-receipt','one-ms','Rain']];
  let pairs=0,triples=0,observed=0;
  function visit(state,event){
    if(event==='origin')Object.assign(state,{kind:state.origin,source:start,receipt:start,now:start});
    else if(Object.hasOwn(kinds,event))Object.assign(state,{kind:event,source:start+Math.floor((state.now-start)/60000)*60000,receipt:state.now});
    else if(event==='absent')state.kind=null;
    else if(event==='TTL')state.now=start+ttl;
    else if(event==='TTL+1')state.now=start+ttl+1;
    else if(event==='one-ms')state.now++;
    else if(event==='source-future')state.source=start+60000;
    else if(event==='older-source')state.source=start-60000;
    else if(event==='older-receipt')state.receipt=start-60000;
    h.clock.wall=state.now;
    if(state.kind){
      const time=new Date(state.source+3*3600000).toISOString().slice(0,16);
      h.ctx.__traceRecord=current(h,kinds[state.kind],time);h.ctx.__traceReceipt=state.receipt;
      h.run('weather=admitWeatherRecord(__traceRecord,{lat,lon,units,zone:tz,target:currentWeatherTarget(),retrievedAt:__traceReceipt});');
    }else h.run('weather=null');
    const r=currentPublisher(h);assert.equal(r.complete,true,event);
    const eligible=state.kind&&[state.source,state.receipt].every(at=>state.now>=at&&state.now-at<=ttl);
    if(eligible){
      const temp=kinds[state.kind].temperature_2m;assert.equal(h.select('#wt').textContent,temp+'°',event);assert.match(h.select('#wi').title,new RegExp('^'+state.kind));assert.equal(r.decision.header.temperature,temp);
    }else assertUnavailable(h);
    observed++;
  }
  for(const origin of ['Rain','Snow','Clear',null]){
    for(const a of possible)for(const b of possible){const s={origin};visit(s,'origin');visit(s,a);visit(s,b);pairs++;}
    for(const events of triplePaths){const s={origin};visit(s,'origin');for(const event of events)visit(s,event);triples++;}
  }
  assert.deepEqual([pairs,triples,observed],[484,16,1516]);t.diagnostic(pairs+' real publication pairs, '+triples+' targeted triples, '+observed+' checked observations');
});
test('real native sink matrix crosses expiry with absent and ready successors for each write failure mode',async t=>{
  const h=fixture();establish(h,rain);const refs=settingsReferences(h);
  h.run('window.__oldForMatrix=weather');advance(h,ttl+1);await receive(h,snow,'2026-09-08T12:15');h.run('render();paintClouds(simNow()/1000);tieRainToClouds();window.__readyForMatrix=weather');assertCurrent(h,'-2°','Snow','on');
  const matrix=writerFaultMatrix(h);let cells=0,originCells=0,closedBeforeSetter=0;
  for(const ready of [false,true]){
    h.run('window.__endForMatrix='+(ready?'__readyForMatrix':'null'));h.clock.wall=start+ttl+1;
    h.run('weather=__endForMatrix');currentPublisher(h);
    const healthy=new Map([...matrix.sinks].map(([id,w])=>[id,w.read()]));
    for(const [id,writer] of matrix.sinks){
      const isMask=id.startsWith('particle-origin:');
      for(const mode of ['before','partial','after','persistent']){
        h.clock.wall=start+ttl;h.clock.now++;h.run('weather=__oldForMatrix');currentPublisher(h);
        h.clock.wall++;h.clock.now++;h.run('weather=__endForMatrix');
        const want=healthy.get(id);let wrong='obsolete';
        if(id.endsWith('.aria-describedby'))wrong=id.startsWith('.buckle')?'settings-note':'humidity-note';
        if(id==='data-precip'||id==='data-lightning')wrong=want==='on'?'off':'on';
        if(isMask)wrong=want==='none'?'':'none';
        writer.force(wrong);assert.notEqual(writer.read(),want,id);
        const injected=matrix.arm(id,mode);let r=currentPublisher(h);const mismatch=writer.read()!==want;
        if(mode==='persistent')r=currentPublisher(h);matrix.disarm();
        if(!injected.hits&&['data-precip','data-lightning'].includes(id)&&want==='off'){
          assert.equal(writer.read(),'off');assert.ok(!Array.from(r.pending).includes(id));closedBeforeSetter++;continue;
        }
        assert.ok(injected.hits>0,id+' '+mode);
        if(mode==='persistent'&&mismatch)assert.ok(injected.hits>=2,id);
        const actual=writer.read(),suppressedText=id.endsWith('.textContent')&&h.select(id.slice(0,-12)).getAttribute('data-weather-text-suppressed')==='true';
        const suppressedReveal=['data-precip','data-lightning'].includes(id)&&want==='on'&&h.select('.c').getAttribute('data-weather-effects-suppressed')==='true';
        assert.equal(Array.from(r.pending).includes(id),actual!==want||suppressedText||suppressedReveal,id+' '+mode);
        if(!ready||isMask&&actual!==want)assert.notEqual(h.select('.c').dataset.precip,'on',id);
        if(id==='#weather-information.textContent'&&actual!==want)for(const ref of [refs.icon,refs.buckle])assert.ok(!tokens(ref).includes('weather-information'));
        if(id!=='#wt.textContent')assert.equal(h.select('#wt').textContent,ready?'-2°':'',id);
        assert.equal(currentPublisher(h).complete,true,id);assert.equal(writer.read(),want,id);
        assert.equal(refs.buckle.getAttribute('role'),'button');assert.equal(refs.buckle.getAttribute('aria-label'),'Widget settings — session only');assert.ok(tokens(refs.buckle).includes('settings-note'));assert.ok(tokens(refs.icon).includes('humidity-note'));
        cells++;if(isMask)originCells++;
      }
    }
  }
  assert.deepEqual([cells,originCells,closedBeforeSetter],[700,576,12]);t.diagnostic(cells+' injected combinations; '+originCells+' mask cells; '+closedBeforeSetter+' already-correct closures');
});
test('a genuinely permitted SIM strike exercises all four failure modes of the lightning reveal',()=>{
  const h=fixture(baseHash+'&simWx=95&simTemp=24&simPrecip=5&simCloud=95');h.run('startWeather(true);render();startRenderLoop()');frame(h);
  const card=h.select('.c'),matrix=writerFaultMatrix(h),slot=matrix.sinks.get('data-lightning');assert.equal(card.dataset.lightning,'on');
  for(const mode of ['before','partial','after','persistent']){
    slot.force('off');const injected=matrix.arm('data-lightning',mode);
    let r=currentPublisher(h);if(mode==='persistent')r=currentPublisher(h);matrix.disarm();assert.ok(injected.hits>0);
    assert.equal(Array.from(r.pending).includes('data-lightning'),slot.read()!=='on'||card.getAttribute('data-weather-effects-suppressed')==='true');
    assert.equal(currentPublisher(h).complete,true);assert.equal(slot.read(),'on');
  }
});
test('real decisions retain separate Snow, rain daylight/reduced-motion and model lightning rules',()=>{
  for(const night of [false,true])for(const reduced of [false,true])for(const wet of [rain,snow]){
    const h=fixture();if(night)h.clock.wall=Date.parse('2026-09-08T19:00:00Z');h.ctx.matchMedia=()=>({matches:reduced});establish(h,wet,night?'2026-09-08T22:00':'2026-09-08T12:00');
    const c=h.select('.c');assert.equal(c.dataset.precipType,wet===snow?'snow':'rain');assert.equal(c.dataset.precip,'on');assert.equal(c.dataset.rainLight,night?'none':'day');assert.equal(c.dataset.lightning,'off');assert.equal(h.run('isMotionReduced()'),reduced);assert.equal(effects(h).opacity,.56);
  }
  const h=fixture();establish(h,{...rain,weather_code:95});assert.equal(h.select('.c').dataset.lightning,'off');
});
test('qualified observed lightning without rain quantity matches independent flash and bolt gates',()=>{
  const h=fixture();establish(h,rain);
  h.run(`{const now=Date.now(),t=currentWeatherTarget();_clockPreview=true;
  weatherSynthetic=admitWeatherFixture({scope:"simulation-fixture",provider:"Synthetic QA",product:"present/nearby contract",policy:"synthetic-present-v1",
  target:{generation:t.generation,lat:t.lat,lon:t.lon},measurementAt:now,validFrom:now,validUntil:now+60000,retrievedAt:now,frameAt:now,issuedAt:now,
  units:"categorical",footprint:{kind:"point",lat:t.lat,lon:t.lon,coverage:"target"},quality:{status:"qualified",sampling:"direct",localObservationAt:now,operationalHealth:"operational"},
  present:{state:"wet",type:"rain",lightning:"observed",quantity:null}},t,now);render();}`);
  const c=h.select('.c'),q=h.run('qaState()');assert.equal(h.run('weatherSynthetic.ok'),true);
  assert.equal(q.wxTruth.visualPermissions.lightning,true);assert.equal(c.dataset.precipType,'none');assert.equal(c.dataset.precip,'off');assert.equal(c.dataset.lightning,'on');assert.equal(q.weatherPublication.lightning,true);
  for(const kind of ['flash','bolt']){
    const selectors=[...defaultSource.matchAll(/(\.c\[[^{}]+)\{\s*animation\s*:\s*flash\s/g)].flatMap(m=>m[1].split(',')).filter(s=>s.trim().endsWith(' .'+kind));
    assert.ok(selectors.some(selector=>{const gates=[...selector.matchAll(/\[([\w-]+)=["']?([\w-]+)["']?\]/g)];return gates.some(([,key])=>key==='data-lightning')&&gates.every(([,key,v])=>c.getAttribute(key)===v);}),kind);
  }
});
test('QA visible precipitation permission follows selected particle kind and drizzle child index',()=>{
  for(const weather of [rain,{...rain,weather_code:53,precipitation:.25,rain:.25}]){
    const h=fixture();establish(h,weather);advance(h,100);frame(h);const p=h.ctx.document.querySelectorAll('.wfx .drop,.wfx .flake'),children=h.select('#wxfx').children;
    const dry=p.find(el=>el.style.display==='none')?.style.left,wet=p.find(el=>el.style.display!=='none')?.style.left;assert.ok(dry&&wet);
    const drizzle=weather.weather_code===53,selected=el=>el.className==='drop'&&(!drizzle||children.indexOf(el)%3===0);
    for(const el of p)el.style.left=selected(el)?dry:wet;currentPublisher(h);
    assert.ok(p.some(el=>el.style.display!=='none'&&!selected(el)));assert.ok(p.filter(selected).every(el=>el.style.display==='none'));
    const q=h.run('qaState().wxTruth.publication');assert.equal(q.visiblePrecipPermitted,false);assert.equal(Object.hasOwn(q,'activeVisiblePrecip'),false);
    p.find(selected).style.left=wet;currentPublisher(h);assert.equal(h.run('qaState().wxTruth.publication.visiblePrecipPermitted'),true);
  }
});

function sameClockRepair(source=defaultSource){
  const h=fixture(baseHash,source);establish(h,rain);const wt=h.select('#wt'),card=h.select('.c'),clock=h.clock.wall;
  wt.textContent='obsolete';card.dataset.precip='off';frame(h);
  assert.equal(h.clock.wall,clock);assert.equal(wt.textContent,'24°','current temperature repaired at the unchanged sample');assert.equal(card.dataset.precip,'on');assert.equal(h.run('_weatherFactsPublication.complete'),true);
}
test('confirmed sinks drifted externally are repaired at the identical clock',()=>sameClockRepair());
function pureProjectionUsesNoClock(source=defaultSource){
  const h=fixture(baseHash,source);establish(h,rain);
  const result=h.run(`(()=>{const native=decideWeatherFacts,old=Date.now;let clockReads=0,calls=0;
    decideWeatherFacts=function(...args){calls++;Date.now=function(){clockReads++;return old();};try{return native(...args);}finally{Date.now=old;}};
    try{publishWeatherFacts("purity");}finally{decideWeatherFacts=native;}return {clockReads,calls};})()`);
  assert.ok(result.calls>0);assert.equal(result.clockReads,0,'clock sample taken inside decision');
}
test('production decision consumes supplied clock without a second wall read',()=>pureProjectionUsesNoClock());
test('replaying frozen production inputs ignores subsequent DOM, weather, clock and zone changes',()=>{
  const h=fixture();establish(h,rain);advance(h,17);
  const r=h.run(`(()=>{
    const decide=decideWeatherFacts;let captured,first;
    decideWeatherFacts=(...args)=>{captured=args;return first=decide(...args);};
    try{publishWeatherFacts("capture");}finally{decideWeatherFacts=decide;}
    const encoded=JSON.stringify(first),oldWeather=weather,oldZone=tz,frozen=captured.map(weatherFactCopy),serialized=JSON.stringify(frozen),restore=[];
    try{weather=null;tz="America/New_York";
      for(const [owner,key] of [[Date,"now"],[performance,"now"],[document,"querySelector"],[document,"getElementById"],[document,"querySelectorAll"],[localStorage,"getItem"],[localStorage,"setItem"],[window,"fetch"]]){
        const saved=owner[key];restore.push(()=>owner[key]=saved);owner[key]=()=>{throw Error("pure facts read "+key);};}
      return {before:encoded,after:JSON.stringify(decide(...frozen)),unchanged:JSON.stringify(frozen)===serialized,
        envelopes:["nearby","approach","forecastTrack"].filter(k=>Object.hasOwn(frozen[3],k))};
    }finally{for(const undo of restore)undo();weather=oldWeather;tz=oldZone;}
  })()`);
  assert.equal(r.before,r.after);assert.equal(r.unchanged,true);assert.deepEqual(Array.from(r.envelopes),['nearby','approach','forecastTrack']);
});
test('persistent detailed-information failure cannot expose stale weather through either association',async()=>{
  const h=fixture();establish(h,rain);const {icon,buckle,info}=settingsReferences(h),m=writerFaultMatrix(h),id='#weather-information.textContent';
  assert.match(info.textContent,/rain/i);const injection=m.arm(id,'persistent');await receive(h,clear);
  for(let i=0;i<2;i++){
    const r=currentPublisher(h);assert.ok(r.pending.includes(id));assert.equal(info.textContent,'');assert.equal(info.getAttribute('data-weather-text-suppressed'),'true');
    assert.ok(!tokens(icon).includes('weather-information'));assert.ok(!tokens(buckle).includes('weather-information'));assert.ok(tokens(icon).includes('humidity-note'));assert.ok(tokens(buckle).includes('settings-note'));assert.equal(buckle.getAttribute('role'),'button');assert.equal(header(h).temperature,'27°');
  }
  assert.ok(injection.hits>=2);m.disarm();const clock=h.clock.wall;frame(h);assert.equal(h.clock.wall,clock);assertCurrent(h,'27°','Clear','off');assert.ok(tokens(icon).includes('weather-information'));assert.ok(tokens(buckle).includes('weather-information'));
});
test('a setter throwing after the intended temperature write acknowledges observed value',async()=>{
  const h=fixture();establish(h,rain);const m=writerFaultMatrix(h),id='#wt.textContent',event=m.arm(id,'after');await receive(h,clear);
  assert.equal(event.hits,1);assert.equal(h.select('#wt').textContent,'27°');assert.ok(!h.run('_weatherFactsPublication.pending').includes(id));assert.equal(h.select('#wt').getAttribute('data-weather-text-suppressed'),null);m.disarm();
});
test('each factual header writer reports mismatch and recovers on a same-second callback',async t=>{
  const {factualWriterSites}=require('./r002f-weather-baseline-probe.cjs');
  for(const id of factualWriterSites){
    const h=fixture();establish(h,rain);settingsReferences(h);await receive(h,clear);const m=writerFaultMatrix(h),slot=m.sinks.get(id),want=slot.read();
    slot.force(id.endsWith('aria-describedby')?'note':'obsolete');const event=m.arm(id,'persistent');
    const r=currentPublisher(h);assert.ok(event.hits>0,id);assert.ok(r.pending.includes(id),id);m.disarm();const at=h.clock.wall;frame(h);assert.equal(h.clock.wall,at);assert.equal(h.run('_weatherFactsPublication.complete'),true,id);
    if(id.endsWith('aria-describedby'))assert.ok(slot.read().includes('weather-information'));else assert.equal(slot.read(),want,id);
  }t.diagnostic(factualWriterSites.length+' factual header sinks');
});
async function independentAdoption(source=defaultSource){
  const h=fixture(baseHash,source);establish(h,rain);const hit=styleFault(h,'--mcorona');
  h.run('_renderDirty=true');advance(h,16);frame(h);hit();assert.equal(h.run('renderFaultSnapshot()["theme-paint"]?.count'),1);
  await receive(h,clear);assert.equal(h.select('#wt').textContent,'27°','optional failure did not strand successor');assert.match(h.select('#wi').title,/^Clear/);
}
test('next accepted successor publishes after previous atmosphere failed',()=>independentAdoption());
async function revealOrder(source=defaultSource){
  const h=fixture(baseHash,source);establish(h,clear);const c=h.select('.c'),reveals=[];
  h.watchAttribute(c,(k,old,value)=>{if(k==='data-precip'&&value==='on')reveals.push({type:c.dataset.precipType,opacity:c.style.getPropertyValue('--rain-op'),rainLight:c.dataset.rainLight});});
  await receive(h,snow);assert.ok(reveals.length>0,'particle reveal was reached');for(const r of reveals){assert.equal(r.type,'snow','particle type installed before reveal');assert.equal(r.opacity,'0.560','particle opacity installed before reveal');}
}
test('dry to Snow opens precipitation reveal after setting its controls',()=>revealOrder());
async function iconIndependent(source=defaultSource){
  const h=fixture(baseHash,source);establish(h,{...rain,precipitation:null,rain:null});
  const c=h.select('.c');assert.equal(c.dataset.precip,'off');assert.equal(h.select('#wi').textContent,'🌧️','condition icon comes from accepted category, independent of particle DOM');
  c.dataset.fx='clear';h.select('#wi').textContent='obsolete';currentPublisher(h);assert.equal(h.select('#wi').textContent,'🌧️','condition icon independent of optional appearance');
}
test('non-quantitative rain retains its icon despite independent appearance',()=>iconIndependent());
test('repeating a healthy unchanged decision does not rewrite confirmed text and reveal',()=>{
  const h=fixture();establish(h,rain);const c=h.select('.c'),wt=h.select('#wt'),descriptor=Object.getOwnPropertyDescriptor(h.ctx.Node.prototype,'textContent');let textWrites=0,reveals=0;
  Object.defineProperty(wt,'textContent',{get(){return descriptor.get.call(this);},set(v){textWrites++;descriptor.set.call(this,v);}});
  h.watchAttribute(c,(name)=>{if(name==='data-precip')reveals++;});
  assert.equal(currentPublisher(h).complete,true);assert.equal(currentPublisher(h).complete,true);assert.equal(textWrites,0);assert.equal(reveals,0);
});
async function pendingRecovers(source=defaultSource){
  const h=fixture(baseHash,source);establish(h,rain);await receive(h,snow);assertCurrent(h,'-2°','Snow','on');const m=writerFaultMatrix(h),slot=m.sinks.get('--rain-op');slot.force('0.007');
  const event=m.arm('--rain-op','persistent');
  for(let i=0;i<2;i++){const r=currentPublisher(h);assert.ok(r.pending.includes('--rain-op'));assert.equal(h.select('.c').dataset.precip,'off');assertCurrent(h,'-2°','Snow','off');}
  assert.ok(event.hits>=1);m.disarm();assert.equal(currentPublisher(h).complete,true,'pending is retried on a healthy same-sample opportunity');assertCurrent(h,'-2°','Snow','on');
}
test('persistent failed control keeps reveal closed until recovery',()=>pendingRecovers());
function editUnique(source,from,to){
  assert.equal(source.split(from).length,2,'mutant anchor unique: '+from);return source.replace(from,()=>to);
}
const decideStart='function decideWeatherFacts(storedRecordOrNull,sample,permissions,overrides){';
const publishStart='function publishWeatherFacts(stage="weather-facts"){';
const sinkLine='text("#wi.textContent",wi,facts.header.icon);';
const mutateCases=[
  ['second clock sample within the decision',decideStart,decideStart+' Date.now();',pureProjectionUsesNoClock,/clock sample taken/],
  ['optional failure skips a factual publisher',publishStart,publishStart+' if(renderFaultSnapshot()["theme-paint"])return _weatherFactsPublication;',independentAdoption,/optional failure did not strand successor/],
  ['latched pending decision omits recovery readback',publishStart,publishStart+' if(_weatherFactsPublication?.pending?.length)return _weatherFactsPublication;',pendingRecovers,/pending is retried/],
  ['condition icon borrowed from the particle DOM',sinkLine,'text("#wi.textContent",wi,c.dataset.precipType==="rain"?facts.header.icon:"☀️");',iconIndependent,/condition icon/],
  ['precipitation enabled before dependent controls','  for(const sink of controls)attempt(sink);','  for(const sink of reveal)attempt(sink);\n  for(const sink of controls)attempt(sink);',revealOrder,/before reveal/],
  ['omit final direct-render publication','publishWeatherFacts("render-final")','_weatherFactsPublication',expiryAfterLightningFence,/render return withdrew expired temperature/],
  ['omit first network timezone publication','   // guarded bootstrap metadata never paints the hint-day payload as current\n      runRenderStage("weather-facts",()=>publishWeatherFacts("timezone-adoption"));',
    '   // guarded bootstrap metadata never paints the hint-day payload as current',timezoneBeforeCorrectedDay,/before the corrected-day await/],
  ['use stale cloud columns when the profile lapses','const columns=gates.profileCurrent?permissions.columns||[]:[],','const columns=permissions.columns||[],',
    source=>successorWithFailedCloudDraw(rain,source),/never the stale columns/],
  ['withhold precipitation when the profile lapses','const particles=scene&&permissions.geometryReady!==false','const particles=scene&&(!permissions.profileOrigin||profileCurrent)&&permissions.geometryReady!==false',
    source=>successorWithFailedCloudDraw(snow,source),/without a completed current profile/],
  ['omit the profile eligibility boundary','gates.origin,gates.profileCurrent,gates.particles,gates.lightning','gates.origin,gates.particles,gates.lightning',
    profileExpiryDuringPublication,/terminal revalidation withdraws the expired mask/]
];
for(const [name,from,to,check,reason] of mutateCases)test('seeded real-publisher mutant: '+name,async()=>{
  await check(defaultSource);const mutant=editUnique(defaultSource,from,to);
  await assert.rejects(async()=>check(mutant),e=>e instanceof assert.AssertionError&&reason.test(e.message));
});

test('weather startup selects explicit SIM weather before its first header write',()=>{
  const h=fixture(baseHash+'&simWx=3&simTemp=20');
  h.run('weather=null;weatherTrack=null;localStorage.removeItem(wxKey())');
  const wt=h.select('#wt'),wi=h.select('#wi'),writes=[];
  wt.textContent='24°';wi.title='Rain — previous weather';
  for(const [el,field,prototype] of [[wt,'textContent',h.ctx.Node.prototype],[wi,'title',h.ctx.HTMLElement.prototype]]){
    const native=Object.getOwnPropertyDescriptor(prototype,field);
    Object.defineProperty(el,field,{configurable:true,get(){return native.get.call(this);},set(value){writes.push([field,value]);native.set.call(this,value);}});
  }
  h.run('startWeather(true)');
  assert.equal(wt.textContent,'20°');assert.match(wi.title,/SIM weather preview: Overcast/);
  assert.ok(writes.some(([field])=>field==='textContent'));
  for(const [field,value] of writes){
    if(field==='textContent')assert.equal(value,'20°','ready explicit SIM successor on every temperature write');
    else assert.doesNotMatch(value,/^Weather unavailable/);
  }
  assert.equal(h.weatherRequests,0);
});

for(const entry of ['loadPrayerData','startRenderLoop']){
  test('an initial DST-gap return from '+entry+' withdraws the old SIM weather',async()=>{
    const h=fixture(baseHash+'&simTime=02:30&simWx=3&simTemp=20');
    h.clock.wall=Date.parse('2026-03-08T12:00:00Z');
    h.run('today=null;tomorrow=null;lastDate=null;initSim();startWeather(true);render()');
    assert.equal(h.select('#wt').textContent,'20°');assert.match(h.select('#wi').title,/SIM weather preview: Overcast/);
    h.run('tz="America/New_York"');
    assert.equal(h.run('Number.isNaN(simNow())'),true,'requested local wall time is in the newly adopted zone gap');
    let requests=0;h.ctx.fetch=()=>{requests++;throw Error('provider should not start on an unavailable scene');};
    const existingFrames=h.rafs.slice();
    assert.equal(existingFrames.length,1,'startWeather owns one pre-loop facts callback');
    await h.run(entry+'()');
    assert.equal(h.select('.left').textContent,'Simulation time unavailable');
    assertUnavailable(h);assert.equal(h.run('_weatherFactsPublication.complete'),true);
    assert.equal(requests,0);assert.equal(h.run('_loopStarted'),false);
    assert.deepEqual(h.rafs,existingFrames,'invalid entrance leaves the pre-existing callback alone');
  });
}

test('a held current-prayer loader reconciles an expired weather lease on the same return',async()=>{
  const h=fixture();establish(h,rain);advance(h,ttl+1);
  h.run('window.__heldPrayer=beginPrayerRequest("current",prayerCivilDay())');
  assert.ok(h.run('__heldPrayer'),'a real in-flight current owner holds this admission');
  assert.equal(h.select('#wt').textContent,'24°','no newer callback ran since expiry');
  let requests=0;h.ctx.fetch=()=>{requests++;throw Error('duplicate provider start');};
  await h.run('loadPrayerData()');assertUnavailable(h);assert.equal(h.run('_weatherFactsPublication.complete'),true);assert.equal(requests,0);
});

// The cold-prayer path leaves boot suspended on its real MessageChannel task and its
// provider promise. Drive complete rAF turns from their queue snapshot so callbacks
// posted inside a turn execute on the *next* turn, as in the browser.
function coldPrayerBoot(age){
  const h=fixture(),transport=[],paths=[],frames=[],stages=[];
  const schedule=h.ctx.requestAnimationFrame;
  h.ctx.requestAnimationFrame=callback=>{
    const body=String(callback);
    const nested=body.includes('new MessageChannel')?(body.includes('requestAnimationFrame(')?'boot-first':'boot-second'):null;
    return schedule(time=>{
      callback(time);
      if(nested)frames.push({nested,temperature:h.select('#wt').textContent,clock:h.clock.wall});
    });
  };
  h.ctx.__coldStages=stages;
  h.run(`for(const k of ["fetchWeather","fetchRadar","loadPrayerData","render","renderMoon","maintainPrayerDay","paintClouds","tieRainToClouds","publishResumePrayer"]){
    const fn=globalThis[k];globalThis[k]=function(...args){__coldStages.push(k);return fn.apply(this,args);};
  }
  const __coldNativeFacts=publishWeatherFacts;publishWeatherFacts=function(stage){__coldStages.push("weather:"+stage);return __coldNativeFacts(stage);};
  window.SalahMoonRuntime={request(){__coldStages.push("moon-request")},surface(){return null;}};
  today=null;tomorrow=null;lastDate=null;weather=null;`);
  const waiting={};
  h.ctx.fetch=raw=>{
    const url=new URL(raw),owner=url.hostname==='api.open-meteo.com'?'weather':url.hostname==='api.aladhan.com'?'prayer':null;
    assert.ok(owner,'controlled fixture only serves the actual weather/prayer routes');
    transport.push(owner);paths.push(url.pathname);
    if(owner==='prayer'&&waiting.prayer){
      assert.equal(h.run('_loopStarted'),true,'no additional prayer transport before handoff');
      assert.match(url.pathname,/\/09-09-2026$/,'ordinary native S1 resumption may prefetch the next prayer day');
      return new Promise(()=>{});
    }
    assert.ok(!waiting[owner],owner+' requested once during bootstrap');
    return new Promise(resolve=>{waiting[owner]=resolve;});
  };
  h.ctx.__bootCache=current(h,rain);
  h.run(`{const w=admitWeatherRecord(__bootCache,{lat,lon,units,zone:tz,target:currentWeatherTarget(),retrievedAt:Date.now()});
    localStorage.setItem(wxKey(),JSON.stringify({w,ts:Date.now()}));}`);
  advance(h,age);
  const pending=h.run('boot()');
  assertCurrent(h,'24°','Rain','off');
  assert.equal(h.run('_loopStarted'),false);
  assert.deepEqual(transport,[]);
  function turn(){
    const pendingAtStart=h.rafs.length;
    for(let i=0;i<pendingAtStart;i++)frame(h);
    return pendingAtStart;
  }
  async function flush(){await new Promise(resolve=>setImmediate(resolve));}
  async function launch(){
    for(let i=0;i<2;i++){
      turn();
      assert.deepEqual(transport,[],'providers start after the MessageChannel task');
    }
    assert.deepEqual(frames.map(f=>f.nested),['boot-first','boot-second']);
    assert.equal(h.tasks.length,1);assert.equal(h.advanceTask(),true);await flush();
    assert.deepEqual(transport,['weather','prayer']);
    const starts=stages.filter(name=>['fetchWeather','fetchRadar','loadPrayerData'].includes(name));
    assert.deepEqual(starts,['fetchWeather','fetchRadar','loadPrayerData']);
  }
  return {h,transport,paths,frames,stages,waiting,pending,turn,launch,flush};
}
for(const when of ['first','second']){
  test('the '+when+' nested cold-boot rAF returns with expired warm-cache weather withdrawn',()=>{
    const b=coldPrayerBoot(when==='first'?ttl:ttl-1);
    advance(b.h,1);b.turn();
    assert.equal(b.frames[0].nested,'boot-first');
    assert.equal(b.frames[0].temperature,when==='first'?'':'24°');
    advance(b.h,1);b.turn();
    assert.equal(b.frames[1].nested,'boot-second');assert.equal(b.frames[1].temperature,'');
    assertUnavailable(b.h);assert.deepEqual(b.transport,[]);
    assert.equal(b.h.tasks.length,1);assert.equal(b.h.run('_loopStarted'),false);
  });
}
for(const ready of [false,true]){
  test('a stalled cold prayer request keeps facts current '+(ready?'with a ready successor':'after weather fails')+' and hands off once',async()=>{
    const b=coldPrayerBoot(ttl),h=b.h;
    await b.launch();
    assert.equal(h.run('_loopStarted'),false);
    if(ready){
      const record=current(h,clear,'2026-09-08T12:00');
      b.waiting.weather({ok:true,status:200,json:async()=>({current:record,timezone:'Asia/Riyadh'})});
    }else b.waiting.weather({ok:false,status:503});
    await b.flush();
    const before=b.transport.slice();
    if(!ready)advance(h,1);
    for(let i=0;i<3;i++){
      b.stages.length=0;
      assert.equal(b.turn(),1,'exactly one weather-only frame while prayer is pending');
      assert.ok(b.stages.some(s=>s.startsWith('weather:')),'weather publisher reached');
      assert.ok(b.stages.every(s=>s.startsWith('weather:')),'no prayer, optional paint or acquisition work: '+b.stages);
      if(ready)assertCurrent(h,'27°','Clear','off');else assertUnavailable(h);
      assert.equal(h.run('_loopStarted'),false);assert.equal(h.rafs.length,1);
    }
    assert.deepEqual(b.transport,before);
    // A visibility boundary can occur before the normal loop listener exists.
    b.stages.length=0;h.visibility('hidden');
    const prior=h.run('_weatherFactsPublication');
    b.turn(); // Some hosts deliver an already queued callback even after becoming hidden.
    assert.equal(h.run('_weatherFactsPublication'),prior,'hidden callback leaves factual publication alone');
    assert.deepEqual(b.stages,[],'no hidden acquisition, prayer or optional art work');
    if(ready)advance(h,1);
    h.visibility('visible');assertUnavailable(h);assert.equal(h.rafs.length,1);
    assert.deepEqual(b.transport,before);
    const prayer=prayerForDate('08-09-2026');
    b.waiting.prayer({ok:true,status:200,json:async()=>({code:200,status:'OK',data:prayer})});
    await b.pending;
    assert.equal(h.run('_loopStarted'),true);assert.equal(h.rafs.length,1,'native rAF takes sole ownership');
    h.visibility('hidden');assert.equal(h.rafs.length,0);b.stages.length=0;
    h.visibility('visible');
    const ordered=b.stages.filter(s=>s==='publishResumePrayer'||s==='moon-request'||s.startsWith('weather:'));
    assert.deepEqual(ordered,['publishResumePrayer','weather:resume-before-exposure','moon-request','weather:resume-final'],
      'temporary visibility ownership ended before native S1 restore');
    assert.equal(h.rafs.length,1);
    assert.deepEqual(b.transport,['weather','prayer','prayer'],'only the existing S1 next-day prefetch follows handoff');
    assert.match(b.paths[1],/\/08-09-2026$/);assert.match(b.paths[2],/\/09-09-2026$/);
  });
}
