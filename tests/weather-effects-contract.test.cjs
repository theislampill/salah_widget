'use strict';
// R002F (issue 96) ISM-SKY-004 — precipitation population, cloud-origin gating and the lightning bucket, written as an
// explicit contract and VERIFIED AS IT IS (no behaviour change; gate D-2F-6 not opened). Row R2F-19. The particle
// gate runs the actual tieRainToClouds region; permissions, the renewal withdrawal and the strike bucket run the
// actual authored runtime (tests/weather-renewal-fixture.cjs). Contained doubles only; no provider is contacted.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const path=require('node:path');
const F=require('./weather-renewal-fixture.cjs'),{B,FRAME}=F;
const SOURCE=fs.readFileSync(require('./weather-no-timetable-fixture.cjs').sourcePath,'utf8');

function particleProbe(){
  const node=left=>({style:{left,removeProperty(key){delete this[key];}}});
  const drops=[12.5,37.5,62.5,87.5].map(left=>node(left+'%'));
  const card={dataset:{}};
  const ctx=vm.createContext({$:()=>card,document:{querySelectorAll:()=>drops}});
  const a=SOURCE.indexOf('let _rainTiedFx="";'),b=SOURCE.indexOf('// ---- ATMOSPHERE STATE',a); assert(a>0&&b>a);
  vm.runInContext(SOURCE.slice(a,b),ctx);
  return (fx,densities)=>{
    card.dataset.fx=fx;
    ctx._colDens=densities;
    vm.runInContext('tieRainToClouds()',ctx);
    return {ready:card.dataset.rainProfile==='ready',display:drops.map(d=>d.style.display)};
  };
}
test('R0040 rain stays hidden until a qualifying overhead profile and recovers at the filed column threshold',()=>{
  assert.ok(SOURCE.includes('.c:not([data-rain-profile=ready]) .wfx .drop{display:none!important}'),
    'the stylesheet must withhold rain before the first admitted profile');
  for(const fx of ['rain','drizzle','thunder']){
    const step=particleProbe(),valid=new Float32Array([12.5,2,2.01,0]);
    assert.equal(step(fx,null).ready,false,'no profile at first paint');
    assert.deepEqual(step(fx,valid),{ready:true,display:['','none','','none']},'strict >.16 boundary');
    for(const invalid of [new Float32Array(0),new Float32Array(4),new Float32Array([1.9,0,0,0]),null,
      new Float32Array([12.5,NaN,0,0]),new Float32Array([12.5,Infinity,0,0]),
      new Float32Array([12.5,-1,0,0]),{0:12.5,length:4}]){
      assert.equal(step(fx,invalid).ready,false,'invalid profile withdraws prior readiness');
      assert.deepEqual(step(fx,valid),{ready:true,display:['','none','','none']},'new valid profile restores column masks');
    }
    assert.deepEqual(step(fx,new Float32Array([2,0,0,0])),{ready:true,display:['','none','none','none']});
  }
});
test('R0040 leaves the retained snow and dry column behavior intact',()=>{
  const step=particleProbe();
  assert.deepEqual(step('snow',new Float32Array([10,.5,0,0])).display,['','none','none','none']);
  assert.deepEqual(step('snow',new Float32Array([1.9,0,0,0])).display,[undefined,undefined,undefined,undefined]);
  assert.equal(step('rain',new Float32Array([10,0,0,0])).ready,true);
  assert.deepEqual(step('clear',null),{ready:false,display:[undefined,undefined,undefined,undefined]});
});
test('R0040 withdraws readiness on cloud withdrawal and an interrupted cloud repaint',async()=>{
  const {h}=await F.scene({code:63,precipitation:1.25});
  const card=h.select('.c');
  assert.equal(card.dataset.rainProfile,'ready');
  h.run('withdrawCloudState(weatherDecision(),"source control withdrawal")');
  assert.equal(card.dataset.rainProfile,undefined);
  h.run('render()');
  assert.equal(h.run('cloudAuthorityMatches(weatherDecision())'),true);
  assert.equal(card.dataset.rainProfile,undefined,'fresh weather alone does not release the profile guard');
  h.run('paintClouds(simNow()/1000);tieRainToClouds()');
  assert.equal(card.dataset.rainProfile,'ready');
  h.run('globalThis.fixtureClearCloud=_cloudCtx.clearRect;_cloudCtx.clearRect=()=>{throw Error("source control interrupted painter")}');
  assert.throws(()=>h.run('paintClouds(simNow()/1000)'),/source control interrupted painter/);
  assert.equal(card.dataset.rainProfile,undefined);
  h.run('_cloudCtx.clearRect=fixtureClearCloud;paintClouds(simNow()/1000);tieRainToClouds()');
  assert.ok(h.run('Math.max(..._colDens)>=2'),'the real painter produces a qualifying profile');
  assert.equal(card.dataset.rainProfile,'ready');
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
test('R0040 no interval rejects live selection but keeps the rain category in a held preview',async()=>{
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
  assert.equal(h.run('!ADVANCING && selectedWeather()===weather'),true);
  const label=h.run('weatherHeader(weatherDecision(),true).label');
  assert.match(label,/^SIM weather preview: Showers\b/);
  assert.equal(h.run('wxClass(weatherDecision().appearanceCode)'),'rain');
  assert.equal(h.run('weatherDecision().model.quantity.value'),1.25);
  assert.equal(h.run('weatherDecision().model.quantity.averageRateMmH'),null);
  assert.equal(h.run('weatherDecision().rainRateMmH'),null,'held preview must publish no presentation rate');
  assert.doesNotMatch(label,/mm\/h/i,'held-preview header must publish no rate text');
  assert.equal(h.run('weatherDecision().permissions.rain'),true,'held preview retains categorical rain permission');
  assert.equal(h.run('weatherDecision().visualPermissions.rain'),false);
  assert.equal(h.run('atmosphere(model()).rainOp'),0);

  const contract=fs.readFileSync(path.join(__dirname,'../docs/state-contracts/R0040.md'),'utf8');
  const limits=contract.split(/^## Known limits of phase 1\b[^\n]*\n/m)[1]?.split(/^## /m)[0]??'';
  const noInterval=limits.split(/^- /m).find(bullet=>/\bno interval\b/i.test(bullet))?.replace(/\s+/g,' ')??'';
  assert.match(noInterval,/live selection rejects a record with no interval before it can supply a weather label\b/i,
    'no-interval limit must describe live rejection before labelling');
  assert.match(noInterval,/\bheld preview\b.*\bcurrent-model rain record\b.*\bqualifying positive amount and no interval\b.*\bthe record keeps its condition label and rain appearance\b.*\bno rain rate or particles\b/i,
    'no-interval limit must qualify held-preview category, rate and particles');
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
