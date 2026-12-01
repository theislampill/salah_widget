'use strict';

// F-GAIN on the authored kernel and archived assets. Runtime screenshots are separate.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { parseArgs } = require('node:util');
const { spawn } = require('node:child_process');
const { indexFor, calendarFn, ARMS: arms, CAPS: cap, RULE_METADATA } = require('./r003f_variants.cjs');

const SCHEMA_VERSION = 'r003f-gain-v2';
const weights = [.2126, .7152, .0722];
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const sourceUnits = ['asset-digest.mjs', 'surface_v5.mjs', 'moon-detail.mjs', 'moon-calendar.mjs',
  'moon-engine.mjs', 'moon-quality.mjs', 'moon-precision.mjs'];
const phases = [.01, .04, .08, .15, .314, .5, .75, .85, .99];

function hashFile(file) {
  const hash = createHash('sha256'), buffer = Buffer.alloc(1024 * 1024), fd = fs.openSync(file, 'r');
  try { let n; while ((n = fs.readSync(fd, buffer, 0, buffer.length, null))) hash.update(buffer.subarray(0, n)); }
  finally { fs.closeSync(fd); }
  return hash.digest('hex');
}

function sourceIdentity(root) {
  const manifestPath = path.join(root, 'moon/asset-manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const identify = relative => ({path:relative,bytes:fs.statSync(path.join(root, relative)).size,
    sha256:hashFile(path.join(root, relative))});
  return { authoredSources:sourceUnits.map(name => identify('moon/src/' + name)),
    assets:['moon_kernel.wasm',manifest.assets.dem.path,manifest.assets.colour.path].map(name => identify('moon/' + name)),
    assetManifestSha256:hashFile(manifestPath), indexSha256:hashFile(path.join(root, 'index.html')),
    recipeSha256:hashFile(__filename), variantsSha256:hashFile(path.join(__dirname, 'r003f_variants.cjs')) };
}

function metrics(linear, values, comparison) {
  assert(linear.length === values.length && values.length === comparison.length && linear.length % 3 === 0,
    'gain surface dimensions differ');
  let reference = 0, token = 0, maxToneDeviation = 0, changedSamples = 0;
  for (let i = 0; i < linear.length; i += 3) {
    let baseY = 0, outputY = 0, comparisonY = 0;
    for (let k = 0; k < 3; k++) {
      assert([linear[i+k], values[i+k], comparison[i+k]].every(Number.isFinite), 'non-finite gain sample');
      baseY += weights[k] * linear[i+k];
      outputY += weights[k] * values[i+k];
      comparisonY += weights[k] * comparison[i+k];
      if (values[i+k] !== comparison[i+k]) changedSamples++;
    }
    reference += baseY;
    token += outputY;
    maxToneDeviation = Math.max(maxToneDeviation, Math.abs(outputY-comparisonY));
  }
  assert(reference > 0, 'empty physical surface');
  return { gain: token/reference, changedSamples, maxToneDeviation };
}

function tokenBytes(token) {
  return Buffer.from(token.buffer, token.byteOffset, token.byteLength);
}

function senseIdentity(expected, actual) {
  assert(expected.length === actual.length, 'phase-sense surface dimensions differ');
  let changedSamples = 0;
  for (let i = 0; i < expected.length; i++) if (expected[i] !== actual[i]) changedSamples++;
  return { verdict: changedSamples ? 'FAIL' : 'PASS', changedSamples,
    expectedSha256: sha(tokenBytes(expected)), observedSha256: sha(tokenBytes(actual)) };
}

