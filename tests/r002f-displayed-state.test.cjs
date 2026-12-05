'use strict';
// Historical B1/B2/B3 and lifetime regressions. These assertions observe actual
// host publication buffers, independently tagged source planes, and retained
// roots. They do not replace native pixel/clip qualification.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {hostRig,productRoot,WEATHER,UTC,RGB_BYTES,starValue}=require('./r002f-display-fixture.cjs');

async function rig(t,options){const value=await hostRig(options);t.after(()=>value.dispose());return value;}
function noGap(rows){assert(rows.every(row=>row.owner),'Every visible presentation opportunity has a presenter');}
function maxGap(commits){let gap=0;for(let i=1;i<commits.length;i++)gap=Math.max(gap,commits[i].t-commits[i-1].t);return gap;}

test('B1: late refinement continues the preview endpoint of an unfinished ease',async t=>{
  // Kills: refinement drops the actual preview endpoint when taking over.
  const r=await rig(t);await r.run(2000);
  r.state.weather=WEATHER.wet;r.state.alpha=150;r.state.decodeMs=600;r.state.workerMs=6000;
  await r.run(11000);
  const rows=r.samples.filter(row=>row.t>=2000);noGap(rows);
  const returns=rows.filter((row,i)=>i>0&&row.owner==='refined'&&rows[i-1].owner==='preview');
  assert(returns.length,'A late refined takeover was actually exercised');
  const jumps=returns.map(row=>{const index=rows.indexOf(row);return {before:rows[index-1],after:row,delta:Math.abs(row.gas-rows[index-1].gas)};});
  assert(jumps.every(row=>row.delta<=8),'Refined takeover must continue the displayed endpoint: '+JSON.stringify(jumps));
  assert.equal(rows.at(-1).gas,197,'The complete successor eventually reaches its exact gas endpoint');
});

async function finiteDecodePublication(r,install=null){
  await r.run(2000);install?.(r);
  r.state.weather=WEATHER.wet;r.state.decodeMs=10000;
  await r.run(13000,value=>{value.state.alpha=130+Math.floor(value.now/100)%100;});
  const commits=r.commits.filter(row=>row.t>=3000&&row.t<=13000);
  assert(r.window.SalahRealSky.state.renders>=3,'Routine accepts occurred while decoding');
  assert(commits.length>10,'The exercised path has actual composed publications');
  assert(maxGap(commits)<=200,'A changing foreground must keep publishing; longest gap was '+maxGap(commits)+' ms');
  assert(13000-commits.at(-1).t<=200,'Publication also continues at the end of the observation window: last commit '+commits.at(-1).t);
}
test('B2: routine worker acceptance cannot stall foreground publication during finite decode',async t=>{
  // Kills: bridge permission stored only in replaceable accepted-frame diagnostics.
  const r=await rig(t,{lanes:['refined']});await finiteDecodePublication(r);
});

test('defect seed: replaceable accepted-frame diagnostics cannot own the B2 publication bridge',{
  skip:!fs.existsSync(path.join(productRoot(),'real-sky/native-displayed-state.mjs'))
},async t=>{
  const r=await rig(t,{lanes:['refined']});
  await assert.rejects(()=>finiteDecodePublication(r,value=>{
    const display=value.window.SalahSkyDisplay,bridgeNeeded=display.bridgeNeeded.bind(display);
    // Restore the rejected ownership mistake at the actual publication gate:
    // after an ease, continued bridging depends on a held marker stored inside
    // status.last. Ordinary worker acceptance replaces that diagnostics object.
    display.bridgeNeeded=(shown,now,started)=>{
      const transition=shown?.nativeDisplay?.weight<1;
      const held=value.window.SalahRealSky.state.last?.composition?.heldCloudCapture;
      return (transition||held)&&bridgeNeeded(shown,now,started);
    };
  }),/A changing foreground must keep publishing|Publication also continues/);
});

