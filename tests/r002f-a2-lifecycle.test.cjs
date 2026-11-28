'use strict';
// R002F-A2, issue 96. Contained trials using authored native runtime.
const assert = require('node:assert/strict');
const test = require('node:test');
const {fixture,sourceValid,loopDriver} = require('./weather-no-timetable-fixture.cjs');

async function candidate() {
  return fixture({hash:'&qa=1&a2=1'});
}

test('A2 live expiry removes factual weather and precipitation while preserving the visual deck', async () => {
  const h = await candidate();
  h.at(899900);
  h.run('render()');
  const before = h.paint();
  assert.equal(before.precip,'on');
  h.at(900001);
  const after = h.paint();
  assert.equal(after.selected,false);
  assert.equal(after.precip,'off');
  assert.equal(after.lightning,'off');
  assert.equal(after.header.conditionState,'unavailable');
  assert.deepEqual(after.cov,before.cov,'visual coverage remains during the bounded hold');
  assert.notDeepEqual(after.phase,before.phase,'cloud motion continues during the hold');
});

test('A2 display-only hold does not survive its deadline or an uncorrelated forward clock step', async () => {
  const h = await candidate();
  h.at(899900);
  h.run('render()');
  h.at(900001);
  h.paint();
  assert.equal(h.run('weatherAppearance()?.phase'),'held');
  h.at(905002);
  assert.notEqual(h.run('weatherAppearance()?.phase'),'held');
  h.at(900001);
  h.clock.wall = sourceValid + 904001;
  assert.equal(h.run('weatherAppearance()'),null);
});

test('A2 capture-phase resume publishes the current prayer before the ordinary visibility listeners', async () => {
  const h = await candidate();
  const captures = [];
  h.ctx.document.addEventListener = (name, fn, capture) => {
    if (name === 'visibilitychange' && capture) captures.push(fn);
  };
  h.ctx.requestAnimationFrame = () => 1;
  h.ctx.cancelAnimationFrame = () => {};
  h.run('startRenderLoop()');
  assert.equal(captures.length,1,'prayer restore is registered before ordinary astronomy listeners');
  h.select('.c').classList.add('paused');
  h.ctx.document.visibilityState = 'visible';
  h.select('.left').textContent = 'old countdown';
  captures[0]();
  assert.notEqual(h.select('.left').textContent,'old countdown','prayer published in the restore event');
});

test('A2 a refined raster uses only the original within-age compatible hold basis', async () => {
  const api = await import('../real-sky/native-contract.mjs');
  const camera={azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0};
  const original={utcMs:1000,sceneIdentity:'target',generation:1,lat:24,lon:39,heightM:600,
    camera,weather:{src:'current',temp:24,vis:10000},lp:1,allowEstimates:true,units:'c'};
  const job=api.nativeJob(original,true);
  const basis={heightM:600,weather:original.weather};
  const expired={...original,utcMs:4000,heightM:0,weather:null,
    appearance:{phase:'held',refinedBasis:basis}};
  assert.equal(api.nativeResultCurrent(job,expired),false);
  const {nativeHeldResultCurrent:matches}=await import('../real-sky/native-host.mjs');
  assert.equal(matches(job,expired),true);
  assert.equal(matches(job,{...expired,paused:true}),false);
  assert.equal(matches(job,{...expired,utcMs:31001}),false);
  assert.equal(matches(job,{...expired,generation:2}),false);
  assert.equal(matches(job,{...expired,camera:{...camera,rollDeg:5}}),false);
  assert.equal(matches(job,{...expired,appearance:{phase:'neutralising',refinedBasis:basis}}),true);
  assert.equal(matches(job,{...expired,appearance:{phase:'changing',refinedBasis:basis}}),true);
  assert.equal(matches(job,{...expired,appearance:{phase:'neutralising',refinedBasis:null}}),false);
});

test('A2 a genuine acquisition failure releases the appearance and later retry cannot renew the deadline', async () => {
  const h = await candidate();
  h.at(899900);
  h.run('render()');
  h.at(900010);
  h.paint();
  assert.equal(h.run('weatherAppearance()?.phase'),'held');
  h.at(903090);
  h.ctx.fetch = async () => ({ok:false,status:503});
  await h.run('_wxRetry.weather=null;fetchWeather()');
  assert.equal(h.run('weatherAppearance()?.phase'),'neutralising');
  h.at(905000);
  assert.equal(h.run('weatherAppearance()'),null);
  h.at(965000);
  assert.equal(h.run('weatherAppearance()'),null);
});

test('A2 an equivalent fresh receipt does not start an atmospheric transition', async () => {
  const h = await candidate();
  h.at(899900);
  h.run('render()');
  h.at(900010);
  const held=h.paint();
  h.at(903090);
  h.freshAtNow();
  h.run('_wxRetry.weather=null');
  await h.refresh({time:new Date(sourceValid+900000+10800000).toISOString().slice(0,16)});
  assert.equal(h.run('!!selectedWeather()'),true);
  assert.equal(h.run('weatherAppearance()'),null);
  h.run('render()');
  assert.deepEqual(h.paint().cov,held.cov);
});

test('A2 genuine failure starts a bounded outgoing transition with the old provenance', async () => {
  const h = await candidate();
  h.at(899900);
  h.run('globalThis._cp9SiteElevation={heightM:600,generation:_runtimeGeneration,lat,lon};render()');
  h.at(900001);
  h.paint();
  h.at(903090);
  h.ctx.fetch = async () => ({ok:false,status:503});
  await h.run('_wxRetry.weather=null;fetchWeather()');
  const basis = h.run('weatherAppearance()?.refinedBasis');
  assert.equal(basis?.heightM,600);
  assert.equal(h.run('weatherAppearance()?.phase'),'neutralising');
  h.run('globalThis._cp9SiteElevation={heightM:900,generation:_runtimeGeneration,lat,lon}');
  assert.equal(h.run('weatherAppearance()?.refinedBasis?.heightM'),600);
  assert.equal(h.run('selectedWeather()'),null);
  h.at(904590);
  assert.equal(h.run('weatherAppearance()?.refinedBasis??null'),null);
});

test('A2 the first native frame withdraws factual claims before an optional renewal callback', async () => {
  const h = await candidate();
  h.at(899900);
  h.run('render()');
  assert.equal(h.paint().precip,'on');
  const loop = loopDriver(h);
  h.run(`const ordinaryRenewal=renewWeather;
    renewWeather=(...args)=>{
      globalThis.beforeRenewal={precip:document.querySelector('.c').dataset.precip,header:_lastWeatherHeader.conditionState};
      return ordinaryRenewal(...args);
    };`);
  h.at(903031);
  loop.frame();
  assert.equal(h.run('beforeRenewal.precip'),'off');
  assert.equal(h.run('beforeRenewal.header'),'unavailable');
});

test('A2 a late change cannot extend the original outgoing refinement deadline', async () => {
  const h = await candidate();
  h.at(899900);
  h.run('render()');
  h.at(900001);
  h.paint();
  h.at(904900);
  h.run('_wxRetry.weather=null');
  await h.refresh({time:new Date(sourceValid+900000+10800000).toISOString().slice(0,16),temperature_2m:26,visibility:24000});
  assert.equal(h.run('weatherAppearance()?.phase'),'changing');
  assert.ok(h.run('weatherAppearance()?.refinedBasis'));
  h.at(905001);
  assert.equal(h.run('weatherAppearance()?.phase'),'changing');
  assert.equal(h.run('weatherAppearance()?.refinedBasis'),null);
});

test('A2 a tab restored offscreen publishes prayer once when the card re-enters view', async () => {
  const h = await candidate();
  const receipts = [], handlers = [];
  let intersect;
  h.ctx.IntersectionObserver = class {
    constructor(callback) { intersect = callback; }
    observe() {}
  };
  h.ctx.document.addEventListener = (name, callback, capture) => {
    if (name === 'visibilitychange') handlers.push({callback,capture:!!capture});
  };
  h.ctx.requestAnimationFrame = () => { receipts.push('queue'); return 1; };
  h.ctx.cancelAnimationFrame = () => {};
  h.ctx.window.SalahMoonRuntime = {request(){receipts.push('moon');}};
  h.ctx.recordPrayer = () => receipts.push('prayer');
  h.ctx.recordSky = () => receipts.push('sky');
  h.run(`const ordinaryRender=render,ordinarySkyUpdate=updateSkySurface;
    render=(...args)=>{if(args[0]===true)recordPrayer();return ordinaryRender(...args);};
    updateSkySurface=(...args)=>{recordSky();return ordinarySkyUpdate(...args);};
    startRenderLoop();`);
  const visibility = state => {
    h.ctx.document.visibilityState = state;
    for (const receipt of handlers.filter(r=>r.capture)) receipt.callback();
    for (const receipt of handlers.filter(r=>!r.capture)) receipt.callback();
  };
  intersect([{isIntersecting:false}]);
  visibility('hidden');
  visibility('visible');
  h.select('.left').textContent = 'old countdown';
  receipts.length = 0;
  intersect([{isIntersecting:true}]);
  assert.deepEqual(receipts,['prayer','queue','moon','sky']);
  assert.notEqual(h.select('.left').textContent,'old countdown');
  visibility('visible');
  intersect([{isIntersecting:true}]);
  assert.deepEqual(receipts,['prayer','queue','moon','sky']);
});

