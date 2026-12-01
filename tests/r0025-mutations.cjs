// Each mutant executes the whole product and the same behavior fixtures. A missing
// terminal, bootstrap exception or incomplete case count cannot earn detection.
// These are source/command controls, never compositor or elapsed-motion evidence.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const {root,sha}=require('./r001d-harness.cjs');
const sourcePath=process.argv.slice(2).find(a=>!a.startsWith('--'))||path.join(root,'index.html'),source=fs.readFileSync(sourcePath,'utf8');
const outputArg=process.argv.find(a=>a.startsWith('--output-dir='));
const outputDir=outputArg?path.resolve(outputArg.slice('--output-dir='.length)):fs.mkdtempSync(path.join(os.tmpdir(),'salah-sky-mutants-'));
fs.mkdirSync(outputDir,{recursive:true});
function change(html,from,to){assert.equal(html.split(from).length,2,'mutation anchor matches once: '+from.slice(0,65));return html.replace(from,to);}
const counts={'r0021-reveal':19,'r0025-continuity':9,'r0025-lifecycle':16},controls=[],mutations=[];
function run(name,suite,file){
  const result=cp.spawnSync(process.execPath,[path.join(root,'tests',suite+'.cjs'),file],{cwd:root,encoding:'utf8',timeout:30000,maxBuffer:4*1024*1024});
  const log=result.stdout+result.stderr,logPath=path.join(outputDir,name+'.log');fs.writeFileSync(logPath,log);
  assert.equal(result.error,undefined,'child process completed: '+name);
  const terminal=JSON.parse(result.stdout.trim().split('\n').at(-1));
  assert.equal(terminal.sourceSha256,sha(fs.readFileSync(file)),'actual mutant source identity');
  assert.equal(terminal.pass+terminal.fail,counts[suite],'all declared behavior cases reached');
  if(suite==='r0021-reveal'){assert.equal(terminal.terminal,true);assert.equal(terminal.missing,0);assert.equal(terminal.executed,counts[suite]);}
  const failures=log.split('\n').filter(l=>l.startsWith('FAIL '));
  return {name,suite,exit:result.status,terminal,logPath,logSha256:sha(Buffer.from(log)),failures,failedCases:failures.map(l=>l.slice(5).split(' :: ')[0])};
}
for(const suite of Object.keys(counts)){
  const control=run('healthy-'+suite,suite,sourcePath);assert.equal(control.exit,0);assert.equal(control.terminal.fail,0);controls.push(control);
}
// R0028: the undecoded-surface seam follows readiness to the Moon runtime surface owner
// (dbc0387b replaced _pbrReady with window.SalahMoonRuntime?.surface()); same mutant intent.
// R0028 (owner decision 2026-12-01, "Yes, build both"): credit is bound to a STABLE ASSERTION
// IDENTITY. The suites wrap each intended comparison in tagged(id, assert.<fn>, ...evaluatedArgs);
// only an assert.AssertionError raised by that comparison carries the id, and the suites report
// it per failing case (failureAssertions). A mutant is credited only when its intended case fails
// by assertion AND carries the declared id. Any other failing case must be a declared incidental
// case failed by assertion. Everything else is NOT DETECTED: a fixture or harness error (kind
// 'error:<Name>'), a timeout or load failure (no terminal), an AssertionError the fixture throws
// itself (no id), and a different assertion in the same case (another id).
const STAR_CASE='Real-Sky capture after an anchor change projects named catalogue stars for the new anchor';
const MASK_PHASES=['new','crescent','half','gibbous','full','below'].map(n=>n+' twilight uses a surface-bound mask independent of physical light');
const intents={
  'new-wind-before-elapsed':{intended:'old velocity integrates before a newly received speed is installed',assertion:'continuity.old-velocity-first'},
  'ordinary-daily-reseed':{intended:'ordinary UTC boundary preserves procedural population coordinates',assertion:'continuity.utc-population'},
  'frozen-visual-interval':{intended:'actual positive elapsed interval changes puff geometry and lifecycle',assertion:'continuity.elapsed-changes-geometry'},
  'empty-deck-skips-time':{intended:'clear scene paints no puffs or density while its hidden decks keep evolving',assertion:'lifecycle.hidden-decks-evolve',
    incidental:{'ordinary wall corrections preserve visual axes at the same monotonic instant':'its scene is clear too; its final elapsed-step assertion needs the hidden decks to advance (same defect)'}},
  'missing-periodic-wings':{intended:'periodic edge copies keep actual painter commands continuous at phase wrap',assertion:'lifecycle.wrapped-geometry-continuous'},
  // ((v%p)+p)%p adds and removes the period, so the per-deck lifecycle advance loses the 1e-7 exactness.
  'wrap-adds-positive-period':{intended:'all decks advance once with coverage-independent state and equal-time idempotence',assertion:'lifecycle.life-advance-exact'},
  'initial-sky-defaults-visible':{intended:'initial source hides only sky decorations and retains usable prayer/settings markup',assertion:'reveal.initial-pending-class'},
  'filtered-background-unmasked':{intended:'ordinary twilight requires occlusion outside the fading lunar group',assertion:'reveal.stellar-mask-markup'},
  'mask-retains-default-transform':{intended:'ordinary twilight requires occlusion outside the fading lunar group',assertion:'reveal.mask-transform-twin',
    incidental:Object.fromEntries(MASK_PHASES.map(n=>[n,'asserts the same mask-geometry transform twin (same defect)']))},
  // The prior anchor's projection record blocks the reveal gate.
  'projection-retains-prior-anchor':{intended:'same-day explicit preview anchor correction reprojects accepted stars',assertion:'reveal.projection-record-follows-anchor',
    incidental:{'daytime real surface has no mask target or calendar group presence':'its render moves _simBase, so the stale record keeps that scene pending and its sky-pending check fails; no mask defect'}},
  'stale-first-paint-reveals':{intended:'stale consumed moon geometry cannot commit an initial scene',assertion:'reveal.stale-geometry-no-commit'},
  'undecoded-surface-ready':{intended:'accepted sky/UI does not wait for unknown weather, pending fonts or map decode',assertion:'reveal.not-ready-before-surface',
    incidental:Object.fromEntries(MASK_PHASES.map(n=>[n,'its "decode alone cannot publish" check reads the same readiness seam (same defect)']))},
  'capture-retains-prior-anchor':{intended:STAR_CASE,assertion:'star.capture-anchor-new'},
  // Seeded error-budget defects: a clock or site error shared by BOTH captures.
  'capture-clock-one-minute-late':{intended:STAR_CASE,assertion:'star.capture-anchor-initial'},
  'capture-longitude-tenth-degree-east':{intended:STAR_CASE,assertion:'star.capture-anchor-initial'},
};
const CAPTURE='return {utcMs:simNow(),lat,lon,heightM:',SECOND='(window.__r0028Captures=(window.__r0028Captures||0)+1)>=2';
// Harness controls: each must be reported NOT DETECTED, for the stated category, against the
// capture-retains-prior-anchor intent (same case, same declared assertion id).
const harnessControls=[
  ['fixture-throws-in-capture','harness',html=>change(html,CAPTURE,'if('+SECOND+') throw new RangeError("controlled fixture abort");'+CAPTURE)],
  // A genuine node:assert AssertionError, constructed from the host realm, thrown by the fixture itself.
  ['fixture-throws-assertion-error','wrong-assertion',html=>change(html,CAPTURE,'if('+SECOND+'){const AE=AbortController.constructor(\'return process.getBuiltinModule("node:assert").AssertionError\')();throw new AE({message:"controlled fixture AssertionError"});}'+CAPTURE)],
  // A different assertion in the intended case: the second capture's scene identity is wrong while its tuple is right.
  ['unrelated-assertion-same-case','wrong-assertion',html=>change(html,'elevationOwner:elevation?{...elevation}:null,generation:_runtimeGeneration,sceneIdentity:identity,','elevationOwner:elevation?{...elevation}:null,generation:_runtimeGeneration,sceneIdentity:'+SECOND+'?"wrong scene identity":identity,')],
  ['fixture-timeout','harness',html=>change(html,CAPTURE,'if('+SECOND+'){for(;;){}}'+CAPTURE)],
  ['fixture-load-error','harness',html=>change(html,'function skySceneIdentity(){','function skySceneIdentity(){ (; ')],
];
function credit(observation,{intended,assertion,incidental={}}){
  const kinds=observation.terminal.failureKinds||{},ids=observation.terminal.failureAssertions||{};
  assert.deepEqual(Object.keys(kinds).sort(),[...observation.failedCases].sort(),'every failing case reports its failure kind');
  if(!observation.failedCases.includes(intended))return {detected:false,category:'not-failed',reason:'intended case passed: '+intended};
  if(kinds[intended]!=='assertion')return {detected:false,category:'harness',reason:'harness error, not the intended assertion: '+kinds[intended]};
  if(ids[intended]!==assertion)return {detected:false,category:'wrong-assertion',reason:'wrong assertion: '+(ids[intended]||'untagged AssertionError')+' instead of '+assertion};
  const undeclared=observation.failedCases.filter(c=>c!==intended&&!(c in incidental));
  if(undeclared.length)return {detected:false,category:'undeclared',reason:'undeclared failing case(s): '+undeclared.join(' | ')};
  const errored=observation.failedCases.filter(c=>kinds[c]!=='assertion');
  if(errored.length)return {detected:false,category:'harness',reason:'incidental case(s) failed by error: '+errored.join(' | ')};
  return {detected:true,category:'detected'};
}
// A child that times out, crashes or emits no terminal cannot be credited: it is a harness error.
function observe(name,suite,file,intent){
  let observation;
  try{observation=run(name,suite,file);}catch(e){return {name,suite,credit:{detected:false,category:'harness',reason:'harness error: '+e.message.split('\n')[0]}};}
  try{observation.credit=credit(observation,intent);}catch(e){observation.credit={detected:false,category:'harness',reason:'harness error: '+e.message.split('\n')[0]};}
  return observation;
}
const definitions=[
  ['new-wind-before-elapsed','r0025-continuity',html=>change(change(html,'\n  advanceCloudMotion(simNow()/1000);\n','\n'),'  CS.wx=A.windUX; CS.wy=A.windUY; CS.wspd=0.06+0.6*A.windSpeedNorm;','  CS.wx=A.windUX; CS.wy=A.windUY; CS.wspd=0.06+0.6*A.windSpeedNorm;\n  advanceCloudMotion(simNow()/1000);')],
  ['ordinary-daily-reseed','r0025-continuity',html=>change(html,'const _cs=_cloudMotion.population;','const _cs=(_cloudFieldSeed+Math.floor(t/86400)*3.13)%617;')],
  ['frozen-visual-interval','r0025-continuity',html=>change(html,'dt=elapsed*rate;','dt=0;')],
  ['empty-deck-skips-time','r0025-lifecycle',html=>change(html,'  if(!advanceCloudMotion(t)){ _cloudDirty=false; return; }\n  if(S.covLow+S.covMid+S.covHigh<0.02){ _cloudDirty=false; return; }','  if(S.covLow+S.covMid+S.covHigh<0.02){ _cloudDirty=false; return; }\n  if(!advanceCloudMotion(t)){ _cloudDirty=false; return; }')],
  ['missing-periodic-wings','r0025-lifecycle',html=>change(html,'for(let copy=-1;copy<=1;copy++){','for(let copy=0;copy<=0;copy++){')],
  ['wrap-adds-positive-period','r0025-lifecycle',html=>change(html,'const _cloudWrap=(v,p)=>{ const r=v%p; return r<0?r+p:r; };','const _cloudWrap=(v,p)=>((v%p)+p)%p;')],
  ['initial-sky-defaults-visible','r0021-reveal',html=>change(html,'<div class="c sky-pending sky-initializing">','<div class="c">')],
  ['filtered-background-unmasked','r0021-reveal',html=>change(html,'<g class="stellar-background" mask="url(#stellar-cutout)">','<g class="stellar-background">')],
  ['mask-retains-default-transform','r0021-reveal',html=>change(html,'if(mask) mask.setAttribute("transform",transform);','/* mask transform omitted */')],
  ['projection-retains-prior-anchor','r0021-reveal',html=>change(html,'if(ADVANCING || !_starsProjected || _starProjectionKey!==skySceneIdentity()) projectStars(simDate());','if(ADVANCING || !_starsProjected) projectStars(simDate());')],
  ['stale-first-paint-reveals','r0021-reveal',html=>change(html,' || !A.moonObservation || A.moonObservation.fresh!==true','')],
  ['undecoded-surface-ready','r0021-reveal',html=>change(html,'!!(window.SalahMoonRuntime?.surface() && photo && photo.getAttribute("href") && _skySceneKey!==null)','!!(_skySceneKey!==null)')],
  // R0028: Real-Sky is handed the FIRST captured anchor's instant and site forever.
  ['capture-retains-prior-anchor','r0021-reveal',html=>change(html,CAPTURE,'const held=(window.__r0028HeldCapture??={utcMs:simNow(),lat,lon});return {utcMs:held.utcMs,lat:held.lat,lon:held.lon,heightM:')],
  ['capture-clock-one-minute-late','r0021-reveal',html=>change(html,CAPTURE,'return {utcMs:simNow()+60000,lat,lon,heightM:')],
  ['capture-longitude-tenth-degree-east','r0021-reveal',html=>change(html,CAPTURE,'return {utcMs:simNow(),lat,lon:lon+0.1,heightM:')],
];
assert.deepEqual(definitions.map(d=>d[0]).sort(),Object.keys(intents).sort(),'every mutant declares its intended assertion');
let detected=0,failed=0;
for(const [name,suite,mutate] of definitions){
  try{
    const file=path.join(outputDir,name+'.html');fs.writeFileSync(file,mutate(source));const observation=observe(name,suite,file,intents[name]);mutations.push(observation);
    const {intended,assertion}=intents[name];observation.intended=intended;observation.assertion=assertion;
    assert.ok(observation.credit.detected,'NOT DETECTED: '+observation.credit.reason);
    assert.equal(observation.exit,1,'behavior mutant exits nonzero');
    detected++;console.log('DETECTED '+name+' by '+assertion+(observation.failedCases.length>1?' (+'+(observation.failedCases.length-1)+' declared incidental)':''));
  }catch(e){failed++;console.log('FAIL '+name+' :: '+e.message.split('\n')[0]);}
}
for(const [name,category,mutate] of harnessControls){
  try{
    const file=path.join(outputDir,name+'.html');fs.writeFileSync(file,mutate(source));const observation=observe(name,'r0021-reveal',file,intents['capture-retains-prior-anchor']);mutations.push(observation);
    assert.equal(observation.credit.detected,false,'harness control was credited as a detection');
    assert.equal(observation.credit.category,category,'harness control category: '+observation.credit.reason);
    detected++;console.log('PASS harness control '+name+' reported NOT DETECTED ('+observation.credit.reason+')');
  }catch(e){failed++;console.log('FAIL harness control '+name+' :: '+e.message.split('\n')[0]);}
}
const receipt={sourcePath,sourceSha256:sha(Buffer.from(source)),fixtureSha256:sha(fs.readFileSync(__filename)),outputDir,controls,mutations,detected,failed,limits:'actual whole source; credit only when the declared intended case fails by the declared tagged assertion id, plus declared incidental cases failed by assertion; harness controls (error, own AssertionError, other assertion, timeout, load error) must not be credited; no native pixels/elapsed-motion/cost'};
fs.writeFileSync(path.join(outputDir,'receipt.json'),JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify({sourcePath:receipt.sourcePath,sourceSha256:receipt.sourceSha256,fixtureSha256:receipt.fixtureSha256,declared:definitions.length+harnessControls.length,executed:detected+failed,detected,failed,receipt:path.join(outputDir,'receipt.json'),limits:receipt.limits}));process.exitCode=failed?1:0;
