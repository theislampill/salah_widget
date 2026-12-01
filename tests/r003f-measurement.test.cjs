'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { indexFor, ARMS, workerSource, percentileLinear } = require('../tools/qa/r003f_variants.cjs');
const variants = require('../tools/qa/r003f_variants.cjs');
const gain = require('../tools/qa/r003f_gain.cjs');
const root = path.resolve(__dirname, '..');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function calendar(source) {
  return variants.calendarFn(source);
}

function receiverApi(source, withInitial = false) {
  const units = ['asset-digest.mjs', 'surface_v5.mjs', 'moon-detail.mjs', 'moon-engine.mjs'];
  const first = source.indexOf('function calendarProxy('), last = source.indexOf('function blendCalendarBytes(', first);
  const helpers = fs.readFileSync(path.join(root, 'moon/src/moon-calendar.mjs'), 'utf8');
  const code = units.map(name => fs.readFileSync(path.join(root, 'moon/src', name), 'utf8')).join('\n')
    + '\n' + source.slice(first, last) + '\n' + helpers.slice(helpers.indexOf('function blendCalendarBytes('));
  const initialFirst = source.indexOf('function createInitialMoon('), initialLast = source.indexOf('const PHASE_DISC_MATERIAL=', initialFirst);
  return Function(code + (withInitial ? '\n' + source.slice(initialFirst, initialLast) : '')
    + '\nreturn {canonicalScene,nativeCalendarResult' + (withInitial ? ',createInitialMoon' : '') + '};')();
}

test('B2 control uses the literal .057 ceiling on an unsaturated surface', () => {
  const actual = calendar(indexFor(index, 'control'))(
    new Float32Array([1, 1, 1]), new Float32Array([1]), new Float32Array([1, 1, 1]));
  // A forced unit-gain control passes a thin saturated case but fails here.
  for (const value of actual) assert.ok(Math.abs(value - .057) < 1e-8);
});

function assertB4Percentile(transform) {
  const coverage = new Float32Array(1000), material = new Float32Array(3000).fill(.01);
  const linear = new Float32Array(3000);
  // Sorted indices 994=.1 and 995=.5; h=999*.995=994.005 gives p=.102.
  // .0252 is below .25*p, so six samples qualify: litMean=(.1+5*.5)/6.
  for (let i = 990; i < 1000; i++) {
    coverage[i] = 1;
    const y = i < 994 ? .0252 : i === 994 ? .1 : .5;
    linear.fill(y, 3*i, 3*i+3);
  }
  const output = transform(material, coverage, linear);
  assert.ok(Math.abs(output[2970] / linear[2970] - .055 / (2.6 / 6)) < 1e-7);
}

test('B4 interpolates the 99.5th percentile across the entire raster including zero pixels', () => {
  assertB4Percentile(calendar(indexFor(index, 'B4')));
  assert.equal(percentileLinear([0, 10], .25), 2.5);
});

test('both historical ranked-percentile mutants and positive-only sampling are killed by the gain assertion', () => {
  const current = indexFor(index, 'B4');
  for (const h of ['Math.floor(sorted.length * q)', 'Math.floor((sorted.length - 1) * q)']) {
    const mutant = current.replace('const h = (sorted.length - 1) * q;', `const h = ${h};`);
    assert.throws(() => assertB4Percentile(calendar(mutant)), assert.AssertionError);
  }
  const positiveOnly = current.replace('Float64Array.from(values)', 'Float64Array.from(Array.from(values).filter(value => value > 0))');
  assert.throws(() => assertB4Percentile(calendar(positiveOnly)), assert.AssertionError);
});

test('the gain consumer can be imported without executing its CLI or changing exit status', () => {
  const child = spawnSync(process.execPath, ['-e', "require('./tools/qa/r003f_gain.cjs')"], { cwd: root, encoding: 'utf8' });
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stdout, '');
});