test('A2 fully offscreen withdrawal shows the existing pending prayer and neutral dates until return', async () => {
  const h = await candidate();
  let intersect;
  h.ctx.IntersectionObserver = class {
    constructor(callback) { intersect = callback; }
    observe() {}
  };
  const loop=loopDriver(h);
  const date=h.run('_lastDateTruth.gregorianText');
  assert.ok(date);
  const initial=h.select('.left').textContent;
  assert.notEqual(initial,'Loading…');
  loop.visibility('hidden');
  assert.equal(h.select('.left').textContent,initial,'tab-only hide keeps its existing route');
  loop.visibility('visible');
  intersect([{isIntersecting:false}]);
  assert.equal(h.select('.left').textContent,'Loading…');
  assert.equal(h.select('.nt').textContent,'—');
  assert.equal(h.run('_lastDateTruth.gregorianText'),null);
  assert.equal(h.run('_lastDateTruth.hijriText'),null);
  assert.match(h.select('#ceDateButton').getAttribute('aria-label'),/Gregorian date unavailable/);
  const pending=h.run('_lastDateTruth');
  intersect([{isIntersecting:false}]);
  assert.equal(h.run('_lastDateTruth'),pending,'stationary offscreen notifications cannot republish a second placeholder');
  intersect([{isIntersecting:true}]);
  assert.equal(h.run('_lastDateTruth.gregorianText'),date);
  assert.notEqual(h.select('.left').textContent,'Loading…');
  intersect([{isIntersecting:false}]);
  intersect([{isIntersecting:true}]);
  assert.equal(h.run('_lastDateTruth.gregorianText'),date,'rapid re-entry publishes a valid current date');
});

function expiryTimer(h) {
  const due = h.clock.now + (sourceValid + 900001 - h.clock.wall);
  const matches = [...h.timers].filter(([, timer]) => timer.at === due);
  assert.equal(matches.length, 1, 'one deadline is armed for the painted wet record');
  return matches[0];
}

function fireExpiry(h, appointment) {
  const [id, timer] = appointment;
  h.timers.delete(id);
  timer.fn(...timer.args);
}

test('A2 one-shot expiry withdraws factual weather without a native frame or transport', async () => {
  const h = await candidate();
  const appointment = expiryTimer(h);
  const initial = h.read();
  h.at(899900);
  h.run('render()');
  assert.equal(expiryTimer(h)[0], appointment[0], 'repeat paint keeps the original one-shot');
  h.at(900000);
  assert.equal(h.read().selected, true, 'the selector remains inclusive at TTL');
  assert.equal(h.read().precip, 'on');
  h.at(900001);
  fireExpiry(h, appointment);
  const expired = h.read();
  assert.equal(expired.selected, false);
  assert.equal(expired.precip, 'off');
  assert.equal(expired.lightning, 'off');
  assert.equal(expired.header.conditionState, 'unavailable');
  assert.match(h.select('#wi').getAttribute('aria-label'), /Weather unavailable/);
  assert.equal(expired.requests, initial.requests);
  assert.equal(expired.publication.revision, initial.publication.revision, 'deadline does not modify the cloud receipt');
  assert.deepEqual(expired.cov, initial.cov, 'deadline leaves the atmospheric deck alone');
  assert.deepEqual(expired.raster, initial.raster, 'deadline does not paint the foreground');
  fireExpiry(h, appointment);
  assert.equal(h.read().header.paintedAt, expired.header.paintedAt, 'duplicate callback has no effect');
});

test('A2 early dispatch after a backwards wall adjustment keeps the original expiry', async () => {
  const h = await candidate();
  const appointment = expiryTimer(h);
  h.at(900000);
  h.clock.wall -= 400;
  fireExpiry(h, appointment);
  assert.equal(h.read().precip, 'on');
  const rearmed = expiryTimer(h);
  assert.notEqual(rearmed[0], appointment[0]);
  h.clock.wall = sourceValid + 900050;
  h.clock.now += 500;
  fireExpiry(h, appointment);
  assert.equal(h.read().precip, 'on', 'superseded early callback cannot act again');
  fireExpiry(h, rearmed);
  assert.equal(h.read().header.conditionState, 'unavailable');
  assert.equal(h.read().precip, 'off');
});

test('A2 deadline belonging to a painted old record cannot clear a valid new publication', async () => {
  const h = await candidate();
  const appointment = expiryTimer(h);
  h.at(900051);
  h.run('_wxRetry.weather=null');
  await h.refresh({
    time:new Date(sourceValid+900000+10800000).toISOString().slice(0,16),
    temperature_2m:26, weather_code:0, precipitation:0, rain:0
  });
  h.run('render()');
  assert.equal(h.read().selected, true);
  fireExpiry(h, appointment);
  assert.equal(h.read().header.temperature, 26);
  assert.equal(h.read().header.conditionState, 'model-estimated-clear');
});

test('A2 hiding cancels the factual deadline and ordinary resume reconciles expired sinks', async () => {
  const h = await candidate();
  const loop = loopDriver(h);
  const appointment = expiryTimer(h);
  loop.visibility('hidden');
  assert.equal(h.timers.has(appointment[0]), false);
  h.at(900011);
  fireExpiry(h, appointment);
  assert.equal(h.read().header.temperature, 24, 'hidden stale callback cannot perform publication');
  loop.visibility('visible');
  assert.equal(h.read().header.conditionState, 'unavailable');
  assert.equal(h.read().precip, 'off');
});

test('A2 an eligible resume re-arms the original expiry without opening a new window', async () => {
  const h = await candidate();
  const loop = loopDriver(h);
  const first = expiryTimer(h);
  loop.visibility('hidden');
  h.at(899500);
  loop.visibility('visible');
  const resumed = expiryTimer(h);
  assert.notEqual(resumed[0], first[0]);
  assert.equal(resumed[1].at, first[1].at, 'visibility cannot renew the weather record');
  assert.equal(h.read().precip, 'on');
});

test('ordinary weather does not arm the trial-only factual expiry deadline', async () => {
  const h = await fixture({hash:'&qa=1'});
  const due = h.clock.now + (sourceValid + 900001 - h.clock.wall);
  assert.equal([...h.timers.values()].filter(timer => timer.at === due).length, 0);
  assert.equal(h.read().selected, true);
});

async function admitExpirySuccessor(h,wet) {
  h.at(900051);
  h.run('_wxRetry.weather=null');
  await h.refresh({
    time:new Date(sourceValid+900000+10800000).toISOString().slice(0,16),
    temperature_2m:26, weather_code:wet?63:0, precipitation:wet?3:0, rain:wet?3:0
  });
  assert.equal(h.read().selected,true);
  assert.equal(h.run('selectedWeather()?.temp'),26);
}

function verifyDueSuccessor(h,wet,before) {
  const current=h.read();
  assert.equal(current.header.temperature,26);
  assert.equal(current.header.conditionState,wet?'model-estimated-rain':'model-estimated-clear');
  assert.equal(current.precip,wet?'on':'off');
  assert.equal(current.lightning,'off');
  assert.match(h.select('#wi').getAttribute('aria-label'),wet?/Rain.*current model estimate/i:/Clear.*current model estimate/i);
  assert.equal(h.run('_a2WeatherExpiry?.deadline'),sourceValid+1800001,'replacement retains its own expiry');
  assert.equal(h.calls.filter(call=>call.host==='api.open-meteo.com').length,before.weatherRequests,'no weather request in the expiry writer');
  assert.equal(current.publication.revision,before.publication.revision,'only factual sinks publish');
  assert.deepEqual(current.raster,before.raster);
}

test('A2 reconciles an admitted but unpainted wet or clear successor in the due task',async()=>{
  for(const wet of [false,true]){
    const h=await candidate(),first=expiryTimer(h);
    await admitExpirySuccessor(h,wet);
    const before={...h.read(),weatherRequests:h.calls.filter(call=>call.host==='api.open-meteo.com').length};
    assert.equal(before.header.temperature,24);
    assert.equal(before.precip,'on');
    fireExpiry(h,first);
    verifyDueSuccessor(h,wet,before);
    const published=h.read().header.paintedAt;
    fireExpiry(h,first);
    assert.equal(h.read().header.paintedAt,published);
  }
});

test('A2 resume reconciles fresh admission after hidden old deadline was cancelled',async()=>{
  const h=await candidate(),first=expiryTimer(h),loop=loopDriver(h);
  loop.visibility('hidden');
  await admitExpirySuccessor(h,false);
  fireExpiry(h,first);
  const before={...h.read(),weatherRequests:h.calls.filter(call=>call.host==='api.open-meteo.com').length};
  assert.equal(before.header.temperature,24);
  loop.visibility('visible');
  verifyDueSuccessor(h,false,before);
});

test('A2 an early callback withdraws a source whose receipt became future-dated', async () => {
  const h = await candidate(), first = expiryTimer(h);
  h.at(900000);
  h.clock.wall -= 20000;
  const prior = h.read();
  assert.equal(prior.selected, false);
  assert.ok(prior.eligibility.receiptAgeMs<0);
  assert.equal(prior.header.temperature,24);
  fireExpiry(h,first);
  const withdrawn=h.read();
  assert.equal(withdrawn.header.conditionState,'unavailable');
  assert.equal(withdrawn.precip,'off');
  assert.equal(h.run('_a2WeatherExpiry'),null);
  assert.equal(withdrawn.requests,prior.requests);
  assert.equal(withdrawn.publication.revision,prior.publication.revision);
  assert.deepEqual(withdrawn.cov,prior.cov);
});

test('A2 an early callback reconciles a newer already-eligible decision', async () => {
  const h=await candidate(),first=expiryTimer(h);
  h.at(899900);
  h.run('_wxRetry.weather=null;weatherTrack=null');
  await h.refresh({
    time:new Date(sourceValid+840000+10800000).toISOString().slice(0,16),
    temperature_2m:26,weather_code:0,precipitation:0,rain:0
  });
  const prior=h.read();
  assert.equal(prior.selected,true);
  assert.equal(prior.header.temperature,24);
  fireExpiry(h,first);
  const replacement=h.read();
  assert.equal(replacement.header.temperature,26);
  assert.equal(replacement.precip,'off');
  assert.equal(h.run('_a2WeatherExpiry?.deadline'),sourceValid+1740001);
  assert.equal(replacement.requests,prior.requests);
  assert.equal(replacement.publication.revision,prior.publication.revision);
});