test('B3: ending an ease never restores an older actual stellar plane',async t=>{
  // Kills: completion returns the old worker stellar raster after newer stars were shown.
  const r=await rig(t,{lanes:['refined']});await r.run(1500);
  r.state.weather=WEATHER.wet;r.state.alpha=150;await r.run(8500);
  const rows=r.commits.filter(row=>row.t>=1500);
  assert(rows.every(row=>Number.isFinite(row.planeUtc)),'Every inspected stellar plane has an independently recorded source UTC');
  const backwards=rows.filter((row,i)=>i>0&&row.planeUtc<rows[i-1].planeUtc);
  assert.deepEqual(backwards,[],'Actual published stellar source UTC must be monotone');
  assert(rows.every(row=>row.stellarUtc===row.planeUtc),'Disclosed stellar UTC describes the plane that reached the screen');
});

test('gas origin: a current successor does not extend an outgoing component beyond 30 seconds',async t=>{
  // Kills: gas origin is checked only while leased, then re-dated or unchecked in a transition.
  const r=await rig(t,{lanes:['refined'],weather:WEATHER.wet});await r.run(1000);
  assert.equal(r.latest().gas,197,'Known original wet endpoint');r.state.workerMs=Infinity;
  for(const at of [4000,8000,12000,16000,20000,24000,28000]){await r.step(at-r.now);await r.rejectWorkers();}
  await r.step(1900);r.state.weather=null;r.state.workerMs=0;r.window.SalahRealSky.request(true);await r.step(1);
  await r.step(30001-r.now);
  assert(r.visible('refined'),'The fresh successor remains available at the origin age fence');
  assert.equal(r.latest().gas,85,'At 30001 ms no contribution from the original wet gas may remain');
  assert(r.latest().utc>=UTC+29900,'The assertion exercised a genuinely current successor');
});

for(const lane of ['preview','refined'])test('pair deadline: '+lane+' replaces a permanently pending cloud pair with a matched clear pair',async t=>{
  // Kills: held pair retention is unbounded, or deadline is renewed by repaint/acceptance.
  const r=await rig(t,{lanes:[lane]});await r.run(2000);
  r.state.weather=WEATHER.wet;r.state.alpha=150;r.state.decodeMs=Infinity;
  await r.run(14000);
  const rows=r.commits.filter(row=>row.t>=12000);
  assert.equal(r.latest(lane).maskAlpha,0,'The last displayed cloud pair must retire by its finite deadline');
  assert(rows.length,'The publisher remains live after the retained-pair deadline');
  assert(rows.every(row=>row.maskAlpha===0),'The old decoded cloud pair must have a finite retention deadline');
  assert(rows.every(row=>row.cloud===row.cloudGas),'The clear mask is committed together with zero cloud bytes');
  assert(r.visible(lane),'Deadline replacement preserves the current sky');
});

test('raster ancestry: interruptions retain a bounded number of planes',async t=>{
  // Kills: each interrupted displayed raster keeps nativeTransition.source as another full ancestor.
  const r=await rig(t,{lanes:['refined']});await r.run(2000);
  r.state.workerMs=Infinity;r.state.decodeMs=Infinity;
  let initial;
  for(let i=0;i<48;i++){
    r.state.weather=i%2?WEATHER.overcast:WEATHER.wet;r.state.alpha=130+i;await r.step(100);
    if(i===5)initial=r.retained().bytes;
  }
  assert(r.ancestry()<=2,'Interrupted presentation raster ancestry must be constant; observed depth '+r.ancestry());
  assert(r.retained().bytes<=initial+16*RGB_BYTES,'Retained planes must not grow with interruption count');
});

