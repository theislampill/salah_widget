'use strict';
// R2F-09, owner clarification of 2026-12-01: population and integrator identity
// survive renewal; phases follow elapsed motion. Equality at different instants
// would freeze legitimate motion. This executes the authored loop/painter with
// controlled transport, clock and canvas boundaries, and makes no pixel claim.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const F=require('./weather-renewal-fixture.cjs');
const SOURCE=fs.readFileSync(require('./weather-no-timetable-fixture.cjs').sourcePath,'utf8');
const copy=value=>JSON.parse(JSON.stringify(value));

// Independent literal integral for an east wind of 14 m/s: direction factor
// -1, saturated speed .66, then the three authored artistic rates .024/.030/.036.
// No product wrap, driver, phase or elapsed helper computes the expected result.
const TRAVEL_PER_SECOND=[.01584,.0198,.02376],LIFE_PER_SECOND=[.018,.022,.026];
const wrap=(value,period)=>value-Math.floor(value/period)*period;
function near(actual,expected,tolerance,message){
  assert(Number.isFinite(actual)&&Math.abs(actual-expected)<=tolerance,
    `${message}: observed ${actual}, expected ${expected}, tolerance ${tolerance}`);
}
function read(s){
  return {t:s.t,now:s.h.clock.now,...copy(s.h.run(`({
    seed:_cloudFieldSeed,key:_cloudMotion.key,population:_cloudMotion.population,
    phase:_cloudMotion.phase.slice(),life:_cloudMotion.life.slice(),wander:_cloudMotion.wander,
    reduced:_cloudMotion.reduced,paused:_cloudMotion.paused,wind:cloudState.wx*cloudState.wspd,
    selected:!!selectedWeather(),ready:_cloudReady,step:weather?.currentValidAt,
    faults:qaState().renderFaults
  })`))};
}
function assertIntegral(origin,value,seconds,intervals,label){
  for(let d=0;d<3;d++){
    near(value.phase[d],wrap(origin.phase[d]+TRAVEL_PER_SECOND[d]*seconds,1.25),1e-10,
      `${label}: elapsed phase ${d}`);
    // Life/wander are large bounded counters. This forward-error bound covers
    // one binary64 addition per visible interval, without an empirical margin.
    const tolerance=16*Number.EPSILON*Math.max(1,Math.abs(origin.life[d]))*Math.max(1,intervals);
    near(value.life[d],wrap(origin.life[d]+LIFE_PER_SECOND[d]*seconds,4294967296),tolerance,
      `${label}: elapsed lifecycle ${d}`);
  }
  const tolerance=16*Number.EPSILON*Math.max(1,Math.abs(origin.wander))*Math.max(1,intervals);
  near(value.wander,wrap(origin.wander+.011*seconds,4294967296),tolerance,`${label}: elapsed wander`);
}
async function continuity(source=SOURCE,{reduced=false,fullOverride=false}={}){
  const s=await F.scene({source,phaseMs:25000,reduced,hash:fullOverride?'&motion=full':'',
    mutate(_h,body){
      Object.assign(body.current,{weather_code:63,precipitation:2,wind_speed_10m:14,wind_direction_10m:90});
      return body;
    }});
  // The receipt precedes the boundary by 120 s, so the ordinary 60 s retry
  // guard is open. Jump to the observation window before its first frame;
  // the existing >2 s suspension rule consumes none of this setup interval.
  s.elapse(-5100-s.t);
  const motion=s.h.run('_cloudMotion'),phases=s.h.run('_cloudMotion.phase'),life=s.h.run('_cloudMotion.life');
  const values=[];
  await s.run(F.B+4000,{onFrame(){
    const value=read(s),origin=values[0]??value,intervals=values.length;
    assert.equal(s.h.run('_cloudMotion'),motion,'renewal preserves the continuous integrator object');
    assert.equal(s.h.run('_cloudMotion.phase'),phases,'renewal preserves the phase vector');
    assert.equal(s.h.run('_cloudMotion.life'),life,'renewal preserves the lifecycle vector');
    assert.equal(value.seed,origin.seed,'renewal cannot reseed the cloud field');
    assert.equal(value.population,origin.population,'renewal preserves the cloud population');
    assert.equal(value.key,origin.key,'renewal preserves scene identity');
    assert.deepEqual(value.faults,{},'a contained render fault cannot make this control pass');
    const stationary=reduced&&!fullOverride;
    assert.equal(value.reduced,stationary);
    if(!stationary)near(value.wind,-.66,1e-14,'the fixture maintains the specified visible wind');
    assertIntegral(origin,value,stationary?0:(value.now-origin.now)/1000,intervals,'renewal');
    values.push(value);
  }});
  const before=values.find(value=>value.t===-100),after=values.find(value=>value.t===3200);
  assert(before?.selected&&before.ready,'a current cloud population precedes expiry');
  assert(values.some(value=>value.t>0&&!value.selected&&!value.ready),'actual factual expiry was crossed');
  assert(after?.selected&&after.ready,'a renewed eligible population is painted');
  assert.equal(before.step,F.B-F.STEP);assert.equal(after.step,F.B,'the provider step actually advanced');
  assert.deepEqual(s.requestTimes(),[-120000,3000],'one actual renewal, with unchanged retry timing');
  if(!reduced||fullOverride)assert.notDeepEqual(after.phase,before.phase,'elapsed natural motion is required');
  return {s,before,after,values};
}