const cloudLeaseEdge = 900001;
const cloudLeaseAt = (h,ms) => h.at(cloudLeaseEdge+ms);
const paintCloudLeaseTheme = h => h.run('applyTheme(window.__priorModel);paintClouds(simNow()/1000);tieRainToClouds()');
const currentCloudLeaseCoverage = h => JSON.parse(h.run('JSON.stringify((()=>{const A=atmosphere(window.__priorModel);return [A.cloudLayerLow,A.cloudLayerMid,A.cloudLayerHigh];})())'));
async function paintCloudLeaseOrigin(oldLayers,reduced=false) {
  const h = await fixture({reduced,hash:'&qa=1&a2=1'});
  cloudLeaseAt(h,-101);
  h.run('_wxRetry.weather=null;weatherTrack=null');
  await h.refresh({cloud_cover_low:oldLayers[0],cloud_cover_mid:oldLayers[1],cloud_cover_high:oldLayers[2]});
  h.run('window.__priorModel=model()');
  paintCloudLeaseTheme(h);
  return h;
}
async function admitCloudLeaseSuccessor(h, value, delay=4200) {
  cloudLeaseAt(h,delay);
  h.run('_wxRetry.weather=null;weatherTrack=null');
  await h.refresh({time:new Date(sourceValid+900000+10800000).toISOString().slice(0,16),
    weather_code:value?3:0,precipitation:0,rain:0,cloud_cover:value?60:0,
    cloud_cover_low:value?38:0,cloud_cover_mid:value?29:0,cloud_cover_high:value?16:0});
  assert.equal(h.run('selectedWeather()?.code'),value?3:0);
}
test('pending current weather is held before decline and removes outgoing targets and raster at the original deadline', async () => {
  const h = await paintCloudLeaseOrigin([92,90,60]);
  cloudLeaseAt(h,3499);
  paintCloudLeaseTheme(h);
  const last = h.read();
  assert.equal(last.publication.state,'appearance-only');
  assert.ok(last.raster.currentFills>0);
  assert.equal(last.precip,'off');
  cloudLeaseAt(h,5000);
  const exact = h.paint();
  assert.equal(exact.selected,false);
  assert.equal(exact.header.temperature,null);
  assert.equal(exact.publication.state,'withdrawn-unavailable');
  assert.deepEqual(exact.targets,[0,0,0]);
  assert.deepEqual(exact.cov,[0,0,0]);
  assert.equal(exact.raster.currentFills,0);
  cloudLeaseAt(h,5001);
  paintCloudLeaseTheme(h);
  assert.deepEqual(h.read().cov,[0,0,0]);
});
for (const successor of [false,true]){
  test('earliest deadline settles only the outgoing layer with independent prior covers, incoming '+(successor?'cloudy':'clear'), async () => {
    const observed=[];
    for(const old of [[92,90,60],[74,36,12]]){
      const h=await paintCloudLeaseOrigin(old);
      const oldRecord=h.read().raw;
      await admitCloudLeaseSuccessor(h,successor);
      const expected=currentCloudLeaseCoverage(h);
      assert.equal(expected.some(v=>v>0),successor);
      cloudLeaseAt(h,4999);
      paintCloudLeaseTheme(h);
      const prev=h.read();
      assert.notDeepEqual(prev.cov,expected);
      assert.equal(prev.precip,'off');
      h.run('window.__blendedReceipt=cloudPublicationReceipt()');
      const requests=prev.requests;
      cloudLeaseAt(h,5000);
      const now=h.paint();
      assert.deepEqual(now.targets,expected);
      assert.deepEqual(now.cov,expected);
      assert.equal(now.raster.currentFills>0,successor);
      assert.equal(now.publication.state,'eligible-published');
      assert.equal(h.run('cloudPublicationCurrent(window.__blendedReceipt)'),false);
      assert.equal(now.requests,requests);
      assert.notEqual(now.raw.currentValidAt,oldRecord.currentValidAt);
      cloudLeaseAt(h,5001);
      paintCloudLeaseTheme(h);
      assert.deepEqual(h.read().cov,expected);
      observed.push(now.cov);
    }
    assert.deepEqual(observed[0],observed[1]);
  });
}

test('a later replacement cannot revive the old cloud basis after the first transition deadline', async () => {
  const h=await paintCloudLeaseOrigin([92,90,60]);
  await admitCloudLeaseSuccessor(h,false,3000);
  cloudLeaseAt(h,4499);
  paintCloudLeaseTheme(h);
  assert.ok(h.run('_a2DisplayedCloud'));
  cloudLeaseAt(h,4500);
  assert.deepEqual(h.paint().cov,[0,0,0]);
  await admitCloudLeaseSuccessor(h,true,4750);
  const expected=currentCloudLeaseCoverage(h);
  assert.ok(expected.some(v=>v>0));
  assert.ok(h.run('weatherAppearance()'), 'there is fresh metadata about a genuine appearance change');
  paintCloudLeaseTheme(h);
  assert.equal(h.run('_a2DisplayedCloud'),null,'an already retired cloud basis is never republished');
  assert.deepEqual(h.read().targets,expected);
});
for (const successor of ['none','clear','cloudy','equal']) {
  test('cloud-only receipt binds the same deadline before the first theme writer, successor '+successor, async () => {
    const covered = [];
    for (const old of [[92,90,60],[74,36,12]]) {
      const h=await paintCloudLeaseOrigin(old);
      cloudLeaseAt(h,100);
      const held=h.paint();
      assert.equal(held.publication.state,'appearance-only');
      assert.ok(held.raster.currentFills>0);
      if(successor==='clear'||successor==='cloudy') await admitCloudLeaseSuccessor(h,successor==='cloudy');
      if(successor==='equal') {
        cloudLeaseAt(h,4200);
        h.run('_wxRetry.weather=null;weatherTrack=null');
        await h.refresh({
          time:new Date(sourceValid+900000+10800000).toISOString().slice(0,16),
          cloud_cover_low:old[0],cloud_cover_mid:old[1],cloud_cover_high:old[2]
        });
      }
      cloudLeaseAt(h,4999);
      const before=h.paint();
      assert.ok(before.cov.some(v=>v>0));
      cloudLeaseAt(h,5000);
      const expected=successor==='none'?[0,0,0]:currentCloudLeaseCoverage(h);
      paintCloudLeaseTheme(h);
      const arrived=h.read();
      assert.deepEqual(arrived.targets,expected);
      if(successor==="equal"){
        for(let layer=0;layer<3;layer++){
          const [lo,hi]=[before.cov[layer],expected[layer]].sort((a,b)=>a-b);
          assert.ok(lo<=arrived.cov[layer]&&arrived.cov[layer]<=hi);
        }
      }else assert.deepEqual(arrived.cov,expected);
      assert.equal(arrived.raster.currentFills>0,expected.some(v=>v>0));
      assert.equal(arrived.publication.state,successor==='none'?'withdrawn-unavailable':'eligible-published');
      cloudLeaseAt(h,5001);
      const later=h.paint();
      assert.deepEqual(later.cov,successor==="equal"?arrived.cov:expected);
      covered.push(arrived.cov);
    }
    if(successor!=='equal') assert.deepEqual(covered[0],covered[1]);
  });
}
function checkCloudLeaseCover(actual, expected) {
  for (let layer=0;layer<3;layer++) assert.ok(Math.abs(actual[layer]-expected[layer])<1e-9,
    'layer '+layer+': '+actual[layer]+' versus '+expected[layer]);
}
test('the outgoing cloud contribution is half-way at the absolute midpoint of a real clear transition', async () => {
  const h=await paintCloudLeaseOrigin([92,90,60]);
  cloudLeaseAt(h,100);
  const held=h.paint().cov;
  await admitCloudLeaseSuccessor(h,false,3000);
  cloudLeaseAt(h,3750);
  paintCloudLeaseTheme(h);
  checkCloudLeaseCover(h.read().cov,held.map(v=>v/2));
  cloudLeaseAt(h,4499);
  paintCloudLeaseTheme(h);
  checkCloudLeaseCover(h.read().cov,held.map(v=>v/1500));
  cloudLeaseAt(h,4500);
  assert.deepEqual(h.paint().cov,[0,0,0]);
});
test('genuine outage starts the same cloud-only progression without granting factual permission', async () => {
  const h=await paintCloudLeaseOrigin([92,90,60]);
  cloudLeaseAt(h,100);
  const held=h.paint().cov;
  cloudLeaseAt(h,3000);
  h.ctx.fetch=async()=>({ok:false,status:503});
  await h.run('_wxRetry.weather=null;fetchWeather()');
  cloudLeaseAt(h,3750);
  paintCloudLeaseTheme(h);
  const midpoint=h.read();
  checkCloudLeaseCover(midpoint.cov,held.map(v=>v/2));
  assert.equal(midpoint.precip,'off');
  assert.equal(midpoint.header.conditionState,'unavailable');
  cloudLeaseAt(h,4500);
  assert.deepEqual(h.paint().cov,[0,0,0]);
});
test('replacement during outgoing decay uses the same start and earliest deadline', async () => {
  const h=await paintCloudLeaseOrigin([92,90,60]);
  cloudLeaseAt(h,100);
  const held=h.paint().cov;
  await admitCloudLeaseSuccessor(h,false,3000);
  cloudLeaseAt(h,3500);
  paintCloudLeaseTheme(h);
  await admitCloudLeaseSuccessor(h,true,3690);
  cloudLeaseAt(h,3750);
  const target=currentCloudLeaseCoverage(h);
  paintCloudLeaseTheme(h);
  checkCloudLeaseCover(h.read().cov,held.map((v,i)=>(v+target[i])/2));
  cloudLeaseAt(h,4500);
  assert.deepEqual(h.paint().cov,target);
});
test('a reduced-motion late arrival spends only the 800 ms before the original deadline', async () => {
  const h=await paintCloudLeaseOrigin([92,90,60],true);
  cloudLeaseAt(h,100);
  const held=h.paint().cov;
  await admitCloudLeaseSuccessor(h,false,4200);
  cloudLeaseAt(h,4600);
  paintCloudLeaseTheme(h);
  checkCloudLeaseCover(h.read().cov,held.map(v=>v/2));
  cloudLeaseAt(h,5000);
  assert.deepEqual(h.paint().cov,[0,0,0]);
});
const foregroundCloudReceipt = h => h.run('window.__cloud=captureCloudPublication()');
const cloudReceiptIsCurrent = h => h.run('cloudPublicationCurrent(window.__cloud)');
async function withCutoffSuccessor(kind) {
  const h=await paintCloudLeaseOrigin([92,90,60]);
  cloudLeaseAt(h,100);
  h.paint();
  if(kind!=='unavailable')await admitCloudLeaseSuccessor(h,kind==='cloudy',4200);
  cloudLeaseAt(h,4999);
  paintCloudLeaseTheme(h);
  h.run('window.__olderCloud=cloudPublicationReceipt()');
  cloudLeaseAt(h,5000);
  return h;
}
for (const order of ['theme-first','consumer-first','ordinary-first']) {
  test('atomic cutoff cloud handoff: current cloudy raster, columns and receipt in '+order, async () => {
    const h=await withCutoffSuccessor('cloudy');
    if(order==='theme-first')h.run('applyTheme(window.__priorModel)');
    if(order==='ordinary-first')h.paint();
    const before=h.read();
    const requests=before.requests;
    foregroundCloudReceipt(h);
    const after=h.read();
    assert.equal(cloudReceiptIsCurrent(h),true);
    assert.equal(h.run('cloudPublicationCurrent(window.__olderCloud)'),false);
    assert.deepEqual(after.cov, [0.38,0.29,0.16]);
    assert.ok(after.raster.currentFills>0);
    assert.ok(after.density>0);
    assert.equal(after.requests,requests);
    assert.deepEqual(after.phase,before.phase,'capture never advances the existing motion phase');
    assert.deepEqual(after.life,before.life);
    for(let i=0;i<3;i++)foregroundCloudReceipt(h);
    assert.deepEqual(h.read().raster,after.raster,'repeated consumers do not redraw');
  });
}
test('atomic cutoff cloud handoff: partial draw failure leaves no current receipt and can recover', async () => {
  const h=await withCutoffSuccessor('cloudy');
  h.run('applyTheme(window.__priorModel);window.__cloud=cloudPublicationReceipt()');
  const canvas=h.select('.cloudcanvas'), fill=canvas.ctx.fill;
  const before=h.read();
  let attempts=0;
  canvas.ctx.fill=function(){
    fill.call(this);
    if(++attempts===3)throw Error('controlled raster draw failure');
  };
  assert.throws(()=>foregroundCloudReceipt(h),/controlled raster draw failure/);
  const failed=h.read();
  assert.equal(failed.raster.currentFills,0);
  assert.equal(failed.density,0);
  assert.equal(cloudReceiptIsCurrent(h),false);
  assert.equal(failed.requests,before.requests);
  assert.equal(failed.precip,before.precip);
  assert.deepEqual(failed.phase,before.phase);
  canvas.ctx.fill=fill;
  foregroundCloudReceipt(h);
  const recovered=h.read();
  assert.equal(cloudReceiptIsCurrent(h),true);
  assert.ok(recovered.raster.currentFills>0);
  assert.ok(recovered.density>0);
  assert.deepEqual(recovered.phase,before.phase);
});
for (const kind of ['clear','unavailable']){
  test('atomic cutoff cloud handoff: genuine '+kind+' stays empty and current', async () => {
    const h=await withCutoffSuccessor(kind);
    foregroundCloudReceipt(h);
    const now=h.read();
    assert.equal(cloudReceiptIsCurrent(h),true);
    assert.equal(now.raster.currentFills,0);
    assert.equal(now.density,0);
    assert.deepEqual(now.cov,[0,0,0]);
    assert.equal(now.publication.state,kind==='clear'?'eligible-published':'withdrawn-unavailable');
    const ready=now.raster;
    foregroundCloudReceipt(h);
    assert.deepEqual(h.read().raster,ready);
  });
}

