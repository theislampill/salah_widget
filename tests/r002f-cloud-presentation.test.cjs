'use strict';
// R002F-A2 cloud presentation: actual authored native fetch/admission/loop/painter.
// Only transport, time and canvas recording are contained. Commands are not pixels.
// REVIEW_ROOT=<tree> runs the behavioral rows against an earlier authored source.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(process.env.REVIEW_ROOT||path.join(__dirname,'..'));
const SOURCE=fs.readFileSync(path.join(ROOT,'src/native/index.html'),'utf8');
const F=require(path.join(ROOT,'tests/weather-renewal-fixture.cjs'));
const {fixture}=require(path.join(ROOT,'tests/weather-no-timetable-fixture.cjs'));
const copy=x=>JSON.parse(JSON.stringify(x));
const WET={weather_code:63,precipitation:2,rain:2,cloud_cover:95,cloud_cover_low:92,cloud_cover_mid:90,cloud_cover_high:60,wind_speed_10m:7,wind_direction_10m:225,temperature_2m:24};
const BROKEN={weather_code:1,precipitation:0,rain:0,cloud_cover:10,cloud_cover_low:5,cloud_cover_mid:8,cloud_cover_high:0,wind_speed_10m:35,wind_direction_10m:90,temperature_2m:30};
const OVERCAST={weather_code:3,precipitation:0,rain:0,cloud_cover:100,cloud_cover_low:100,cloud_cover_mid:100,cloud_cover_high:100,wind_speed_10m:15,wind_direction_10m:270,temperature_2m:20};
function observe(h){return copy(h.run(`({
  scalar:[cloudState.covLow,cloudState.covMid,cloudState.covHigh,...cloudState.tLow,...cloudState.tMid,...cloudState.tHi,cloudState.wx,cloudState.wspd],
  target:[cloudState.tgtLow,cloudState.tgtMid,cloudState.tgtHigh],code:weather?.code,selected:!!selectedWeather(),eligible:weatherEligibility(weather).eligible,
  population:_cloudMotion.population,phase:_cloudMotion.phase.slice(),lastRt:_cloudMotion.lastRt,
  receipt:cloudPublicationReceipt(),ready:_cloudReady,
  ease:typeof _cloudPresentation!=='undefined'?_cloudPresentation.transition:(typeof _cloudEase!=='undefined'?_cloudEase:null),
  retained:typeof _cloudPresentation!=='undefined'?JSON.stringify(_cloudPresentation).length:null,
  precip:document.querySelector('.c').dataset.precip,lightning:document.querySelector('.c').dataset.lightning,
  rain:document.querySelector('.c').style.getPropertyValue('--rain-op'),header:_lastWeatherHeader
})`));}
function instrument(sc){
  const cv=sc.h.select('.cloudcanvas');let fills=[];
  cv.ctx.clearRect=()=>{fills=[];};
  cv.ctx.createRadialGradient=()=>({addColorStop(at,color){if(at===0)fills.push(color);}});
  sc.commands=()=>fills.slice();
  sc.h.run('TIMESCALE=1;window.SalahNativeSkyHost.cloudLighting=()=>({sun:{altDeg:30,azDeg:90},utcMs:simNow(),sample:()=>null});');
}
function state(sc){return {t:sc.t,requests:sc.requestTimes(),...observe(sc.h),fills:sc.commands()};}
function sameOrigin(before,after,label){
  assert.deepEqual(after.scalar,before.scalar,label+': the first paint must use the last completed scalar record');
  assert.equal(after.population,before.population,label+': population is not recreated');
  assert(after.selected&&after.eligible,label+': replacement is truly eligible');
  assert.equal(after.receipt.state,'eligible-published',label+': the fact receipt is current');
}
async function ordinary(source=SOURCE){
  const sc=await F.scene({source,phaseMs:10000,mutate(h,body){delete body.hourly;Object.assign(body.current,h.clock.wall<F.B-60000?WET:BROKEN);return body;}});
  instrument(sc);let prior=state(sc),change=null;
  await sc.run(F.B-40000,{onFrame(){const next=state(sc);if(!change&&prior.target[0]!==.05&&next.target[0]===.05)change={before:prior,after:next};prior=next;}});
  assert(change,'ordinary actual-fetch replacement observed');return {sc,...change,settled:state(sc)};
}
async function interrupted(source=SOURCE){
  const sc=await F.scene({source,phaseMs:10000,mutate(h,body){delete body.hourly;Object.assign(body.current,h.clock.wall<F.B?WET:h.clock.wall<F.B+60000?BROKEN:OVERCAST);return body;}});
  instrument(sc);await sc.run(F.B+10000);
  while(!observe(sc.h).ease&&sc.t<60000)await sc.run(F.B+sc.t+100);
  const readmission=state(sc);assert(readmission.ease&&readmission.code===1,'B is readmitted while its display is still easing');
  let previous=readmission,change=null,cycles=0;
  for(;cycles<25&&!change;cycles++){
    sc.L.visibility('hidden');sc.elapse(4900);sc.L.visibility('visible');
    const capture=()=>{const next=state(sc);if(previous.target[0]===.05&&next.target[0]===1)change={before:previous,after:next};previous=next;};
    await sc.run(F.B+sc.t+100,{onFrame:capture});
    if(sc.h.run('weather?.code===3')&&!change)await sc.run(F.B+sc.t+100,{onFrame:capture});
  }
  assert(change,'C is actually fetched through ordinary retry spacing during the paused ease');
  return {sc,...change,cycles,readmission};
}
test('B4a: ordinary eligible fetch replacement eases coverage, all tint channels and wind from the actual paint',async()=>{
  const r=await ordinary();sameOrigin(r.before,r.after,'ready replacement');
  assert(r.before.fills.length&&r.after.fills.length,'both observations include actual puff color commands');
  const rgb=fill=>fill.slice(0,fill.lastIndexOf(','));
  assert.equal(rgb(r.after.fills[0]),rgb(r.before.fills[0]),'the first puff RGB does not jump at acceptance (lifecycle opacity keeps moving)');
  assert.deepEqual(r.settled.scalar.slice(0,3),[.05,.08,0],'complete target reached');
  assert.deepEqual(r.settled.scalar.slice(6,9),[232,236,243],'complete dry tint reached');
  near(r.settled.scalar.slice(12),[-1,.66],'complete accepted wind reached');
  assert.deepEqual(r.after.requests,[-120000,-50200],'unmodified acquisition cadence');
});
test('B4b: actual fetch during an unfinished short-hide ease starts from the last paint',async()=>{
  const r=await interrupted();sameOrigin(r.before,r.after,'interrupted replacement');
  assert.deepEqual(r.after.requests,[-120000,-50200,9800,80000],'ordinary minimum retry interval remains in force');
  assert(r.cycles>=10,'the second replacement is reached by short visibility cycles, not an injected record');
  await r.sc.run(F.B+r.sc.t+4000);assert.deepEqual(state(r.sc).scalar.slice(0,3),[1,1,1]);
});

