'use strict';
// R2F-12/12a/12b: real authored selection/publication/clock controls, no browser.
// Breaks caught: retaining current weather without a track, admitting a foreign
// track, or keying live return only on the last mutable weather record's src.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const F=require('./weather-renewal-fixture.cjs');
const SOURCE=fs.readFileSync(process.env.R2F_CLOSURE_SOURCE||require('./weather-no-timetable-fixture.cjs').sourcePath,'utf8');
const copy=v=>JSON.parse(JSON.stringify(v));
async function scene(source=SOURCE){
  const s=await F.scene({source,phaseMs:25000,code:63,precipitation:1.5});
  s.L.frame();await F.flush();return s;
}
function unavailable(h){
  const v=copy(h.run(`({selected:selectedWeather(),candidate:qaState().weatherCandidate,
    header:_lastWeatherHeader,precip:document.querySelector('.c').dataset.precip,
    lightning:document.querySelector('.c').dataset.lightning})`));
  assert.equal(v.selected,null,'legacy weather consumer must also reject no-track preview');
  assert.equal(v.candidate.record,null,'factual publisher must reject retained current weather');
  assert.equal(v.candidate.conditionState,'unavailable');
  assert.equal(v.header.conditionState,'unavailable');assert.equal(v.header.temperature,null);
  assert.equal(v.header.icon,'—');assert.equal(v.precip,'off');assert.equal(v.lightning,'off');
}
async function noTrack(source=SOURCE){
  for(const track of ['null','{ep:[],units:"c",target:currentWeatherTarget()}',
    '{...weatherTrack,target:{...currentWeatherTarget(),generation:_runtimeGeneration+1}}']){
    const s=await scene(source),h=s.h;
    assert(h.run('selectedWeather()'),'healthy live control');
    h.run(`weatherTrack=${track};SalahClock.set({rate:0,utcMs:Date.now()})`);
    unavailable(h);assert.equal(h.run('weather.previewRange'),'no-track');
    assert.equal(h.run('weather.src'),'forecast','unavailable marker preserves preview provenance');
  }
}
test('R2F-12 absent, empty and foreign-target tracks replace retained current weather with unavailable',()=>noTrack());
test('R2F-12 losing an admitted track replaces the previous in-range preview object',async()=>{
  const s=await scene(),h=s.h;
  h.run('SalahClock.set({rate:0,utcMs:weatherTrack.ep[1]})');
  assert.equal(h.run('qaState().weatherCandidate.conditionState'),'preview-rain');
  h.run('weatherTrack=null;render()');unavailable(h);
  assert.equal(h.run('weather.previewRange'),'no-track');
});
test('in-range preview handoff retains its consumed record target and unavailable-marker fences',async()=>{
  const s=await scene(),h=s.h;
  h.run('SalahClock.set({rate:0,utcMs:weatherTrack.ep[1]})');
  const result=copy(h.run(`(()=>{
    const i=captureWeatherFactInputs(),d=weatherFactsFromInputs(i).evidence;
    const p={...i.permissions,timetable:true,origin:{state:"eligible-published",decision:d,
      record:{...d.record,temp:d.record.temp+1},scene:i.sample.sceneIdentity,mode:i.permissions.mode}};
    const healthy=weatherFactOrigin(d,i.sample,p,i.overrides);
    const foreign=weatherFactOrigin(d,i.sample,{...p,origin:{...p.origin,record:{...p.origin.record,
      target:{...d.target,generation:d.target.generation+1}}}},i.overrides);
    const marker=weatherFactOrigin(d,i.sample,{...p,origin:{...p.origin,record:{...p.origin.record,previewRange:"no-track"}}},i.overrides);
    return {healthy,foreign,marker};
  })()`));
  assert.deepEqual(result,{healthy:true,foreign:false,marker:false});
});
test('R2F-12 live current and explicit synthetic weather remain available without an hourly track',async()=>{
  const s=await scene(),h=s.h;h.run('weatherTrack=null;render()');
  assert.equal(h.run('qaState().weatherCandidate.conditionState'),'model-estimated-rain');
  assert.equal(h.run('_lastWeatherHeader.temperature'),24);
  h.run('SIM.wx=95;SIM.precip="5";SIM.cloud="95";startWeather(true);SalahClock.set({rate:0,utcMs:Date.now()});render()');
  assert.equal(h.run('qaState().weatherCandidate.record.src'),'sim');
  assert.equal(h.run('qaState().weatherCandidate.visualPermissions.lightning'),true);
  assert.notEqual(h.run('_lastWeatherHeader.conditionState'),'unavailable');
});
test('qualified explicit present fixture remains admitted; its expiry cannot revive no-track model fallback',async()=>{
  const s=await scene(),h=s.h;
  h.run(`{const now=Date.now(),t=currentWeatherTarget();weatherTrack=null;
    weatherSynthetic=admitWeatherFixture({scope:"simulation-fixture",provider:"Synthetic QA",product:"present/nearby contract",policy:"synthetic-present-v1",
      target:{generation:t.generation,lat:t.lat,lon:t.lon},measurementAt:now,validFrom:now,validUntil:now+60000,retrievedAt:now,frameAt:now,issuedAt:now,
      units:"categorical",footprint:{kind:"point",lat:t.lat,lon:t.lon,coverage:"target"},quality:{status:"qualified",sampling:"direct",localObservationAt:now,operationalHealth:"operational"},
      present:{state:"wet",type:"rain",lightning:"observed",quantity:null}},t,now);
    SalahClock.set({rate:0,utcMs:now});}`);
  assert.equal(h.run('weatherSynthetic.ok'),true);
  assert.equal(h.run('qaState().weatherCandidate.present.available'),true);
  assert.equal(h.run('qaState().weatherCandidate.visualPermissions.lightning'),true);
  assert.notEqual(h.run('_lastWeatherHeader.conditionState'),'unavailable');
  s.elapse(60000);h.run('publishWeatherFacts("fixture-expiry")');unavailable(h);
});
test('R2F-12a no-track live return reloads cache and requests in the same call, including intervening current admission',async()=>{
  for(const interveningCurrent of [false,true]){
    const s=await scene(),h=s.h;h.run('window.__savedLive=weather;weatherTrack=null;SalahClock.set({rate:0,utcMs:Date.now()})');
    unavailable(h);s.elapse(61000);
    // A frozen preview poll can adopt current data between callbacks. Admission
    // does not change the explicit lane or excuse skipping its live-return path.
    if(interveningCurrent)h.run('weather=__savedLive;publishWeatherFacts("preview-current-admission")');
    unavailable(h);
    h.run('window.__loadCalls=0;const __loadReal=loadWx;loadWx=function(...a){__loadCalls++;return __loadReal(...a);};');
    const before=s.requests();h.run('SalahClock.set({live:true})');
    assert.equal(h.run('__loadCalls'),1,'cache reload occurs in the call');
    assert.equal(s.requests(),before+1,'request starts in the call, gate permitting');
    assert.equal(h.run('weather.src'),'current');
    await F.flush();
  }
});
test('R2F-12b two minutes of current-only responses cannot publish weather in a frozen no-track preview',async()=>{
  const s=await F.scene({source:SOURCE,phaseMs:25000,code:63,precipitation:1.5,
    mutate(h,body){delete body.hourly;return body;}}),h=s.h;
  h.run('SalahClock.set({rate:0,utcMs:Date.now()})');unavailable(h);
  const before=s.requests();let admissions=0;
  const realPublish=h.run('publishWeatherFacts');
  h.ctx.__observePublication=stage=>{const result=realPublish(stage);if(stage==='weather-acceptance'){admissions++;unavailable(h);}return result;};
  h.run('publishWeatherFacts=stage=>__observePublication(stage)');
  await s.run(h.clock.wall+120000,{onFrame:()=>unavailable(h)});
  assert(s.requests()>before,'a real current-only transport ran during preview');
  assert(admissions>0,'the actual acceptance publication was observed');
});
test('R2F-12 control kills restoration of the pure publisher no-track fallback',async()=>{
  const from='    if(range!=="inside")return null;';
  assert.equal(SOURCE.split(from).length,2,'one admitted preview-range branch');
  const mutant=SOURCE.replace(from,'    if(range!=="inside")return record;');
  await noTrack();await assert.rejects(()=>noTrack(mutant),e=>e instanceof assert.AssertionError&&/factual publisher/.test(e.message));
});
