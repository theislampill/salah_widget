'use strict';
// R002F (issue 96) ISM-SKY-004 — precipitation population, cloud-origin gating and the lightning bucket, written as an
// explicit contract and VERIFIED AS IT IS (no behaviour change; gate D-2F-6 not opened). Row R2F-19. The particle
// gate enters through the actual tieRainToClouds publisher; permissions, the renewal withdrawal and strike bucket run the
// actual authored runtime (tests/weather-renewal-fixture.cjs). Contained doubles only; no provider is contacted.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const path=require('node:path');
const F=require('./weather-renewal-fixture.cjs'),{B,FRAME}=F;

async function particles(densities,type='rain'){
  const {fixture}=require('./weather-no-timetable-fixture.cjs');
  const code={rain:63,snow:73,clear:0}[type],wet=type!=='clear';
  const h=await fixture({hash:'&simWx='+code+'&simTemp=2&simPrecip='+(wet?'2':'0')+'&simCloud=90'});
  // Replace only geometry with known column centres. Keep the real admitted weather,
  // cloud authority, masking algorithm and concrete DOM-sink publication.
  const drops=densities.map((_,i)=>{
    const node=h.ctx.document.createElement('div');node.className=type==='snow'?'flake':'drop';
    node.style.left=((i+0.5)/densities.length*100)+'%';return node;
  });
  const query=h.ctx.document.querySelectorAll;
  h.ctx.document.querySelectorAll=selector=>selector==='.wfx .drop,.wfx .flake'?drops:query(selector);
  const container=h.select('#wxfx');
  for(const node of drops)container.appendChild(node);
  h.ctx.__densityFixture=densities;
  h.run('_colDens=Float32Array.from(__densityFixture);tieRainToClouds()');
  return drops.map(d=>d.style.display||'');
}
test('R2F-19 particles are shown only where column density > 0.16 x max (and max >= 2); no profile is ungated',async()=>{
  assert.deepEqual(await particles([12.5,2,2.01,0]),['','none','','none'],'ratio exactly 0.16 hidden, 0.1608 shown, 0 hidden');
  assert.deepEqual(await particles([1.9,0,0.1]),['','',''],'max < 2: no inline display restriction');
  assert.deepEqual(await particles([10,0.5],'snow'),['','none'],'snow uses the same columns');
  assert.deepEqual(await particles([10,0.5],'clear'),['',''],'dry: no inline origin restriction');
});
test('R2F-19 a renewal withdrawal turns particles and strikes off on the same frame as the deck; none until a current decision',async()=>{
  const s=await F.scene({phaseMs:25000}); const frames=await s.run(B+10000), {onAt}=F.gap(frames);
  for(const f of frames.filter(f=>f.t>0&&f.t<onAt)){ assert.equal(f.ready,false); assert.equal(f.precip,'off',f.t+' particles'); assert.equal(f.lightning,'off',f.t+' strike'); }
  const first=frames.find(f=>f.t===FRAME); assert.equal(first.ready,false); assert.equal(first.precip,'off');
  assert(frames.some(f=>f.t>onAt&&f.precip==='on'),'particles return only with the re-established current decision');
});
test('R2F-19 lightning permission: SIM thunder may strike; live model thunder and forecast-preview thunder never do',async()=>{
  const sim=await F.scene({phaseMs:25000,hash:'&simWx=95&simPrecip=5'}); await sim.run(B-50000);
  assert.equal(sim.h.run('weatherDecision().visualPermissions.lightning'),true); assert.equal(sim.look().lightning,'on','documented recipe &simWx=95&simPrecip=5 keeps thunder');
  const dry=await F.scene({phaseMs:25000,hash:'&simWx=95&simPrecip=0'}); await dry.run(B-50000);
  assert.equal(dry.h.run('weatherDecision().visualPermissions.lightning'),false,'&simWx=95&simPrecip=0 downgrades'); assert.equal(dry.look().lightning,'off');
  const live=await F.scene({phaseMs:25000}); const lf=await live.run(B-50000);
  assert.equal(live.h.run('weatherDecision().lane'),'live'); assert.equal(live.h.run('weatherDecision().visualPermissions.lightning'),false);
  assert(lf.every(f=>f.lightning==='off'),'live model thunder never strikes');
  const fc=await F.scene({phaseMs:25000,hash:'&timeScale=2'}); const ff=await fc.run(B-50000);
  assert.equal(fc.h.run('weather.src'),'forecast'); assert.equal(fc.h.run('weatherDecision().visualPermissions.lightning'),false);
  assert(ff.every(f=>f.lightning==='off'),'forecast thunder in a preview never strikes');
});
test('R0040 no interval rejects live and no-track selection; admitted preview modes remain available',async()=>{
  const control=await F.scene({code:63,precipitation:1.25});
  assert.equal(control.h.run('weatherDecision().lane'),'live');
  assert.equal(control.h.run('weatherDecision().rainRateMmH'),5,'positive control with the admitted 900 s interval');

  const {h}=await F.scene({code:80,precipitation:1.25,mutate(_h,body){
    delete body.current.interval;
    delete body.hourly;
  }});
  assert.equal(h.run('weather.src'),'current');
  assert.equal(h.run('Object.hasOwn(weather,"currentIntervalSec")'),true);
  assert.equal(h.run('weather.currentIntervalSec'),null,'admission represents the omitted interval as null');
  assert.equal(h.run('weatherTrack'),null);
  assert.equal(h.run('selectedWeather()'),null);
  assert.equal(h.run('weatherDecision().conditionState'),'unavailable');
  assert.equal(h.run('weatherHeader(weatherDecision(),true).code'),null);
  assert.match(h.run('weatherHeader(weatherDecision(),true).label'),/^Weather unavailable\b/,
    'live rejection must publish the unavailable label');
  assert.equal(h.run('weatherDecision().visualPermissions.rain'),false);

  h.run('SalahClock.set({rate:0});');
  assert.equal(h.run('weatherDecision().lane'),'preview');
  // Owner no-track decision, 2026-12-01: explicit forecast preview cannot
  // borrow a retained current model, including one with no presentation interval.
  assert.equal(h.run('ADVANCING'),false);
  assert.equal(h.run('selectedWeather()'),null);
  const label=h.run('weatherHeader(weatherDecision(),true).label');
  assert.match(label,/^Weather unavailable\b/);
  assert.equal(h.run('weatherDecision().record'),null);
  assert.equal(h.run('weatherDecision().rainRateMmH'),null,'unavailable preview supplies no presentation rate');
  assert.doesNotMatch(label,/mm\/h/i,'unavailable preview supplies no rate text');
  assert.equal(h.run('weatherDecision().permissions.rain'),false);
  assert.equal(h.run('weatherDecision().visualPermissions.rain'),false);
  assert.equal(h.run('atmosphere(model()).rainOp'),0);
  assert.equal(h.run('qaState().weatherCandidate.conditionState'),'unavailable');
  assert.equal(h.run('_lastWeatherHeader.conditionState'),'unavailable');
  assert.equal(h.select('.c').dataset.precip,'off');

  // Positive hourly authority is independent of the unusable current interval.
  const hourly=await F.scene({code:80,precipitation:1.25,mutate(_h,body){delete body.current.interval;}});
  assert.equal(hourly.h.run('selectedWeather()'),null,'missing interval is still rejected live');
  hourly.h.run('SalahClock.set({rate:0,utcMs:weatherTrack.ep[1]});');
  assert.equal(hourly.h.run('selectedWeather().src'),'forecast');
  assert.equal(hourly.h.run('weatherDecision().model.quantity.kind'),'interpolated-preview-amount');
  assert.equal(hourly.h.run('weatherDecision().model.quantity.averageRateMmH'),1.25);
  assert.equal(hourly.h.run('weatherDecision().rainRateMmH'),1.25,'hourly amount uses its own hour');
  assert.equal(hourly.h.run('weatherDecision().visualPermissions.rain'),true);
  assert.match(hourly.h.run('weatherHeader(weatherDecision(),true).label'),/^SIM weather preview: Showers\b/);

  const explicit=await F.scene({hash:'&simWx=80&simPrecip=1.25'});
  explicit.h.run('weatherTrack=null;SalahClock.set({rate:0});');
  assert.equal(explicit.h.run('selectedWeather().src'),'sim');
  assert.equal(explicit.h.run('weatherDecision().model.quantity.kind'),'synthetic-preview-amount');
  assert.equal(explicit.h.run('weatherDecision().model.quantity.averageRateMmH'),5);
  assert.equal(explicit.h.run('weatherDecision().rainRateMmH'),5,'explicit SIM retains its separate reference interval');
  assert.equal(explicit.h.run('weatherDecision().visualPermissions.rain'),true);

  const contract=fs.readFileSync(path.join(__dirname,'../docs/state-contracts/R0040.md'),'utf8');
  const limits=contract.split(/^## Known limits of phase 1\b[^\n]*\n/m)[1]?.split(/^## /m)[0]??'';
  const noInterval=limits.split(/^- /m).find(bullet=>/\bno interval\b/i.test(bullet))?.replace(/\s+/g,' ')??'';
  assert.match(noInterval,/live selection rejects a record with no interval before it can supply a weather label\b/i,
    'no-interval limit must describe live rejection before labelling');
  assert.match(noInterval,/\bno usable hourly track\b.*\bweather unavailable\b.*\bretained current-model substitute\b/i,
    'no-interval limit must state the owner-required no-track unavailability');
  assert.match(noInterval,/\badmitted hourly preview\b.*\bexplicit simulated weather\b.*\bown presentation intervals\b/i,
    'no-interval limit must retain independently authorized preview modes');
});
test('R2F-19 one strike path per 2.6 s bucket of the scene clock',async()=>{
  const s=await F.scene({phaseMs:25000,hash:'&simWx=95&simPrecip=5'}); await s.run(B-60000);
  const path=s.h.run('document.querySelector(".bolt path")'), set=path.setAttribute.bind(path), writes=[];
  path.setAttribute=(k,v)=>{ if(k==='d') writes.push(v); return set(k,v); };
  const buckets=new Set(); await s.run(B-60000+13000,{onFrame:()=>buckets.add(Math.floor(s.h.run('simNow()')/2600))});
  assert(buckets.size>=5,'the window spans several buckets');
  assert(writes.length>=buckets.size-1&&writes.length<=buckets.size,'one new strike path per bucket ('+writes.length+' for '+buckets.size+' buckets)');
  assert.equal(new Set(writes).size,writes.length,'each bucket draws its own path');
});
