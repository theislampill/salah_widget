'use strict';
// R2F-08 / R2F-11 closure controls. Real authored applyConfig, request ownership,
// body admission, retry diagnostics and render-loop renewal run in the existing
// VM. Transport and clocks are controlled; no provider or browser is contacted.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const F=require('./weather-renewal-fixture.cjs');
const SOURCE=fs.readFileSync(require('./weather-no-timetable-fixture.cjs').sourcePath,'utf8');
const copy=value=>JSON.parse(JSON.stringify(value));

// Break caught: obsolete renewal finally clears the successor's busy/slot state,
// or an old Celsius JSON completion overwrites an admitted Fahrenheit record.
async function unitsRace(source=SOURCE){
  let armed=false;
  const bodies=[],queries=[];
  const s=await F.scene({source,phaseMs:25000,
    mutate(h,body){
      const fahrenheit=h.run('units')==='f',unit=fahrenheit?'°F':'°C';
      Object.assign(body.current,{temperature_2m:fahrenheit?77:25,apparent_temperature:fahrenheit?79:26,dew_point_2m:fahrenheit?65:18});
      body.current_units={temperature_2m:unit,apparent_temperature:unit,dew_point_2m:unit,wind_speed_10m:'m/s',wind_gusts_10m:'m/s',precipitation:'mm'};
      if(fahrenheit)body.hourly.temperature_2m=[79,78,77,76];
      return body;
    },
    hold(response){
      if(!armed)return response;
      return {...response,json:async()=>{
        const body=await response.json();
        return new Promise(resolve=>bodies.push({body,resolve}));
      }};
    }
  });
  const transport=s.h.ctx.fetch;
  s.h.ctx.fetch=(url,init)=>{
    const request=new URL(String(url));
    if(request.hostname==='api.open-meteo.com')queries.push(request.searchParams.get('temperature_unit'));
    return transport(url,init);
  };
  s.elapse(-5100-s.t);
  await s.run(F.B+2900);armed=true;await s.run(F.B+3000);
  assert.equal(bodies.length,1,'the renewal is waiting inside the actual JSON-body stage');
  assert.equal(s.h.run('_wxRequests.weather.state'),'body');
  assert.equal(s.h.run('retryDiagnostics().renewal.stage'),'requested');
  const obsolete=s.h.run('_requestSlots.weather'),obsoleteAttempt=obsolete.attempt;
  const oldCache=s.h.storage.get(obsolete.weatherCacheKey);
  assert.equal(obsolete.units,'c');assert.equal(obsolete.generation,s.h.run('_runtimeGeneration'));

  // Invoke the real settings path. It starts new acquisition in this call;
  // the independent contained prayer request may remain pending.
  s.h.run('void applyConfig({...CONFIG,units:"f"});');
  const successor=s.h.run('_requestSlots.weather'),spacing=s.h.run('_wxRetry.weather');
  assert(successor&&successor!==obsolete,'a new owned weather operation starts in the units-change call');
  assert.equal(successor.units,'f');assert.equal(successor.generation,obsolete.generation+1);
  assert.equal(s.h.run('weather'),null,'a new units generation starts without an old weather authority');
  assert.equal(s.h.run('retryDiagnostics().renewal.stage'),'no-record','new generation starts not due');
  assert.equal(obsoleteAttempt.expired,true,'the obsolete attempt is revoked');
  assert.equal(obsoleteAttempt.controller.signal.aborted,true,'abort remains bounded cleanup');
  await F.flush();await F.flush();
  assert.equal(bodies.length,2,'the successor also reaches its own held body');
  assert.equal(s.h.run('_requestSlots.weather'),successor,'obsolete cleanup cannot release the successor slot');
  assert.equal(s.h.run('wxBusy'),true,'obsolete renewal cleanup cannot clear successor busy state');
  assert.equal(s.h.run('_wxRetry.weather'),spacing,'obsolete cleanup cannot change successor retry spacing');
  assert.equal(s.h.run('_wxRequests.weather.operationId'),successor.operationId,'diagnostics belong to the successor');
  assert.deepEqual(queries,['celsius','fahrenheit'],'each actual transport captures its own units');
  assert.equal(s.h.run('renewWeather()'),false,'repeated due evaluation cannot start another operation');

  bodies[1].resolve(bodies[1].body);await F.flush();await F.flush();
  const admitted=s.h.run('selectedWeather()'),outcome=s.h.run('_wxRequests.weather');
  assert(admitted,'the Fahrenheit successor is admitted');
  assert.equal(admitted.units,'f');assert.equal(admitted.temp,77);
  assert.equal(admitted.target.generation,successor.generation);
  assert.equal(s.h.run('retryDiagnostics().renewal.stage'),'not-due');
  assert.equal(outcome.admission,'admitted');
  assert.equal(s.h.run('_requestSlots.weather'),null);assert.equal(s.h.run('wxBusy'),false);
  const newCache=s.h.storage.get(successor.weatherCacheKey);
  assert.equal(JSON.parse(newCache).w.units,'f');assert.equal(JSON.parse(newCache).w.temp,77);

  // The old transport ignores abort and eventually yields its Celsius body.
  // Neither its completion nor its cleanup may undo the current authority.
  bodies[0].resolve(bodies[0].body);await F.flush();await F.flush();
  assert.equal(s.h.run('weather'),admitted,'late old-units body cannot replace current authority');
  assert.equal(s.h.run('selectedWeather()'),admitted,'the successor remains selected');
  assert.equal(s.h.run('_wxRequests.weather'),outcome,'late old completion cannot rewrite current diagnostics');
  assert.equal(s.h.run('_wxRetry.weather'),spacing,'late old completion cannot rewrite current spacing');
  assert.equal(s.h.storage.get(successor.weatherCacheKey),newCache,'current units cache is retained');
  assert.equal(s.h.storage.get(obsolete.weatherCacheKey),oldCache,'late obsolete data is not cached');
  assert.equal(s.h.run('_requestSlots.weather'),null);assert.equal(s.h.run('wxBusy'),false);
  return s;
}
test('R2F-08 units change during a held renewal body rejects old authority and protects successor cleanup',()=>unitsRace());

