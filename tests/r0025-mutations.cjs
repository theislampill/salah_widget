// Each mutant executes the whole product and the same behavior fixtures. A missing
// terminal, bootstrap exception or incomplete case count cannot earn detection.
// These are source/command controls, never compositor or elapsed-motion evidence.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const {root,sha}=require('./r001d-harness.cjs');
const {credit,negativeControlVerdict}=require('../tools/cp9/mutation_credit.cjs');
const bridge=path.join(root,'tools/cp9/mutation_child_evidence.py'),python=process.env.SALAH_PYTHON||process.env.PYTHON||'python';
function main(){
const sourcePath=process.argv.slice(2).find(a=>!a.startsWith('--'))||path.join(root,'index.html'),source=fs.readFileSync(sourcePath,'utf8');
const outputArg=process.argv.find(a=>a.startsWith('--output-dir='));
const requested=outputArg?path.resolve(outputArg.slice('--output-dir='.length)):null;
const diagnostics=process.env.SALAH_REGRESSION_DIAGNOSTICS;
const outputDir=diagnostics&&(!requested||requested===path.resolve(os.tmpdir()))
 ?fs.mkdtempSync(path.join(diagnostics,'r0025-'))
 :requested||fs.mkdtempSync(path.join(os.tmpdir(),'salah-sky-mutants-'));
fs.mkdirSync(outputDir,{recursive:true});
function change(html,from,to){assert.equal(html.split(from).length,2,'mutation anchor matches once: '+from.slice(0,65));return html.replace(from,to);}
const counts={'r0021-reveal':19,'r0025-continuity':9,'r0025-lifecycle':16},controls=[],mutations=[];
const inputs=['tests/r0025-mutations.cjs','tests/r0021-reveal.cjs','tests/r0025-continuity.cjs','tests/r0025-lifecycle.cjs','tests/r001d-harness.cjs','tests/r0025-context.cjs','tests/native-inline-runtime.cjs','tools/cp9/assertion_sites.cjs','tools/cp9/assertion_site_inventory.cjs','tools/cp9/assertion_evidence.py','tools/cp9/mutation_credit.cjs','tools/cp9/mutation_child_evidence.py','tools/cp9/runtime_evidence.py','tools/cp9/node_runtime_evidence.cjs','index.html','config.js'];
const boundInputs=()=>Object.fromEntries(inputs.map(name=>{const file=fs.realpathSync(path.join(root,name));return [file,sha(fs.readFileSync(file))];}));
const childObserver=process[Symbol.for('salah-runtime-evidence.children/1')];
if(!childObserver){
  assert.ok(!process.env.SALAH_EVIDENCE_DIR,'advertised runtime channel has no child observer');
  const channel=path.join(fs.mkdtempSync(path.join(outputDir,'observer-')),'channel');
  const args=process.argv.slice(2).filter(arg=>!arg.startsWith('--output-dir='));
  const request={argv:[process.execPath,__filename,...args,'--output-dir='+outputDir],cwd:root,directory:channel,
    boundInputs:boundInputs(),receiptPath:path.join(channel+'.json')};
  const child=cp.spawnSync(python,[bridge,'bootstrap'],{cwd:root,encoding:'utf8',input:JSON.stringify(request),maxBuffer:16*1024*1024});
  process.stdout.write(child.stdout||'');process.stderr.write(child.stderr||'');
  if(child.error)throw child.error;process.exitCode=child.status===0?0:1;return;
}
function run(name,suite,file){
  const result=cp.spawnSync(process.execPath,[path.join(root,'tests',suite+'.cjs'),file],{cwd:root,encoding:'utf8',timeout:30000,maxBuffer:8*1024*1024});
  fs.writeFileSync(path.join(outputDir,name+'.log'),(result.stdout||'')+(result.stderr||''));
  const request={...childObserver.completed(result.pid),receiptPath:path.join(outputDir,name+'.runtime.json')};
  const capture=cp.spawnSync(python,[bridge,'capture'],{cwd:root,encoding:'utf8',input:JSON.stringify(request),maxBuffer:16*1024*1024});
  assert.equal(capture.error,undefined,'runtime collector completed');
  assert.equal(capture.status,0,'runtime collector refused: '+capture.stderr);
  return corroborate(name,suite,file,result,JSON.parse(capture.stdout));
}
function corroborate(name,suite,file,result,observed){
  const log=(result.stdout||'')+(result.stderr||''),logPath=path.join(outputDir,name+'.log');fs.writeFileSync(logPath,log);
  let terminal=null,protocolError=null;
  try{
    terminal=JSON.parse((result.stdout||'').trim().split('\n').at(-1));
    assert.equal(terminal.sourceSha256,sha(fs.readFileSync(file)),'actual mutant source identity');
    assert.equal(terminal.fixtureSha256,sha(fs.readFileSync(path.join(root,'tests',suite+'.cjs'))),'actual behavior fixture identity');
    assert.equal(terminal.terminal,true,'behavior suite supplied its terminal');
    assert.equal(terminal.declared,counts[suite],'all declared behavior cases reached');
    assert.equal(terminal.executed,counts[suite],'all declared behavior cases executed');
    for(const field of ['pass','fail','declared','executed'])assert.equal(terminal[field],observed.assertions.summary?.[field],'terminal corroborates typed '+field);
  }catch(error){protocolError=error.message.split('\n')[0];}
  return {name,suite,exit:result.status,terminal,logPath,logSha256:sha(Buffer.from(log)),...observed,protocolError,
    failedCases:observed.assertions.cases.filter(item=>item.state==='fail').map(item=>item.case)};
}
function runNegativeControl(name,file){
  assert.ok(['fixture-throws-in-capture','fixture-throws-assertion-error','unrelated-assertion-same-case','fixture-timeout','fixture-load-error'].includes(name),'only named evaluator controls may own isolated channels');
  const suite='r0021-reveal',directory=path.join(fs.mkdtempSync(path.join(outputDir,name+'-observer-')),'channel');
  const specimen={path:fs.realpathSync(file),sha256:sha(fs.readFileSync(file))};
  const request={control:name,specimen,argv:[process.execPath,path.join(root,'tests',suite+'.cjs'),file],cwd:root,directory,timeout:30,boundInputs:{...boundInputs(),[specimen.path]:specimen.sha256},receiptPath:path.join(outputDir,name+'.runtime.json')};
  const result=cp.spawnSync(python,[bridge,'isolated-control'],{cwd:root,encoding:'utf8',input:JSON.stringify(request),maxBuffer:16*1024*1024});
  assert.equal(result.error,undefined,'negative-control collector completed');assert.equal(result.status,0,'negative-control collector refused: '+result.stderr);
  const {stdout,stderr,...observed}=JSON.parse(result.stdout);
  return corroborate(name,suite,file,{stdout,stderr,status:observed.execution.returnCode},observed);
}
for(const suite of Object.keys(counts)){
  const control=run('healthy-'+suite,suite,sourcePath);assert.equal(control.exit,0);assert.equal(control.terminal.fail,0);assert.equal(control.runtimeComplete,true,JSON.stringify(control.runtimeIssues));assert.equal(control.assertions.complete,true,JSON.stringify(control.assertions.issues));assert.equal(control.protocolError,null);assert.ok(control.assertions.sites.every(site=>site.complete),'healthy control executes every registered site member');controls.push(control);
}
// R0028: the undecoded-surface seam follows readiness to the Moon runtime surface owner
// (dbc0387b replaced _pbrReady with window.SalahMoonRuntime?.surface()); same mutant intent.
// Each intent identifies one source-bound comparison and the exact expected
// member population. Runtime and cleanup failures independently withhold credit.
const STAR_CASE='Real-Sky capture after an anchor change projects named catalogue stars for the new anchor';
const MASK_PHASES=['new','crescent','half','gibbous','full','below'].map(n=>n+' twilight uses a surface-bound mask independent of physical light');
const intents={
  'new-wind-before-elapsed':{intended:'old velocity integrates before a newly received speed is installed',assertion:'continuity.old-velocity-first'},
  'ordinary-daily-reseed':{intended:'ordinary UTC boundary preserves procedural population coordinates',assertion:'continuity.utc-population'},
  'frozen-visual-interval':{intended:'actual positive elapsed interval changes puff geometry and lifecycle',assertion:'continuity.elapsed-trace-changes'},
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
// The controlled missing-wing specimen produces 117 gradients at this frozen
// fixture boundary; all six geometry coordinates must still be compared. The
// healthy fixture has 130 gradients. Neither list comes from executed outcomes.
for(const [name,intent] of Object.entries(intents))intent.members=name==='missing-periodic-wings'
  ?Array.from({length:117},(_,i)=>Array.from({length:6},(_,k)=>i+':'+k)).flat()
  :name==='wrap-adds-positive-period'?['0','1','2']:name==='new-wind-before-elapsed'?['0','1000']:['once'];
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
  ['fixture-load-error','harness',html=>change(html,'function skySceneIdentity(sceneUtcMs){','function skySceneIdentity(sceneUtcMs){ (; ')],
];
// A child that times out, crashes or emits no terminal cannot be credited: it is a harness error.
function observe(name,suite,file,intent){
  let observation;
  try{observation=run(name,suite,file);}catch(e){return {name,suite,credit:{detected:false,category:'harness',reason:'harness error: '+e.message.split('\n')[0]}};}
  try{observation.credit=credit(observation,intent);}catch(e){observation.credit={detected:false,category:'harness',reason:'harness error: '+e.message.split('\n')[0]};}
  return observation;
}
const definitions=[
  ['new-wind-before-elapsed','r0025-continuity',html=>{
    const motion='  if(!advanceCloudMotion(t)){ _cloudDirty=false; return; }\n';
    const sample='  const sample=sampleCloudPresentation(),v=sample.values;';
    // The setter only admits a target now. Install the painter's NEXT velocity
    // before it integrates the preceding interval: the real ordering defect.
    return change(change(html,motion,''),sample,sample+'\n  commitCloudPresentation(sample);\n'+motion.trimEnd());
  }],
  ['ordinary-daily-reseed','r0025-continuity',html=>change(html,'const _cs=_cloudMotion.population;','const _cs=(_cloudFieldSeed+Math.floor(t/86400)*3.13)%617;')],
  ['frozen-visual-interval','r0025-continuity',html=>change(html,'dt=elapsed*rate;','dt=0;')],
  ['empty-deck-skips-time','r0025-lifecycle',html=>{
    const motion='  if(!advanceCloudMotion(t)){ _cloudDirty=false; return; }\n';
    const empty='  if(v[0]+v[1]+v[2]<0.02){commitCloudPresentation(sample);_cloudDirty=false;return;}   // clear sky → nothing';
    return change(change(html,motion,''),empty,empty+'\n'+motion.trimEnd());
  }],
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
const selection=process.argv.find(arg=>arg.startsWith('--select-mutant='))?.slice('--select-mutant='.length);
const selected=selection?definitions.filter(item=>item[0]===selection):definitions;assert.ok(selected.length,'selected mutation exists');
let detected=0,failed=0;
for(const [name,suite,mutate] of selected){
  try{
    const file=path.join(outputDir,name+'.html');fs.writeFileSync(file,mutate(source));const observation=observe(name,suite,file,intents[name]);mutations.push(observation);
    const {intended,assertion}=intents[name];observation.intended=intended;observation.assertion=assertion;
    assert.ok(observation.credit.detected,'NOT DETECTED: '+observation.credit.reason);
    assert.equal(observation.exit,1,'behavior mutant exits nonzero');
    detected++;console.log('DETECTED '+name+' by '+assertion+(observation.failedCases.length>1?' (+'+(observation.failedCases.length-1)+' declared incidental)':''));
  }catch(e){failed++;console.log('FAIL '+name+' :: '+e.message.split('\n')[0]);}
}
for(const [name,category,mutate] of selection?[]:harnessControls){
  try{
    const file=path.join(outputDir,name+'.html');fs.writeFileSync(file,mutate(source));const observation=runNegativeControl(name,file);observation.credit=credit(observation,intents['capture-retains-prior-anchor']);mutations.push(observation);
    assert.equal(observation.credit.detected,false,'harness control was credited as a detection');
    assert.equal(observation.credit.category,category,'harness control category: '+observation.credit.reason);
    observation.controlVerdict=negativeControlVerdict(observation,name);assert.equal(observation.controlVerdict.passed,true,observation.controlVerdict.reason);
    detected++;console.log('PASS harness control '+name+' reported NOT DETECTED ('+observation.credit.reason+')');
  }catch(e){failed++;console.log('FAIL harness control '+name+' :: '+e.message.split('\n')[0]);}
}
const receipt={sourcePath,sourceSha256:sha(Buffer.from(source)),fixtureSha256:sha(fs.readFileSync(__filename)),outputDir,controls,mutations,detected,failed,limits:'actual whole source; credit requires a source-bound comparison with its exact declared members, typed case/site outcomes and complete shared runtime evidence; fixture or runtime errors cannot replace the intended comparison; no native pixels/elapsed-motion/cost'};
fs.writeFileSync(path.join(outputDir,'receipt.json'),JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify({sourcePath:receipt.sourcePath,sourceSha256:receipt.sourceSha256,fixtureSha256:receipt.fixtureSha256,declared:selected.length+(selection?0:harnessControls.length),executed:detected+failed,detected,failed,receipt:path.join(outputDir,'receipt.json'),limits:receipt.limits}));process.exitCode=failed?1:0;

}
if(require.main===module)main();
