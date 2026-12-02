const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {load,root,sha}=require('./r001d-harness.cjs');const sourcePath=process.argv.slice(2).find(a=>!a.startsWith('--'))||path.join(root,'index.html'),source=fs.readFileSync(sourcePath,'utf8');let done=false;
const {createAssertionSuite}=require('../tools/cp9/assertion_sites.cjs');
const evidence=createAssertionSuite({fixturePath:__filename,sourcePath}),cases=evidence.cases;
const projectionAnchor=evidence.site('reveal.projection-record-follows-anchor','same-day explicit preview anchor correction reprojects accepted stars',(a,b,message)=>assert.equal(a,b,message));
const initialPending=evidence.site('reveal.initial-pending-class','initial source hides only sky decorations and retains usable prayer/settings markup',(a,b)=>assert.match(a,b));
const stellarMask=evidence.site('reveal.stellar-mask-markup','ordinary twilight requires occlusion outside the fading lunar group',(a,b)=>assert.match(a,b));
const maskTransform=evidence.site('reveal.mask-transform-twin','ordinary twilight requires occlusion outside the fading lunar group',(a,b)=>assert.equal(a,b));
const beforeSurfaceReady=evidence.site('reveal.not-ready-before-surface','accepted sky/UI does not wait for unknown weather, pending fonts or map decode',(a,b)=>assert.equal(a,b));
const beforeSurfaceMask=evidence.site('reveal.mask-off-before-surface','accepted sky/UI does not wait for unknown weather, pending fonts or map decode',(a,b)=>assert.equal(a,b));
const staleCommit=evidence.site('reveal.stale-geometry-no-commit','stale consumed moon geometry cannot commit an initial scene',(a,b)=>assert.equal(a,b));
const stalePending=evidence.site('reveal.stale-geometry-keeps-pending','stale consumed moon geometry cannot commit an initial scene',(a,b)=>assert.equal(a,b));
const captureInitial=evidence.site('star.capture-anchor-initial','Real-Sky capture after an anchor change projects named catalogue stars for the new anchor',(a,b,message)=>assert.deepEqual(a,b,message));
const captureNext=evidence.site('star.capture-anchor-new','Real-Sky capture after an anchor change projects named catalogue stars for the new anchor',(a,b,message)=>assert.deepEqual(a,b,message));
const captureScene=evidence.site('star.scene-identity','Real-Sky capture after an anchor change projects named catalogue stars for the new anchor',(a,b)=>assert.equal(a,b));
const cp8SnapshotOnly=process.argv.includes("--cp8-snapshot-only"),cp8Exclusions={"ordinary held star positions remain stable across a healthy render": "removed synthetic-array producer; actual catalogue sink lifecycle tested separately", "first accepted target cannot retain the unresolved-coordinate projection": "removed synthetic-array producer; actual first accepted catalogue tested separately", "same-day explicit preview anchor correction reprojects accepted stars": "removed synthetic-array producer; actual catalogue seeks tested separately", "moon PBR shader and embedded payloads retain exact accepted bytes": "unsupplied historical commit 47c0fa0c6e32618f22b43b6a18717908b0de5f5e; supplied 2057503 PBR comparison runs in native-preservation tests"};
function test(name,fn){if(cp8SnapshotOnly&&cp8Exclusions[name]&&!name.startsWith("moon PBR shader")){console.log("SKIP_EXPLICIT",name,"—",cp8Exclusions[name]);return;}evidence.test(name,fn);}
process.on('beforeExit',()=>{if(!done){console.error('INCOMPLETE reveal suite terminal absent');process.exitCode=1;}});
function fixture(){return load({sourcePath});}
function acceptedTerrainBoundary(h){
  // This state/CSS fixture does not solve terrain. Model the new publication
  // boundary explicitly; actual worker/source/opacity pixels have browser gates.
  h.run('var fixtureTerrain={};window.SalahMoonRuntime={state:{status:"ready",quality:"empirical-adaptive",accepted:{identity:"fixture-terrain"}},surface:()=>fixtureTerrain,request:()=>!!fixtureTerrain,invalidate(){fixtureTerrain=null;this.state.accepted=null;}};');
  h.select('.mphoto').setAttribute('href','fixture:accepted-terrain');h.run('updateSkySurface()');
}
// R0028 (owner decision 2026-12-01, "Yes, build both"). The generated entry has no DOM star
// array: tools/build_native.py replaces the authored starfield block with a stub in which
// `_starEls` stays empty and `.stars/.starglints/.milkyway` are hidden, and star POSITIONS are
// owned by Real-Sky, which projects the catalogue for the observer that
// SalahNativeSkyHost.capture() hands it. These three cases formerly compared `_starEls` with
// itself (always [] == []), which passed on any code. They now assert the native projection
// record and reveal gate; the star positions themselves are asserted at the capture boundary below.
const projection=h=>({key:h.run('_starProjectionKey'),scene:h.run('skySceneIdentity()'),committed:h.run('_skyCommitted'),pending:h.select('.c').classList.contains('sky-pending')});
test('ordinary held star positions remain stable across a healthy render',()=>{
  // Wall-clock mode: an ordinary tick must neither re-anchor the scene nor withdraw its reveal.
  const h=load({sourcePath,hash:'#lat=24.47&lon=39.61&tz=Asia%2FRiyadh&units=c&seed=1&simMoon=.5&simWax=1&simMoonAlt=20&simMoonH=42'});
  h.run('render();');const before=projection(h);
  assert.ok(before.key!==null&&before.key===before.scene&&before.committed&&!before.pending,'healthy first scene commits with its own projection record');
  h.clock.wall+=60000;h.clock.now+=60000;h.run('render();');assert.deepEqual(projection(h),before);
});
test('first accepted target cannot retain the unresolved-coordinate projection',()=>{
  const h=fixture();h.run('lat=null;lon=null;buildStars();');assert.equal(h.run('_starProjectionKey'),null);
  h.run('lat=24.47;lon=39.61;render();');const after=projection(h);
  assert.ok(after.key!==null,'unresolved projection record replaced');assert.equal(after.key,after.scene);
  assert.equal(after.committed,true);assert.equal(after.pending,false);
});
test('same-day explicit preview anchor correction reprojects accepted stars',()=>{
  // Reveal gate: the render that applies a new explicit anchor must record the projection for
  // that anchor and commit; a projection record for the PRIOR anchor must keep the sky pending.
  const h=fixture();h.run('render();');const old=h.run('_starProjectionKey');
  h.run('_simBase+=3600000;render();');const after=projection(h);
  assert.notEqual(after.scene,old);projectionAnchor.check(after.key,after.scene,'projection record follows the new anchor in the same render');
  assert.equal(after.committed,true);assert.equal(after.pending,false);
  h.run('beginSkyScene();_skySceneKey=skySceneIdentity();_starProjectionKey='+JSON.stringify(old)+';commitSkyScene(atmosphere(model()))');
  assert.equal(h.run('_skyCommitted'),false,'stale projection record cannot commit');assert.equal(h.select('.c').classList.contains('sky-pending'),true);
  h.run('_starProjectionKey=skySceneIdentity();commitSkyScene(atmosphere(model()))');
  assert.equal(h.run('_skyCommitted'),true,'positive control: the current record commits through the same call');
});
test('initial source hides only sky decorations and retains usable prayer/settings markup',()=>{
  initialPending.check(source,/<div class="c[^\"]*sky-pending/);assert.match(source,/\.c\.sky-pending[^{}]*\{[^}]*background:/);
  for(const layer of ['sky','atmo','wfx','climate'])assert.ok(new RegExp('\\.c\\.sky-pending \\.'+layer).test(source),layer);
  assert.ok(!/\.c\.sky-pending \.(?:panel|times|d|header)[^{}]*\{[^}]*visibility:hidden/.test(source));
  assert.match(source,/<div class="panel">/);assert.match(source,/settings/);
});
test('ordinary twilight requires occlusion outside the fading lunar group',()=>{
  const h=fixture();h.run('_simBase=Date.parse("2026-09-08T02:40:00Z");render();');
  const A=h.run('atmosphere(model())');assert.ok(A.moonGrp>0&&A.moonGrp<1,'actual ordinary twilight group fade');assert.ok(A.starOpacity>0,'actual stellar background visible');
  stellarMask.check(source,/<g class="stellar-background" mask="url\(#stellar-cutout\)">\s*<g class="milkyway"><\/g>\s*<g class="stars"><\/g>\s*<g class="starglints"><\/g>\s*<\/g>/);
  maskTransform.check(h.select('.moon-mask-geometry').getAttribute('transform'),h.select('.moon').getAttribute('transform'));
  assert.equal(+h.select('.moon-mask-disc').getAttribute('r'),h.run('_MR*96/_MN'));
});
test('accepted sky/UI does not wait for unknown weather, pending fonts or map decode',async()=>{
  const h=fixture();h.ctx.document.fonts.ready=new Promise(()=>{});
  h.run('beginSkyScene();today=null;tomorrow=null;weather=null;weatherTrack=null');
  await h.complete(h.run('boot()'));if(h.rafs.length)h.rafs.shift()();
  assert.equal(h.run('_skyCommitted'),true);assert.equal(h.select('.c').classList.contains('sky-pending'),false);
  assert.equal(h.select('.c').classList.contains('sky-initializing'),false);assert.equal(h.run('selectedWeather()'),null);
  assert.ok(h.select('.cn').textContent);beforeSurfaceReady.check(h.select('.c').classList.contains('moon-ready'),false);
  beforeSurfaceMask.check(h.select('.moon-mask-disc').classList.contains('mask-on'),false);assert.equal(h.select('.mphoto').getAttribute('href'),null);
  for(const im of h.images)if(typeof im.onload==='function')im.onload();
  assert.ok(h.select('.mphoto').getAttribute('href'),'retained legacy producer can decode without publication permission');
  assert.equal(h.select('.c').classList.contains('moon-ready'),false);assert.equal(h.select('.moon-mask-disc').classList.contains('mask-on'),false);
  acceptedTerrainBoundary(h);
  assert.equal(h.select('.c').classList.contains('moon-ready'),true);assert.equal(h.select('.moon-mask-disc').classList.contains('mask-on'),true);
});
test('missing accepted coordinates retain neutral sky and unavailable projection',()=>{
  const h=fixture();h.run('lat=null;lon=null;beginSkyScene();buildStars();render();');
  assert.equal(h.run('_skyCommitted'),false);assert.equal(h.select('.c').classList.contains('sky-pending'),true);
  // R0028: `_starEls` is always empty (see above), so `.every(...)` over it proved nothing. Real-Sky
  // refuses a capture without a scene identity; assert that boundary instead.
  assert.equal(h.run('_starProjectionKey'),null);assert.equal(h.run('SalahNativeSkyHost.capture(false).sceneIdentity'),null);
});
test('stale consumed moon geometry cannot commit an initial scene',()=>{
  const h=fixture();h.run('beginSkyScene();renderMoon();_simBase+=60000;projectStars(simDate());applyTheme(model())');
  assert.equal(h.run('qaState().moonTruth.moonSkyFresh'),false);staleCommit.check(h.run('_skyCommitted'),false);stalePending.check(h.select('.c').classList.contains('sky-pending'),true);
});
test('failed first paint keeps entry pending and a healthy actual retry reveals',()=>{
  const h=fixture(),style=h.select('.c').style,set=style.setProperty;
  style.setProperty=(key,value)=>{if(key==='--moonbeam')throw new Error('owned style boundary failure');set(key,value);};
  assert.throws(()=>h.run('render()'),/owned style boundary failure/);assert.equal(h.run('_skyCommitted'),false);assert.equal(h.select('.c').classList.contains('sky-pending'),true);
  style.setProperty=set;h.run('render()');assert.equal(h.run('_skyCommitted'),true);assert.equal(h.select('.c').classList.contains('sky-pending'),false);
});
for(const [name,frac,alt] of [['new',.01,20],['crescent',.08,20],['half',.5,20],['gibbous',.92,20],['full',1,20],['below',.5,-10]])
  test(name+' twilight uses a surface-bound mask independent of physical light',()=>{
    const h=fixture();h.run('_simBase=Date.parse("2026-09-08T02:40:00Z");SIM.moon="'+frac+'";SIM.moonAlt="'+alt+'";render();');
    for(const im of h.images)if(typeof im.onload==='function')im.onload();
    assert.equal(h.select('.moon-mask-disc').classList.contains('mask-on'),false,'decode alone cannot publish');
    acceptedTerrainBoundary(h);
    assert.equal(h.select('.moon-mask-disc').classList.contains('mask-on'),true);assert.ok(+h.select('.c').style.getPropertyValue('--moongrp')<1);
    if(frac===.01||alt<0)assert.equal(+h.select('.c').style.getPropertyValue('--moonbeam'),0);
    assert.equal(h.select('.moon-mask-geometry').getAttribute('transform'),h.select('.moon').getAttribute('transform'));
  });
test('daytime real surface has no mask target or calendar group presence',()=>{
  const h=fixture();h.run('_simBase=Date.parse("2026-09-08T09:30:00Z");render()');
  for(const im of h.images)if(typeof im.onload==='function')im.onload();
  assert.equal(+h.select('.c').style.getPropertyValue('--moongrp'),0);assert.equal(h.select('.moon-mask-disc').classList.contains('mask-on'),false);
  assert.equal(h.select('.c').classList.contains('sky-pending'),false);
});
test('mask follows the actual transform transition and existing withdrawal duration',()=>{
  assert.match(source,/\.moon\{[^}]*opacity 1\.2s,transform 1\.6s linear/);assert.match(source,/\.moon-mask-geometry\{transition:transform 1\.6s linear\}/);
  assert.match(source,/\.moon-mask-disc\{opacity:0;transition:opacity 0s linear 1\.2s\}/);assert.match(source,/\.moon-mask-disc\.mask-on\{opacity:1;transition-delay:0s\}/);
  assert.match(source,/\.c\.fast,\.c\.fast \*\{transition:none!important\}/);
});
// R0028 (owner decision 2026-12-01): star positions at the boundary that determines them today.
// The real Real-Sky mapping (native-contract nativeJob) and projection (copied core
// projectCatalogue) run on the observer captured after an anchor change, for five named stars
// of the shipped catalogue. The REFERENCE OWNS ITS INPUTS: the astrometry below is a literal
// copy of the five rows of the shipped HYG v4.0 selection (catalogue id
// HYG4.0-80152c797783b534-V6.5-CP3 in real-sky/native-data.js; J2000 mean equatorial, epoch
// J2000.0, proper motion in mas/yr), the anchor instant (2026-09-08T19:00Z, r001d-harness clock)
// and both sites are literals, and the projector's output is compared only by HIP -> position.
// Nothing in the expectation is read from the projected record or from the capture under test.
// The expectation is computed independently: proper motion, IAU 1976 precession (Meeus 21.2),
// GMST (Meeus 12.4, UT1=UTC as the core assumes) and the horizontal transform.
// Error budget for the 0.02 degree (72") tolerance: the omitted terms (nutation <=17.2",
// annual aberration <=20.5", finite-distance parallax; refraction is disabled by the native
// job) were measured at <=0.0061491 deg on this fixture. A one-minute clock error moves the four
// non-polar stars by 0.195-0.249 deg and a 0.1 deg longitude error by 0.078-0.099 deg; Polaris moves
// 0.0027 and 0.0011 deg, so the clock and longitude controls rely on the four non-polar stars and
// Polaris gates identity, presence and horizon side. A one-year precession-epoch error
// (0.015 deg) is inside the budget and is NOT detectable by this check.
const STAR_TOLERANCE_DEG=.02;
const STAR_REFERENCE={ // hip: [name, raDeg, decDeg, pmRaCosDecMasYr, pmDecMasYr, epochJyear]
  32349:['Sirius',101.287215,-16.716116,-546.01,-1223.08,2000],
  27989:['Betelgeuse',88.792935,7.407063,27.33,10.86,2000],
  91262:['Vega',279.2346,38.783692,201.02,287.46,2000],
  11767:['Polaris',37.94625,89.264109,44.22,-11.74,2000],
  69673:['Arcturus',213.91545,19.18241,-1093.45,-1999.4,2000],
};
const STAR_ANCHOR={old:{utcMs:Date.parse('2026-09-08T19:00:00Z'),lat:24.47,lon:39.61},next:{utcMs:Date.parse('2026-09-08T20:00:00Z'),lat:21.4225,lon:39.8262}};
function independentHorizontal(hip,utcMs,latDeg,lonDeg){
  const [,raDeg,decDeg,pmRa,pmDec,epoch]=STAR_REFERENCE[hip];
  const R=Math.PI/180,jd=utcMs/86400000+2440587.5,T=(jd-2451545)/36525,years=(jd-2451545)/365.25+(2000-epoch),arc=s=>s/3600*R;
  let a0=raDeg*R,d0=decDeg*R;a0+=pmRa/3.6e6*years*R/Math.cos(d0);d0+=pmDec/3.6e6*years*R;
  const zeta=arc(2306.2181*T+.30188*T*T+.017998*T**3),z=arc(2306.2181*T+1.09468*T*T+.018203*T**3),th=arc(2004.3109*T-.42665*T*T-.041833*T**3);
  const A=Math.cos(d0)*Math.sin(a0+zeta),B=Math.cos(th)*Math.cos(d0)*Math.cos(a0+zeta)-Math.sin(th)*Math.sin(d0),C=Math.sin(th)*Math.cos(d0)*Math.cos(a0+zeta)+Math.cos(th)*Math.sin(d0);
  const ra=Math.atan2(A,B)+z,dec=Math.asin(C),gmst=(280.46061837+360.98564736629*(jd-2451545)+.000387933*T*T-T**3/38710000)*R,H=gmst+lonDeg*R-ra,phi=latDeg*R;
  const alt=Math.asin(Math.sin(phi)*Math.sin(dec)+Math.cos(phi)*Math.cos(dec)*Math.cos(H)),az=Math.atan2(-Math.sin(H)*Math.cos(dec),Math.cos(phi)*Math.sin(dec)-Math.sin(phi)*Math.cos(dec)*Math.cos(H));
  return {altDeg:alt/R,azDeg:((az/R)%360+360)%360};
}
function separationDeg(a,b){const R=Math.PI/180,v=h=>[Math.cos(h.altDeg*R)*Math.sin(h.azDeg*R),Math.cos(h.altDeg*R)*Math.cos(h.azDeg*R),Math.sin(h.altDeg*R)],u=v(a),w=v(b);return Math.acos(Math.min(1,u[0]*w[0]+u[1]*w[1]+u[2]*w[2]))/R;}
const STAR_HIPS=Object.keys(STAR_REFERENCE).map(Number).sort((a,b)=>a-b);
// Exactly the five HIPs once each (any order); each output position, looked up by HIP only, on the
// reference's horizon side, within tolerance of the reference for the anchor and (when given)
// beyond it from the prior anchor's reference.
function assertNamedStars(observed,anchor,prior){
  assert.deepEqual(observed.map(s=>s.hip).sort((a,b)=>a-b),STAR_HIPS,'exactly the five named stars are projected, once each');
  for(const star of observed){
    const name=STAR_REFERENCE[star.hip][0],expected=independentHorizontal(star.hip,anchor.utcMs,anchor.lat,anchor.lon),toNew=separationDeg(star,expected);
    assert.equal(star.aboveHorizon,expected.altDeg>0,name+' on the expected side of the horizon');
    assert.ok(toNew<=STAR_TOLERANCE_DEG,name+' within '+STAR_TOLERANCE_DEG+' deg of the new-anchor projection ('+toNew.toFixed(4)+')');
    if(prior){const toOld=separationDeg(star,independentHorizontal(star.hip,prior.utcMs,prior.lat,prior.lon));assert.ok(toOld>STAR_TOLERANCE_DEG,name+' differs from the prior-anchor projection ('+toOld.toFixed(4)+')');}
  }
}
async function realSky(){
  const {pathToFileURL}=require('node:url'),vm=require('node:vm');
  const {projectCatalogue}=await import(pathToFileURL(path.join(root,'real-sky/core/src/scene.mjs')).href);
  const {nativeJob}=await import(pathToFileURL(path.join(root,'real-sky/native-contract.mjs')).href);
  const pack={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'real-sky/native-data.js'),'utf8'),pack);
  const stars=JSON.parse(pack.window.__SALAH_REAL_SKY_PACK__.catalogueText).stars.filter(s=>STAR_REFERENCE[s.hip]);
  assert.equal(stars.length,5,'five named stars in the shipped catalogue');
  return {stars,project:(observer,input=stars)=>projectCatalogue({stars:input},observer,()=>({x:0,y:0})),nativeJob};
}
test('Real-Sky capture after an anchor change projects named catalogue stars for the new anchor',async()=>{
  const sky=await realSky(),{old,next}=STAR_ANCHOR;
  const h=fixture();h.run('render();');const before=h.run('SalahNativeSkyHost.capture(false)');
  captureInitial.check([before.utcMs,before.lat,before.lon],[old.utcMs,old.lat,old.lon],'capture hands Real-Sky the fixture anchor instant and site');
  h.run('_simBase+=3600000;lat=21.4225;lon=39.8262;render();');const captured=h.run('SalahNativeSkyHost.capture(false)');
  captureNext.check([captured.utcMs,captured.lat,captured.lon],[next.utcMs,next.lat,next.lon],'capture hands Real-Sky the new anchor instant and site');
  captureScene.check(captured.sceneIdentity,h.run('skySceneIdentity()'));
  const observer=sky.nativeJob(captured).observer,healthy=sky.project(observer);
  assertNamedStars(healthy,next,old);
  // Seeded defects at the angular assertion itself (the same real projector):
  const rejects=(label,output,pattern)=>assert.throws(()=>assertNamedStars(output,next,null),e=>e instanceof assert.AssertionError&&pattern.test(e.message),label+' must be rejected');
  const replace=(hip,change)=>sky.stars.map(s=>s.hip===hip?{...s,...change(s)}:s);
  const sirius=sky.stars.find(s=>s.hip===32349);
  rejects('Sirius astrometry under the Arcturus HIP',sky.project(observer,replace(69673,()=>({raDeg:sirius.raDeg,decDeg:sirius.decDeg,pmRaCosDecMasYr:sirius.pmRaCosDecMasYr,pmDecMasYr:sirius.pmDecMasYr,distancePc:sirius.distancePc,radialVelocityKmS:sirius.radialVelocityKmS}))),/Arcturus within 0\.02 deg/);
  rejects('Vega replaced by a neighbour 0.05 deg away',sky.project(observer,replace(91262,s=>({decDeg:s.decDeg+.05}))),/Vega within 0\.02 deg/);
  rejects('one minute late observer',sky.project({...observer,utcMs:observer.utcMs+60000}),/within 0\.02 deg/);
  rejects('0.1 deg east observer',sky.project({...observer,lonDeg:observer.lonDeg+.1}),/within 0\.02 deg/);
  rejects('empty projection',[],/exactly the five named stars/);
  rejects('partial projection',healthy.slice(1),/exactly the five named stars/);
  rejects('duplicate HIP',[...healthy.slice(0,4),healthy[0]],/exactly the five named stars/);
  assertNamedStars([...healthy].reverse(),next,old); // output order is not identity: a shuffle passes
});
// R0028 re-bind: 47c0fa0c -> 18ff1486, the accepted CP9/V5 native owner already pinned by
// r0022-baseline-balance (acceptedNativeCommit). The shader slice diverged at 5f1f0003
// (CP9 integration, runtime-owner delegation and Earthshine floor; slice sha256 88a22593... ->
// 056669e2...). The two payload lines are byte-equal at both commits.
test('moon PBR shader and embedded payloads retain exact accepted bytes',()=>{
  const {execFileSync}=require('node:child_process'),base=execFileSync('git',['show','18ff14860ff41c084b1db5f396bb62aa9c22b1be:index.html'],{cwd:root,encoding:'utf8',maxBuffer:4*1024*1024});
  const shader=s=>s.slice(s.indexOf('function renderMoonPBR('),s.indexOf('function moonNow('));assert.equal(shader(source),shader(base));
  for(const name of ['MOON_ALBEDO','MOON_NORMAL'])assert.equal(source.split('\n').find(l=>l.startsWith('const '+name+'=')),base.split('\n').find(l=>l.startsWith('const '+name+'=')));
});
// The original six controls run on the accepted pre-repair source without relying
// on newly added helpers. Preserve meaningful REDs separately from expanded coverage.
const selected=process.argv.includes('--initial-controls')?[...cases.slice(0,5),cases.at(-1)]:cases;
evidence.run(selected).then(result=>{
  done=true;console.log(JSON.stringify({terminal:true,missing:result.declared-result.executed,sourcePath,sourceSha256:sha(Buffer.from(source)),fixtureSha256:sha(fs.readFileSync(__filename)),...result,limits:'actual state/source/CSS geometry controls; first compositor frame and occlusion pixels unrun'}));process.exitCode=result.fail||!result.complete?1:0;
}).catch(e=>{console.error(e);process.exitCode=1;});