test('gain batches are sequential, complete and source-bound, including resumed batches', async () => {
  const plan = [{size:160,fraction:.01},{size:160,fraction:.08}];
  const identity = {recipeSha256:'recipe',variantsSha256:'variants'};
  const batch = task => ({schemaVersion:'r003f-gain-batch-v1',...task,sourceIdentity:identity,
    verdict:'PASS',controls:{},rows:[false,true].flatMap(waxing => ARMS.map(arm => ({
      ...task,waxing,arm,rowKey:`${task.size}:${task.fraction}:${waxing?'waxing':'waning'}:${arm}`,
      verdict:'PASS',failures:[],
    })))});
  let active=0, maximum=0, calls=0;
  const evaluate=async task => {
    maximum=Math.max(maximum,++active);calls++;
    await new Promise(resolve=>setImmediate(resolve));active--;
    return batch(task);
  };
  const result=await gain.collectBatches({plan,sourceIdentity:identity,evaluate});
  assert.equal(maximum,1);assert.equal(calls,2);assert.equal(result.rows.length,32);
  calls=0;
  const resumed=await gain.collectBatches({plan,sourceIdentity:identity,evaluate,resumeBatches:[batch(plan[0])]});
  assert.equal(calls,1);assert.deepEqual(resumed.rows,result.rows);assert.equal(resumed.reusedBatches,1);
  await assert.rejects(gain.collectBatches({plan,sourceIdentity:identity,evaluate,
    resumeBatches:[{...batch(plan[0]),sourceIdentity:{...identity,variantsSha256:'stale'}}]}),/source identity/);
  await assert.rejects(gain.collectBatches({plan,sourceIdentity:identity,evaluate,
    resumeBatches:[{...batch(plan[0]),rows:batch(plan[0]).rows.slice(1)}]}),/population/);
  await assert.rejects(gain.collectBatches({plan,sourceIdentity:identity,evaluate,
    resumeBatches:[batch(plan[1])]}),/batch identity/);
});

test('the static audit observes protected T failure without changing returned bytes', () => {
  const material = new Float32Array([.2, .3, .4]), coverage = new Float32Array([1]);
  const linear = new Float32Array([.001, .002, .003]);
  delete globalThis.__r003fCalendarAudit;
  const plain = calendar(indexFor(index, 'B1c-T'))(material, coverage, linear);
  const instrumented = calendar(variants.auditIndex(index, 'B1c-T'))(material, coverage, linear);
  assert.deepEqual(instrumented, plain);
  assert.ok(globalThis.__r003fCalendarAudit, 'actual calendar call did not produce an observation');
  assert.equal(globalThis.__r003fCalendarAudit.g0, 1);
  assert.equal(globalThis.__r003fCalendarAudit.protectedToken, true);
  assert.equal(globalThis.__r003fCalendarAudit.matchesB0Bytes, false);
  assert.equal(globalThis.__r003fCalendarAudit.verdict, 'FAIL');
  delete globalThis.__r003fCalendarAudit;
});