test('R2F-09 elapsed motion across renewal preserves identity and the independent phase integral',()=>continuity());
test('R2F-09 reduced motion keeps phases still while actual renewal timing is preserved',()=>continuity(SOURCE,{reduced:true}));
test('R2F-09 motion=full overrides reduced motion through the same renewal',()=>continuity(SOURCE,{reduced:true,fullOverride:true}));
test('R2F-09 renewal retains the existing hidden and missing-frame suspension rules',async()=>{
  const {s}=await continuity(),before=read(s);
  s.L.visibility('hidden');s.elapse(4900);s.L.visibility('visible');await F.flush();
  const returned=read(s);
  assertIntegral(before,returned,0,1,'hidden interval has no travel backlog');
  assert.equal(returned.population,before.population);assert.equal(returned.key,before.key);
  await s.run(F.B+s.t+100);
  const resumed=read(s);assertIntegral(returned,resumed,.1,1,'first visible interval');
  s.elapse(2501);s.L.frame();await F.flush();
  const gap=read(s);assertIntegral(resumed,gap,0,1,'missing frame gap greater than two seconds');
  s.elapse(100);s.L.frame();await F.flush();
  assertIntegral(gap,read(s),.1,1,'motion resumes without replaying suspended time');
});

// Place faults only at the real successful adoption of a renewal response.
// The same behavioral probe must kill them; source matching only locates each
// defect and never supplies the verdict. Ordinary fetches remain unchanged.
const ADOPT='weather=current; _renderDirty=true; adoptedCurrent=true;';
const MUTANTS=[
  ['reseed','_cloudFieldSeed+=1;_cloudMotion.population+=1;',/cannot reseed/],
  ['reset','_cloudMotion.phase.fill(0);',/elapsed phase/],
  ['phase jump','_cloudMotion.phase[1]+=.125;',/elapsed phase/],
  ['duplicate advancement','_cloudMotion.lastRt-=100;advanceCloudMotion(simNow()/1000);',/elapsed phase/]
];
for(const [name,fault,reason] of MUTANTS)test('R2F-09 seeded renewal '+name+' is rejected by the continuity behavior',
  {skip:!!process.env.SALAH_WITHDRAWAL_SOURCE},async()=>{
    assert.equal(SOURCE.split(ADOPT).length,2,'one renewal adoption mutation site');
    const source=SOURCE.replace(ADOPT,ADOPT+' if(renewal){'+fault+'}');
    await assert.rejects(()=>continuity(source),error=>error instanceof assert.AssertionError&&reason.test(error.message),
      'the seeded '+name+' must fail its behavioral assertion');
  });

module.exports={continuity,MUTANTS,ADOPT};
