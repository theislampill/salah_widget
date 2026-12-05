'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),Module=require('node:module'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),file=path.join(root,'tools/qa/r0040/inflight-research.cjs');
const source=cp.execFileSync('git',['show','7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3:src/native/index.html'],{cwd:root});
function api(){assert.ok(fs.existsSync(file),'the bounded in-flight source/analytical investigation is not implemented');return require(file);}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} differs from independently specified ${b}`);
const base={expiryMs:2000,maxLifetimeMs:1150,policy:'finite-completion'};
const drop=(more={})=>({id:'one',birthMs:1500,ttlMs:600,params:{x0Px:2,y0Px:-10,velocityXPxPerMs:0.02,velocityYPxPerMs:142/600,rateMmH:5,alphaPeak:0.5},...more});
function mutant(from,to){api();const src=fs.readFileSync(file,'utf8');assert.equal(src.split(from).length,2,'one exact seeded defect target');const m=new Module(file,module);m.filename=file;m.paths=module.paths;m._compile(src.replace(from,to),file);return m.exports;}
function trace(lib=api(),options=base,input=drop()){
  const c=lib.createCohort(options);c.admit(input);
  const times=[1999,2000,2099,2100,2101];
  return {expiryMs:options.expiryMs,maxLifetimeMs:options.maxLifetimeMs,policy:options.policy,admitted:[input],observations:times.map(t=>c.observe(t))};
}
function birthOracle(lib){const c=lib.createCohort(base);assert.equal(c.admit(drop({birthMs:2000})).admitted,false);assert.equal(c.admit(drop({id:'late',birthMs:2001})).admitted,false);assert.equal(c.observe(2002).particles.length,0);}
function deathOracle(lib){const c=lib.createCohort(base);c.admit(drop());assert.equal(c.observe(2000).particles.length,1);assert.equal(c.observe(2100).particles.length,0);assert.equal(c.observe(4000).particles.length,0);}
function intensityOracle(lib){const c=lib.createCohort(base);c.admit(drop());assert.equal(c.observe(2000).particles[0].params.rateMmH,5);}
function failureOracle(lib){const input=trace();input.observations[1].newEmissionAllowed=true;const r=lib.verifyTrace(input);assert.equal(r.status,'VIOLATIONS');assert.ok(r.violations.some(v=>v.code==='EXPIRED_AUTHORITY'));}

test('audits the actual pinned main source and exact mechanism spans',()=>{
  const r=api().auditRetainedSource(source);
  assert.equal(r.sourceCommit,'7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3');
  assert.equal(r.nativeSha256,'a9545ee8b9a1d1c71422642c0cef9893047f8c9c7ba6c55fbae71d857278afce');
  assert.equal(r.mechanism.poolSize,32);assert.deepEqual(r.mechanism.cycleDurationsMs,[600,680,760,840,920]);
  assert.equal(r.mechanism.iteration,'infinite');assert.equal(r.mechanism.verticalDisplacementPx,142);
  assert.equal(r.mechanism.latestNegativeDelayMs,-2790);assert.equal(r.mechanism.birthDeathLedger,false);
  assert.equal(r.mechanism.withdrawsAllPhases,true);assert.equal(r.mechanism.physicalTtlEstablished,false);
  const lines=source.toString('utf8').split('\n');
  for(const span of r.spans){assert.ok(span.lineStart>0&&span.lineEnd>=span.lineStart);assert.equal(crypto.createHash('sha256').update(lines.slice(span.lineStart-1,span.lineEnd).join('\n')).digest('hex'),span.sha256);}
  assert.deepEqual(r.spans.map(s=>s.name),['drop-style','fall-keyframes','condition-gates','drop-construction','withdrawal','cloud-column-gate']);
});
test('source drift refuses the pinned mechanism finding',()=>{assert.throws(()=>api().auditRetainedSource(Buffer.concat([source,Buffer.from('\n')])),{code:'SOURCE_MISMATCH'});});
test('births at or after the first expired instant are refused',()=>birthOracle(api()));
test('immediate and finite completion differ after expiry, and both end without renewed authority',()=>{
  const lib=api(),finite=lib.createCohort(base),immediate=lib.createCohort({...base,policy:'immediate'});
  finite.admit(drop());immediate.admit(drop());
  assert.equal(immediate.observe(1999).particles.length,1);assert.equal(immediate.observe(2000).particles.length,0);
  const r=finite.observe(2000);assert.equal(r.particles.length,1);close(r.particles[0].xPx,12);close(r.particles[0].yPx,108.33333333333333);
  assert.equal(r.newEmissionAllowed,false);assert.equal(r.factualRateLabelAllowed,false);assert.equal(r.requiresOwnerAmendment,true);
  assert.equal(r.researchOnly,true);assert.equal(r.productWired,false);assert.equal(r.nativeQualified,false);assert.equal(r.physicalQualified,false);assert.equal(r.ownerAccepted,false);
  deathOracle(lib);
});
test('admission snapshots prevent caller changes from renewing rate, alpha, velocity or death',()=>{
  const lib=api(),input=drop(),c=lib.createCohort(base);const receipt=c.admit(input);
  input.ttlMs=1000;input.params.rateMmH=99;input.params.alphaPeak=1;input.params.velocityXPxPerMs=50;
  const r=c.observe(2000).particles[0];assert.equal(receipt.deathMs,2100);assert.equal(r.deathMs,2100);
  assert.equal(r.params.rateMmH,5);assert.equal(r.params.alphaPeak,0.5);close(r.xPx,12);
  assert.throws(()=>{r.params.rateMmH=50;},TypeError);assert.equal(c.observe(2100).particles.length,0);
});
test('linear coordinates and the declared CSS-shaped envelope match independent literal examples',()=>{
  const c=api().createCohort({...base,expiryMs:1700});c.admit(drop({birthMs:1400}));
  const a=c.observe(1532).particles[0];close(a.yPx,21.24);close(a.alpha,0.5);
  const b=c.observe(1760).particles[0];close(b.yPx,75.2);close(b.alpha,0.5);
  const d=c.observe(1880).particles[0];close(d.yPx,103.6);close(d.alpha,0.25);
  assert.equal(c.observe(2000).particles.length,0);
});
test('time reversal, duplicate identity, unknown policy and nonfinite/unbounded lifetime refuse',()=>{
  const lib=api(),c=lib.createCohort(base);c.admit(drop());
  assert.throws(()=>c.admit(drop()),{code:'DUPLICATE_ID'});c.observe(2000);
  assert.throws(()=>c.observe(1999),{code:'TIME_REWIND'});assert.throws(()=>c.admit(drop({id:'backfill',birthMs:1900})),{code:'TIME_REWIND'});
  for(const changes of [{ttlMs:0},{ttlMs:1151},{ttlMs:Infinity},{params:{...drop().params,rateMmH:0}}])
    assert.throws(()=>lib.createCohort(base).admit(drop(changes)),{code:'INPUT_INVALID'});
  assert.throws(()=>lib.createCohort({...base,policy:'unbounded-fade'}),{code:'INPUT_INVALID'});
});
test('the 84-cell sweep states finite-cohort bounds and does not claim physics or G4 acceptance',()=>{
  const r=api().runInvestigation(source);assert.equal(r.cells.length,84);assert.equal(r.modelViolationCount,0);
  assert.equal(r.cells.filter(x=>x.policy==='immediate').length,42);
  assert.equal(r.cells.filter(x=>x.phaseFraction===0).every(x=>x.birthAdmitted===false),true);
  assert.equal(r.cells.filter(x=>x.phaseFraction===1).every(x=>x.remainingAtExpiryMs===0),true);
  assert.equal(r.cells.every(x=>x.trace.status==='CONFORMS_TO_DECLARED_MODEL'),true);
  close(r.bounds.cssCycleSupremumMs,920);close(r.bounds.sampledCssMaxRemainingMs,919.08);close(r.bounds.sampledDeclaredMaxRemainingMs,1148.85);
  assert.equal(r.claims.physicalPlausibilityEstablished,false);assert.equal(r.claims.nativeNaturalnessEstablished,false);
  assert.equal(r.claims.g4Decided,false);assert.equal(r.claims.productWired,false);
});
test('independent trace verifier identifies forged birth, death, intensity, motion and expired authority',()=>{
  const lib=api();
  for(const [code,change] of [
    ['UNADMITTED_PARTICLE',r=>{r.observations[1].particles.push({...r.observations[1].particles[0],id:'new-after-expiry'});}],
    ['DEATH_RENEWAL',r=>{r.observations[1].particles[0].deathMs=2600;}],
    ['PARAMETER_RENEWAL',r=>{r.observations[1].particles[0].params.rateMmH=99;}],
    ['TRAJECTORY',r=>{r.observations[1].particles[0].yPx=0;}],
    ['EXPIRED_AUTHORITY',r=>{r.observations[1].factualRateLabelAllowed=true;}]
  ]){const input=JSON.parse(JSON.stringify(trace()));change(input);const r=lib.verifyTrace(input);assert.equal(r.status,'VIOLATIONS');assert.ok(r.violations.some(x=>x.code===code),code);}
  const incomplete=trace();incomplete.observations=incomplete.observations.slice(0,1);assert.equal(lib.verifyTrace(incomplete).status,'INCOMPLETE_MODEL_TRACE');
});
test('post-expiry birth mutant is killed by actual admission and population assertions',()=>{
  const changed=mutant('if(birthMs >= expiryMs)','if(false)');assert.throws(()=>birthOracle(changed),assert.AssertionError);
});
test('TTL-renewal mutant is killed at the original fixed death time',()=>{
  const changed=mutant('timeMs < item.deathMs','timeMs < (timeMs >= expiryMs ? expiryMs + item.ttlMs : item.deathMs)');assert.throws(()=>deathOracle(changed),assert.AssertionError);
});
test('never-die mutant is killed by the post-bound empty population',()=>{
  const changed=mutant('timeMs < item.deathMs','true');assert.throws(()=>deathOracle(changed),assert.AssertionError);
});
test('intensity-renewal mutant is killed by the original admitted rate assertion',()=>{
  const changed=mutant('params: item.params','params: {...item.params,rateMmH:timeMs >= expiryMs ? 99 : item.params.rateMmH}');assert.throws(()=>intensityOracle(changed),assert.AssertionError);
});
test('a later clean observation cannot erase an earlier required failure',()=>{
  failureOracle(api());
  assert.throws(()=>failureOracle(mutant('violations.push(...rowViolations);','violations.splice(0,violations.length,...rowViolations);')),assert.AssertionError);
});
test('CLI uses the historical Git source and refuses live source drift without modifying it',()=>{
  api();
  const current=path.join(root,'src/native/index.html'),before=fs.readFileSync(current);
  const r=cp.spawnSync(process.execPath,[file],{cwd:root,encoding:'utf8',timeout:10000});
  assert.equal(r.status,0,r.stderr);
  const out=JSON.parse(r.stdout);
  assert.equal(out.cells.length,84);
  assert.equal(out.status,'SOURCE_AND_ANALYTICAL_RESEARCH');
  assert.equal(out.source.nativeSha256,crypto.createHash('sha256').update(source).digest('hex'));
  const drift=cp.spawnSync(process.execPath,[file,current],{cwd:root,encoding:'utf8',timeout:10000});
  assert.equal(drift.status,2,drift.stderr);
  assert.equal(JSON.parse(drift.stderr).code,'SOURCE_MISMATCH');
  assert.deepEqual(fs.readFileSync(current),before);
});