test('actual V5 surfaces detect B2, wrong-sense input, protected T and per-pixel-floor faults', async () => {
  const kernel = await gain.loadKernel(root);
  assert.equal(kernel.sourceIdentity.authoredSources.length, 7);
  assert.equal(kernel.sourceIdentity.assets.length, 3);
  const render = (fraction, waxing) => gain.renderSurface(kernel, { fraction, waxing, size: 160 });
  const [thinWaning, thinWaxing, full, newMoon] = [await render(.08, false), await render(.08, true),
    await render(.99, false), await render(.01, false)];
  const token = (arm, surface) => calendar(indexFor(index, arm))(surface.material, surface.coverage, surface.linear);
  const receipt = (arm, surface, fraction, transformed = token(arm, surface)) => gain.gainReceipt({
    size: 160, fraction, waxing: false, arm, linear: surface.linear,
    token: transformed, baseline: token('B0', surface), bare: token(arm.split('-')[0], surface),
  });
  const b2Thin = token('B2', thinWaning), b2Full = token('B2', full);
  assert.ok(Math.abs(gain.metrics(thinWaning.linear, b2Thin, b2Thin).gain - 1) < 1e-7);
  assert.ok(gain.metrics(full.linear, b2Full, b2Full).gain < .1, 'B2 is not a forced gain=1 shortcut');
  assert.equal(receipt('B1c', thinWaning, .08, b2Thin).verdict, 'FAIL');

  const expected = token('B6', thinWaxing);
  const correct = gain.senseIdentity(expected, token('B6', thinWaxing));
  const wrong = gain.senseIdentity(expected, token('B6', thinWaning));
  assert.equal(correct.verdict, 'PASS');
  assert.equal(wrong.verdict, 'FAIL');
  assert.ok(wrong.changedSamples > 1000);
  assert.notEqual(wrong.expectedSha256, wrong.observedSha256);

  const protectedBare = receipt('B1c', newMoon, .01);
  const protectedTone = receipt('B1c-T', newMoon, .01);
  assert.equal(protectedBare.protectedToken, true);
  assert.equal(protectedBare.verdict, 'PASS');
  assert.equal(protectedTone.protectedD1, 'FAIL');
  assert.equal(protectedTone.verdict, 'FAIL');
  assert.equal(gain.summarize([protectedBare, protectedTone]).verdict, 'FAIL');
  assert.deepEqual(gain.summarize([protectedBare, protectedTone]).rows, [protectedBare, protectedTone]);
  const floor = token('B6', full).map(value => Math.max(.001, value));
  const floorReceipt = receipt('B6', full, .99, floor);
  assert.equal(floorReceipt.verdict, 'FAIL');
  assert.ok(floorReceipt.maxProportionalDeviation > 1e-7);

  for (const arm of ARMS) {
    const variant = indexFor(index, arm);
    const worker = calendar(workerSource(variant))(full.material, full.coverage, full.linear);
    assert.deepEqual(worker, token(arm, full), arm + ' host/worker transform parity');
    const audited = variants.auditIndex(index, arm);
    const auditedHost = calendar(audited)(full.material, full.coverage, full.linear);
    const { callSerial: hostSerial, ...hostObservation } = globalThis.__r003fCalendarAudit;
    const auditedWorker = calendar(workerSource(audited))(full.material, full.coverage, full.linear);
    const { callSerial: workerSerial, ...workerObservation } = globalThis.__r003fCalendarAudit;
    assert.deepEqual(auditedHost, token(arm, full), arm + ' audit preserves host bytes');
    assert.deepEqual(auditedWorker, worker, arm + ' audit preserves worker bytes');
    assert.deepEqual(hostObservation, workerObservation, arm + ' audit parity');
    assert.ok(workerSerial > hostSerial);
  }
  const workerOnly = indexFor(index, 'B4-worker-only');
  assert.deepEqual(calendar(workerOnly)(full.material, full.coverage, full.linear), token('B0', full));
  assert.notDeepEqual(calendar(workerSource(workerOnly))(full.material, full.coverage, full.linear), token('B0', full));
  delete globalThis.__r003fCalendarAudit;
});

test('missing, stale or contradictory audit observations cannot qualify accepted pixels', () => {
  const material = new Float32Array([1, 1, 1]), coverage = new Float32Array([1]);
  const linear = new Float32Array([.4, .4, .4]);
  calendar(variants.auditIndex(index, 'B6'))(material, coverage, linear);
  const raw = globalThis.__r003fCalendarAudit;
  const expected = { arm: 'B6', physicalIdentity: 'physical', profileIdentity: 'calendar', source: 'result', scene: { fraction: .99 } };
  assert.equal(variants.admitCalendarAudit(null, expected).verdict, 'INCONCLUSIVE');
  assert.equal(variants.admitCalendarAudit(raw, expected).verdict, 'INCONCLUSIVE');
  const bound = { ...raw, ...expected };
  assert.equal(variants.admitCalendarAudit(bound, expected).verdict, 'PASS');
  assert.equal(variants.admitCalendarAudit({ ...bound, physicalIdentity: 'old' }, expected).verdict, 'INCONCLUSIVE');
  assert.equal(variants.admitCalendarAudit({ ...bound, g0: .9 }, expected).verdict, 'INCONCLUSIVE');
  assert.equal(variants.admitCalendarAudit({ ...bound, verdict: 'PASS', gain: .9 }, expected).verdict, 'INCONCLUSIVE');
  assert.equal(variants.admitCalendarAudit({ ...bound, verdict: 'PASS', gain: .9, raisedWithinCap: false }, expected).verdict, 'FAIL');
  delete globalThis.__r003fCalendarAudit;
});

