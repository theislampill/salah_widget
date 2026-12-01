const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {load,root,sha}=require('./r001d-harness.cjs');const sourcePath=process.argv.slice(2).find(a=>!a.startsWith('--'))||path.join(root,'index.html'),source=fs.readFileSync(sourcePath,'utf8');let pass=0,fail=0,done=false;const cases=[];
const cp8SnapshotOnly=process.argv.includes("--cp8-snapshot-only"),cp8Exclusions={"ordinary held star positions remain stable across a healthy render": "removed synthetic-array producer; actual catalogue sink lifecycle tested separately", "first accepted target cannot retain the unresolved-coordinate projection": "removed synthetic-array producer; actual first accepted catalogue tested separately", "same-day explicit preview anchor correction reprojects accepted stars": "removed synthetic-array producer; actual catalogue seeks tested separately", "moon PBR shader and embedded payloads retain exact accepted bytes": "unsupplied historical commit 47c0fa0c6e32618f22b43b6a18717908b0de5f5e; supplied 2057503 PBR comparison runs in native-preservation tests"};
function test(name,fn){if(cp8SnapshotOnly&&cp8Exclusions[name]&&!name.startsWith("moon PBR shader")){console.log("SKIP_EXPLICIT",name,"—",cp8Exclusions[name]);return;}cases.push([name,fn]);}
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
  assert.notEqual(after.scene,old);assert.equal(after.key,after.scene,'projection record follows the new anchor in the same render');
  assert.equal(after.committed,true);assert.equal(after.pending,false);
  h.run('beginSkyScene();_skySceneKey=skySceneIdentity();_starProjectionKey='+JSON.stringify(old)+';commitSkyScene(atmosphere(model()))');
  assert.equal(h.run('_skyCommitted'),false,'stale projection record cannot commit');assert.equal(h.select('.c').classList.contains('sky-pending'),true);
  h.run('_starProjectionKey=skySceneIdentity();commitSkyScene(atmosphere(model()))');
  assert.equal(h.run('_skyCommitted'),true,'positive control: the current record commits through the same call');
});
test('initial source hides only sky decorations and retains usable prayer/settings markup',()=>{
  assert.match(source,/<div class="c[^\"]*sky-pending/);assert.match(source,/\.c\.sky-pending[^{}]*\{[^}]*background:/);
  for(const layer of ['sky','atmo','wfx','climate'])assert.ok(new RegExp('\\.c\\.sky-pending \\.'+layer).test(source),layer);
  assert.ok(!/\.c\.sky-pending \.(?:panel|times|d|header)[^{}]*\{[^}]*visibility:hidden/.test(source));
  assert.match(source,/<div class="panel">/);assert.match(source,/settings/);
});
test('ordinary twilight requires occlusion outside the fading lunar group',()=>{
  const h=fixture();h.run('_simBase=Date.parse("2026-09-08T02:40:00Z");render();');
  const A=h.run('atmosphere(model())');assert.ok(A.moonGrp>0&&A.moonGrp<1,'actual ordinary twilight group fade');assert.ok(A.starOpacity>0,'actual stellar background visible');
  assert.match(source,/<g class="stellar-background" mask="url\(#stellar-cutout\)">\s*<g class="milkyway"><\/g>\s*<g class="stars"><\/g>\s*<g class="starglints"><\/g>\s*<\/g>/);
  assert.equal(h.select('.moon-mask-geometry').getAttribute('transform'),h.select('.moon').getAttribute('transform'));
  assert.equal(+h.select('.moon-mask-disc').getAttribute('r'),h.run('_MR*96/_MN'));
});
test('accepted sky/UI does not wait for unknown weather, pending fonts or map decode',async()=>{
  const h=fixture();h.ctx.document.fonts.ready=new Promise(()=>{});
  h.run('beginSkyScene();today=null;tomorrow=null;weather=null;weatherTrack=null');
  await h.complete(h.run('boot()'));if(h.rafs.length)h.rafs.shift()();
  assert.equal(h.run('_skyCommitted'),true);assert.equal(h.select('.c').classList.contains('sky-pending'),false);
  assert.equal(h.select('.c').classList.contains('sky-initializing'),false);assert.equal(h.run('selectedWeather()'),null);
  assert.ok(h.select('.cn').textContent);assert.equal(h.select('.c').classList.contains('moon-ready'),false);
  assert.equal(h.select('.moon-mask-disc').classList.contains('mask-on'),false);assert.equal(h.select('.mphoto').getAttribute('href'),null);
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
  assert.equal(h.run('qaState().moonTruth.moonSkyFresh'),false);assert.equal(h.run('_skyCommitted'),false);assert.equal(h.select('.c').classList.contains('sky-pending'),true);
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
// of the shipped catalogue. The expectation is computed independently here: proper motion,
// IAU 1976 precession (Meeus 21.2), GMST (Meeus 12.4, UT1=UTC as the core assumes) and the
// horizontal transform. Omitted terms (nutation <=17.2", annual aberration <=20.5", parallax,
// refraction, which the native job disables) stay under the 0.02 degree (72") tolerance.
const STAR_TOLERANCE_DEG=.02,NAMED_STARS={32349:'Sirius',27989:'Betelgeuse',91262:'Vega',11767:'Polaris',69673:'Arcturus'};
function independentHorizontal(star,utcMs,latDeg,lonDeg){
  const R=Math.PI/180,jd=utcMs/86400000+2440587.5,T=(jd-2451545)/36525,years=(jd-2451545)/365.25,arc=s=>s/3600*R;
  let a0=star.raDeg*R,d0=star.decDeg*R;a0+=star.pmRaCosDecMasYr/3.6e6*years*R/Math.cos(d0);d0+=star.pmDecMasYr/3.6e6*years*R;
  const zeta=arc(2306.2181*T+.30188*T*T+.017998*T**3),z=arc(2306.2181*T+1.09468*T*T+.018203*T**3),th=arc(2004.3109*T-.42665*T*T-.041833*T**3);
  const A=Math.cos(d0)*Math.sin(a0+zeta),B=Math.cos(th)*Math.cos(d0)*Math.cos(a0+zeta)-Math.sin(th)*Math.sin(d0),C=Math.sin(th)*Math.cos(d0)*Math.cos(a0+zeta)+Math.cos(th)*Math.sin(d0);
  const ra=Math.atan2(A,B)+z,dec=Math.asin(C),gmst=(280.46061837+360.98564736629*(jd-2451545)+.000387933*T*T-T**3/38710000)*R,H=gmst+lonDeg*R-ra,phi=latDeg*R;
  const alt=Math.asin(Math.sin(phi)*Math.sin(dec)+Math.cos(phi)*Math.cos(dec)*Math.cos(H)),az=Math.atan2(-Math.sin(H)*Math.cos(dec),Math.cos(phi)*Math.sin(dec)-Math.sin(phi)*Math.cos(dec)*Math.cos(H));
  return {altDeg:alt/R,azDeg:((az/R)%360+360)%360};
}
function separationDeg(a,b){const R=Math.PI/180,v=h=>[Math.cos(h.altDeg*R)*Math.sin(h.azDeg*R),Math.cos(h.altDeg*R)*Math.cos(h.azDeg*R),Math.sin(h.altDeg*R)],u=v(a),w=v(b);return Math.acos(Math.min(1,u[0]*w[0]+u[1]*w[1]+u[2]*w[2]))/R;}
test('Real-Sky capture after an anchor change projects named catalogue stars for the new anchor',async()=>{
  const {pathToFileURL}=require('node:url'),vm=require('node:vm');
  const {projectCatalogue}=await import(pathToFileURL(path.join(root,'real-sky/core/src/scene.mjs')).href);
  const {nativeJob}=await import(pathToFileURL(path.join(root,'real-sky/native-contract.mjs')).href);
  const pack={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'real-sky/native-data.js'),'utf8'),pack);
  const stars=JSON.parse(pack.window.__SALAH_REAL_SKY_PACK__.catalogueText).stars.filter(s=>NAMED_STARS[s.hip]);
  assert.equal(stars.length,5,'five named stars in the shipped catalogue');
  const h=fixture();h.run('render();');const before=h.run('SalahNativeSkyHost.capture(false)');
  const old={utcMs:before.utcMs,lat:24.47,lon:39.61},next={utcMs:before.utcMs+3600000,lat:21.4225,lon:39.8262};
  assert.deepEqual([before.utcMs,before.lat,before.lon],[old.utcMs,old.lat,old.lon]);
  h.run('_simBase+=3600000;lat=21.4225;lon=39.8262;render();');const captured=h.run('SalahNativeSkyHost.capture(false)');
  assert.deepEqual([captured.utcMs,captured.lat,captured.lon],[next.utcMs,next.lat,next.lon],'capture hands Real-Sky the new anchor instant and site');
  assert.equal(captured.sceneIdentity,h.run('skySceneIdentity()'));
  const observed=projectCatalogue({stars},nativeJob(captured).observer,()=>({x:0,y:0}));
  for(const star of observed){
    const label=NAMED_STARS[star.hip],toNew=separationDeg(star,independentHorizontal(star,next.utcMs,next.lat,next.lon));
    const toOld=separationDeg(star,independentHorizontal(star,old.utcMs,old.lat,old.lon));
    assert.ok(toNew<=STAR_TOLERANCE_DEG,label+' within '+STAR_TOLERANCE_DEG+' deg of the new-anchor projection ('+toNew.toFixed(4)+')');
    assert.ok(toOld>STAR_TOLERANCE_DEG,label+' differs from the prior-anchor projection ('+toOld.toFixed(4)+')');
  }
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
(async()=>{for(const [name,fn] of selected){try{await fn();pass++;console.log('PASS '+name);}catch(e){fail++;console.log('FAIL '+name+' :: '+e.message.split('\n')[0]);}}
  done=true;console.log(JSON.stringify({terminal:true,declared:selected.length,executed:pass+fail,missing:selected.length-pass-fail,sourcePath,sourceSha256:sha(Buffer.from(source)),fixtureSha256:sha(fs.readFileSync(__filename)),pass,fail,limits:'actual state/source/CSS geometry controls; first compositor frame and occlusion pixels unrun'}));process.exitCode=fail?1:0;
})().catch(e=>{console.error(e);process.exitCode=1;});
