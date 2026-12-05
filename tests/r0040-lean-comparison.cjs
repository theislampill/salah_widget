'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const vm=require('node:vm');
const {planCells}=require('../tools/qa/r0040/campaign-plan.cjs');
const {entryUrl,fixtureOptions}=require('../tools/qa/r0040/campaign-native.cjs');
const file=path.join(__dirname,'../tools/qa/r0040/lean-comparison.cjs');
function api(){assert(fs.existsSync(file),'the filed/tilted lean comparison is not implemented');return require(file);}
const base={rateMmH:5,windMS:5,windFromDeg:270,cameraAzDeg:180,k:1,fallDistancePx:142};
const close=(got,want)=>assert(Math.abs(got-want)<1e-10,`${got} differs from independent ${want}`);
// Literal golden values were evaluated independently with Python math from the
// filed MP/Atlas relations, not obtained from the implementation under test.
const golden=[
  [1.2,2,28,36.98881191198897],[1.2,5,53,62.030194288294524],[1.2,10,69,75.13010781611416],
  [5,2,23,30.512168305386883],[5,5,46,55.83386596646869],[5,10,64,71.25444245910236],
  [12,2,20,27.285715520443976],[12,5,42,52.20784972318726],[12,10,61,68.80719132915493]];
function mutant(from,to){const source=fs.readFileSync(file,'utf8');assert(source.includes(from),'seed target exists');const m=new Module(file,module);m.filename=file;m.paths=module.paths;m._compile(source.replace(from,to),file);return m.exports;}
function checkProjected(fn){for(const [rate,wind,filed,tilted] of golden){const r=fn({...base,rateMmH:rate,windMS:wind});assert.equal(r.filed.targetDeg,filed);close(r.projected.targetDeg,tilted);}}
test('reports all nine filed targets beside independently derived45degree projected targets',()=>{
  const {leanComparison}=api();checkProjected(leanComparison);
  const r=leanComparison(base);assert.equal(r.qualified,false);assert.equal(r.criterionSubstituted,false);
  assert.equal(r.assumptions.cameraAltitudeBasis,'declared-default-not-observed');assert.equal(r.assumptions.cameraAltitudeDeg,45);
  assert.equal(r.filed.withinTolerance,null);assert.equal(r.observedAngleDeg,null);
  close(r.physics.diameterMm,1.2550641037535686);close(r.physics.fallSpeedMS,4.7993853300876905);
});
test('the filed campaign resolves the actual retained sky camera and all nine centre targets',async()=>{
  const {leanComparison}=api();
  const {unprojectPerspective}=await import('../real-sky/core/src/projection.mjs');
  const host=fs.readFileSync(path.join(__dirname,'../real-sky/native-host-hooks.js'),'utf8');
  function readCamera(url){
    const window={};
    vm.runInNewContext(host,{
      window,q:new URLSearchParams(url.hash.slice(1)),document:{hidden:false},$:()=>null,
      skySceneIdentity:()=>null,selectedWeather:()=>null,simNow:()=>0,isMotionReduced:()=>false,
      _runtimeGeneration:0,lat:24.47,lon:39.61,tz:'Asia/Riyadh',TIMESCALE:1,units:'c',LPOLL:0,today:null,_pbrFailed:false,
    });
    return window.SalahNativeSkyHost.capture(false).camera;
  }
  const routes={origins:{url:(hostname,pathname)=>'http://'+hostname+pathname}};
  const cells=planCells({campaign:'phase1',engines:['chromium']}).filter(cell=>cell.id.startsWith('chromium-angle-'));
  assert.equal(cells.length,golden.length);
  for(const [index,cell] of cells.entries()){
    const fixture=fixtureOptions(cell);
    const url=new URL(entryUrl(routes,cell,fixture));
    assert.equal(new URLSearchParams(url.hash.slice(1)).has('skyAlt'),false,'use the actual host altitude, without override');
    const camera=readCamera(url);
    assert.equal(camera.fovYDeg,90);
    assert.equal(camera.rollDeg,0);
    const centre=unprojectPerspective(162.5,265,camera);
    close(centre.altDeg,45);
    close(centre.azDeg,180);
    const result=leanComparison({rateMmH:fixture.amount*3600/900,windMS:fixture.wind,windFromDeg:fixture.direction,
      cameraAzDeg:centre.azDeg,cameraAltitudeDeg:centre.altDeg,k:1});
    const [rate,wind,filed,projected]=golden[index];
    assert.equal(result.inputs.rateMmH,rate);
    assert.equal(result.inputs.windMS,wind);
    assert.equal(result.filed.targetDeg,filed);
    close(result.projected.targetDeg,projected);
  }
});

