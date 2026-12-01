'use strict';
// Baseline characterization for R002F-A2. Positive tests pin actual product counterexamples.
// R2F_A2_REQUIRE_COHERENCE=1 instead asserts the corresponding desired observations and turns RED.
// The VM runs the pinned generated inline owner with config.js and holds its final boot() call.
// DOM, canvas, clocks and provider responses are doubles. Frames here are callbacks, not pixel captures.
// On a later product tree, set R2F_A2_BASELINE_ROOT to a checkout of the pin for historical replay.
const {test,after} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync,writeFileSync} = require('node:fs');
const path = require('node:path');
const {createHash}=require('node:crypto');
const baselineRoot=path.resolve(process.env.R2F_A2_BASELINE_ROOT||path.join(__dirname,'..'));
// Verify the inputs, including adapter and harness, BEFORE executing fixture code.
const pins={
  'index.html':'9b9036e443fcaee8bc0f7f2ffd5e78edd433d87136e60672cf13511cdad55b61',
  'config.js':'685bb0f001502dc9f1afbf03b4eb173a8a5b4aaf35f4b85c16e1565a1335159f',
  'tests/r001d-harness.cjs':'7c83c45ed757bdf7e5ae72cf0992a2aeeedbef65bf407e1a88b929deef44cf32',
  'tests/native-inline-runtime.cjs':'f73ee21f6e745f0e4a60ea8732caaefa5e2e367be1048affba5abed81258c5db',
  'tests/native-script-contract.js':'f7c1708b0d750d45d95e68a2861bb474d31adb1fbd89b6e67a9a95ea7231db33'
};
for(const [file,sha256] of Object.entries(pins)){
  const digest=createHash('sha256').update(readFileSync(path.join(baselineRoot,file))).digest('hex');
  assert.equal(digest,sha256,'R002F baseline drift in '+file+'; supply the pinned checkout via R2F_A2_BASELINE_ROOT');
}
const {load,prayerForDate}=require(path.join(baselineRoot,'tests/r001d-harness.cjs'));
const source=readFileSync(path.join(baselineRoot,'index.html'),'utf8');
const baseHash = '#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia%2FRiyadh&units=c&seed=1';
const start = Date.parse('2026-09-08T09:00:00Z'); // local noon, rain illumination enabled
const ttl = 900000;
const requireCoherence = process.env.R2F_A2_REQUIRE_COHERENCE === '1';
// Set R2F_A2_BASELINE_REPORT to retain replay observations alongside the test runner's own verdict.
const results={baseline:'004339e4741a4478c49dc963489f4ad50f3cf20d',pins,requireCoherence,
  optionalFaults:[],factualFaults:[],traces:{}};
after(()=>{
  if(process.env.R2F_A2_BASELINE_REPORT)
    writeFileSync(process.env.R2F_A2_BASELINE_REPORT,JSON.stringify(results,null,2)+'\n');
});
const rain = {weather_code:63,temperature_2m:24,precipitation:1.5,rain:1.5,cloud_cover:95,cloud_cover_low:90};
const clear = {weather_code:0,temperature_2m:27,precipitation:0,rain:0,cloud_cover:0,cloud_cover_low:0};
const snow = {weather_code:73,temperature_2m:-2,precipitation:1.5,snowfall:1.5,cloud_cover:95,cloud_cover_low:90};