async function scalarRig(source=SOURCE){
  const h=await fixture({source});
  h.run('TIMESCALE=1;window.SalahNativeSkyHost.cloudLighting=()=>({sun:{altDeg:30,azDeg:90},utcMs:simNow(),sample:()=>null});render();paintClouds(simNow()/1000);');
  const template=copy(h.run('atmosphere(model())'));
  // The complete real decision remains in the VM. Only display scalars are controlled.
  h.run('window.__cloudTemplate=atmosphere(model());');
  const apply=x=>{h.ctx.__cloudInput=x;h.run('applyCloudState({...__cloudTemplate,...__cloudInput});');};
  // These scalar properties vary elapsed presentation time while keeping the
  // independently admitted factual/celestial instant fixed. B4 varies both.
  const advance=ms=>{h.clock.now+=ms;};
  const paint=()=>{h.run('paintClouds(simNow()/1000)');return observe(h);};
  return {h,template,apply,advance,paint,read:()=>observe(h)};
}
const target=(n)=>({cls:n%3===0?'rain':n%3===1?'cloud':'overcast',cloudLayerLow:.12+.13*(n%6),cloudLayerMid:.2+.11*(n%5),cloudLayerHigh:.08+.12*(n%4),
  windUX:n%2?-.8:.6,windSpeedNorm:.1+.12*(n%7),cloudTint2:[40+n,55+n,70+n],cloudTint:[70+n,85+n,100+n],cloudTintHi:[110+n,125+n,140+n]});