function gainReceipt({ size, fraction, waxing, arm, linear, token, baseline, bare }) {
  const [rule, tone] = arm.split('-');
  const g0 = metrics(linear, baseline, baseline).gain;
  const info = metrics(linear, token, tone ? bare : baseline);
  const baseGain = tone ? metrics(linear, bare, baseline).gain : info.gain;
  const protectedToken = cap[rule] !== undefined && g0 >= cap[rule];
  const matchesB0Bytes = tokenBytes(token).equals(tokenBytes(baseline));
  const failures = [];
  if (baseGain < g0 - 1e-7) failures.push('gain below B0');
  if (cap[rule] !== undefined && baseGain > Math.max(g0, cap[rule]) + 1e-7) failures.push('raised gain exceeds Gmax');
  // T is deliberately not exempted: protected-byte failures need an owner
  // decision, and the unchanged candidate must keep its numerical FAIL.
  if (protectedToken && !matchesB0Bytes) failures.push('protected D1 bytes differ from B0');
  if (tone && info.maxToneDeviation > 1e-7) failures.push('tone changed per-pixel luminance');
  let maxProportionalDeviation = 0;
  if (!tone) {
    for (let i = 0; i < token.length; i++) {
      maxProportionalDeviation = Math.max(maxProportionalDeviation, Math.abs(token[i] - linear[i] * baseGain));
    }
    if (maxProportionalDeviation > 1e-7) failures.push('per-pixel gain is not proportional');
  }
  return { schemaVersion: SCHEMA_VERSION, size, fraction, waxing, arm, quadrature: 256,
    sceneKind: 'canonicalScene; not an empirical native-cell identity',
    rowKey: `${size}:${fraction}:${waxing ? 'waxing' : 'waning'}:${arm}`,
    g0, cap: cap[rule] ?? null, protectedToken, matchesB0Bytes,
    outputSha256: sha(tokenBytes(token)), baselineSha256: sha(tokenBytes(baseline)),
    protectedD1: protectedToken ? (matchesB0Bytes ? 'PASS' : 'FAIL') : null,
    maxProportionalDeviation: tone ? null : maxProportionalDeviation,
    verdict: failures.length ? 'FAIL' : 'PASS', failures, ...info };
}

async function loadKernel(root) {
  const moon = path.join(root, 'moon');
  const sources = sourceUnits.map(name => ({ path: 'moon/src/' + name, bytes: fs.readFileSync(path.join(moon, 'src', name)) }));
  const code = sources.map(source => source.bytes.toString('utf8')).join('\n');
  const { MoonEngine, canonicalScene } = Function(code + '\nreturn { MoonEngine, canonicalScene };')();
  const manifestBytes = fs.readFileSync(path.join(moon, 'asset-manifest.json'));
  const manifest = JSON.parse(manifestBytes.toString('utf8'));
  const assets = ['moon_kernel.wasm', manifest.assets.dem.path, manifest.assets.colour.path]
    .map(name => ({ path: 'moon/' + name, bytes: fs.readFileSync(path.join(moon, name)) }));
  const view = bytes => new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const engine = await MoonEngine.create({ wasm: view(assets[0].bytes),
    dem: view(assets[1].bytes), colour: view(assets[2].bytes), manifest });
  const identity = item => ({ path: item.path, bytes: item.bytes.length, sha256: sha(item.bytes) });
  return { engine, canonicalScene, sourceIdentity: { authoredSources: sources.map(identity), assets: assets.map(identity),
    assetManifestSha256: sha(manifestBytes) } };
}

async function renderSurface(kernel, options) {
  const { engine, canonicalScene } = kernel;
  const scene = canonicalScene(options);
  const result = await engine.render(scene, { radial: 8, azimuth: 32, qualityFields: true });
  const linear = result.surfaceLinear.slice(), coverage = result.surfaceCoverage.slice();
  const wasm = new Float64Array(engine.e.memory.buffer, engine.e.get_pixels(), options.size * options.size * 24);
  const material = new Float32Array(options.size * options.size * 3);
  for (let i = 0; i < coverage.length; i++) {
    for (let k = 0; k < 3; k++) material[3*i+k] = wasm[24*i+6+k];
  }
  return { linear, coverage, material, scene, nativeResult: result,
    surfaceIdentity: { linearSha256: sha(tokenBytes(linear)), coverageSha256: sha(tokenBytes(coverage)),
      materialSha256: sha(tokenBytes(material)) } };
}