test('the actual initial receiver binds its audit to the unchanged accepted result', () => {
  const plainSource = indexFor(index, 'B1c-T'), auditedSource = variants.auditIndex(index, 'B1c-T');
  const plain = receiverApi(plainSource, true), audited = receiverApi(auditedSource, true);
  const pin = JSON.parse(fs.readFileSync(path.join(root, 'moon/initial-manifest.json'), 'utf8'));
  const bytes = new Uint8Array(fs.readFileSync(path.join(root, 'moon/assets/initial-receivers.bin')));
  const scene = plain.canonicalScene({ fraction: .01, waxing: false, size: 540, outSize: 54, diameter: 51.84 });
  const expected = plain.createInitialMoon(bytes, pin).render(scene);
  const actual = audited.createInitialMoon(bytes, pin).render(scene);
  for (const key of ['rgba', 'surfaceLinear', 'surfaceCoverage', 'calendarLinear', 'calendarRgba']) {
    assert.deepEqual(actual[key], expected[key], key + ' is byte identical with static observation');
  }
  const observation = actual._r003fCalendarAudit;
  assert.equal(observation.physicalIdentity, actual.physicalIdentity);
  assert.equal(observation.profileIdentity, actual.profileIdentity);
  assert.deepEqual(observation.scene, actual.scene);
  const admitted = variants.admitCalendarAudit(observation, { arm: 'B1c-T', source: 'initial-v5',
    physicalIdentity: actual.physicalIdentity, profileIdentity: actual.profileIdentity, scene: actual.scene });
  assert.equal(admitted.verdict, 'FAIL', 'protected T must remain failed at the actual initial tier');
  delete globalThis.__r003fCalendarAudit;
});

test('the real worker post binds the audit to job and physical identity while retaining transfer payloads', async () => {
  const kernel = await gain.loadKernel(root);
  const scene = kernel.canonicalScene({ fraction: .08, waxing: false, size: 32, outSize: 32, diameter: 30.72 });
  const result = await kernel.engine.render(scene, { radial: 2, azimuth: 8, qualityFields: true });
  const transformed = variants.auditIndex(index, 'B6'), worker = workerSource(transformed);
  const api = receiverApi(worker), plainApi = receiverApi(workerSource(indexFor(index, 'B6')));
  const expected = plainApi.nativeCalendarResult(kernel.engine, result);
  const first = worker.indexOf('const post=(kind,result)=>{');
  const last = worker.indexOf('const result=await adaptiveRender(', first);
  assert(first >= 0 && last > first);
  let message, transfers;
  const transport = { postMessage(value, buffers) { message = value; transfers = buffers; } };
  const post = Function('engine', 'nativeCalendarResult', 'self',
    'const token=1,serial=1,job={id:17,identity:{id:17,key:"fixture",epoch:1}};\n'
    + worker.slice(first, last) + '\nreturn post;')(kernel.engine, api.nativeCalendarResult, transport);
  post('result', result);
  assert.deepEqual(message.calendarLinear, expected.calendarLinear);
  assert.deepEqual(message.calendarRgba, expected.calendarRgba);
  assert.equal(transfers.length, 5);
  assert.equal(message._r003fCalendarAudit.jobId, message.id);
  assert.deepEqual(message._r003fCalendarAudit.jobIdentity, message.identity);
  assert.equal(variants.admitCalendarAudit(message._r003fCalendarAudit, { arm: 'B6', source: 'result',
    physicalIdentity: message.physicalIdentity, profileIdentity: message.profileIdentity, scene: message.scene }).verdict, 'PASS');
  const pin = JSON.parse(/MOON_WORKER_PIN=(\{"bytes":\d+,"sha256":"[a-f0-9]{64}"\})/.exec(transformed)[1]);
  assert.equal(pin.bytes, Buffer.byteLength(worker));
  assert.equal(pin.sha256, createHash('sha256').update(worker).digest('hex'));
  delete globalThis.__r003fCalendarAudit;
});