test('atomic cutoff cloud handoff: an uninitialized pose cannot produce a deferrable empty capture', async () => {
  const h=await withCutoffSuccessor('cloudy');
  h.run('applyTheme(window.__priorModel);_cloudMotion.key=null;window.__cloud=void 0');
  assert.throws(()=>foregroundCloudReceipt(h),/current cloud raster cannot be captured/i);
  assert.equal(h.run('typeof window.__cloud'),'undefined','the failed attempt cannot return a receipt to a capture');
  assert.equal(h.read().raster.currentFills,0);
  assert.equal(h.read().density,0);
  h.run('paintClouds(simNow()/1000)');
  foregroundCloudReceipt(h);
  const current=h.read();
  assert.equal(cloudReceiptIsCurrent(h),true);
  assert.ok(current.raster.currentFills>0);
  assert.ok(current.density>0);
  assert.equal(h.run('cloudPublicationCurrent(window.__olderCloud)'),false);
});

test('pending cloud: no reply reduces only displayed old cover over the final original 1500 ms', async () => {
  const h=await paintCloudLeaseOrigin([92,90,60]);
  cloudLeaseAt(h,100);
  const original=h.paint().cov;
  cloudLeaseAt(h,3499);
  paintCloudLeaseTheme(h);
  checkCloudLeaseCover(h.read().cov,original);
  cloudLeaseAt(h,4250);
  paintCloudLeaseTheme(h);
  const midway=h.read();
  checkCloudLeaseCover(midway.cov,original.map(v=>v/2));
  assert.equal(midway.precip,'off');
  assert.equal(midway.selected,false);
  assert.equal(midway.publication.state,'appearance-only');
  cloudLeaseAt(h,4999);
  paintCloudLeaseTheme(h);
  checkCloudLeaseCover(h.read().cov,original.map(v=>v/1500));
  cloudLeaseAt(h,5000);
  const final=h.paint();
  assert.deepEqual(final.cov,[0,0,0]);
  assert.equal(final.raster.currentFills,0);
});
for(const kind of ['clear','cloudy']){
  test('pending cloud: late '+kind+' preserves the old rate and spends only remaining time on a current successor', async () => {
    const h=await paintCloudLeaseOrigin([92,90,60]);
    cloudLeaseAt(h,100);
    const original=h.paint().cov;
    cloudLeaseAt(h,3800);
    paintCloudLeaseTheme(h);
    await admitCloudLeaseSuccessor(h,kind==='cloudy',4200);
    const successor=currentCloudLeaseCoverage(h);
    paintCloudLeaseTheme(h);
    checkCloudLeaseCover(h.read().cov,original.map(v=>v*(800/1500)));
    cloudLeaseAt(h,4600);
    paintCloudLeaseTheme(h);
    checkCloudLeaseCover(h.read().cov,original.map((v,k)=>v*(400/1500)+successor[k]*.5));
    cloudLeaseAt(h,5000);
    assert.deepEqual(h.paint().cov,successor);
  });
}
for(const at of [3030,4750]){
  test('pending cloud: equivalent admitted report at '+at+' has zero old-appearance permission', async () => {
    const h=await paintCloudLeaseOrigin([92,90,60]);
    cloudLeaseAt(h,100);
    const original=h.paint().cov;
    cloudLeaseAt(h,at-1);
    paintCloudLeaseTheme(h);
    const prior=h.read();
    if(at<3500)checkCloudLeaseCover(prior.cov,original);
    else assert.ok(prior.cov[0]<original[0]);
    cloudLeaseAt(h,at);
    h.run('_wxRetry.weather=null;weatherTrack=null');
    await h.refresh({
      time:new Date(sourceValid+900000+10800000).toISOString().slice(0,16),
      cloud_cover_low:92,cloud_cover_mid:90,cloud_cover_high:60
    });
    paintCloudLeaseTheme(h);
    const next=h.read();
    assert.equal(next.publication.state,'eligible-published');
    assert.equal(next.selected,true);
    assert.equal(h.run('currentCloudAppearance()'),null);
    assert.equal(h.run('_a2DisplayedCloud'),null);
    if(at<3500)checkCloudLeaseCover(next.cov,original);
    else for(let k=0;k<3;k++)assert.ok(prior.cov[k]<next.cov[k]&&next.cov[k]<original[k]);
  });
}



test('pending cloud: a contained outage during the decline cannot restart it', async () => {
  const h=await paintCloudLeaseOrigin([92,90,60]);
  cloudLeaseAt(h,100);
  const original=h.paint().cov;
  cloudLeaseAt(h,3800);
  paintCloudLeaseTheme(h);
  cloudLeaseAt(h,4100);
  h.ctx.fetch=async()=>({ok:false,status:503});
  await h.run('_wxRetry.weather=null;fetchWeather()');
  cloudLeaseAt(h,4300);
  paintCloudLeaseTheme(h);
  const underway=h.read();
  checkCloudLeaseCover(underway.cov,original.map(v=>v*(700/1500)));
  assert.equal(underway.precip,'off');
  assert.equal(underway.header.conditionState,'unavailable');
  cloudLeaseAt(h,5000);
  assert.deepEqual(h.paint().cov,[0,0,0]);
});