function summarize(rows) {
  const failedRows = rows.filter(row => row.verdict === 'FAIL');
  return { schemaVersion: SCHEMA_VERSION, ruleMetadata: RULE_METADATA,
    propertyVerdict: failedRows.length ? 'FAIL' : 'PASS', verdict: failedRows.length ? 'FAIL' : 'OWNER',
    measuredRows: rows.length, rows, failedRows: failedRows.map(({ size, fraction, waxing, arm, failures }) =>
      ({ size, fraction, waxing, arm, failures })),
    ownerInputsPending: ['G-F1 rule and thresholds', 'G-F2 T protected-byte conflict', 'G-F3 test receipt'] };
}

function mutant(arm, from, to) {
  const index = arm.indexOf(from);
  assert(index >= 0, 'gain mutant anchor missing');
  return calendarFn(arm.slice(0, index) + to + arm.slice(index + from.length));
}

function matrixPlan(mutations = false) {
  return (mutations ? [160] : [160, 540]).flatMap(size => phases.map(fraction => ({ size, fraction })));
}

function batchVerdict(batch) {
  return batch.rows.some(row => row.verdict === 'FAIL')
    || Object.values(batch.controls).some(control => control && !control.detected) ? 'FAIL' : 'PASS';
}

function validateBatch(batch, task, identity, mutations = false) {
  assert.equal(batch.schemaVersion, 'r003f-gain-batch-v1', 'invalid gain batch schema');
  assert.equal(batch.size, task.size, 'gain batch identity differs');
  assert.equal(batch.fraction, task.fraction, 'gain batch identity differs');
  assert.deepEqual(batch.sourceIdentity, identity, 'gain batch source identity differs');
  const expected = mutations ? [] : [false,true].flatMap(waxing => arms.map(arm =>
    `${task.size}:${task.fraction}:${waxing ? 'waxing' : 'waning'}:${arm}`));
  assert.deepEqual(batch.rows.map(row => row.rowKey), expected, 'gain batch population differs');
  for (const row of batch.rows) {
    assert.equal(row.size, task.size, 'gain row size differs');
    assert.equal(row.fraction, task.fraction, 'gain row phase differs');
    assert.equal(row.rowKey, `${row.size}:${row.fraction}:${row.waxing ? 'waxing' : 'waning'}:${row.arm}`);
    assert(['PASS','FAIL'].includes(row.verdict), 'gain row lacks a verdict');
    assert.equal(row.verdict, row.failures.length ? 'FAIL' : 'PASS', 'gain row suppresses failures');
  }
  assert.equal(batch.verdict, batchVerdict(batch), 'gain batch suppresses failures');
}

async function collectBatches({plan,sourceIdentity:identity,evaluate,resumeBatches=[],mutations=false,checkpoint=()=>{}}) {
  assert(resumeBatches.length <= plan.length, 'gain checkpoint exceeds population');
  const batches=[], rows=[], controls={literalB2:null,uncappedB1c:null,loweredB6:null,swappedSense:null};
  for (const [i,task] of plan.entries()) {
    const batch = i < resumeBatches.length ? resumeBatches[i] : await evaluate(task);
    validateBatch(batch,task,identity,mutations);
    batches.push(batch);rows.push(...batch.rows);
    for (const name of Object.keys(controls)) if (!controls[name] && batch.controls[name]) controls[name]=batch.controls[name];
    if (i >= resumeBatches.length) await checkpoint(batches);
  }
  return {batches,rows,controls,reusedBatches:resumeBatches.length};
}