function fixture(hash = baseHash) {
  const h = load({source, hash});
  h.clock.wall = start;
  const events = new Map();
  h.ctx.document.addEventListener = (type, callback) => events.set(type, callback);
  h.visibility = state => {
    h.ctx.document.visibilityState = state;
    events.get('visibilitychange')();
  };
  // Every response is local. Ordinary weather polls get a 503 unless a fixture was installed.
  const prayerStub = h.ctx.fetch;
  h.weatherRequests = 0;
  h.ctx.fetch = async raw => {
    const url = new URL(raw);
    if (url.hostname === 'api.aladhan.com') return prayerStub(raw);
    assert.equal(url.hostname,'api.open-meteo.com');
    h.weatherRequests++;
    return h.response || {ok:false,status:503};
  };
  return h;
}
function current(h, fields, time = '2026-09-08T12:00') {
  return {...h.ctx.__fixtureWeatherCurrent, time, cloud_cover_mid:0,cloud_cover_high:0,...fields};
}
function establish(h, fields) {
  h.ctx.__prior = current(h,fields);
  h.run('weather=admitWeatherRecord(__prior,{lat,lon,units,zone:tz,target:currentWeatherTarget(),retrievedAt:Date.now()}); render(); startRenderLoop()');
  frame(h);
  assert.equal(h.run('selectedWeather()===weather'),true);
  assert.equal(h.run('cloudPublicationReceipt().state'),'eligible-published');
}
async function receive(h, fields, time) {
  const body = {current:current(h,fields,time),timezone:'Asia/Riyadh'};
  h.response = {ok:true,status:200,json:async()=>body};
  const prior = h.weatherRequests;
  await h.run('fetchWeather()');
  assert.equal(h.weatherRequests,prior+1);
  assert.equal(h.run('selectedWeather()?.code'),fields.weather_code);
  assert.equal(h.run('selectedWeather()?.temp'),fields.temperature_2m);
}
function advance(h, ms) { h.clock.now+=ms; h.clock.wall+=ms; }
function frame(h) { assert.equal(h.advanceFrame(),true,'real loop callback pending'); }
function header(h) {
  return {temperature:h.select('#wt').textContent, condition:h.select('#wi').title.split(' — ')[0]};
}
function effects(h) {
  const c=h.select('.c');
  return {fx:c.dataset.fx, precip:c.dataset.precip, opacity:Number(c.style.getPropertyValue('--rain-op'))};
}
function intercept(object, name, predicate, action) {
  const original = object[name];
  let calls = 0;
  object[name] = function(...args) {
    if (!calls && predicate(...args)) { calls++; action(); }
    return original.apply(this,args);
  };
  return () => assert.equal(calls,1,'injected boundary reached exactly once');
}
function fault(property) { throw new Error('fixture fault at '+property); }
function styleFault(h, property) {
  return intercept(h.select('.c').style,'setProperty',k=>k===property,()=>fault(property));
}

test('R2F A2 Clear 27 is admitted; a single corona fault retains Rain 24 for two visible callbacks',async()=>{
  const h=fixture();
  establish(h,rain);
  assert.deepEqual(header(h),{temperature:'24°',condition:'Rain'});
  await receive(h,clear);
  const hit=styleFault(h,'--mcorona');
  const samples=[];
  for(const step of [16,16,1000]){
    advance(h,step); frame(h); samples.push(header(h));
  }
  results.traces.clearHandoff={acceptedTemperature:h.run('selectedWeather().temp'),wallOffsets:[16,32,1032],samples};
  hit();
  assert.equal(h.run('renderFaultSnapshot()["theme-paint"].count'),1);
  assert.deepEqual(samples[2],{temperature:'27°',condition:'Clear'});
  const expected=requireCoherence?samples[2]:{temperature:'24°',condition:'Rain'};
  assert.deepEqual(samples.slice(0,2),[expected,expected]);
});

test('R2F A2 same eligible Snow record values, sample and decision; optional paint fault position changes published permission',async()=>{
  const samples=[];
  for (const property of ['--accent','--mcorona']) {
    const h=fixture(); establish(h,clear); await receive(h,snow);
    const hit=styleFault(h,property);
    advance(h,16); frame(h); hit();
    assert.equal(h.run('renderFaultSnapshot()["theme-paint"].count'),1);
    samples.push({wall:h.clock.wall, record:h.run('JSON.stringify(selectedWeather())'),
      decision:h.run('JSON.stringify(weatherDecision().visualPermissions)'), ...effects(h)});
  }
  const [early,late]=samples;
  results.traces.snowFaultPosition=samples.map(({wall,record,decision,fx,precip,opacity})=>({
    wall,temperature:JSON.parse(record).temp,snowPermitted:JSON.parse(decision).snow,fx,precip,rainOpacityVariable:opacity
  }));
  assert.equal(early.wall,late.wall);
  assert.equal(early.record,late.record);
  assert.equal(early.decision,late.decision);
  assert.equal(JSON.parse(early.decision).snow,true);
  assert.deepEqual([late.fx,late.precip,late.opacity],['snow','on',0.56]);
  assert.deepEqual([early.fx,early.precip,early.opacity],requireCoherence?
    [late.fx,late.precip,late.opacity]:['clear','off',0]);
});