const sampleClock=900001+4822;
const replyTime=new Date(sourceValid+900000+10800000).toISOString().slice(0,16);
const readWeatherReturnAdmission=h=>JSON.parse(h.run('JSON.stringify(weatherRenewalPresentation())'));
async function admitWeatherReturnRecord(h,time=sampleClock,overrides={}){
 h.at(time);h.run('_wxRetry.weather=null;weatherTrack=null');await h.refresh({time:replyTime,...overrides});
 assert.equal(h.run('!!selectedWeather()'),true);
 return h.clock.now;
}
test('actual native admission time survives a wall rollback before preview first observes it',async()=>{
 const h=await fixture({hash:'&qa=1&a2=1'});
 const first=await admitWeatherReturnRecord(h);
 h.clock.now+=200;h.clock.wall+=10;
 const sampled=readWeatherReturnAdmission(h);
 assert.equal(sampled.admittedAt,first);
 assert.equal(sampled.deadline,first+1500);
});
test('two equivalent real admissions before preview observes either retain the first deadline',async()=>{
 const h=await fixture({hash:'&qa=1&a2=1'});
 const first=await admitWeatherReturnRecord(h);
 const previous=h.run('selectedWeather()');
 const second=await admitWeatherReturnRecord(h,sampleClock+180);
 assert.notEqual(h.run('selectedWeather()'),previous);
 assert.ok(second>first);
 assert.equal(readWeatherReturnAdmission(h).admittedAt,first);
 assert.equal(readWeatherReturnAdmission(h).deadline,first+1500);
});
test('different current visual input has its own ingress and a routine timely admission is exact',async()=>{
 const h=await fixture({hash:'&qa=1&a2=1'});
 const original=await admitWeatherReturnRecord(h);
 assert.equal(readWeatherReturnAdmission(h).admittedAt,original);
 const next=await admitWeatherReturnRecord(h,sampleClock+180,{cloud_cover:10,cloud_cover_low:10,cloud_cover_mid:0,cloud_cover_high:0,weather_code:0,rain:0,precipitation:0});
 assert.equal(readWeatherReturnAdmission(h).admittedAt,next);
 assert.equal(readWeatherReturnAdmission(h).deadline,next+1500);
});
test('reload without a live event and target generation cannot recreate monotonic authority',async()=>{
 const h=await fixture({hash:'&qa=1&a2=1'});
 await admitWeatherReturnRecord(h);
 assert.notEqual(readWeatherReturnAdmission(h),null);
 h.run('weather=null;if(typeof _a2WeatherReturnAdmission!=="undefined")_a2WeatherReturnAdmission=null;loadWx()');
 assert.equal(h.run('!!selectedWeather()'),true,'cache still supports existing facts');
 assert.equal(readWeatherReturnAdmission(h),null,'a new page has no local live admission for the cache record');
 await admitWeatherReturnRecord(h,sampleClock+180);
 assert.notEqual(readWeatherReturnAdmission(h),null);
 h.run('_runtimeGeneration++');
 assert.equal(readWeatherReturnAdmission(h),null);
});

test('pending cloud raster samples the existing cutoff clock on irregular and duplicate draws',async()=>{
  const h=await paintCloudLeaseOrigin([92,90,60]);
  cloudLeaseAt(h,100);
  const original=h.paint().cov;
  cloudLeaseAt(h,3790);
  paintCloudLeaseTheme(h);
  for(const at of [3855,4166,4427,4821,4999]){
    cloudLeaseAt(h,at);
    const before=h.read(),drawn=h.paint();
    checkCloudLeaseCover(drawn.cov,original.map(c=>c*(5000-at)/1500));
    assert.deepEqual(drawn.targets,drawn.cov);
    assert.ok(drawn.raster.clears>before.raster.clears);
    assert.equal(drawn.precip,'off');
    const duplicate=h.paint();
    assert.deepEqual(duplicate.cov,drawn.cov);
    assert.deepEqual(duplicate.phase,drawn.phase,'an equal-time draw cannot advance motion');
  }
  cloudLeaseAt(h,5000);
  const retired=h.paint();
  assert.deepEqual(retired.cov,[0,0,0]);
  assert.equal(retired.raster.currentFills,0);
  assert.equal(retired.density,0);
});
test('actual raster sampling retains current cloudy successor during and after the shortened pending return',async()=>{
  const h=await paintCloudLeaseOrigin([92,90,60]);
  cloudLeaseAt(h,100);
  const original=h.paint().cov;
  cloudLeaseAt(h,3810);
  paintCloudLeaseTheme(h);
  await admitCloudLeaseSuccessor(h,true,4200);
  const current=currentCloudLeaseCoverage(h);
  paintCloudLeaseTheme(h);
  for(const at of [4255,4600,4977]){
    cloudLeaseAt(h,at);
    const state=h.paint();
    checkCloudLeaseCover(state.cov,original.map((c,i)=>c*(5000-at)/1500+current[i]*(at-4200)/800));
    assert.equal(state.publication.state,'eligible-published');
    assert.ok(state.raster.currentFills>0&&state.density>0);
  }
  cloudLeaseAt(h,5000);
  const retired=h.paint();
  assert.deepEqual(retired.cov,current);
  assert.ok(retired.raster.currentFills>0&&retired.density>0);
});

async function postNeutralReceipt(kind,reduced=false){
  const h=await paintCloudLeaseOrigin([92,90,60],reduced);
  cloudLeaseAt(h,100);
  h.paint();
  cloudLeaseAt(h,5030);
  paintCloudLeaseTheme(h);
  assert.equal(h.read().publication.state,'withdrawn-unavailable');
  assert.equal(h.read().raster.currentFills,0);
  await admitCloudLeaseSuccessor(h,kind==='cloudy',5652);
  h.run('applyTheme(window.__priorModel)');
  return h;
}
for(const reduced of [false,true]){
  for(const first of ['foreground','ordinary']){
    test('post-neutral first current cloud binds pixels and columns, '+first+' first, reduced='+reduced,async()=>{
      const h=await postNeutralReceipt('cloudy',reduced);
      const before=h.read();
      if(first==='ordinary')h.run('paintClouds(simNow()/1000)');
      foregroundCloudReceipt(h);
      const after=h.read();
      assert.equal(cloudReceiptIsCurrent(h),true);
      assert.equal(after.publication.state,'eligible-published');
      assert.ok(after.raster.currentFills>0,'current cloudy capture has actual new pixels');
      assert.ok(after.density>0,'current cloud columns are drawn together');
      assert.equal(after.precip,before.precip);
      assert.equal(after.requests,before.requests);
      if(first==='foreground')assert.equal(h.run('_cloudDirty'),true,'preserve the ordinary cloud/rain writer');
      assert.deepEqual(after.phase,before.phase,'the foreground read does not advance motion');
      foregroundCloudReceipt(h);foregroundCloudReceipt(h);
      assert.deepEqual(h.read().raster,after.raster,'duplicate captures do not redraw');
    });
  }
}
test('post-neutral current clear remains genuinely empty',async()=>{
  const h=await postNeutralReceipt('clear');
  foregroundCloudReceipt(h);
  assert.equal(cloudReceiptIsCurrent(h),true);
  assert.equal(h.read().raster.currentFills,0);
  assert.equal(h.read().density,0);
});
test('post-neutral current cloud receipt stays pending through supersession until current paint',async()=>{
  const h=await postNeutralReceipt('cloudy');
  h.run('window.__oldCloud=cloudPublicationReceipt();window.__originalCloudRecord=selectedWeather()');
  await admitCloudLeaseSuccessor(h,true,5700);
  assert.equal(h.run('selectedWeather()!==window.__originalCloudRecord'),true);
  foregroundCloudReceipt(h);
  assert.equal(h.read().publication.state,'withdrawn-unavailable');
  assert.equal(h.run('cloudPublicationCurrent(window.__oldCloud)'),false);
  h.run('paintClouds(simNow()/1000)');
  assert.equal(h.read().raster.currentFills,0,'ordinary paint cannot fill a superseded pending source');
  h.run('applyTheme(window.__priorModel)');
  foregroundCloudReceipt(h);
  assert.equal(cloudReceiptIsCurrent(h),true);
  assert.ok(h.read().raster.currentFills>0);
  assert.equal(h.run('cloudPublicationCurrent(window.__oldCloud)'),false);
});
test('post-neutral supersession after drawing revokes the former capture',async()=>{
  const h=await postNeutralReceipt('cloudy');
  foregroundCloudReceipt(h);
  h.run('window.__oldCloud=window.__cloud');
  await admitCloudLeaseSuccessor(h,false,5700);
  h.run('applyTheme(window.__priorModel);paintClouds(simNow()/1000)');
  foregroundCloudReceipt(h);
  assert.equal(cloudReceiptIsCurrent(h),true);
  assert.equal(h.run('cloudPublicationCurrent(window.__oldCloud)'),false);
});
test('post-neutral incomplete or throwing first raster cannot grant delayed authority',async()=>{
  for(const failure of ['pose','draw']){
    const h=await postNeutralReceipt('cloudy');
    const ctx=h.select('.cloudcanvas').ctx, fill=ctx.fill;
    if(failure==='pose')h.run('_cloudMotion.key=null');
    else ctx.fill=function(){fill.call(this);throw Error('controlled post-neutral draw error');};
    h.run('window.__cloud=void 0');
    assert.throws(()=>foregroundCloudReceipt(h),/cannot be captured|controlled post-neutral draw error/i);
    assert.equal(h.run('typeof window.__cloud'),'undefined');
    assert.equal(h.read().raster.currentFills,0);
    assert.equal(h.read().density,0);
    ctx.fill=fill;
    h.run('paintClouds(simNow()/1000)');
    foregroundCloudReceipt(h);
    assert.equal(cloudReceiptIsCurrent(h),true);
    assert.ok(h.read().density>0);
  }
});