// Only this bounded child owns a kernel. It renders one phase at one size, both
// senses, then exits. The parent never loads the large WASM/assets into a renderer.
async function evaluateBatch(root, size, fraction, mutations) {
  assert([160,540].includes(size) && phases.includes(fraction), 'invalid bounded gain batch');
  const identity=sourceIdentity(root), index=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const servedVariants=Object.fromEntries(arms.map(arm=>{
    const source=indexFor(index,arm);return [arm,{fn:calendarFn(source),sha256:sha(source)}];
  }));
  const transforms=Object.fromEntries(arms.map(arm=>[arm,servedVariants[arm].fn]));
  const counters={literalB2:null,uncappedB1c:null,loweredB6:null,swappedSense:null};
  const mutants={
    literalB2:calendarFn(indexFor(index,'B2')),
    uncappedB1c:mutant(indexFor(index,'B1c'),'Math.min(.6,2*gain)','2*gain'),
    loweredB6:mutant(indexFor(index,'B6'),'Math.max(gain,Math.min(.6,Math.max(1.5*gain,.19)))','.5*gain'),
  };
  const kernel=await loadKernel(root), rows=[];
  let opposite=null;
  for (const waxing of [false,true]) {
    const surface=await renderSurface(kernel,{fraction,waxing,size});
    const {linear,coverage,material}=surface;
    const tokens=Object.fromEntries(arms.map(arm=>[arm,transforms[arm](material,coverage,linear)]));
    const g0=metrics(linear,tokens.B0,tokens.B0).gain;
    if(size===160) {
      if(fraction===.08 && !waxing) {
        const gain=metrics(linear,mutants.literalB2(material,coverage,linear),tokens.B0).gain;
        counters.literalB2={size,fraction,waxing,ceiling:.057,g0,gain,
          observedVerdict:gain>Math.max(g0,.6)?'FAIL':'PASS',
          detected:Math.abs(gain-1)<1e-7 && gain>Math.max(g0,.6)};
      }
      const uncapped=metrics(linear,mutants.uncappedB1c(material,coverage,linear),tokens.B0).gain;
      if(!counters.uncappedB1c && uncapped>Math.max(g0,.6)+1e-7)
        counters.uncappedB1c={size,fraction,waxing,g0,gain:uncapped,detected:true};
      const lowered=metrics(linear,mutants.loweredB6(material,coverage,linear),tokens.B0).gain;
      if(!counters.loweredB6 && lowered<g0-1e-7)
        counters.loweredB6={size,fraction,waxing,g0,gain:lowered,detected:true};
      if(fraction===.08) {
        if(!waxing) opposite=surface;
        else {
          const wrongInputToken=transforms.B6(opposite.material,opposite.coverage,opposite.linear);
          const observed=senseIdentity(tokens.B6,wrongInputToken);
          const positive=senseIdentity(tokens.B6,transforms.B6(material,coverage,linear));
          counters.swappedSense={size,fraction,arm:'B6',requestedWaxing:true,inputWaxing:false,
            ...observed,positiveControl:positive,detected:observed.verdict==='FAIL' && positive.verdict==='PASS'};
        }
      }
    }
    if(mutations) continue;
    for(const arm of arms) {
      const row=gainReceipt({size,fraction,waxing,arm,linear,token:tokens[arm],baseline:tokens.B0,
        bare:tokens[arm.split('-')[0]]});
      row.surfaceIdentity=surface.surfaceIdentity;row.sceneInputs=surface.scene;
      row.servedIndexSha256=servedVariants[arm].sha256;rows.push(row);
    }
  }
  assert.deepEqual(sourceIdentity(root),identity,'gain source changed during bounded measurement');
  const batch={schemaVersion:'r003f-gain-batch-v1',size,fraction,rows,controls:counters,
    sourceIdentity:identity,maxRssKiB:process.resourceUsage().maxRSS};
  batch.verdict=batchVerdict(batch);
  return batch;
}

function childBatch(root, task, mutations) {
  return new Promise((resolve,reject)=>{
    const args=[__filename,'--root',root,'--worker-size',String(task.size),'--worker-fraction',String(task.fraction)];
    if(mutations) args.push('--mutations');
    const child=spawn(process.execPath,args,{stdio:['ignore','pipe','pipe']});
    let stdout='',stderr='';
    child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
    child.stdout.on('data',chunk=>{stdout+=chunk;if(stdout.length>4*1024*1024) child.kill();});
    child.stderr.on('data',chunk=>{stderr=(stderr+chunk).slice(-4096);});
    child.on('error',reject);
    child.on('close',(code,signal)=>{
      try {
        assert(!signal,`bounded gain child interrupted: ${signal}`);
        const batch=JSON.parse(stdout);
        assert.equal(code,batch.verdict==='FAIL'?4:0,`bounded gain child did not complete (exit ${code})`);
        resolve(batch);
      } catch(error) { reject(new Error(`batch ${task.size}/${task.fraction}: ${error.message}`)); }
    });
  });
}