test('R2F A2 network prayer zone adoption strands Overcast 20 alongside a nonexistent simulated civil time',async()=>{
  const hash=baseHash+'&simTime=02:30&simWx=3&simTemp=20';
  const h=fixture(hash);
  h.clock.wall=Date.parse('2026-03-08T12:00:00Z');
  h.run('today=null; tomorrow=null; lastDate=null; initSim(); startWeather(true); render()');
  assert.match(h.select('#wi').title,/SIM weather preview: Overcast/);
  assert.equal(h.select('#wt').textContent,'20°');
  const requested=[];
  h.ctx.fetch=async raw=>{
    const u=new URL(raw); assert.equal(u.hostname,'api.aladhan.com');
    const dateStr=u.pathname.split('/').pop(); requested.push(dateStr);
    const data=prayerForDate(dateStr); data.meta.timezone='America/New_York';
    return {ok:true,status:200,json:async()=>({code:200,status:'OK',data})};
  };
  await h.run('loadPrayerData()');
  assert.deepEqual(requested,['08-03-2026']);
  assert.equal(h.run('_tzAdoptedSource+":"+tz'),'network:America/New_York');
  assert.equal(h.run('Number.isNaN(simNow())'),true);
  assert.equal(h.select('.left').textContent,'Simulation time unavailable');
  assert.equal(h.select('.simclock').textContent,'SIM unavailable');
  results.traces.adoptedGap={zone:h.run('tz'),civilTime:'02:30',condition:h.select('#wi').title.split(';')[0],
    temperature:h.select('#wt').textContent,prayerStatus:h.select('.left').textContent};
  if(requireCoherence) assert.equal(h.select('#wt').textContent,'');
  else {
    assert.equal(h.select('#wt').textContent,'20°');
    assert.match(h.select('#wi').title,/SIM weather preview: Overcast/);
  }
});

test('R2F A2 actual final #wt lookup at +900001 ms: direct render retains both, visible callback withdraws both',()=>{
  for (const route of ['direct','frame']) {
    const h=fixture(); establish(h,rain);
    advance(h,ttl);
    assert.equal(h.run('selectedWeather()===weather'),true,'inclusive source and receipt bound');
    const hit=intercept(h.ctx.document,'querySelector',s=>s==='#wt',()=>advance(h,1));
    if(route==='direct') h.run('render()');
    else frame(h);
    hit();
    assert.equal(h.run('selectedWeather()'),null);
    results.traces['finalLookup-'+route]={ageMs:h.clock.wall-start,selected:false,header:header(h),effects:effects(h)};
    if(route==='direct'&&!requireCoherence) {
      assert.deepEqual(header(h),{temperature:'24°',condition:'Rain'});
      assert.equal(effects(h).precip,'on');
      assert.equal(h.select('.c').dataset.rainLight,'day');
      frame(h);
    }
    assert.equal(h.select('#wt').textContent,'');
    assert.match(h.select('#wi').title,/^Weather unavailable/);
    assert.equal(effects(h).precip,'off');
    assert.equal(effects(h).opacity,0);
  }
});

test('R2F A2 a long synchronous theme write can cross expiry after the admission sample',()=>{
  const h=fixture(); establish(h,rain);
  advance(h,ttl-50);
  const hit=intercept(h.select('.c').style,'setProperty',k=>k==='--accent',()=>advance(h,100));
  h.run('render()'); hit();
  assert.equal(h.run('selectedWeather()'),null);
  if(requireCoherence) assert.equal(h.select('#wt').textContent,'');
  else {
    assert.equal(h.select('#wt').textContent,'24°');
    assert.equal(effects(h).precip,'on');
  }
  frame(h); assert.equal(h.select('#wt').textContent,''); assert.equal(effects(h).precip,'off');
});

for(const successor of ['absent','ready']){
  test('R2F A2 hidden expiry: '+successor+' successor at resume-task end and first visible callback',async()=>{
    const h=fixture(); establish(h,rain);
    h.visibility('hidden'); assert.equal(h.rafs.length,0);
    advance(h,ttl+1);
    if(successor==='ready') await receive(h,clear,'2026-09-08T12:15');
    else {
      await h.run('fetchWeather()'); assert.equal(h.weatherRequests,1,'controlled HTTP 503');
      assert.equal(h.run('selectedWeather()'),null);
    }
    h.visibility('visible');
    assert.equal(h.rafs.length,1);
    assert.equal(h.run('_prayerResume.published'),true,'S1 prayer stage already published');
    results.traces['resume-'+successor]={atTaskEnd:{header:header(h),effects:effects(h)},prayerPublished:h.run('_prayerResume.published')};
    const wanted=successor==='ready'?'27°':'';
    assert.equal(h.select('#wt').textContent,requireCoherence?wanted:'24°');
    assert.equal(effects(h).precip,requireCoherence?'off':'on');
    frame(h);
    results.traces['resume-'+successor].firstFrame={header:header(h),effects:effects(h)};
    assert.equal(h.select('#wt').textContent,wanted);
    assert.equal(effects(h).precip,'off');
  });
}