// These literal receipt cells straddle a provider boundary. The sign is about
// the source stamp relative to its receipt, not a claim that every small clock
// offset makes every provider record disagreeing throughout the whole hour.
const OFFSETS=[
  {name:'device five minutes behind',skewMs:-300000,receiptOffset:-1000,sourceOffset:0,want:'disagreeing-future',wantCount:9},
  {name:'device five minutes ahead',skewMs:300000,receiptOffset:1000,sourceOffset:-900000,want:'disagreeing-expired-at-receipt',wantCount:29},
  {name:'device three seconds behind',skewMs:-3000,receiptOffset:-1000,sourceOffset:0,want:'disagreeing-future',wantCount:5}
];
async function signedOffset(cell,source=SOURCE){
  const s=await F.scene({source,phaseMs:25000,skewMs:cell.skewMs,fetchAt:cell.receiptOffset,frame:1000});
  const record=s.h.run('weather'),count=s.requests(),spacing=s.h.run('_wxRetry.weather');
  assert.equal(record.retrievedAt,F.B+cell.receiptOffset);
  assert.equal(record.currentValidAt,F.B+cell.sourceOffset,'literal provider-step counterexample');
  assert.equal(s.h.run(`weatherEligibility(weather,${F.B+cell.receiptOffset}).eligible`),false,'the disagreeing receipt cannot grant current authority');
  for(let i=0;i<5;i++){
    const diagnostics=copy(s.h.run('retryDiagnostics()'));
    assert.equal(diagnostics.renewal.clockAgreement,cell.want,'diagnostic sign for '+cell.name);
    assert.equal(diagnostics.renewal.stage,'disagreement-fallback');
    assert.match(diagnostics.renewal.reason,cell.want==='disagreeing-future'?/future/:/already expired/);
    assert.equal(diagnostics.weather.intervalMs,60000);
    assert.equal(diagnostics.clock,'monotonic');
  }
  assert.equal(s.requests(),count,'diagnostic reads issue no request');
  assert.equal(s.h.run('weather'),record,'diagnostic reads adopt no record');
  assert.equal(s.h.run('_wxRetry.weather'),spacing,'diagnostic reads open no retry interval');
  assert.equal(s.h.run('renewWeather()'),false,'disagreement uses the existing poll, not early renewal');
  assert.equal(s.requests(),count);
}
function containRateVisuals(s){
  // Rate-only cells do not qualify painting. Keep the real frame scheduler,
  // retry/renewal branch, request/body/admission and diagnostics. Contain only
  // the unrelated expensive presentation calls. The bounded equivalence row
  // below compares this path with the unmodified full native loop, including
  // expiry, an early miss and both subsequent ordinary poll opportunities.
  s.h.run('render=()=>{};paintClouds=()=>{};');
}
async function shortRateTrace(source=SOURCE,contained=false){
  const s=await F.scene({source,phaseMs:25000,skewMs:300000,frame:1000}),trace=[];
  s.elapse(-6000-s.t);if(contained)containRateVisuals(s);
  await s.run(F.B+95000,{onFrame(frame){
    trace.push({t:frame.t,requests:s.requests(),selected:frame.sel,step:frame.step,renewal:frame.renewal});
  }});
  assert.deepEqual(s.requestTimes(),[-120000,3000,25000,87000],
    'one early miss, one ordinary poll after the approved exemption, then the unchanged 60-second guard');
  return trace;
}
test('R2F-11 rate-only containment matches the full native loop at renewal and ordinary retry boundaries',async()=>{
  const complete=await shortRateTrace(SOURCE,false),contained=await shortRateTrace(SOURCE,true);
  assert.deepEqual(contained,complete,'presentation containment preserves every request, selection and diagnostic observation');
});
async function offsetRate(cell,source=SOURCE){
  const s=await F.scene({source,phaseMs:25000,skewMs:cell.skewMs,fetchAt:-50*60000,frame:1000});
  containRateVisuals(s);
  const attempts=[{t:-50*60000,miss:false,step:null}],exemptSteps=new Set();
  let observed=s.requests();
  await s.run(F.B+10*60000,{onFrame(frame){
    if(s.requests()===observed)return;
    assert.equal(s.requests(),observed+1,'one attempt per loop opportunity');observed=s.requests();
    const times=s.requestTimes(),t=times.at(-1),previous=attempts.at(-1);
    if(t-previous.t<60000){
      assert(previous.miss,'sub-minute spacing requires the owner-approved admitted early-renewal miss');
      assert(!exemptSteps.has(previous.step),'the spacing exemption is available at most once per provider step');
      exemptSteps.add(previous.step);
    }
    attempts.push({t,miss:frame.renewal.stage==='early-renewal-miss',step:frame.renewal.lastRequestStep});
    if(frame.renewal.clockAgreement!=='agreeing')assert.equal(frame.renewal.stage,'disagreement-fallback','ordinary disagreeing responses cannot trigger renewal');
  }});
  assert.equal(attempts.length,s.requestTimes().length,'every actual request is accounted for');
  // Literal one-hour counts for this documented initial phase: 31-second poll
  // opportunities (strict >30 s at 1 s frames), 60 s retry spacing, 900 s floor
  // stamps, and the 3 s once-per-step renewal with the accepted miss exception.
  assert.equal(attempts.length,cell.wantCount,'literal one-hour request count for '+cell.name);
  assert.equal(s.h.run('_runtimeGeneration'),0,'the rate bound was not reset through a target change');
  return {requests:s.requestTimes(),exemptSteps:[...exemptSteps]};
}
for(const cell of OFFSETS){
  test('R2F-11 '+cell.name+': literal source/receipt sign and pure fallback diagnostics',()=>signedOffset(cell));
  test('R2F-11 '+cell.name+': actual loop spacing over the prescribed offset',async t=>{
    const result=await offsetRate(cell);
    t.diagnostic(JSON.stringify({skewMs:cell.skewMs,...result}));
  });
}
test('R2F-08 seeded obsolete-cleanup defect is rejected while the successor body is pending',
  {skip:!!process.env.SALAH_WITHDRAWAL_SOURCE},async()=>{
    const before='finally{ finishAttempt(op,a); if(finishRequest(op)) wxBusy=false;';
    assert.equal(SOURCE.split(before).length,2,'one weather request cleanup site');
    const source=SOURCE.replace(before,'finally{ finishAttempt(op,a); const ended=finishRequest(op); if(ended||renewal) wxBusy=false;');
    await assert.rejects(()=>unitsRace(source),error=>error instanceof assert.AssertionError&&/obsolete renewal cleanup cannot clear successor busy state/.test(error.message));
  });