for(const lane of ['preview','refined'])test('finite decode: a current '+lane+' resource replaces the clear pair despite intervening preparation',async t=>{
  // Kills: a decoded resource is discarded merely because a compatible worker
  // frame changed while decoding, so a slow but functioning decoder never wins.
  const r=await rig(t,{lanes:[lane]});await r.run(2000);
  r.state.weather=WEATHER.wet;r.state.alpha=150;r.state.decodeMs=10000;
  await r.run(13500);
  if(lane==='refined')assert(r.window.SalahRealSky.state.renders>=3,'The pending resource crossed ordinary worker accepts');
  const recovered=r.commits.find(row=>row.t>=10000&&row.maskAlpha===150);
  assert(r.commits.some(row=>row.t>=2000&&row.t<10000&&row.maskAlpha===0),'The retained pair expires before the finite slow decode returns');
  assert(recovered,'A finite successful decode must eventually reach the screen');
  assert(recovered.captureAt>=recovered.t-100,'Decode completion joins a current foreground capture');
  const priorFloor=Math.max(...r.commits.filter(row=>row.t<recovered.t).map(row=>row.planeUtc));
  assert(recovered.planeUtc>=priorFloor,'Decode completion does not restore a previously superseded stellar plane');
});

test('gas origin: both presenters bridge the age cap while display preparation is asynchronous',async t=>{
  // Kills: withdrawing an expired displayed component retires its valid
  // numerical producer, or exposes an empty sky while its replacement prepares.
  const r=await rig(t,{weather:WEATHER.wet,displayMs:50});await r.run(1000);r.state.workerMs=Infinity;
  for(const at of [4000,8000,12000,16000,20000,24000,28000]){await r.step(at-r.now);await r.rejectWorkers();}
  await r.step(1900);r.state.weather=null;r.state.workerMs=0;r.window.SalahRealSky.request(true);
  await r.step(1);await r.step(50); // the outgoing hold has actually sampled newer stars
  const before=r.commits.length;await r.step(30001-r.now);
  assert(r.shown(),'A current presenter is visible at the original gas age cap');
  assert.equal(r.latest().gas,85,'The first current fallback excludes all expired wet gas');
  await r.run(30500);
  const rows=r.commits.slice(before);
  assert(rows.length>=2,'Both deadline withdrawal and asynchronous recovery published');
  for(let i=0;i<rows.length;i++){
    assert(Math.abs(rows[i].acceptedUtc-rows[i].gasOriginUtc)<=30000,'Original numerical gas provenance remains bounded');
    if(i)assert(rows[i].planeUtc>=rows[i-1].planeUtc,'Asynchronous recovery cannot restore an older stellar plane');
  }
});

test('unchanged weather renewal keeps ordinary gas and publication cadence without starting an ease',async t=>{
  const r=await rig(t);await r.run(1000);const first=r.latest();
  while(r.now<12500){
    r.state.alpha=100+Math.floor(r.now/100)%100;
    await r.step(100);
    assert.equal(r.window.SalahSkyDisplay?.state.transition??null,null,'An accepted renewal of the same weather has no display transition');
    assert.equal(r.latest().gas,129,'Unchanged complete gas stays byte-identical through producer renewals');
  }
  const rows=r.commits.filter(row=>row.t>=1000);
  assert(r.window.SalahRealSky.state.renders>=3,'The case crossed multiple ordinary worker renewals');
  assert(r.latest().utc>first.utc,'New accepted numerical results actually reached the screen');
  assert(maxGap(rows)<=200,'Ordinary foreground publication cadence is preserved');
});

// A deterministic optical sentinel, not an astronomical approximation: its
// numerical output identifies which atmosphere reached the catalogue boundary.
const transmission=atmosphere=>1/(1+10*atmosphere.aerosolTau550);
function sameOpticalPlane(row,factor){
  assert(Number.isFinite(row.planeValue),'A real published stellar plane must be observable');
  assert(Math.abs(row.planeValue-starValue(row.planeUtc)*factor)<1e-12,'Published stellar attenuation follows the displayed atmosphere, exactly once: '+JSON.stringify({at:row.t,utc:row.planeUtc,value:row.planeValue,expected:starValue(row.planeUtc)*factor}));
}
test('a weather-expiry hold transports current stars through the held optical atmosphere',async t=>{
  const r=await rig(t,{lanes:['refined'],weather:WEATHER.wet,stellarTransmission:transmission});await r.run(1500);
  const held=transmission(r.modules.C.nativeJob(r.capture(),true).options.atmosphere);
  r.state.weather=null;const fresh=transmission(r.modules.C.nativeJob(r.capture(),true).options.atmosphere);assert.notEqual(held,fresh);
  await r.run(5000);
  const rows=r.commits.filter(row=>row.t>=1800);
  assert(rows.some(row=>row.planeUtc>UTC+1500),'The hold actually sampled later stellar geometry');
  for(const row of rows){assert.equal(row.gas,197,'The original wet gas remains during its bounded expiry hold');sameOpticalPlane(row,held);}
  await r.run(10000);assert.equal(r.latest().gas,85);sameOpticalPlane(r.latest(),fresh);
});