const {optionalPaintSites,factualWriterSites}=require('./r002f-weather-baseline-probe.cjs');
function faultOnWrite(object,key) {
  let stored=object[key], count=0;
  Object.defineProperty(object,key,{
    configurable:true,get(){return stored;},set(value){
      if(!count++){ fault(key); }
      stored=value;
    }
  });
  return ()=>assert.ok(count>0,'writer reached '+key);
}
function optionalFault(h,site) {
  if(site.startsWith('--')){
    const style=h.select(site==='--mgo'?'.mglow':'.c').style;
    if(site==='--sunprofile'){
      // The low-sun branch sets this property. The high-sun branch removes it.
      let hits=0;
      for(const op of ['setProperty','removeProperty']){
        const original=style[op];
        style[op]=function(key,...args){
          if(key===site && !hits++){ fault(site); }
          return original.call(this,key,...args);
        };
      }
      return ()=>assert.ok(hits>0);
    }
    return intercept(style,'setProperty',key=>key===site,()=>fault(site));
  }
  if(site.startsWith('dataset.')) return faultOnWrite(h.select('.c').dataset,site.slice(8));
  if(site==='.dbglayers.textContent') return faultOnWrite(h.select('.dbglayers'),'textContent');
  if(site==='Moon.request' || site==='Moon.surface'){
    const moon=h.ctx.SalahMoonRuntime={request(){},surface(){return null;}};
    const name=site.split('.')[1];
    return intercept(moon,name,()=>true,()=>fault(site));
  }
  if(site==='SkyHost.notify'){
    const host=h.ctx.SalahNativeSkyHost={notify(){}};
    return intercept(host,'notify',()=>true,()=>fault(site));
  }
  if(site==='isMotionReduced'){
    return intercept(h.ctx,'matchMedia',()=>/\bat paint \(/.test(new Error().stack),()=>fault(site));
  }
  if(site==='beginSkyScene') h.run('_skySceneKey=null'); // select the scene-change path
  // A single thrown call at the named boundary; all other calls execute the generated body.
  // Restrict by the immediate caller so earlier prayer/astronomy uses cannot consume the fault.
  h.ctx.__site=site;
  h.run(`{ const original=globalThis[__site], site=__site;
    globalThis.__hits=0;
    globalThis[site]=function(...args){
      if(!__hits && /\\bat paint \\(/.test(new Error().stack.split('\\n')[2]||'')){
        __hits++; throw Error('fixture fault at '+site);
      }
      return original.apply(this,args);
    };
  }`);
  return ()=>assert.equal(h.run('__hits'),1,site+' reached from paint(A)');
}
function factualFault(h,site) {
  const i=site.lastIndexOf('.'), node=h.select(site.slice(0,i)), field=site.slice(i+1);
  if(field==='textContent'||field==='title') return faultOnWrite(node,field);
  if(field==='aria-describedby'){
    node.removeAttribute(field);
    if(site.startsWith('.buckle')) h.run('_cfgMode="local"'); // local-mode association branch
  }
  return intercept(node,'setAttribute',key=>key===field,()=>fault(site));
}

test('R2F A2 semantic paint-site inventory covers every literal direct and solar CSS write',()=>{
  const sections=[['function paint(A){','let _lastMoonPaint'],['function paintSolarPresentation(','function nativeLunarPresentation(']];
  const keys=new Set();
  for (const [from,to] of sections){
    const start=source.indexOf(from), end=source.indexOf(to,start);
    assert.ok(start>0&&end>start);
    for(const m of source.slice(start,end).matchAll(/(?:setProperty\(|removeProperty\(|paintLunarOptic\(c,)"(--[a-z0-9-]+)"/g)) keys.add(m[1]);
  }
  assert.deepEqual([...keys].sort(),optionalPaintSites.filter(site=>site.startsWith('--')).sort());
});

test('R2F A2 every inventoried optional write/call fails once at its actual publication position',async()=>{
  const afterHeader=new Set(['.dbglayers.textContent','commitSkyScene','SkyHost.notify']);
  for (const site of optionalPaintSites){
    const h=fixture(baseHash+'&debugLayers=1'); establish(h,clear); await receive(h,snow);
    const hit=optionalFault(h,site);
    advance(h,16); frame(h); hit();
    assert.equal(h.run('renderFaultSnapshot()["theme-paint"]?.count'),1,site);
    const shown=header(h);
    const expected=afterHeader.has(site)?'-2°':'27°';
    assert.equal(shown.temperature,expected,site);
    results.optionalFaults.push({site,faultCount:h.run('renderFaultSnapshot()["theme-paint"].count'),header:shown,effects:effects(h)});
  }
});

test('R2F A2 each factual DOM writer fault exposes the written prefix, prior receipt and delayed repair',async()=>{
  for(const site of factualWriterSites){
    const h=fixture(); establish(h,rain); await receive(h,clear);
    const oldReceipt=h.run('_lastWeatherHeader'), icon=h.select('#wi'), temp=h.select('#wt'), info=h.select('#weather-information');
    const wanted=h.run('weatherHeader(weatherDecision(),true)');
    const hit=factualFault(h,site);
    advance(h,16); frame(h); hit();
    assert.equal(h.run('renderFaultSnapshot()["theme-paint"]?.count'),1,site);
    const i=factualWriterSites.indexOf(site);
    for(const [position,value,prior,current] of [
      [0,icon.textContent,oldReceipt.icon,wanted.icon],
      [1,icon.title,oldReceipt.label,wanted.label],
      [3,icon.getAttribute('aria-label'),oldReceipt.label,wanted.label],
      [4,temp.textContent,'24°','27°'],
      [5,info.textContent,oldReceipt.information.summary,wanted.information.summary]]){
      assert.equal(value,i<=position?prior:current,site+' writer '+position);
    }
    assert.equal(h.run('_lastWeatherHeader'),oldReceipt,site+' receipt remains previous');
    results.factualFaults.push({site,faultCount:h.run('renderFaultSnapshot()["theme-paint"].count'),
      clear:{icon:icon.textContent===wanted.icon,title:icon.title===wanted.label,ariaLabel:icon.getAttribute('aria-label')===wanted.label,
        temperature:temp.textContent==='27°',information:info.textContent===wanted.information.summary},receiptAdvanced:false});
    advance(h,1000); frame(h);
    assert.equal(temp.textContent,'27°');
    assert.equal(icon.title,wanted.label);
    assert.equal(info.textContent,wanted.information.summary);
    assert.notEqual(h.run('_lastWeatherHeader'),oldReceipt);
  }
});

test('R2F A2 expiry inside optional sky presentation after the last loop fence leaks the expiring frame',()=>{
  const h=fixture(); establish(h,rain);
  advance(h,ttl);
  let presented=0;
  h.ctx.SalahSkyPreview={present(){if(!presented++) advance(h,1);}};
  frame(h);
  assert.equal(presented,1); assert.equal(h.run('selectedWeather()'),null);
  results.traces.afterLastFence={ageMs:h.clock.wall-start,selected:false,header:header(h),effects:effects(h)};
  assert.equal(h.select('#wt').textContent,requireCoherence?'':'24°');
  assert.equal(effects(h).precip,requireCoherence?'off':'on');
  frame(h);
  assert.equal(h.select('#wt').textContent,''); assert.equal(effects(h).precip,'off');
});

test('R2F A2 wet weather admitted before the first timetable has factual header and withheld effects',async()=>{
  const h=fixture(); await receive(h,rain);
  h.run('today=null; tomorrow=null; render()');
  assert.equal(h.run('model()'),null);
  assert.equal(h.select('#wt').textContent,'24°'); assert.match(h.select('#wi').title,/^Rain/);
  assert.equal(effects(h).precip,'off'); assert.equal(effects(h).opacity,0);
  assert.equal(h.run('_cloudReady'),false);
  assert.equal(h.select('.left').textContent,'Prayer times unavailable');
});

test('R2F A2 one failed provider response with a still-eligible prior record retains Rain until its actual expiry',async()=>{
  const h=fixture(); establish(h,rain);
  const prior=h.run('selectedWeather()');
  await h.run('fetchWeather()');
  assert.equal(h.weatherRequests,1);
  assert.equal(h.run('selectedWeather()'),prior);
  advance(h,1000); frame(h);
  assert.equal(h.select('#wt').textContent,'24°'); assert.equal(effects(h).precip,'on');
  advance(h,ttl-999); frame(h);
  assert.equal(h.select('#wt').textContent,''); assert.equal(effects(h).precip,'off');
});

test('R2F A2 no-timetable withdrawal can clear temperature before the precipitation flag within the same render',()=>{
  const h=fixture(); establish(h,rain); advance(h,ttl+1);
  h.run('today=null; tomorrow=null');
  const wt=h.select('#wt'), writes=[];
  let stored=wt.textContent;
  Object.defineProperty(wt,'textContent',{get(){return stored;},set(value){
    stored=value; writes.push([stored,effects(h).precip]);
  }});
  h.run('render()');
  results.traces.noTimetableWithdrawal={writes,taskEnd:effects(h)};
  assert.deepEqual(writes[0],['','on'],'synchronous writer prefix');
  assert.equal(h.select('#wt').textContent,'');
  assert.equal(effects(h).precip,'off','same task completed its withdrawal');
});