for(const reduced of [false,true]){
  for(const drawn of [false,true]){
    for(const clear of [false,true]){
      test('post-neutral coverage supersession uses only drawn predecessor, reduced='+reduced+', drawn='+drawn+', clear='+clear,async()=>{
        const h=await postNeutralReceipt('cloudy',reduced);
        h.run('window.__formerCloudReceipt=cloudPublicationReceipt()');
        if(drawn){
          foregroundCloudReceipt(h);
          assert.ok(h.read().raster.currentFills>0);
        }else{
          h.run('_cloudMotion.key=null');
          assert.throws(()=>foregroundCloudReceipt(h),/cannot be captured/i);
          assert.equal(h.read().raster.currentFills,0);
        }
        const previous=h.read().cov;
        if(clear)await admitCloudLeaseSuccessor(h,false,5700);
        else{
          cloudLeaseAt(h,5700);
          h.run('_wxRetry.weather=null;weatherTrack=null');
          await h.refresh({time:new Date(sourceValid+900000+10800000).toISOString().slice(0,16),
            weather_code:3,precipitation:0,rain:0,cloud_cover:80,cloud_cover_low:70,cloud_cover_mid:53,cloud_cover_high:28});
        }
        const target=currentCloudLeaseCoverage(h);
        h.run('applyTheme(window.__priorModel)');
        if(drawn)h.run('paintClouds(simNow()/1000)');
        foregroundCloudReceipt(h);
        const current=h.read();
        const expected=drawn?previous.map((cover,index)=>cover+(target[index]-cover)*0.08):target;
        checkCloudLeaseCover(current.cov,expected);
        assert.equal(current.raster.currentFills>0,drawn||!clear);
        assert.equal(current.density>0,drawn||!clear);
        assert.equal(cloudReceiptIsCurrent(h),true);
        assert.equal(h.run('cloudPublicationCurrent(window.__formerCloudReceipt)'),false);
      });
    }
  }
}

// A2-STARTUP-CLASS: real boot/cache loading with controlled transport and task delivery.
// The existing fixture holds only the terminal boot() call. These observations
// do not inject the trial class or publish a decorative override.
async function startupTrialScope({hash,reduced=false}){
  const h=await fixture({hash,reduced});
  const hooks=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','real-sky','native-host-hooks.js'),'utf8');
  h.run(hooks);
  h.at(900000); // Valid next-day cache; the existing weather step expires in 1 ms.
  h.run('saveCache(prayerCivilDay(),__fixtureNextPrayer);today=null;tomorrow=null;_skySceneKey=null;_skyInitialDocument=true;_loopStarted=false;_prayerCooldown.current=null;');
  const events=[],prayerReplies=[],transport=h.ctx.fetch;
  h.ctx.noteStartupScope=event=>events.push(JSON.parse(JSON.stringify(event)));
  h.ctx.fetch=(url,init)=>{
    if(new URL(String(url)).hostname!=='api.aladhan.com')return transport(url,init);
    return new Promise(resolve=>prayerReplies.push({url:String(url),resolve}));
  };
  h.run(`
    function startupScopeEvent(stage,initial=null){noteStartupScope({stage,initial,trial:A2_TRIAL,
      classPresent:$('.c').classList.contains('a2-trial'),loopStarted:_loopStarted,
      model:!!model(),nextRow:/class="p on/.test($('.times').innerHTML)});}
    const startupScene=beginSkyScene,startupRender=render,startupFinish=finishInitialSkyDocument;
    beginSkyScene=(...args)=>{startupScopeEvent('first-scene',args[0]);return startupScene(...args);};
    render=(...args)=>{const result=startupRender(...args);startupScopeEvent('native-render');return result;};
    finishInitialSkyDocument=(...args)=>{startupScopeEvent('first-scene-handoff');return startupFinish(...args);};
    window.SalahStartSkyPreview=()=>{
      startupScopeEvent('preview-start');
      window.SalahSkyPreview={update(){startupScopeEvent('preview-update');},clear(){}};
    };
  `);
  assert.equal(h.select('.c').classList.contains('a2-trial'),false,'fixture starts before the real boot entrypoint');
  const initialTimerEvents=h.timerEvents.length;
  let settled=false;
  const boot=h.run('boot()');boot.then(()=>{settled=true;},()=>{settled=true;});
  for(let turn=0;turn<16;turn++){
    await Promise.resolve();h.advanceTask();h.advanceFrame();
  }
  const read=()=>JSON.parse(JSON.stringify(h.run(`({trial:A2_TRIAL,classPresent:$('.c').classList.contains('a2-trial'),
    loopStarted:_loopStarted,model:!!model(),nextRow:/class="p on/.test($('.times').innerHTML),
    pendingPrayer:!!_requestSlots.current,elapsed:_RAFNOW(),appearance:weatherAppearance(),
    initialDocument:_skyInitialDocument,nativeAccent:$('.c').style.getPropertyValue('--accent'),
    neutralAccent:$('.c').style.getPropertyValue('--a2-neutral-decor-accent'),
    hostTrial:window.SalahNativeSkyHost.capture(false).a2Trial===true})`)));
  const cached={...read(),bootSettled:settled};
  h.at(904000); // Still inside the original prayer attempt, without dispatching its timeout.
  const declining={...read(),bootSettled:settled};
  assert.equal(h.timerEvents.length,initialTimerEvents,'the test does not settle loading by advancing a deadline');
  assert.equal(prayerReplies.length,1,'one actual live current-prayer request remains pending');
  assert.match(prayerReplies[0].url,/\/timings\/09-09-2026(?:\?|$)/);
  const data=JSON.parse(JSON.stringify(h.run('__fixtureNextPrayer')));
  prayerReplies[0].resolve({ok:true,status:200,json:async()=>({code:200,status:'OK',data})});
  await h.complete(boot,{driveTimers:false});
  return {events,cached,declining,completed:{...read(),bootSettled:settled}};
}
for(const setup of [
  {name:'trial normal motion',hash:'&qa=1&a2=1',reduced:false,trial:true},
  {name:'trial reduced motion',hash:'&qa=1&a2=1',reduced:true,trial:true},
  {name:'ordinary nontrial',hash:'',reduced:false,trial:false}
])test('A2 startup scope precedes actual first-scene and cached-row publication: '+setup.name,async()=>{
  const result=await startupTrialScope(setup);
  const {cached,declining,completed,events}=result;
  assert.equal(cached.model,true);assert.equal(cached.nextRow,true);
  assert.equal(cached.pendingPrayer,true);assert.equal(cached.loopStarted,setup.trial,'the trial runs its existing loop during pending acquisition');assert.equal(cached.bootSettled,false);
  assert.equal(cached.initialDocument,false,'the one-use first-scene handoff finishes before cached loading waits');
  assert.ok(events.some(event=>event.stage==='first-scene'&&event.initial===true));
  assert.ok(events.some(event=>event.stage==='preview-start'&&!event.loopStarted));
  assert.ok(events.some(event=>event.stage==='preview-update'&&event.nextRow&&!event.loopStarted));
  assert.ok(events.some(event=>event.stage==='first-scene-handoff'&&!event.loopStarted));
  assert.equal(declining.pendingPrayer,true);assert.equal(declining.bootSettled,false);
  if(setup.trial){
    assert.equal(declining.appearance.phase,'held');
    assert.equal(declining.appearance.pendingTransitionAt,13501);
    assert.equal(declining.appearance.deadline,15001);
    assert.ok(declining.elapsed>declining.appearance.pendingTransitionAt&&declining.elapsed<declining.appearance.deadline);
    assert.ok(cached.neutralAccent,'actual native trial paint prepares its neutral palette');
  }else{
    assert.equal(declining.appearance,null);assert.equal(cached.neutralAccent,'');
  }
  assert.equal(completed.bootSettled,true);assert.equal(completed.loopStarted,true);
  assert.equal(completed.pendingPrayer,false);assert.equal(completed.nextRow,true);
  assert.equal(completed.classPresent,setup.trial,'existing loop fallback remains idempotent and guarded');
  assert.equal(cached.hostTrial,setup.trial);assert.equal(declining.hostTrial,setup.trial);
  assert.equal(cached.classPresent,setup.trial,'cached rows cannot precede the immutable trial CSS scope');
  assert.equal(declining.classPresent,setup.trial,'pending prayer loading cannot delay that scope');
  for(const event of events){
    assert.equal(event.trial,setup.trial);
    assert.equal(event.classPresent,setup.trial,event.stage+' must observe the immutable mode before publication');
  }
});
test('A2 startup scope does not grant an invalid explicit scene publication authority',async()=>{
  const h=await fixture({hash:'&qa=1&a2=1&simTime=not-a-time'});
  h.run('today=null;tomorrow=null;_simBase=null;_simValid=true;_skyInitialDocument=true;_loopStarted=false;');
  const requests=h.calls.length;
  await h.run('boot()');
  assert.equal(h.run('simulationReady()'),false);
  assert.equal(h.run('_loopStarted'),false);assert.equal(h.run('_requestSlots.current'),null);
  assert.equal(h.run('model()'),null);assert.equal(h.run('_skyInitialDocument'),false);
  assert.equal(h.calls.length,requests,'invalid setup acquires no data merely because the mode class is present');
  assert.equal(h.select('.c').classList.contains('a2-trial'),true,'the immutable scope exists even when setup is invalid');
});

