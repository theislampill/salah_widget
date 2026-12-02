const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {root,sha}=require('./r001d-harness.cjs'),{cloudFixture}=require('./r0025-context.cjs');
const sourcePath=process.argv[2]||path.join(root,'index.html');
const {createAssertionSuite}=require('../tools/cp9/assertion_sites.cjs');
const evidence=createAssertionSuite({fixturePath:__filename,sourcePath});
const utcPopulation=evidence.site('continuity.utc-population','ordinary UTC boundary preserves procedural population coordinates',(a,b)=>assert.deepEqual(a,b));
const elapsedTrace=evidence.site('continuity.elapsed-trace-changes','actual positive elapsed interval changes puff geometry and lifecycle',(a,b)=>assert.notDeepEqual(a,b));
const elapsedNoise=evidence.site('continuity.elapsed-noise-changes','actual positive elapsed interval changes puff geometry and lifecycle',(a,b)=>assert.notDeepEqual(a,b));
const oldVelocity=evidence.site('continuity.old-velocity-first','old velocity integrates before a newly received speed is installed',(a,b,message)=>assert.deepEqual(a,b,message),['0','1000']);
const test=evidence.test;
const fixture=extraHash=>cloudFixture({sourcePath,extraHash});
function established(h){const before=h.paint();assert.ok(before.trace.length>20,'actual puff gradient production');assert.equal(before.columns.length,144);return before;}
test('actual painter no-op and repeated same instant retain commands/columns',()=>{const h=fixture(),a=established(h),b=h.paint();assert.deepEqual(b.trace,a.trace);assert.deepEqual(b.columns,a.columns);});
for(const [name,patch] of [['speed','weather.wind=3.1'],['heading reversal','weather.windDir=45'],['calm','weather.wind=0']])
  test(name+' refresh at the same instant cannot move established cloud commands',()=>{
    const h=fixture(),a=established(h);h.run(patch+';render();');const b=h.paint();
    for(const k of ['covLow','covMid','covHigh','sunX','sunY','sunUp','moonX','moonY','moonLit'])assert.equal(b.state[k],a.state[k],k);
    assert.deepEqual(b.trace,a.trace);assert.deepEqual(b.columns,a.columns);
  });
test('ordinary UTC boundary preserves procedural population coordinates',()=>{
  const h=fixture('&timeScale=1');h.run('_simBase=Date.parse("2026-09-08T23:59:59.962Z");_rafT0=0;TIMESCALE=1');h.publish({admitPrayerDay:true});
  const a=established(h),b=h.step(76);
  const identity=s=>s.noise.filter(n=>n[1]===2||n[1]===3||n[1]===5).map(n=>n.slice(0,2));
  utcPopulation.check(identity(b),identity(a));
});
test('actual positive elapsed interval changes puff geometry and lifecycle',()=>{
  const h=fixture('&timeScale=1');h.run('TIMESCALE=1');h.publish();const a=established(h);let b;
  for(let i=0;i<15;i++)b=h.step(1000);
  elapsedTrace.check(b.trace,a.trace);elapsedNoise.check(b.noise,a.noise);
  assert.ok(b.trace.length>20,'cloud field remains nonempty');
});
test('old velocity integrates before a newly received speed is installed',()=>{
  // Exercise both elapsed-time consumers. A receipt arriving at t=0 must not
  // install its velocity before the next painter integrates the old interval;
  // a receipt arriving at t=1000 must not retroactively move that interval.
  for(const receiptAt of [0,1000]){
    const a=fixture('&timeScale=1'),b=fixture('&timeScale=1');a.run('TIMESCALE=1');b.run('TIMESCALE=1');a.publish();b.publish();established(a);established(b);
    a.clock.now=b.clock.now=receiptAt;a.clock.wall+=receiptAt;b.clock.wall+=receiptAt;
    a.publish({weather:{wind_speed_10m:3.1}});b.run('render();');
    assert.equal(a.run('selectedWeather().src'),'forecast');
    assert.equal(a.run('selectedWeather().wind'),3.1,'the new speed receipt changes the actually selected hourly wind');
    assert.equal(b.run('selectedWeather().wind'),3,'the control retains its independently selected old wind');
    a.clock.now=b.clock.now=1000;a.clock.wall+=1000-receiptAt;b.clock.wall+=1000-receiptAt;
    oldVelocity.at(String(receiptAt),a.paint().trace,b.paint().trace,'old interval before receipt at '+receiptAt);
  }
});
test('empty deck and visible deck share lifecycle during the same elapsed steps',()=>{
  const a=fixture('&timeScale=1'),b=fixture('&timeScale=1');a.run('TIMESCALE=1');b.run('TIMESCALE=1');a.publish();b.publish();established(a);established(b);
  a.run('globalThis.__priorAtmosphere=atmosphere(model());applyCloudState({...__priorAtmosphere,cloudLayerLow:0,cloudLayerMid:0,cloudLayerHigh:0});');
  a.step(1000);b.step(1000);a.run('applyCloudState(__priorAtmosphere);');
  assert.deepEqual(a.paint().trace,b.paint().trace);
});
test('accepted signed target change refreshes the cloud population seed',()=>{
  const h=fixture(),a=established(h);h.run('bindConfig({...CONFIG,lat:-24.47});weather=admitWeatherRecord(__fixtureWeatherCurrent,{lat,lon,units:"c",zone:tz,retrievedAt:Date.now()});render();');const b=h.paint();
  assert.notDeepEqual(b.noise.filter(n=>n[1]===2),a.noise.filter(n=>n[1]===2));
});
evidence.run().then(result=>{console.log(JSON.stringify({terminal:true,sourcePath,sourceSha256:sha(fs.readFileSync(sourcePath)),fixtureSha256:sha(fs.readFileSync(__filename)),...result,limits:'actual source painter commands/noise; no pixels/native elapsed/cost'}));process.exitCode=result.fail||!result.complete?1:0;}).catch(error=>{console.error(error);process.exitCode=1;});