test('R2F-11 seeded reversed clock-disagreement sign is rejected by each literal receipt cell',
  {skip:!!process.env.SALAH_WITHDRAWAL_SOURCE},async()=>{
    const before='return w.currentValidAt>w.retrievedAt?"disagreeing-future":w.retrievedAt-w.currentValidAt>_WX_CURRENT_TTL?"disagreeing-expired-at-receipt":"agreeing";';
    const after='return w.currentValidAt>w.retrievedAt?"disagreeing-expired-at-receipt":w.retrievedAt-w.currentValidAt>_WX_CURRENT_TTL?"disagreeing-future":"agreeing";';
    assert.equal(SOURCE.split(before).length,2,'one clock-diagnostic sign site');
    for(const cell of OFFSETS)await assert.rejects(()=>signedOffset(cell,SOURCE.replace(before,after)),
      error=>error instanceof assert.AssertionError&&/diagnostic sign/.test(error.message));
  });
test('R2F-11 seeded shorter retry interval is rejected at the ordinary poll boundary',
  {skip:!!process.env.SALAH_WITHDRAWAL_SOURCE},async()=>{
    const before='const _WX_RETRY=60*1000,';
    assert.equal(SOURCE.split(before).length,2,'one weather retry duration site');
    await assert.rejects(()=>shortRateTrace(SOURCE.replace(before,'const _WX_RETRY=30*1000,'),true),
      error=>error instanceof assert.AssertionError&&/unchanged 60-second guard/.test(error.message));
  });