test('M0: motion-disabled successors publish exact gas and optical endpoints without easing',async t=>{
  const r=await rig(t,{reduced:true,stellarTransmission:transmission});await r.run(1500);
  r.state.weather=WEATHER.wet;r.state.workerMs=0;r.window.SalahRealSky.request(true);await r.step(1);
  const expected=transmission(r.modules.C.nativeJob(r.capture(),true).options.atmosphere),first=r.latest();
  assert.equal(first.gas,197,'The current successor endpoint is immediate under reduced motion');sameOpticalPlane(first,expected);
  const at=r.now;await r.run(at+1500);
  for(const row of r.commits.filter(row=>row.t>=at)){
    assert.equal(row.gas,197);sameOpticalPlane(row,expected);
    assert.equal(row.display?.transition??null,null,'M0 has no gas transition state');
  }
});

function random(seed){let state=seed>>>0;return ()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return state>>>0;};}
for(const seed of [0x2f960b1,0x2f960b2])test('published invariants under a seeded host schedule '+seed.toString(16),async t=>{
  // Kills defects in composed publication across event orderings: stale-source
  // takeover, stalled bridges, and recursive retained frames. Inputs are driven
  // through real host capture/worker/decode interfaces, never a display model.
  const r=await rig(t,{displayMs:50});await r.run(2000);
  const next=random(seed),trace=[],floors=new Map();let observed=0;
  const check=()=>{
    const owner=r.shown(),row=r.latest(owner),context='seed='+seed.toString(16)+' trace='+JSON.stringify(trace);
    // Inspect every real commit, including multiple commits inside one host
    // opportunity. Reading only the latest row can hide a transient rollback.
    for(const publication of r.commits.slice(observed)){
      const key=publication.scene+'|'+publication.generation,floor=floors.get(key)??-Infinity;
      assert(Number.isFinite(publication.planeUtc),'The committed plane has a measured UTC; '+context);
      assert(publication.planeUtc>=floor,'Actual stellar UTC moved backward; '+JSON.stringify(publication)+'; '+context);
      assert.equal(publication.declaredStellarUtc,publication.planeUtc,'The publication cannot relabel older stellar data; '+context);
      floors.set(key,publication.planeUtc);
      assert(Number.isFinite(publication.gasOriginUtc),'The published gas has source provenance; '+context);
      assert(publication.gasOriginMeasured,'Gas provenance is measured from numerical arrays, not inferred from a replacement job; '+context);
      assert(Math.abs(publication.acceptedUtc-publication.gasOriginUtc)<=30000,'An old gas component exceeded its original age cap; '+context);
      if(publication.gasOriginMeasured)assert(publication.reportedGasOriginUtc<=publication.gasOriginUtc,'A displayed origin cannot be reported younger than its numerical data; '+context);
      if(publication.maskAlpha===0)assert.equal(publication.cloud,publication.cloudGas,'Clear pair is atomic; '+context);
    }
    observed=r.commits.length;
    if(r.state.paused)return;
    assert(owner,'No presenter at a visible host opportunity; '+context);
    assert(row&&r.now-row.t<=300,'Foreground publication stalled; '+JSON.stringify({now:r.now,lastAt:row?.t,owner,lastScene:row?.scene,scene:r.state.scene,pending:r.pendingCount})+'; '+context);
    assert(r.ancestry()<=2,'Raster ancestry grew with event history; '+context);
  };
  const advance=async duration=>{const until=r.now+duration;while(r.now<until){await r.step(Math.min(100,until-r.now));check();}};
  check();
  // Guaranteed prefix: a worker slower than the display hold causes a real
  // refined→preview→refined handover, followed by expiry and a new successor.
  const prefixAt=r.now;r.state.weather=WEATHER.wet;r.state.alpha=150;r.state.decodeMs=600;r.state.workerMs=6000;
  trace.push({at:r.now,weather:'wet',worker:6000,decode:600});await advance(9000);
  const prefix=r.samples.filter(row=>row.t>prefixAt),previewAt=prefix.findIndex(row=>row.owner==='preview');
  assert(previewAt>=0&&prefix.slice(previewAt+1).some(row=>row.owner==='refined'),'The schedule exercised both directions of presenter handover');
  r.state.weather=null;trace.push({at:r.now,weather:'none'});await advance(800);
  r.state.weather=WEATHER.overcast;r.state.workerMs=300;r.window.SalahRealSky.request(true);
  trace.push({at:r.now,weather:'overcast',successor:true});await advance(1200);
  for(let i=0;i<20;i++){
    const event=next()%9;
    if(event===0){const key=['clear','overcast','wet','none'][next()%4];r.state.weather=key==='none'?null:WEATHER[key];trace.push({at:r.now,weather:key});}
    else if(event===1){const delay=[0,600,10000,Infinity][next()%4];r.state.decodeMs=delay;trace.push({at:r.now,decode:delay===Infinity?'pending':delay});}
    else if(event===2){r.state.workerMs=[300,6000][next()%2];trace.push({at:r.now,worker:r.state.workerMs});}
    else if(event===3){await r.rejectDecodes();trace.push({at:r.now,decode:'reject'});}
    else if(event===4){await r.resolveDecodes();trace.push({at:r.now,decode:'resolve'});}
    else if(event===5){
      const hidden=[100,4900,6000][next()%3];trace.push({at:r.now,hidden});
      await r.pause();const before=r.commits.length;await r.step(hidden,{present:false});
      assert.equal(r.commits.length,before,'A paused host cannot publish hidden stale state');check();
      await r.resume();trace.push({at:r.now,resume:true});check();
    }
    else if(event===6){r.state.weather=null;trace.push({at:r.now,expiry:true});}
    else if(event===7){r.state.weather=[WEATHER.clear,WEATHER.overcast,WEATHER.wet][next()%3];r.state.workerMs=300;r.window.SalahRealSky.request(true);trace.push({at:r.now,successor:true});}
    else{
      r.state.generation++;r.state.scene='scene-'+r.state.generation;
      // The generated beginSkyScene hook withdraws the preview before it
      // invalidates refinement, then ordinary presentation rebuilds the scene.
      r.window.SalahSkyPreview.clear('controlled incompatible scene');
      r.window.SalahRealSky.invalidate('controlled incompatible scene');
      r.window.SalahRealSky.request(true);trace.push({at:r.now,incompatibleScene:r.state.scene});
    }
    for(let step=0;step<3;step++){r.state.alpha=100+(next()%100);await r.step(100);check();}
  }
});