// A2 pending boot loop: actual native boot/loader/loop with controlled browser
// queues and transport. Canvas commands and completed receipts are not pixels.
async function pendingBootFixture({trial=true,reduced=false,cached=true,hidden=false,invalid=false,transport='pending',supersedeAtDispatch=false}={}){
  const hash=(trial?'&qa=1&a2=1':'')+(invalid?'&simTime=not-a-time':'');
  const h=await fixture({hash,reduced,cold:true});
  h.at(900000);
  if(cached)h.run('saveCache(prayerCivilDay(),__fixtureNextPrayer)');
  h.run('today=null;tomorrow=null;_skySceneKey=null;_skyInitialDocument=true;_loopStarted=false;_prayerCooldown.current=null;');
  if(invalid)h.run('_simBase=null;_simValid=true;');
  h.ctx.document.visibilityState=hidden?'hidden':'visible';h.ctx.document.hidden=hidden;
  h.rafs.length=0;
  const frames=new Map(),listeners=new Map(),events=[],prayer=[],prefetch=[],draws=[];let id=0,maxLoops=0;
  const loopCount=()=>[...frames.values()].filter(fn=>fn.name==='loop').length;
  h.ctx.requestAnimationFrame=fn=>{frames.set(++id,fn);maxLoops=Math.max(maxLoops,loopCount());return id;};
  h.ctx.cancelAnimationFrame=key=>frames.delete(key);
  h.ctx.document.addEventListener=(type,fn,capture=false)=>{if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push({fn,capture});};
  const ctx=h.select('.cloudcanvas').ctx,stack=[],fill=ctx.fill,clear=ctx.clearRect;let masks=[];
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  Object.assign(ctx,{
    clearRect(...args){masks=[];return clear.apply(this,args);},
    fill(...args){return fill.apply(this,args);},
    fillRect(...rect){masks.push({alpha:this.globalAlpha,operation:this.globalCompositeOperation,rect});},
    save(){stack.push({globalAlpha:this.globalAlpha,globalCompositeOperation:this.globalCompositeOperation,fillStyle:this.fillStyle});},
    restore(){Object.assign(this,stack.pop());}
  });
  const clone=value=>JSON.parse(JSON.stringify(value));
  h.ctx.__pendingBootEvent=(stage,value)=>events.push({stage,at:h.clock.now,...clone(value)});
  h.ctx.__pendingBootDraw=value=>draws.push(clone(value));
  h.run(`
    const pendingBootLoad=loadPrayerData,pendingBootStart=startRenderLoop,pendingBootRender=render,pendingBootDraw=drawCloudRaster;
    loadPrayerData=(...args)=>{__pendingBootEvent('load-enter',{loop:_loopStarted,generation:_runtimeGeneration});const p=pendingBootLoad(...args);__pendingBootEvent('load-promise',{operation:_requestSlots.current?.operationId??null});return p;};
    startRenderLoop=(...args)=>{__pendingBootEvent('loop-call',{already:_loopStarted,generation:_runtimeGeneration,pending:!!_requestSlots.current});return pendingBootStart(...args);};
    render=(...args)=>{const r=pendingBootRender(...args);__pendingBootEvent('render',{loop:_loopStarted,model:!!model(),nextRow:/class="p on/.test($('.times').innerHTML)});return r;};
    drawCloudRaster=(...args)=>{const r=pendingBootDraw(...args);if(r===true)__pendingBootDraw({at:_RAFNOW(),weight:cloudRasterDisplayWeight(),receipt:cloudPublicationReceipt().state,advance:args[1]});return r;};
    window.SalahSkyPreview={update(){__pendingBootEvent('preview-update',{loop:_loopStarted,model:!!model()});},present(){__pendingBootEvent('preview-present',{loop:_loopStarted});},clear(){}};
  `);
  const originalFetch=h.ctx.fetch;
  h.ctx.fetch=(url,init)=>{
    const u=new URL(String(url));if(u.hostname!=='api.aladhan.com')return originalFetch(url,init);
    const op=h.run('[_requestSlots.current,_requestSlots.prefetch]').find(op=>op?.attempt?.controller?.signal===init?.signal);
    assert.ok(op,'the real attempt owns each transport signal');
    const request={url:String(url),kind:op.kind,at:h.clock.now,signal:init?.signal,operation:op.operationId,deadline:op.attempt.deadlineAt};
    events.push({stage:'prayer-transport',at:h.clock.now,operation:request.operation,kind:request.kind});
    if(request.kind==='prefetch'){
      prefetch.push(request); // The ordinary next-day request is independent of current-day deduplication.
      return new Promise((resolve,reject)=>Object.assign(request,{resolve,reject}));
    }
    prayer.push(request);
    if(supersedeAtDispatch&&prayer.length===1)h.run('beginRuntimeGeneration()');
    if(transport==='reject')return Promise.reject(Error('controlled prayer transport rejection'));
    if(transport==='invalid')return Promise.resolve({ok:true,status:200,json:async()=>({code:200,status:'OK',data:{timings:{Fajr:'99:99'}}})});
    return new Promise((resolve,reject)=>Object.assign(request,{resolve,reject}));
  };
  let settled=false,rejection=null;
  const boot=h.run('boot()');boot.then(()=>{settled=true;},error=>{settled=true;rejection=error;});
  async function flush(){for(let n=0;n<20;n++)await Promise.resolve();}
  function frame(){const batch=[...frames];for(const [key]of batch)frames.delete(key);for(const [,fn]of batch)fn(h.clock.now);maxLoops=Math.max(maxLoops,loopCount());}
  function read(){return {...clone(h.run(`({trial:A2_TRIAL,loop:_loopStarted,generation:_runtimeGeneration,initial:_skyInitialDocument,
    pending:!!_requestSlots.current,operation:_requestSlots.current?.operationId??null,attempts:_requestSlots.current?.prayerAttempts??null,
    attemptDeadline:_requestSlots.current?.attempt?.deadlineAt??null,cooldown:_prayerCooldown.current?.nextTry??null,
    model:!!model(),fajr:today?.timings?.Fajr??null,prayerGeneration:_prayerRecordsGeneration,nextRow:/class="p on/.test($('.times').innerHTML),
    appearance:weatherAppearance(),decayStart:_a2CloudWindow?.decay?.start??null,windowDeadline:_a2CloudWindow?.deadline??null,
    weight:cloudRasterDisplayWeight(),receipt:cloudPublicationReceipt().state,rasterPending:!!_a2CloudRasterPending,
    physical:_a2CloudRasterView?.cover??null,population:_cloudMotion.population,phase:_cloudMotion.phase.slice(),density:_colDens?Math.max(..._colDens):0,
    condition:_lastWeatherHeader?.conditionState,precip:$('.c').dataset.precip,paused:$('.c').classList.contains('paused'),faults:qaState().renderFaults})`)),
    settled,rejection:rejection?.message??null,loops:loopCount(),maxLoops,prayerRequests:prayer.length,masks:clone(masks),completed:clone(draws.at(-1)??null)};}
  async function firstPaint(){
    await flush();const initial=read();frame();await flush();const first=read();frame();await flush();const second=read();
    assert.equal(h.tasks.length,1,'the actual two rAF callbacks queue one MessageChannel task');
    h.advanceTask();await flush();return {initial,first,second,pending:read()};
  }
  async function at(elapsed,{consume=false,paint=true}={}){
    const delta=elapsed-h.clock.now;assert.ok(delta>=0,'monotonic controlled delivery');h.clock.now=elapsed;h.clock.wall+=delta;
    let budget=16;
    while([...h.timers.values()].some(timer=>timer.at<=h.clock.now)){
      assert.ok(budget-->0,'bounded due timers');h.advanceTimer();await flush();
    }
    if(paint){frame();await flush();}
    if(consume)h.run('captureCloudPublication()');
    return read();
  }
  async function release(index=0,fajr='04:53'){
    const data=clone(h.run('__fixtureNextPrayer'));data.timings.Fajr=fajr;
    prayer[index].resolve({ok:true,status:200,json:async()=>({code:200,status:'OK',data})});await flush();return read();
  }
  async function settleTimers(){
    for(let n=0;n<24&&!settled;n++){
      await flush();if(settled)break;
      const next=Math.min(...[...h.timers.values()].map(timer=>timer.at));assert.ok(Number.isFinite(next),'original request or retry timer remains');
      await at(Math.max(next,h.clock.now));
    }
    assert.equal(settled,true,'original bounded attempts settle');assert.equal(rejection,null);return read();
  }
  function visibility(value){h.ctx.document.visibilityState=value;h.ctx.document.hidden=value==='hidden';
    for(const {fn}of [...(listeners.get('visibilitychange')??[])].sort((a,b)=>Number(b.capture)-Number(a.capture)))fn();}
  return {h,boot,events,prayer,prefetch,draws,frames,read,firstPaint,at,release,settleTimers,flush,frame,visibility,loopCount};
}
for(const reduced of [false,true])test('A2 pending boot loop paints the original outgoing decline while prayer is pending, reduced='+reduced,async()=>{
  const f=await pendingBootFixture({reduced}),order=await f.firstPaint();
  for(const stage of ['initial','first','second']){
    assert.equal(order[stage].pending,false);assert.equal(order[stage].loop,false);assert.equal(order[stage].initial,false);
    assert.equal(order[stage].model,false);assert.equal(order[stage].nextRow,false);assert.equal(order[stage].prayerRequests,0,'cached loading follows both frames and the MessageChannel task');
  }
  assert.equal(order.pending.pending,true);assert.equal(order.pending.model,true);assert.equal(order.pending.nextRow,true);
  assert.equal(order.pending.attemptDeadline,20000);assert.equal(order.pending.cooldown,70000);
  const states=[];
  for(const offset of [100,3400,3600,3900,4200,4999,5000])states.push({offset,...await f.at(10001+offset,{consume:true})});
  const mid=states.find(s=>s.offset===4200);
  assert.ok(Math.abs(mid.weight-(800/1500))<1e-12,'actual completed raster must decline before original cutoff while the real prayer request remains pending');
  assert.equal(mid.completed.at,14201);assert.equal(mid.completed.weight,mid.weight);assert.equal(mid.completed.advance,true,'the existing painter completed the raster; capture did not invent a new optical time');
  assert.equal(mid.decayStart,13501);assert.equal(mid.windowDeadline,15001);assert.equal(mid.pending,true);assert.equal(mid.settled,false);
  assert.equal(mid.loop,true);assert.equal(mid.loops,1);assert.equal(mid.maxLoops,1);assert.equal(mid.prayerRequests,1);
  assert.equal(mid.masks.length,1);assert.equal(mid.masks[0].operation,'destination-in');assert.equal(mid.masks[0].alpha,mid.weight);
  const start=states[0];
  for(const state of states.slice(0,-1)){
    assert.equal(state.condition,'unavailable');assert.equal(state.precip,'off');assert.equal(state.pending,true);assert.equal(state.prayerRequests,1);
    assert.equal(state.population,start.population);assert.deepEqual(state.physical,start.physical);assert.ok(state.density>0);
  }
  if(reduced)assert.deepEqual(mid.phase,start.phase);else assert.notDeepEqual(mid.phase,start.phase,'ordinary motion continues on the existing loop');
  const end=states.at(-1);assert.equal(end.receipt,'withdrawn-unavailable');assert.equal(end.density,0);assert.ok(end.weight===null||end.weight===0);
  const before=JSON.stringify(f.h.run('({..._cloudMotion})'));f.h.run('cloudRasterDisplayWeight()');assert.equal(JSON.stringify(f.h.run('({..._cloudMotion})')),before,'a getter supplies no motion or paint opportunity');
  await f.at(15501,{paint:false});await f.release();assert.equal(f.read().settled,true);assert.equal(f.read().fajr,'04:53');
  f.frame();assert.equal(f.read().loops,1);assert.equal(f.read().maxLoops,1);
  assert.equal(f.events.filter(e=>e.stage==='loop-call'&&!e.already).length,1,'after-await fallback cannot create a second loop');
});
test('A2 pending boot loop preserves ordinary-mode acquisition and first-paint ordering',async()=>{
  const f=await pendingBootFixture({trial:false}),order=await f.firstPaint();
  for(const stage of ['initial','first','second'])assert.equal(order[stage].prayerRequests,0);
  assert.equal(order.pending.model,true);assert.equal(order.pending.nextRow,true);assert.equal(order.pending.loop,false);
  await f.at(14000);assert.equal(f.read().loop,false);assert.equal(f.read().pending,true);assert.equal(f.read().prayerRequests,1);
  await f.release();assert.equal(f.read().settled,true);assert.equal(f.read().loop,true);assert.equal(f.read().loops,1);
  assert.equal(f.events.filter(e=>e.stage==='loop-call').length,1,'ordinary mode still starts only after loading settles');
});
test('A2 pending boot loop starts after actual current-request admission and transport, without duplication',async()=>{
  const f=await pendingBootFixture({cached:false}),order=await f.firstPaint();
  assert.equal(order.pending.model,false);assert.equal(order.pending.nextRow,false);
  for(const at of [10100,10500,11000,12500])await f.at(at);
  assert.equal(f.read().loop,true);assert.equal(f.read().prayerRequests,1);assert.equal(f.read().pending,true);assert.equal(f.read().model,false);
  const call=f.events.findIndex(e=>e.stage==='loop-call'),transport=f.events.findIndex(e=>e.stage==='prayer-transport'&&e.kind==='current');
  assert.ok(transport>=0&&call>transport,'request ownership and dispatch precede loop installation');
  assert.ok(f.events[call].pending);assert.equal(f.events.filter(e=>e.stage==='load-enter').length,1,'maintainPrayerDay respects the active request slot');
  await f.release();assert.equal(f.read().settled,true);assert.equal(f.read().model,true);assert.equal(f.read().fajr,'04:53');
  f.frame();assert.equal(f.read().nextRow,true);assert.equal(f.read().maxLoops,1);
});
test('A2 pending boot loop uses the existing hidden stop and visible resume',async()=>{
  const f=await pendingBootFixture({hidden:true});await f.firstPaint();
  assert.equal(f.read().loop,true);assert.equal(f.read().loops,0);assert.equal(f.read().paused,true);
  const draws=f.draws.length;await f.at(14000);assert.equal(f.draws.length,draws,'hidden pending loading does not paint via a new clock');
  await f.release();assert.equal(f.read().loops,0);assert.equal(f.read().maxLoops,0);
  f.visibility('visible');assert.equal(f.read().loops,1);assert.equal(f.read().paused,false);
  f.visibility('visible');assert.equal(f.read().loops,1);f.frame();assert.equal(f.read().maxLoops,1);
});
test('A2 pending boot loop grants no start to an invalid explicit scene',async()=>{
  const f=await pendingBootFixture({invalid:true,cached:false});await f.flush();
  assert.equal(f.read().settled,true);assert.equal(f.read().loop,false);assert.equal(f.read().pending,false);assert.equal(f.read().prayerRequests,0);assert.equal(f.read().loops,0);
  assert.equal(f.h.run('simulationReady()'),false);assert.equal(f.read().model,false);
});
test('A2 pending boot loop rechecks generation after the real loader begins',async()=>{
  const f=await pendingBootFixture({supersedeAtDispatch:true});await f.firstPaint();await f.flush();
  assert.equal(f.read().generation,1);assert.equal(f.read().loop,false);assert.equal(f.read().pending,false);assert.equal(f.read().loops,0);
  assert.equal(f.events.filter(e=>e.stage==='loop-call').length,0);
  await f.release();await f.flush();assert.equal(f.read().model,false);assert.notEqual(f.read().fajr,'04:53');
});
test('A2 pending boot loop abandons an obsolete first-paint continuation before acquisition',async()=>{
  const f=await pendingBootFixture();f.h.run('beginRuntimeGeneration()');await f.firstPaint();
  assert.equal(f.read().settled,true);assert.equal(f.read().prayerRequests,0);assert.equal(f.read().loop,false);assert.equal(f.read().loops,0);
});
test('A2 pending boot loop never admits a superseded prayer response or starts an old continuation again',async()=>{
  const f=await pendingBootFixture();await f.firstPaint();assert.equal(f.read().loop,true);
  f.h.run('beginRuntimeGeneration();today=null;tomorrow=null;');await f.flush();
  const loopCalls=f.events.filter(e=>e.stage==='loop-call').length;
  await f.release();assert.equal(f.read().model,false);assert.equal(f.read().fajr,null);assert.equal(f.read().pending,false);
  assert.equal(f.events.filter(e=>e.stage==='loop-call').length,loopCalls,'the obsolete after-await continuation cannot call the fallback');
  assert.equal(f.read().loops,1);assert.equal(f.read().maxLoops,1);
});
for(const transport of ['reject','invalid'])test('A2 pending boot loop preserves original retry budget and admission on '+transport+' acquisition',async()=>{
  const f=await pendingBootFixture({cached:false,transport});await f.firstPaint();
  assert.equal(f.read().loop,true);assert.equal(f.read().pending,true);assert.equal(f.read().model,false);
  const end=await f.settleTimers();assert.equal(end.prayerRequests,3);assert.equal(end.pending,false);assert.equal(end.model,false);assert.equal(end.nextRow,false);
  assert.deepEqual(f.prayer.map(p=>p.at),[10000,10900,12700]);assert.deepEqual(f.prayer.map(p=>p.deadline),[20000,20900,22700]);
  assert.equal(end.cooldown,70000);assert.equal(end.loops,1);assert.equal(end.maxLoops,1);
  f.frame();assert.equal(f.read().prayerRequests,3,'the unchanged cooldown prevents a fourth current request');
});
test('A2 pending boot loop preserves all original attempt deadlines and rejects late timeout bodies',async()=>{
  const f=await pendingBootFixture({cached:false});await f.firstPaint();
  assert.equal(f.read().loop,true);assert.equal(f.read().attemptDeadline,20000);
  const end=await f.settleTimers();assert.equal(end.pending,false);assert.equal(end.prayerRequests,3);assert.equal(end.model,false);
  assert.deepEqual(f.prayer.map(p=>p.at),[10000,20900,32700]);assert.deepEqual(f.prayer.map(p=>p.deadline),[20000,30900,42700]);
  assert.equal(f.h.clock.now,42700);assert.equal(end.cooldown,70000);assert.equal(end.maxLoops,1);
  assert.ok(f.prayer.every(p=>p.signal.aborted),'the actual original attempt timeouts abort each body');
  for(let i=0;i<f.prayer.length;i++)await f.release(i);f.frame();assert.equal(f.read().model,false);assert.equal(f.read().prayerRequests,3);assert.equal(f.read().maxLoops,1);
});
for(const reduced of [false,true])test('A2 pending boot loop retains existing cloud paint cadence, reduced='+reduced,async()=>{
  const f=await pendingBootFixture({reduced});await f.firstPaint();await f.at(10101);
  assert.equal(f.read().loop,true);const first=f.draws.length;
  await f.at(10176);assert.equal(f.draws.length,first);
  await f.at(10177);assert.equal(f.draws.length,first,'ordinary threshold remains strictly greater than 76 ms');
  await f.at(10178);assert.equal(f.draws.length,first+(reduced?0:1),'reduced mode still requires dirty state');
  const before=f.draws.length;await f.at(10226);
  assert.equal(f.draws.length,before+(reduced?1:0),'the existing 125 ms appearance update dirties reduced clouds without changing ordinary cadence');
  assert.equal(f.read().prayerRequests,1);assert.equal(f.read().maxLoops,1);
  await f.release();
});