const targetScalar=x=>[x.cloudLayerLow,x.cloudLayerMid,x.cloudLayerHigh,...x.cloudTint2,...x.cloudTint,...x.cloudTintHi,x.windUX,.06+.6*x.windSpeedNorm];
function near(a,b,message){assert.equal(a.length,b.length);for(let i=0;i<a.length;i++)assert(Math.abs(a[i]-b[i])<1e-10,`${message}, scalar ${i}: ${a[i]} != ${b[i]}`);}
async function scalarTrace(source=SOURCE,{seed=12345,steps=120}={}){
  const r=await scalarRig(source);let s=seed>>>0,active=null;
  const random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
  for(let k=0;k<steps;k++){
    const before=r.read(),choice=random();
    if(choice<.55||!active){
      let selected=target(1+Math.floor(random()*17));
      if(JSON.stringify(selected)===JSON.stringify(active))selected=target(18);
      active=selected;r.advance(13+Math.floor(random()*37));r.apply(active);
      near(r.read().scalar,before.scalar,'a target callback cannot manufacture an unpainted origin');
      near(r.paint().scalar,before.scalar,'retarget begins at the committed paint');
    }else if(choice<.8){
      r.h.run('rebaseCloudMotion(true)');r.advance(1+Math.floor(random()*4999));r.h.run('rebaseCloudMotion(false)');
      near(r.paint().scalar,before.scalar,'short return preserves the exact displayed scalar');
      assert.deepEqual(r.read().phase,before.phase,'hidden time has no travel backlog');
    }else{
      r.apply({...active});near(r.read().scalar,before.scalar,'identical target does not advance or restart an ease');
    }
    const previous=r.read(),dt=40+Math.floor(random()*150);r.advance(dt);const next=r.paint(),end=targetScalar(active);
    for(let i=0;i<end.length;i++)assert(next.scalar[i]>=Math.min(previous.scalar[i],end[i])-1e-10&&next.scalar[i]<=Math.max(previous.scalar[i],end[i])+1e-10,'bounded progress toward current target');
    assert.equal(next.population,before.population,'no population change');
    assert(next.retained<4096,'presentation retains fixed scalar records, not transition ancestry');
  }
  for(let i=0;i<31;i++){r.advance(100);r.paint();}
  near(r.read().scalar,targetScalar(active),'exact final endpoint');
  return r;
}
test('randomized scalar retargets, short hides and identical renewals have painted origins and bounded state',async()=>{
  for(const seed of [1,271828,0xdeadbeef])await scalarTrace(SOURCE,{seed});
});
async function renewalDeadline(source=SOURCE){
  const r=await scalarRig(source),x=target(4);r.apply(x);r.paint();
  for(let i=0;i<30;i++){r.advance(100);r.apply({...x});r.paint();}
  near(r.read().scalar,targetScalar(x),'renewal cannot perpetually postpone completion');
  assert.equal(r.read().ease,null);
}
test('an identical target during an ease keeps its original completion deadline',()=>renewalDeadline());
async function motionInterval(source=SOURCE){
  const r=await scalarRig(source);r.apply(target(4));r.paint();r.advance(600);const before=r.paint();
  r.advance(77);const after=r.paint();assert.notEqual(after.scalar[12],before.scalar[12],'wind genuinely changes through this ease');
  for(let d=0;d<3;d++){
    const expected=(before.phase[d]-before.scalar[12]*before.scalar[13]*.077*(.024+d*.006)+1.25)%1.25;
    assert(Math.abs(after.phase[d]-expected)<1e-12,'new wind cannot act retroactively');
  }
}
test('motion integrates the previously painted wind before the next scalar sample',()=>motionInterval());
test('expiry immediately withdraws facts while the painted cloud scalars hold and then ease to none',async()=>{
  const r=await scalarRig(),before=r.read();r.h.at(900001);r.h.run('render();paintClouds(simNow()/1000);');
  assert(before.scalar[0]>.5,'a real cloud deck was painted before withdrawal');
  const off=r.read();assert.deepEqual(off.target,[0,0,0]);assert.equal(off.ready,false);assert.equal(off.receipt.state,'withdrawn-unavailable');
  assert.equal(off.selected,false);assert.equal(off.precip,'off');assert.equal(off.lightning,'off');assert.equal(Number(off.rain),0);
  assert.equal(off.header.temperature,null);assert.equal(off.header.conditionState,'unavailable');
  near(off.scalar,before.scalar,'no immediate visual withdrawal');
  for(let i=0;i<49;i++){r.advance(100);near(r.paint().scalar,before.scalar,'five second hold');}
  let prior=r.read().scalar;for(let i=0;i<32;i++){r.advance(100);const now=r.paint();for(let d=0;d<3;d++)assert(now.scalar[d]<=prior[d]+1e-12);prior=now.scalar;assert.equal(now.precip,'off');}
  assert.deepEqual(r.read().scalar.slice(0,3),[0,0,0]);
});
test('identical actual provider renewal inside the hold adds no weather transition',async()=>{
  const sc=await F.scene({source:SOURCE,phaseMs:10000});instrument(sc);
  let prior=null,hadGap=false;await sc.run(F.B+40000,{onFrame(){const next=state(sc);if(prior){near(next.scalar,prior.scalar,'identical renewal preserves every scalar at fixed Sun');if(!next.selected)hadGap=true;}prior=next;}});
  assert(hadGap,'a genuine evidence gap was exercised');assert.equal(prior.ease,null);
});