// The observer is qualified against the actual small-dimension operators.
// Misleading UTC labels must not manufacture source-array custody.
test('gas custody observer tracks actual operator arrays and refuses unmeasured inputs',async()=>{
  const {pathToFileURL}=require('node:url');
  const {observeGasCustody}=require('./r002f-display-fixture.cjs');
  const [{NativeDisplayGas},{NativeDisplayLightJoin}]=await Promise.all([
    'native-display-gas.mjs','native-display-light.mjs'
  ].map(name=>import(pathToFileURL(path.join(productRoot(),'real-sky',name)).href)));
  const owner={gasOperator:new NativeDisplayGas(),lightJoin:new NativeDisplayLightJoin()};
  const untouched={gasOperator:new NativeDisplayGas(),lightJoin:new NativeDisplayLightJoin()};
  const custody=new WeakMap(),from=Float64Array.of(.01,.02,.03),to=Float64Array.of(.04,.05,.06);
  custody.set(from,100);custody.set(to,200);observeGasCustody(owner,custody);
  const input={epoch:1,revision:1,width:1,height:1,
    from:{utcMs:99999,exposure:10,gasLinear:from},to:{utcMs:88888,exposure:20,gasLinear:to}};
  for(const weight of [0,.25,1]){
    const actual=owner.gasOperator.at(input,weight),expected=untouched.gasOperator.at(input,weight);
    assert.deepEqual(actual,expected,'Observation leaves the actual gas result unchanged');
    assert.equal(custody.get(actual.gasLinear),weight===1?200:100,'Measured gas origin follows source arrays, never endpoint UTC labels');
    assert.equal(owner.gasOperator.at(input,weight),actual,'Observation preserves actual cached result identity');
    const join={width:1,height:1,gasLinear:actual.gasLinear,effectiveExposure:actual.exposure,
      stellarLinear:new Float64Array(3),stellarUtcMs:300,stellarQuality:'controlled-observer',sources:[],physicalState:null,atmosphere:null,drawn:0};
    const joined=owner.lightJoin.join(join),plain=untouched.lightJoin.join(join);
    assert.deepEqual(joined,plain,'Observation leaves the actual light join unchanged');
    for(const array of [joined.raster.skyBackgroundLinear,joined.raster.backgroundLinear,joined.raster.gasRGBA])
      assert.equal(custody.get(array),weight===1?200:100,'Derived gas arrays retain measured source custody');
  }
  const oldEncoded=Uint8ClampedArray.of(70,80,90,255);custody.set(oldEncoded,50);
  const fields={width:1,height:1,gasLinear:to,effectiveExposure:20,stellarLinear:new Float64Array(3),
    stellarUtcMs:300,stellarQuality:'controlled-observer',sources:[],physicalState:null,atmosphere:null,drawn:0};
  const aliased=owner.lightJoin.join({...fields,gasRGBA:oldEncoded});
  assert.equal(aliased.raster.gasRGBA,oldEncoded,'Observation preserves supplied encoded array identity');
  assert.equal(custody.get(aliased.raster.gasRGBA),50,'Supplied encoded gas retains its own older measured custody');
  const unknownEncoded=new Uint8ClampedArray(oldEncoded),unmeasured=owner.lightJoin.join({...fields,gasRGBA:unknownEncoded});
  assert.equal(unmeasured.raster.gasRGBA,unknownEncoded);
  assert.equal(custody.has(unmeasured.raster.gasRGBA),false,'Known numerical gas cannot manufacture supplied encoded gas custody');
  const unknownLinear=new Float64Array(to),inverseCase=owner.lightJoin.join({...fields,gasLinear:unknownLinear,gasRGBA:oldEncoded});
  assert.equal(custody.has(inverseCase.raster.skyBackgroundLinear),false,'Known encoded gas cannot manufacture supplied numerical gas custody');
  assert.equal(custody.get(inverseCase.raster.gasRGBA),50,'Independent encoded custody survives an unmeasured numerical input');
  const unknown={...input,revision:2,from:{...input.from,gasLinear:new Float64Array(from)},to:{...input.to,gasLinear:new Float64Array(to)}};
  const sampled=owner.gasOperator.at(unknown,.5);
  assert.equal(custody.has(sampled.gasLinear),false,'Copied values without source custody remain unmeasured');
  const joined=owner.lightJoin.join({width:1,height:1,gasLinear:sampled.gasLinear,effectiveExposure:sampled.exposure,
    stellarLinear:new Float64Array(3),stellarUtcMs:300,stellarQuality:'controlled-observer',sources:[],physicalState:null,atmosphere:null,drawn:0});
  assert.equal(custody.has(joined.raster.gasRGBA),false,'A light join cannot manufacture unknown gas custody');
  const mixed=owner.gasOperator.at({...unknown,revision:3,from:input.from},.5);
  assert.equal(custody.has(mixed.gasLinear),false,'A partial mixture with one unknown contributing array remains unmeasured');
});