test('ignoring the tilt is killed by independently specified projected-angle behavior',()=>{
  api();const changed=mutant('fallSpeedMS * Math.cos(cameraAltitudeDeg * DEG)','fallSpeedMS');
  assert.throws(()=>checkProjected(changed.leanComparison),assert.AssertionError);
});
test('observed slant is compared to the filed criterion without substituting the tilted target',()=>{
  const {leanComparison}=api();
  const projectedSlant=209.2178801887256;
  const r=leanComparison({...base,observedSlantPx:-projectedSlant});
  assert.equal(r.filed.targetDeg,46);assert.equal(r.filed.toleranceDeg,3);
  assert.equal(r.filed.withinTolerance,false);assert.equal(r.qualified,false);
  assert.equal(r.projected.toleranceDeg,3);assert.equal(r.projected.withinTolerance,true);
  assert.equal(r.observedSlantPx,-projectedSlant);assert.equal(r.inputs.fallDistancePx,142);
  assert.equal(r.units.rateMmH,'mm/h');assert.equal(r.units.windMS,'m/s');assert.equal(r.units.observedSlantPx,'px');
  const good=leanComparison({...base,observedSlantPx:-142*Math.tan(46*Math.PI/180)});
  assert.equal(good.filed.withinTolerance,true);assert.equal(good.projected.withinTolerance,false);
  assert.equal(good.qualified,false);
});
test('ordinal-only wrong observations fail the absolute filed tolerance at all nine cells',()=>{
  const {leanComparison}=api();
  for(const [rate,wind,filed] of golden){
    const wrong=leanComparison({...base,rateMmH:rate,windMS:wind,observedSlantPx:-142*Math.tan((filed-7)*Math.PI/180)});
    assert.equal(wrong.filed.withinTolerance,false);close(wrong.filed.deltaDeg,-7);
  }
});
test('zero camera azimuth and zero camera altitude are preserved, and opposing crosswinds keep direction',()=>{
  const {leanComparison}=api();
  const r=leanComparison({...base,cameraAzDeg:0,windFromDeg:90,cameraAltitudeDeg:0});
  assert.equal(r.inputs.cameraAzDeg,0);assert.equal(r.assumptions.cameraAltitudeDeg,0);
  assert.equal(r.assumptions.cameraAltitudeBasis,'caller-declared-not-observed');close(r.physics.crosswindMS,-5);
  close(r.projected.targetDeg,46.17280503927247);
  const opposite=leanComparison({...base,cameraAzDeg:0,windFromDeg:270,cameraAltitudeDeg:0});
  close(opposite.physics.crosswindMS,5);close(opposite.projected.targetDeg,r.projected.targetDeg);
});
test('non-crosswind, unsupported fit range and missing observations never create qualification',()=>{
  const {leanComparison}=api();
  const along=leanComparison({...base,windFromDeg:180});assert.equal(along.projected.applicable,false);
  assert.equal(along.projected.targetDeg,null);assert.equal(along.filed.targetDeg,null);assert.equal(along.qualified,false);
  const calm=leanComparison({...base,windMS:0});assert.equal(calm.projected.targetDeg,0);assert.equal(calm.filed.targetDeg,null);
  const outside=leanComparison({...base,rateMmH:0.001});assert.equal(outside.projected.applicable,false);
  assert.equal(outside.physics.fallSpeedMS,null);assert.equal(outside.qualified,false);
  for(const change of [{rateMmH:0},{rateMmH:NaN},{windMS:-1},{cameraAzDeg:NaN},{cameraAltitudeDeg:90},{observedSlantPx:Infinity},{fallDistancePx:0}])
    assert.throws(()=>leanComparison({...base,...change}),{code:'LEAN_INPUT_INVALID'});
});