async function main() {
  const {values}=parseArgs({options:{root:{type:'string'},out:{type:'string'},mutations:{type:'boolean'},
    report:{type:'string'},resume:{type:'boolean'},'worker-size':{type:'string'},'worker-fraction':{type:'string'}}});
  assert(values.root,'required --root <exact archived tree>');
  const root=path.resolve(values.root);
  if(values['worker-size']!==undefined || values['worker-fraction']!==undefined) {
    const batch=await evaluateBatch(root,Number(values['worker-size']),Number(values['worker-fraction']),values.mutations);
    console.log(JSON.stringify(batch));return batch.verdict==='FAIL'?4:0;
  }
  assert(values.out,'required --out <new result.jsonl>');
  assert(!fs.existsSync(values.out),'gain output already exists; use a new output path');
  if(values.report) assert(!fs.existsSync(values.report),'gain report already exists; use a new report path');
  const began=performance.now(), identity=sourceIdentity(root), plan=matrixPlan(values.mutations);
  const checkpointPath=values.out+'.checkpoint.json';
  let resumeBatches=[];
  if(values.resume) {
    const checkpoint=JSON.parse(fs.readFileSync(checkpointPath,'utf8'));
    assert.equal(checkpoint.schemaVersion,'r003f-gain-checkpoint-v1');
    assert.deepEqual(checkpoint.sourceIdentity,identity,'gain checkpoint source identity differs');
    assert.deepEqual(checkpoint.plan,plan,'gain checkpoint plan differs');
    resumeBatches=checkpoint.batches;
  } else assert(!fs.existsSync(checkpointPath),'gain checkpoint exists; --resume or choose a new output path');
  const checkpoint=batches=>{
    const record={schemaVersion:'r003f-gain-checkpoint-v1',sourceIdentity:identity,plan,batches};
    fs.writeFileSync(checkpointPath+'.tmp',JSON.stringify(record)+'\n');
    fs.renameSync(checkpointPath+'.tmp',checkpointPath);
  };
  if(!values.resume) checkpoint([]);
  const result=await collectBatches({plan,sourceIdentity:identity,mutations:values.mutations,resumeBatches,
    evaluate:task=>childBatch(root,task,values.mutations),checkpoint});
  assert.deepEqual(sourceIdentity(root),identity,'gain source changed during matrix measurement');
  const controlsPassed=Object.values(result.controls).every(control=>control?.detected);
  const report=values.mutations?{schemaVersion:SCHEMA_VERSION,verdict:controlsPassed?'PASS':'FAIL',
    scope:'offline gain mutation controls on the real V5 kernel and archived assets',controls:result.controls}:summarize(result.rows);
  report.negativeControls={verdict:controlsPassed?'PASS':'FAIL',controls:result.controls};
  if(!controlsPassed) report.verdict='FAIL';
  report.sourceIdentity=identity;report.elapsedMs=performance.now()-began;
  report.execution={strategy:'sequential child process per size and phase; both senses per child',
    expectedBatches:plan.length,completedBatches:result.batches.length,reusedBatches:result.reusedBatches,
    expectedRows:values.mutations?0:288,maximumChildRssKiB:Math.max(...result.batches.map(batch=>batch.maxRssKiB))};
  const lines=values.mutations?[report]:result.rows;
  fs.writeFileSync(values.out,lines.map(row=>JSON.stringify(row)).join('\n')+'\n',{flag:'wx'});
  if(values.report) fs.writeFileSync(values.report,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  const {rows:omittedRows,...summary}=report;console.log(JSON.stringify(summary));
  return report.verdict==='PASS'?0:report.verdict==='FAIL'?4:3;
}
if(require.main===module) main().then(code=>{process.exitCode=code;}).catch(error=>{
  console.error(JSON.stringify({schemaVersion:SCHEMA_VERSION,verdict:'INCONCLUSIVE',reason:error.code??error.message}));
  process.exitCode=2;
});
module.exports=Object.freeze({SCHEMA_VERSION,metrics,tokenBytes,senseIdentity,gainReceipt,loadKernel,renderSurface,summarize,
  matrixPlan,validateBatch,collectBatches,sourceIdentity});
