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
// R0028 (owner decision 2026-12-01, "Yes, build both"): a mutant is credited only when its
// declared INTENDED case (exact name) fails BY ASSERTION: the suite records each failing case's
// kind (an assert.AssertionError is 'assertion'; anything thrown by the fixture or harness is
// 'error:<Name>'). Any other failing case must be one of its declared incidental cases, also failed
// by assertion, each with the reason it is an expected consequence of the same defect. A missing
// intended failure, an error-kind failure or an undeclared failure is NOT DETECTED.
const STAR_CASE='Real-Sky capture after an anchor change projects named catalogue stars for the new anchor';
const MASK_PHASES=['new','crescent','half','gibbous','full','below'].map(n=>n+' twilight uses a surface-bound mask independent of physical light');
const intents={
  'new-wind-before-elapsed':{intended:'old velocity integrates before a newly received speed is installed'},
  'ordinary-daily-reseed':{intended:'ordinary UTC boundary preserves procedural population coordinates'},
  'frozen-visual-interval':{intended:'actual positive elapsed interval changes puff geometry and lifecycle'},
  'empty-deck-skips-time':{intended:'clear scene paints no puffs or density while its hidden decks keep evolving',
    incidental:{'ordinary wall corrections preserve visual axes at the same monotonic instant':'its scene is clear too; its final elapsed-step assertion needs the hidden decks to advance (same defect)'}},
  'missing-periodic-wings':{intended:'periodic edge copies keep actual painter commands continuous at phase wrap'},
  // ((v%p)+p)%p adds and removes the period, so the per-deck lifecycle advance loses the 1e-7 exactness.
  'wrap-adds-positive-period':{intended:'all decks advance once with coverage-independent state and equal-time idempotence'},
  'initial-sky-defaults-visible':{intended:'initial source hides only sky decorations and retains usable prayer/settings markup'},
  'filtered-background-unmasked':{intended:'ordinary twilight requires occlusion outside the fading lunar group'},
  'mask-retains-default-transform':{intended:'ordinary twilight requires occlusion outside the fading lunar group',
    incidental:Object.fromEntries(MASK_PHASES.map(n=>[n,'asserts the same mask-geometry transform twin (same defect)']))},
  // The prior anchor's projection record blocks the reveal gate.
  'projection-retains-prior-anchor':{intended:'same-day explicit preview anchor correction reprojects accepted stars',
    incidental:{'daytime real surface has no mask target or calendar group presence':'its render moves _simBase, so the stale record keeps that scene pending and its sky-pending check fails; no mask defect'}},
  'stale-first-paint-reveals':{intended:'stale consumed moon geometry cannot commit an initial scene'},
  'undecoded-surface-ready':{intended:'accepted sky/UI does not wait for unknown weather, pending fonts or map decode',
    incidental:Object.fromEntries(MASK_PHASES.map(n=>[n,'its "decode alone cannot publish" check reads the same readiness seam (same defect)']))},
  'capture-retains-prior-anchor':{intended:STAR_CASE},
  // Seeded error-budget defects (review blocker 1): a clock or site error shared by BOTH captures.
  'capture-clock-one-minute-late':{intended:STAR_CASE},
  'capture-longitude-tenth-degree-east':{intended:STAR_CASE},
};
// Harness controls: each must be reported NOT DETECTED with the stated reason (review blocker 3).
const harnessControls=[
  ['fixture-throws-in-capture','r0021-reveal',/^error:RangeError$/,html=>change(html,'return {utcMs:simNow(),lat,lon,heightM:','if(window.__r0028CaptureSeen) throw new RangeError("controlled fixture abort");window.__r0028CaptureSeen=true;return {utcMs:simNow(),lat,lon,heightM:')],
];
function credit(observation,{intended,incidental={}}){
  const kinds=observation.terminal.failureKinds||{};
  assert.deepEqual(Object.keys(kinds).sort(),[...observation.failedCases].sort(),'every failing case reports its failure kind');
  if(!observation.failedCases.includes(intended))return {detected:false,reason:'intended assertion passed: '+intended};
  if(kinds[intended]!=='assertion')return {detected:false,reason:'harness error, not the intended assertion: '+kinds[intended],kind:kinds[intended]};
  const undeclared=observation.failedCases.filter(c=>c!==intended&&!(c in incidental));
  if(undeclared.length)return {detected:false,reason:'undeclared failing case(s): '+undeclared.join(' | ')};
  const errored=observation.failedCases.filter(c=>kinds[c]!=='assertion');
  if(errored.length)return {detected:false,reason:'incidental case(s) failed by error: '+errored.join(' | ')};
  return {detected:true};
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
  ['capture-retains-prior-anchor','r0021-reveal',html=>change(html,'return {utcMs:simNow(),lat,lon,heightM:','const held=(window.__r0028HeldCapture??={utcMs:simNow(),lat,lon});return {utcMs:held.utcMs,lat:held.lat,lon:held.lon,heightM:')],
  ['capture-clock-one-minute-late','r0021-reveal',html=>change(html,'return {utcMs:simNow(),lat,lon,heightM:','return {utcMs:simNow()+60000,lat,lon,heightM:')],
  ['capture-longitude-tenth-degree-east','r0021-reveal',html=>change(html,'return {utcMs:simNow(),lat,lon,heightM:','return {utcMs:simNow(),lat,lon:lon+0.1,heightM:')],
];
assert.deepEqual(definitions.map(d=>d[0]).sort(),Object.keys(intents).sort(),'every mutant declares its intended assertion');
let detected=0,failed=0;
for(const [name,suite,mutate] of definitions){
  try{
    const file=path.join(outputDir,name+'.html');fs.writeFileSync(file,mutate(source));const observation=run(name,suite,file);mutations.push(observation);
    assert.equal(observation.exit,1,'behavior mutant exits nonzero');assert.ok(observation.terminal.fail>0,'a reached behavior assertion rejects the mutant');
    assert.ok(observation.failures.length>0);assert.ok(!observation.failures.some(l=>/not defined|is not a function|Unexpected token|INCOMPLETE/.test(l)),'setup failure cannot masquerade as detection');
    const {intended}=intents[name],verdict=credit(observation,intents[name]);observation.intended=intended;observation.credit=verdict;
    assert.ok(verdict.detected,'NOT DETECTED: '+verdict.reason);
    detected++;console.log('DETECTED '+name+' intended: '+intended+(observation.failedCases.length>1?' (+'+(observation.failedCases.length-1)+' declared incidental)':''));
  }catch(e){failed++;console.log('FAIL '+name+' :: '+e.message.split('\n')[0]);}
}
for(const [name,suite,reason,mutate] of harnessControls){
  try{
    const file=path.join(outputDir,name+'.html');fs.writeFileSync(file,mutate(source));const observation=run(name,suite,file);mutations.push(observation);
    const verdict=credit(observation,{intended:STAR_CASE});observation.credit=verdict;
    assert.equal(verdict.detected,false,'harness control was credited as a detection');assert.match(String(verdict.kind),reason);
    detected++;console.log('PASS harness control '+name+' reported NOT DETECTED ('+verdict.reason+')');
  }catch(e){failed++;console.log('FAIL harness control '+name+' :: '+e.message.split('\n')[0]);}
}
const receipt={sourcePath,sourceSha256:sha(Buffer.from(source)),fixtureSha256:sha(fs.readFileSync(__filename)),outputDir,controls,mutations,detected,failed,limits:'actual whole source; credit only for the declared intended case (exact name) failed by assertion, plus declared incidental cases failed by assertion; harness controls must not be credited; no native pixels/elapsed-motion/cost'};
fs.writeFileSync(path.join(outputDir,'receipt.json'),JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify({sourcePath:receipt.sourcePath,sourceSha256:receipt.sourceSha256,fixtureSha256:receipt.fixtureSha256,declared:definitions.length+harnessControls.length,executed:detected+failed,detected,failed,receipt:path.join(outputDir,'receipt.json'),limits:receipt.limits}));process.exitCode=failed?1:0;