test('short return and a hidden retarget preserve the last paint even when the hide event falls between paints',async()=>{
  const r=await scalarRig();r.apply(target(4));r.paint();r.advance(600);const before=r.paint();
  r.advance(37);r.h.run('rebaseCloudMotion(true)');r.advance(2000);r.apply(target(7));r.advance(1800);r.h.run('rebaseCloudMotion(false)');
  near(r.paint().scalar,before.scalar,'restoring publication starts at actual pre-hide paint');
  assert.deepEqual(r.read().phase,before.phase,'no hidden displacement');
});
test('long return starts at the current target and scene supersession discards prior presentation',async()=>{
  const r=await scalarRig(),x=target(4);r.apply(x);r.paint();r.advance(600);r.paint();
  r.h.run('rebaseCloudMotion(true)');r.advance(5001);r.h.run('rebaseCloudMotion(false)');near(r.paint().scalar,targetScalar(x),'long return has no stale easing endpoint');
  r.h.run('withdrawCloudState(null,"scene superseded","superseded")');const y=target(7);r.apply(y);near(r.paint().scalar,targetScalar(y),'first deck of a new scene establishes directly');
});
test('reduced motion truthfully swaps every scalar without an intermediate ease',async()=>{
  const r=await scalarRig(),x=target(4);r.h.ctx.matchMedia=()=>({matches:true});r.apply(x);
  near(r.paint().scalar,targetScalar(x),'reduced motion endpoint');assert.equal(r.read().ease,null);
});
test('a failed cloud paint cannot become the next target origin',async()=>{
  const r=await scalarRig();r.apply(target(4));r.paint();r.advance(600);const before=r.paint();
  const ctx=r.h.select('.cloudcanvas').ctx,draw=ctx.createRadialGradient;ctx.createRadialGradient=()=>{throw Error('contained raster failure');};
  r.advance(200);assert.throws(()=>r.paint(),/contained raster failure/);near(r.read().scalar,before.scalar,'only a completed raster commits');
  ctx.createRadialGradient=draw;r.apply(target(7));near(r.paint().scalar,before.scalar,'failure is not an invented origin');
});

// Every seeded defect is checked by the same behavioral probes. Source matching
// only places the defect; an assertion on observed presentation must kill it.
function mutate(before,after,owner){
 const start=owner?SOURCE.indexOf('function '+owner+'('):0,end=owner?SOURCE.indexOf('\nfunction ',start+1):SOURCE.length;
 assert(start>=0&&end>start,'existing mutation owner');const body=SOURCE.slice(start,end);
 assert.equal(body.split(before).length,2,'one mutation placement');return SOURCE.slice(0,start)+body.replace(before,after)+SOURCE.slice(end);
}
const mutants=[
  ['incoming target used as origin','{from:P.displayed.slice(),fromKey:P.displayedKey,start:','{from:values.slice(),fromKey:P.displayedKey,start:',s=>scalarTrace(s,{steps:15}),'retargetCloudPresentation'],
  ['previous transition reused for a new target','if(!same){','if(!same&&!P.transition){',s=>scalarTrace(s,{steps:15})],
  ['unpainted clock sample adopted in a target callback','P.target=values.slice();P.key=key;P.available=true;','if(P.transition)commitCloudPresentation(sampleCloudPresentation());P.target=values.slice();P.key=key;P.available=true;',s=>scalarTrace(s,{steps:15})],
  ['identical target restarts its completion deadline','const same=P.available&&P.key===key;','const same=false;',renewalDeadline],
  ['short hide consumes hidden easing time','P.transition.start+=now-P.pausePaintAt','P.transition.start+=0',s=>scalarTrace(s,{steps:15})],
  ['new wind acts on elapsed travel','const wind=cloudMotionVelocity();','const next=sampleCloudPresentation().values,wind=next[12]*next[13];',motionInterval]
];
for(const [name,before,after,probe,owner] of mutants)test('seeded fault rejected: '+name,{skip:!!process.env.REVIEW_ROOT},async()=>{
  await assert.rejects(()=>probe(mutate(before,after,owner)),e=>e instanceof assert.AssertionError,'behavioral assertion must detect '+name);
});
module.exports={ordinary,interrupted,scalarTrace,scalarRig,observe,target,targetScalar};