// D1-11.3: jump the wall clock over several provider boundaries without moving
// the monotonic poll clock. The actual loop must take its renewal branch once.
async function multiBoundaryJump(source=SOURCE){
  let armed=false;
  const releases=[];
  const s=await F.scene({source,phaseMs:25000,hold(response){
    if(!armed)return response;
    return new Promise(resolve=>releases.push(()=>resolve(response)));
  }});
  try{
    s.L.frame();await F.flush();
    s.elapse(60000);s.L.frame();await F.flush();
    assert.equal(s.h.run('retryDiagnostics().renewal.stage'),'not-due','healthy pre-jump current record');
    assert.equal(s.h.run('_wxRenewal'),null,'no earlier renewal supplies the witness');
    const before=s.requests(),oldStep=s.h.run('weather.currentValidAt'),elapsed=s.h.clock.now;
    const jump=4*F.STEP+12000;
    armed=true;s.step(jump);
    assert.equal(s.h.clock.now,elapsed,'a wall step does not advance the ordinary poll clock');
    assert(s.h.clock.wall-oldStep>4*F.STEP,'the actual wall clock crossed several provider boundaries');
    s.L.frame();await F.flush();
    assert.equal(s.requests()-before,1,'one renewal after the multi-boundary wall jump, never a catch-up backlog');
    assert.equal(releases.length,1,'one actual held weather response');
    const operation=s.h.run('_requestSlots.weather'),attempt=s.h.run('_wxRenewal');
    assert(operation,'the ordinary request pipeline owns the renewal');
    assert.equal(attempt.step,oldStep,'renewal is attributed to the one consumed old step');
    assert.equal(s.h.run('retryDiagnostics().renewal.stage'),'requested');
    assert.equal(s.h.run('selectedWeather()'),null,'stale authority is unavailable while the response is pending');
    for(let i=0;i<20;i++){
      s.elapse(100);s.L.frame();await F.flush();
      assert.equal(s.requests()-before,1,'later frames do not replay missed boundaries');
      assert.equal(s.h.run('_requestSlots.weather'),operation,'one operation retains ownership');
    }
    releases.splice(0).forEach(release=>release());await F.flush();await F.flush();
    assert.equal(s.h.run('weather.currentValidAt'),Math.floor(s.h.clock.wall/F.STEP)*F.STEP,'settlement adopts the current provider step');
    assert(s.h.run('selectedWeather()'),'current provider data is admitted');
    assert.equal(s.h.run('retryDiagnostics().renewal.stage'),'not-due');
    s.elapse(100);s.L.frame();await F.flush();
    assert.equal(s.requests()-before,1,'settlement schedules no queued intermediate renewals');
  }finally{
    releases.splice(0).forEach(release=>release());await F.flush();
  }
}
test('D1-11.3 actual loop: a wall-only jump over four boundaries issues one renewal and no backlog',()=>multiBoundaryJump());
test('D1-11.3 control rejects suppression of the actual renewal loop entrance',async()=>{
  const before='else runRenderStage("weather-renewal",()=>renewWeather());';
  assert.equal(SOURCE.split(before).length,2,'one actual loop renewal entrance');
  await assert.rejects(()=>multiBoundaryJump(SOURCE.replace(before,'else runRenderStage("weather-renewal",()=>false);')),
    error=>error instanceof assert.AssertionError&&/one renewal after the multi-boundary wall jump/.test(error.message));
});
test('D1-11.3 control rejects a seeded catch-up reset that dispatches a second request',async()=>{
  const before='fetchWeather(renewal); if(!wxBusy) return false;';
  assert.equal(SOURCE.split(before).length,2,'one ordinary renewal dispatch');
  const after='fetchWeather(renewal); if(now-r.step>=2*_WX_STEP_MS){wxBusy=false;_requestSlots.weather=null;_wxRetry.weather=null;fetchWeather(renewal);} if(!wxBusy) return false;';
  await assert.rejects(()=>multiBoundaryJump(SOURCE.replace(before,after)),
    error=>error instanceof assert.AssertionError&&/one renewal after the multi-boundary wall jump/.test(error.message));
});

module.exports={unitsRace,signedOffset,offsetRate,OFFSETS};
