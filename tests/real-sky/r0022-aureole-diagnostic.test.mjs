import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';
import { nativeJob } from '../../real-sky/native-contract.mjs';
import { encodeNativeFrame } from '../../real-sky/native-encoding.mjs';
import { NativeSkyEngine } from '../../real-sky/native-engine.mjs';
import { renderNativeBackgroundPreview } from '../../real-sky/native-preview.mjs';
import { resolveSkyInputs } from '../../real-sky/core/src/physical-sky-renderer.mjs';
import { physicalSkyState } from '../../real-sky/core/src/sky-state.mjs';
import { measureContrast, publicScene, sampleScene } from '../../tools/qa/r0022_lunar_aureole.mjs';
import fixtureEvaluation from '../../tools/cp9/fixture_evaluation.cjs';

const diagnostic = new URL('../../tools/qa/r0022_lunar_aureole.mjs', import.meta.url);
const engine = new URL('../../real-sky/native-engine.mjs', import.meta.url);
const failureContract = Symbol('deliberate CLI failure');

function sampleCli(preload, ...args) {
 const failure = args.at(-1)?.[failureContract] ? args.pop() : null;
 const argv = [
  '--import', 'data:text/javascript,' + encodeURIComponent(preload), fileURLToPath(diagnostic), ...args,
 ];
 const evaluation = failure && fixtureEvaluation.begin({
  owner: fileURLToPath(import.meta.url), case: failure.case,
  seed: createHash('sha256').update(JSON.stringify(argv)).digest('hex'), argv, environment: {},
  expected: [{ event: 'uncaught', origin: 'unhandledRejection', type: 'object',
   name: failure.name, message: failure.message, count: 1 }],
 });
 const child = spawnSync(process.execPath, argv, { encoding: 'utf8',
  ...(evaluation ? { env: { ...process.env, ...evaluation.environment } } : {}),
 });
 assert.ifError(child.error);
 if (evaluation) child.consumeExpectedFailure = () => {
  assert.equal(child.signal, null, 'the deliberate specimen must exit normally');
  assert.equal(child.status, 1, 'the deliberate specimen must fail');
  evaluation.consume();
 };
 return child;
}

// Declare the exact deliberate failure before launch. Its raw runtime record
// is retained; only the named passing test can consume it after its assertions.
function expectedFailure(t, message, name = 'Error') {
 return Object.freeze({ [failureContract]: true, case: t.name, name, message });
}

// Change only the named input read in a fresh CLI process. The actual engine,
// native source and checked-in diffuse asset stay in place.
function sampleWithInputDrift(path, edit, ...args) {
 const preload = `
  import fs from 'node:fs';
  import { syncBuiltinESMExports } from 'node:module';
  const read = fs.readFileSync;
  fs.readFileSync = function (file, ...args) {
   const value = read.call(this, file, ...args);
   if (!(file instanceof URL) || !file.pathname.endsWith(${JSON.stringify(path)})) return value;
   const changed = (${edit})(value);
   if (changed === value) throw new Error('Input drift was not seeded');
   return changed;
  };
  syncBuiltinESMExports();
 `;
 return sampleCli(preload, ...args);
}

// Reproduce the reviewer preloads at the old engine-return boundary.
function sampleWithFormerEngineDrift(edit, ...args) {
 return sampleCli(`
  import assert from 'node:assert/strict';
  import { NativeSkyEngine } from ${JSON.stringify(engine.href)};
  const render = NativeSkyEngine.prototype.render;
  NativeSkyEngine.prototype.render = async function (job) {
   console.error('Former engine seam reached');
   const result = await render.call(this, job);
   assert.equal(result.status, 'ready');
   assert.equal(result.diffuseAsset.mode, 'registered');
   const raster = { ...result.raster };
   return { ...result, raster: await (${edit})(raster, job, render, this) };
  };
 `, ...args);
}

// Change a single diagnostic source site for one fresh CLI invocation.
function sampleWithDiagnosticDrift(anchor, replacement, ...args) {
 return sampleCli(`
  import assert from 'node:assert/strict';
  import { registerHooks } from 'node:module';
  registerHooks({ load(url, context, next) {
   const result = next(url, context);
   if (url !== ${JSON.stringify(diagnostic.href)}) return result;
   const source = String(result.source), anchor = ${JSON.stringify(anchor)};
   assert.equal(source.split(anchor).length, 2, 'The diagnostic test anchor must occur once');
   return { ...result, source: "import assert from 'node:assert/strict';\\n" +
    source.replace(anchor, () => ${JSON.stringify(replacement)}) };
  } });
 `, ...args);
}

// Corrupt the trusted producer while keeping the structural guards exercised.
function sampleWithDerivedDrift(edit, ...args) {
 const anchor = 'const raster = await deriveRefinedRaster(job);';
 const replacement = `const raster = await (${edit})(await deriveRefinedRaster(job), job, deriveRefinedRaster);`;
 return sampleWithDiagnosticDrift(anchor, replacement, ...args);
}

test('reference subtraction yields zero sampled RGB contrast for equal bytes', () => {
 const frame = { width: 32, height: 32, cornerRadiusPx: 0 };
 const physical = { x: 16.5, y: 16.5 };
 const slot = { x: 28, y: 16.5, radiusPx: 2 };
 const first = new Uint8Array(frame.width * frame.height * 4).fill(25);
 const reference = Uint8Array.from(first);
 assert.deepEqual(first, reference);
 const result = measureContrast(first, reference, { frame, physical, slot });
 assert.equal(result.peak.codes, 0);
 assert.equal(result.outsideSlot.codes, 0);
});

test('reference preview display and encoder independently reproduce the same bytes', () => {
 const { utc, lat, lon, zone } = publicScene();
 const snapshot = { utcMs: Date.parse(utc), lat, lon, tz: zone, heightM: 0,
  generation: 1, sceneIdentity: 'r0022-reference',
  camera: { azDeg: 180, altDeg: 45, fovYDeg: 90, rollDeg: 0 },
  weather: { vis: 20_000, temp: 72, cloud: 0, code: 0, src: 'sim' }, units: 'f', lp: 0 };
 const encodeReference = () => {
  const { raster } = renderNativeBackgroundPreview(snapshot);
  return encodeNativeFrame(raster.skyBackgroundLinear, raster.effectiveExposure);
 };
 const first = encodeReference();
 const reference = encodeReference();
 assert.ok(first.some((code, index) => index % 4 !== 3 && code > 0));
 assert.notEqual(first.buffer, reference.buffer);
 assert.ok(Buffer.from(first).equals(Buffer.from(reference)), 'independent reference encodings differ');
});

test('a seeded displaced slot exposes the same signal past the limb guard', () => {
 const frame = { width: 32, height: 32, cornerRadiusPx: 0 };
 const physical = { x: 16.5, y: 16.5 };
 const aligned = { x: 16.5, y: 16.5, radiusPx: 10 };
 const displaced = { ...aligned, x: 29.5 };
 const control = new Uint8Array(frame.width * frame.height * 4).fill(25);
 const full = Uint8Array.from(control);
 const green = (16 * frame.width + 16) * 4 + 1;
 for (const codes of [19, 20, 25]) {
  full[green] = control[green] + codes;
  const covered = measureContrast(full, control, { frame, physical, slot: aligned });
  const exposed = measureContrast(full, control, { frame, physical, slot: displaced });
  assert.equal(covered.peak.codes, codes);
  assert.equal(covered.outsideSlot, null, 'the search circle is inside the aligned limb guard');
  assert.deepEqual(exposed.outsideSlot, {
   x: 16.5, y: 16.5, codes, on: [25, 25 + codes, 25], off: [25, 25, 25],
  });
 }
});

test('the rounded card excludes a brighter corner pixel from both maxima', () => {
 const frame = { width: 32, height: 32, cornerRadiusPx: 8 };
 const physical = { x: 6.5, y: 2.5 };
 const slot = { x: 28.5, y: 28.5, radiusPx: 2 };
 const control = new Uint8Array(frame.width * frame.height * 4).fill(25);
 const full = Uint8Array.from(control);
 full[1] += 60; // (0.5, 0.5) is inside the search circle but outside the rounded card.
 full[4 * (frame.width + 8) + 1] += 20;
 const included = { x: 8.5, y: 1.5, codes: 20, on: [25, 45, 25], off: [25, 25, 25] };
 assert.deepEqual(measureContrast(full, control, { frame, physical, slot }), {
  peak: included, outsideSlot: included,
 });
});

test('RGBA boundary rejects wrong-width, signed, and shared views', () => {
 const geometry = { frame: { width: 2, height: 2, cornerRadiusPx: 0 },
  physical: { x: 0.5, y: 0.5 }, slot: { x: 10, y: 10, radiusPx: 0 } };
 const bytes = new Uint8Array(16);
 for (const invalid of [Float32Array.of(600, ...Array(15).fill(0)), new Float64Array(16),
  new Int8Array(16), new Uint8Array(new SharedArrayBuffer(16))]) {
  assert.throws(() => measureContrast(invalid, bytes, geometry), /RGBA byte views/);
  assert.throws(() => measureContrast(bytes, invalid, geometry), /RGBA byte views/);
 }
 assert.throws(() => measureContrast(bytes, new Uint8Array(12), geometry), /RGBA buffer dimensions/);
 const result = measureContrast(Uint8ClampedArray.of(255, ...Array(15).fill(0)), bytes, geometry);
 assert.equal(result.peak.codes, 255);
 assert.throws(() => { result.peak.on[0] = 0; }, TypeError);
});

// R0022 exact-tree review at 86ba7136. These digests were calculated from
// the product engine and encoders independently of the diagnostic receipt.
const publicDigests = {
 refined: {
  skySha256: '4a917fd62e0566148dc87f565917c2edaffc2f8d109fb7a57aae08fa76e2a96b',
  counterfactualSha256: '48d0da899f47df0604c5f24a9f04e1bc57b0c89c237cce16af9f86ca11413da9',
 },
 preview: {
  skySha256: 'bd7bc343d9ad1b71c5cd726e3fa4b4750b36bd20305b9b99f71ef3bd8dc14ca4',
  counterfactualSha256: '2110a3d74d07173562057196c8b2425df1e6bfbb23b072052475eceb1be5f6aa',
 },
};

function assertPublicDigests(report) {
 for (const [tier, digests] of Object.entries(publicDigests)) {
  for (const [field, digest] of Object.entries(digests)) {
   assert.equal(report.tiers[tier][field], digest, `${tier}.${field}`);
  }
 }
}

test('public scene agrees with the recorded logical coordinates and both tier contrasts', async () => {
 const report = await sampleScene(publicScene());
 assert.equal(report.schema, 'r0022-lunar-aureole/2');
 assert.deepEqual([report.slot.x, report.slot.y], [268.1, 55]);
 assert.ok(Math.abs(report.slot.radiusPx - 52.0704) < 1e-6);
 assert.ok(Math.abs(report.physical.x - 178.483) < 0.005);
 assert.ok(Math.abs(report.physical.y - 85.358) < 0.005);
 assert.ok(Math.abs(report.separationPx - 94.6194) < 0.005);
 assert.equal(report.tiers.refined.peak.codes, 85);
 assert.equal(report.tiers.preview.peak.codes, 67);
 assert.equal(report.tiers.refined.outsideSlot?.codes, 85);
 assert.equal(report.tiers.preview.outsideSlot?.codes, 67);
 assert.ok(Math.abs(report.tiers.refined.exposure - 17.3202511254) < 1e-8,
  `refined exposure was ${report.tiers.refined.exposure}`);
 assert.equal(report.tiers.preview.matchesProductSkyBytes, true);
 assert.match(report.method.contrast, /zenith colour gains remain fixed at their full-scene values/);
 assertPublicDigests(report);
});

for (const tier of ['refined', 'preview']) {
 test(`public receipt assertions catch a full-sky digest in the ${tier} lunar-removed arm`, () => {
  const result = sampleWithDiagnosticDrift('counterfactualSha256: sha256(removed)',
   `counterfactualSha256: sha256(tier === '${tier}' ? full : removed)`);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.status, 'measured');
  assert.throws(() => assertPublicDigests(report), {
   code: 'ERR_ASSERTION', message: new RegExp(`^${tier}\\.counterfactualSha256\\b`),
   actual: publicDigests[tier].skySha256, expected: publicDigests[tier].counterfactualSha256,
  });
 });
}

test('a projection behind the camera reports unavailable geometry without an RGB claim', async () => {
 const report = await sampleScene({ ...publicScene(), utc: '2026-11-30T14:40:00Z' });
 assert.equal(report.schema, 'r0022-lunar-aureole/2');
 assert.equal(report.status, 'behind-camera');
 assert.equal(report.physical, null);
 assert.equal(report.separationPx, null);
 assert.equal(report.tiers, null);
});

test('an off-card projection reports geometry without emitting either tier', async () => {
 const report = await sampleScene({ ...publicScene(), utc: '2026-11-30T04:20:00Z' });
 assert.ok(report.physical.x > report.frame.width);
 assert.equal(report.status, 'outside-card');
 assert.equal(report.tiers, null);
});

test('deep-night refined contrast consumes the prepared worker raster', async () => {
 const report = await sampleScene({ ...publicScene(), utc: '2026-11-30T01:30:00Z' });
 const { workerPrepared, outsideSlot } = report.tiers.refined;
 assert.deepEqual([workerPrepared, outsideSlot?.codes], [true, 29]);
});

const brighterTwilight = '2026-11-30T03:00:00Z';

for (const [name, utc, patch, prepared, codes] of [
 ['wrong UTC', brighterTwilight, { utcMs: Date.parse('2026-11-30T04:00:00Z') }, false, 198],
 ['wrong location', '2026-11-30T01:30:00Z', { latDeg: 31.5, lonDeg: 40.97959083646553 }, true, 29],
 ['wrong UTC at identical solar altitude', '2026-11-30T01:30:00Z', {
  utcMs: Date.parse('2026-11-30T00:30:00Z'), latDeg: 30.6, lonDeg: 55.82124816875101,
 }, true, 29],
 ['wrong phase at the requested site', '2026-11-30T01:30:00Z', { utcMs: Date.parse('2026-11-09T01:30:00Z') }, true, 29],
 ['wrong phase with fixed time and direction', '2026-11-30T01:30:00Z', {}, true, 29],
 ['near-new prepared sky at identical solar altitude', '2026-11-30T01:30:00Z', {
  utcMs: Date.parse('2026-11-09T01:30:00Z'), latDeg: 30.1, lonDeg: 37.272112112058934,
 }, true, 29],
 ['donor sky together with its aerosol settings', brighterTwilight, {}, false, 198],
]) {
 test(`the former engine return seam cannot supply ${name}`, () => {
  const result = sampleWithFormerEngineDrift(`async (raster, job, render, engine) => {
   const aerosols = ${name === 'donor sky together with its aerosol settings'};
   const phaseOnly = ${name === 'wrong phase with fixed time and direction'};
   const options = { ...job.options };
   if (aerosols) options.atmosphere = { ...options.atmosphere, aerosolTau550: 0.36 };
   if (phaseOnly) {
    const physicalState = raster.physicalState;
    options.physicalState = { ...physicalState, moon: { ...physicalState.moon,
     phaseAngleDeg: 175, illuminatedFraction: (1 + Math.cos(175 * Math.PI / 180)) / 2 } };
   }
   const donor = await render.call(engine, { ...job, options, observer: { ...job.observer, ...${JSON.stringify(patch)} } });
   assert.equal(donor.status, 'ready');
   assert.equal(donor.diffuseAsset.mode, 'registered');
   assert.notDeepEqual(donor.raster.skyBackgroundLinear, raster.skyBackgroundLinear);
   if (${name.includes('identical solar altitude') || name === 'wrong location'} || phaseOnly) {
    assert.equal(donor.raster.physicalState.sun.altDeg, raster.physicalState.sun.altDeg);
   }
   if (${prepared}) {
    assert.equal(donor.raster.nativeLunarDisplayPrepared, true);
    if (${name === 'wrong phase at the requested site'}) {
     assert.ok(donor.raster.physicalState.moon.illuminatedFraction < 0.003);
     return { ...donor.raster, physicalState: raster.physicalState };
    }
    return donor.raster;
   }
   return { ...raster, skyBackgroundLinear: donor.raster.skyBackgroundLinear,
    atmosphere: aerosols ? donor.raster.atmosphere : raster.atmosphere };
  }`, '--utc', utc);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  const report = JSON.parse(result.stdout);
  assert.equal(report.observer.utc, utc);
  assert.deepEqual([report.status, report.tiers.refined.workerPrepared, report.tiers.refined.outsideSlot.codes],
   ['measured', prepared, codes]);
 });
}

test('a requested job refuses raster, lunar and atmosphere evidence at the public boundary', async () => {
 for (const extra of [{ raster: {} }, { skyBackgroundLinear: new Float64Array(3) },
  { lunarBackgroundLinear: new Float64Array(3) }, { atmosphere: { aerosolTau550: 0.36 } }]) {
  await assert.rejects(sampleScene({ ...publicScene(), ...extra }), /Unknown scene field/);
 }
});

test('a real prepared donor with matching solar altitude cannot enter as a second argument', async () => {
 const requested = { ...publicScene(), utc: '2026-11-30T01:30:00Z' };
 const readData = path => readFileSync(new URL('../../vendor/real-sky/data/' + path, import.meta.url), 'utf8');
 const engine = new NativeSkyEngine({ catalogueText: readData('bright-stars.json'),
  manifestText: readData('registered-starlight/runtime-manifest.json'),
  assetTexts: { 128: readData('registered-starlight/V-nside128.json') } });
 try {
  const job = nativeJob({ utcMs: Date.parse('2026-11-09T01:30:00Z'), lat: 30.1, lon: 37.272112112058934,
   heightM: 0, generation: 1, sceneIdentity: 'donor', camera: { azDeg: 180, altDeg: 45, fovYDeg: 90, rollDeg: 0 },
   weather: { vis: 20_000, temp: 72, src: 'sim' }, units: 'f', lp: 0 }, true);
  const donor = await engine.render(job);
  assert.equal(donor.status, 'ready');
  assert.equal(donor.diffuseAsset.mode, 'registered');
  assert.ok(donor.raster.nativeLunarDisplayPrepared);
  assert.ok(donor.raster.physicalState.moon.illuminatedFraction < 0.003);
  assert.equal(donor.raster.physicalState.sun.altDeg, -30.695361813136884);
  await assert.rejects(sampleScene(requested, donor.raster), /Expected one scene request/);
 } finally {
  engine.dispose();
 }
});

test('64 seeded pairs cannot supply a second job or raster to a measured request', async () => {
 let seed = 0x34a0022;
 const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
 const job = () => ({ ...publicScene(),
  utc: new Date(Date.parse('2026-11-30T01:30:00Z') + Math.floor(random() * 4_800_000)).toISOString(),
  lat: 24 + random(), lon: 39 + random(),
 });
 for (let i = 0; i < 64; i++) {
  const requested = job(), supplied = job();
  assert.notDeepEqual(requested, supplied);
  await assert.rejects(sampleScene(requested, {
   ...supplied, raster: { skyBackgroundLinear: Float64Array.of(random()), atmosphere: { aerosolTau550: random() } },
  }), /Expected one scene request/);
 }
});

test('receipt observer and digests bind to the job that produced the measured sky', async () => {
 const requested = { ...publicScene(), utc: brighterTwilight, lat: 25, lon: 39.9 };
 const pending = sampleScene(requested);
 const original = { ...requested };
 Object.assign(requested, publicScene(), { zone: 'UTC' });
 const report = await pending;
 assert.equal(report.status, 'measured');
 assert.deepEqual(report.observer, original);
 const snapshot = { utcMs: Date.parse(original.utc), lat: original.lat, lon: original.lon, tz: original.zone,
  heightM: 0, generation: 1, sceneIdentity: 'receipt-reference',
  camera: { azDeg: 180, altDeg: 45, fovYDeg: 90, rollDeg: 0 },
  weather: { vis: 20_000, temp: 72, cloud: 0, code: 0, src: 'sim' }, units: 'f', lp: 0 };
 const job = nativeJob(snapshot, true), state = physicalSkyState(job.observer);
 assert.equal(report.sunAltDeg, state.sun.altDeg);
 assert.equal(report.moonFraction, state.moon.illuminatedFraction);
 const hash = value => createHash('sha256').update(value).digest('hex');
 const { raster } = renderNativeBackgroundPreview(snapshot);
 assert.equal(report.atmosphereSha256, hash(JSON.stringify(resolveSkyInputs(job.observer, job.options.atmosphere).atmosphere)));
 assert.equal(report.tiers.preview.skySha256, hash(encodeNativeFrame(raster.skyBackgroundLinear, raster.effectiveExposure)));
 assert.match(report.tiers.refined.skySha256, /^[0-9a-f]{64}$/);
 assert.notEqual(report.tiers.refined.skySha256, report.tiers.preview.skySha256);
 requested.zone = 'America/New_York';
 assert.equal(report.observer.zone, original.zone);
});

test('a caller-owned mutable zone is refused before it can enter a measured receipt', async () => {
 const zone = { name: 'UTC' };
 const pending = sampleScene({ ...publicScene(), zone });
 zone.name = 'Asia/Riyadh';
 await assert.rejects(pending, { name: 'TypeError', message: /time zone.*primitive string/i });
});

test('a supplied zone string must be supported by the runtime', async () => {
 await assert.rejects(sampleScene({ ...publicScene(), zone: 'Bogus/Station' }), RangeError);
});

test('the zone remains optional for a UTC scene', async () => {
 const { lat, lon } = publicScene();
 const report = await sampleScene({ lat, lon, utc: '2026-11-30T14:40:00Z' });
 assert.equal(report.status, 'behind-camera');
 assert.equal(report.observer.zone, undefined);
});

test('brighter twilight measures the intact unprepared worker sky', async () => {
 const report = await sampleScene({ ...publicScene(), utc: brighterTwilight });
 assert.ok(report.sunAltDeg > -12 && report.sunAltDeg < 0);
 assert.equal(report.status, 'measured');
 assert.deepEqual([report.tiers.refined.workerPrepared, report.tiers.refined.outsideSlot.codes], [false, 198]);
});

test('brighter twilight refuses a genuine worker sky rendered for a different UTC', t => {
 const result = sampleWithDerivedDrift(async (raster, job, derive) => {
  assert.notEqual(raster.nativeLunarDisplayPrepared, true);
  const utcMs = Date.parse('2026-11-30T04:00:00Z');
  assert.notEqual(job.observer.utcMs, utcMs);
  const other = await derive({ ...job, observer: { ...job.observer, utcMs } });
  assert.equal(other.physicalState.utcMs, utcMs);
  assert.notEqual(other.nativeLunarDisplayPrepared, true);
  raster.skyBackgroundLinear = other.skyBackgroundLinear;
  return raster;
 }, '--utc', brighterTwilight,
  expectedFailure(t, 'Refined sky unavailable: worker raw sky disagrees with the requested scene'));
 assert.equal(result.status, 1, result.stderr || result.stdout);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /Refined sky unavailable: worker raw sky disagrees with the requested scene/);
 result.consumeExpectedFailure();
});

for (const [fault, edit, error, failureName, failureMessage] of [
 ['a zero raw sky', sky => sky.fill(0), /Invalid lunar share of raw non-solar atmosphere/,
  'RangeError', 'Invalid lunar share of raw non-solar atmosphere'],
 ['an underscaled raw sky', sky => sky.forEach((value, i) => { sky[i] = value * 0.1; }), /Invalid lunar share of raw non-solar atmosphere/,
  'RangeError', 'Invalid lunar share of raw non-solar atmosphere'],
 ['a negative raw channel', sky => { sky[0] = -1; }, /invalid worker raw sky values/,
  'Error', 'Refined sky unavailable: invalid worker raw sky values'],
 ['a nonfinite raw channel', sky => { sky[0] = NaN; }, /invalid worker raw sky values/,
  'Error', 'Refined sky unavailable: invalid worker raw sky values'],
]) {
 test(`brighter twilight refuses ${fault} before reporting refined contrast`, t => {
  const result = sampleWithDerivedDrift(`raster => {
   assert.ok(raster.physicalState.sun.altDeg > -12);
   assert.notEqual(raster.nativeLunarDisplayPrepared, true);
   const sky = raster.skyBackgroundLinear;
   assert.ok(sky.some(value => value > 0));
   (${edit})(sky);
   return raster;
  }`, '--utc', brighterTwilight, expectedFailure(t, failureMessage, failureName));
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, error);
  result.consumeExpectedFailure();
 });
}

test('a one-byte tier-128 asset drift refuses the refined sample without a JSON report', t => {
 const result = sampleWithInputDrift('/registered-starlight/V-nside128.json', text => text + ' ',
  expectedFailure(t, 'Refined sky unavailable: diffuse tier 128 byte size mismatch'));
 assert.equal(result.status, 1);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /diffuse tier 128 byte size mismatch/);
 result.consumeExpectedFailure();
});

test('the refined CLI refuses a worker result missing only the exposure', t => {
 const result = sampleWithDerivedDrift(raster => {
  assert.ok(raster.effectiveExposure > 0);
  delete raster.effectiveExposure;
  return raster;
 }, expectedFailure(t, 'Refined sky unavailable: invalid worker effectiveExposure'));
 assert.equal(result.status, 1);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /Refined sky unavailable: invalid worker effectiveExposure/);
 result.consumeExpectedFailure();
});

test('the refined CLI refuses a dimension-mismatched worker sky field', t => {
 const result = sampleWithDerivedDrift(raster => {
  assert.equal(raster.skyBackgroundLinear.length, 325 * 530 * 3);
  raster.skyBackgroundLinear = raster.skyBackgroundLinear.subarray(3);
  return raster;
 }, expectedFailure(t, 'Refined sky unavailable: invalid worker skyBackgroundLinear'));
 assert.equal(result.status, 1);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /Refined sky unavailable: invalid worker skyBackgroundLinear/);
 result.consumeExpectedFailure();
});

test('the refined CLI refuses a worker result missing only the atmosphere', t => {
 const result = sampleWithDerivedDrift(raster => {
  assert.equal(raster.atmosphere.__cp6Atmosphere, true);
  delete raster.atmosphere;
  return raster;
 }, expectedFailure(t, 'Refined sky unavailable: invalid worker atmosphere'));
 assert.equal(result.status, 1);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /Refined sky unavailable: invalid worker atmosphere/);
 result.consumeExpectedFailure();
});

test('the refined CLI refuses a deep-night worker result missing only the prepared marker', t => {
 const result = sampleWithDerivedDrift(raster => {
  assert.ok(raster.physicalState.sun.altDeg < -20);
  assert.equal(raster.nativeLunarDisplayPrepared, true);
  delete raster.nativeLunarDisplayPrepared;
  return raster;
 }, '--utc', '2026-11-30T01:30:00Z',
  expectedFailure(t, 'Refined sky unavailable: missing worker lunar display'));
 assert.equal(result.status, 1);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /Refined sky unavailable: missing worker lunar display/);
 result.consumeExpectedFailure();
});

test('the refined CLI refuses a prepared deep-night result missing its original raw sky field', t => {
 const result = sampleWithDerivedDrift(raster => {
  assert.equal(raster.nativeLunarDisplayPrepared, true);
  assert.equal(raster.physicalSkyBackgroundLinear.length, 325 * 530 * 3);
  delete raster.physicalSkyBackgroundLinear;
  return raster;
 }, '--utc', '2026-11-30T01:30:00Z',
  expectedFailure(t, 'Refined sky unavailable: invalid worker physicalSkyBackgroundLinear'));
 assert.equal(result.status, 1);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /Refined sky unavailable: invalid worker physicalSkyBackgroundLinear/);
 result.consumeExpectedFailure();
});

test('the refined CLI refuses a prepared deep-night result missing its lunar field', t => {
 const result = sampleWithDerivedDrift(raster => {
  assert.equal(raster.nativeLunarDisplayPrepared, true);
  assert.equal(raster.lunarBackgroundLinear.length, 325 * 530 * 3);
  delete raster.lunarBackgroundLinear;
  return raster;
 }, '--utc', '2026-11-30T01:30:00Z',
  expectedFailure(t, 'Refined sky unavailable: invalid worker lunarBackgroundLinear'));
 assert.equal(result.status, 1);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /Refined sky unavailable: invalid worker lunarBackgroundLinear/);
 result.consumeExpectedFailure();
});

for (const [fault, edit, error, failureName, failureMessage] of [
 ['aliased raw and display arrays', raster => {
  raster.physicalSkyBackgroundLinear = raster.skyBackgroundLinear;
 }, /RangeError: Invalid lunar share of raw non-solar atmosphere/,
  'RangeError', 'Invalid lunar share of raw non-solar atmosphere'],
 ['display bytes copied into the raw array', raster => {
  raster.physicalSkyBackgroundLinear = raster.skyBackgroundLinear.slice();
 }, /RangeError: Invalid lunar share of raw non-solar atmosphere/,
  'RangeError', 'Invalid lunar share of raw non-solar atmosphere'],
 ['all shoulder fields removed', raster => {
  delete raster.physicalSkyBackgroundLinear;
  delete raster.lunarDisplayPresentation;
  delete raster.lunarNightDisplayLinear;
 }, /RangeError: Invalid lunar share of raw non-solar atmosphere/,
  'RangeError', 'Invalid lunar share of raw non-solar atmosphere'],
 ['an above-knee unmodified sky with no shoulder fields', raster => {
  raster.skyBackgroundLinear = raster.physicalSkyBackgroundLinear;
  delete raster.physicalSkyBackgroundLinear;
  delete raster.lunarDisplayPresentation;
  delete raster.lunarNightDisplayLinear;
 }, /Refined sky unavailable: worker lunar shoulder requires a separate original sky/,
  'Error', 'Refined sky unavailable: worker lunar shoulder requires a separate original sky'],
 ['an above-knee display with a separate copy of the unmodified sky', raster => {
  raster.skyBackgroundLinear = raster.physicalSkyBackgroundLinear.slice();
 }, /Refined sky unavailable: worker lunar display disagrees with original sky/,
  'Error', 'Refined sky unavailable: worker lunar display disagrees with original sky'],
 ['a negative lunar channel', (raster, channel) => {
  raster.lunarBackgroundLinear[channel] *= -1;
 }, /RangeError: Invalid lunar share of raw non-solar atmosphere/,
  'RangeError', 'Invalid lunar share of raw non-solar atmosphere'],
 ['a nonfinite lunar channel', (raster, channel) => {
  raster.lunarBackgroundLinear[channel] = NaN;
 }, /RangeError: Invalid lunar share of raw non-solar atmosphere/,
  'RangeError', 'Invalid lunar share of raw non-solar atmosphere'],
 ['a lunar channel larger than its raw sky channel', (raster, channel) => {
  raster.lunarBackgroundLinear[channel] = 2 * raster.physicalSkyBackgroundLinear[channel];
 }, /RangeError: Invalid lunar share of raw non-solar atmosphere/,
  'RangeError', 'Invalid lunar share of raw non-solar atmosphere'],
]) {
 test(`the refined CLI refuses ${fault} in a prepared deep-night result`, t => {
  const result = sampleWithDerivedDrift(`raster => {
   assert.equal(raster.nativeLunarDisplayPrepared, true);
   assert.ok(raster.lunarDisplayPresentation.pixels > 0);
   assert.notEqual(raster.physicalSkyBackgroundLinear, raster.skyBackgroundLinear);
   const channel = raster.lunarBackgroundLinear.findIndex((value, i) =>
    value > raster.lunarNightDisplayLinear[i]);
   assert.ok(channel >= 0);
   (${edit})(raster, channel);
   return raster;
  }`, '--utc', '2026-11-30T01:30:00Z', expectedFailure(t, failureMessage, failureName));
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, error);
  result.consumeExpectedFailure();
 });
}

test('a real deep-night worker below the lunar knee can measure without a separate raw sky', () => {
 const result = sampleWithDerivedDrift(async (_raster, job, derive) => {
  const raster = await derive({ ...job, options: { ...job.options, nominalExposure: 0.001 } });
  assert.equal(raster.nativeLunarDisplayPrepared, true);
  assert.ok(raster.lunarBackgroundLinear.some(value => value > 0));
  assert.equal(raster.physicalSkyBackgroundLinear, undefined);
  assert.equal(raster.lunarNightDisplayLinear, undefined);
  assert.equal(raster.lunarDisplayPresentation, undefined);
  return raster;
 }, '--utc', '2026-11-30T01:30:00Z');
 assert.equal(result.status, 0, result.stderr);
 const report = JSON.parse(result.stdout);
 assert.equal(report.status, 'measured');
 assert.deepEqual([report.tiers.refined.workerPrepared, report.tiers.refined.outsideSlot.codes], [true, 3]);
});

for (const overlap of [false, true]) {
 test(`a prepared worker with ${overlap ? 'overlapping' : 'disjoint'} views of one buffer ${overlap ? 'is refused' : 'can measure'}`, t => {
  const result = sampleWithDerivedDrift(`raster => {
   assert.ok(raster.lunarDisplayPresentation.pixels > 0);
   const original = raster.physicalSkyBackgroundLinear;
   const display = raster.skyBackgroundLinear;
   assert.equal(original.length, display.length);
   const offset = original.byteLength - ${overlap ? 'Float64Array.BYTES_PER_ELEMENT' : '0'};
   const shared = new ArrayBuffer(offset + display.byteLength);
   raster.physicalSkyBackgroundLinear = new Float64Array(shared, 0, original.length);
   raster.skyBackgroundLinear = new Float64Array(shared, offset, display.length);
   raster.skyBackgroundLinear.set(display);
   raster.physicalSkyBackgroundLinear.set(original);
   return raster;
  }`, '--utc', '2026-11-30T01:30:00Z', ...(overlap ? [expectedFailure(t,
   'Refined sky unavailable: worker lunar shoulder requires a separate original sky')] : []));
  if (overlap) {
   assert.equal(result.status, 1, result.stderr);
   assert.equal(result.stdout, '');
   assert.match(result.stderr, /Refined sky unavailable: worker lunar shoulder requires a separate original sky/);
   result.consumeExpectedFailure();
  } else {
   assert.equal(result.status, 0, result.stderr);
   const report = JSON.parse(result.stdout);
   assert.equal(report.status, 'measured');
   assert.deepEqual([report.tiers.refined.workerPrepared, report.tiers.refined.outsideSlot.codes], [true, 29]);
  }
 });
}

test('completed reports own independent snapshots of the scene and method', async () => {
 const ordinaryRecord = Object.freeze(Object.assign(Object.create(null), { rawJSON: '19' }));
 const context = { source: { label: 'fixture' }, flags: [true, null, 3, ordinaryRecord] };
 const scene = { ...publicScene(), context };
 const pending = sampleScene(scene);
 scene.utc = '2026-11-30T14:40:00Z';
 context.source.label = 'changed while pending';
 const first = await pending;
 assert.equal(first.status, 'measured');
 context.flags.push(false);
 context.source.label = 'changed after return';
 assert.equal(first.observer.utc, publicScene().utc);
 const label = { source: { label: 'fixture' }, flags: [true, null, 3, { rawJSON: '19' }] };
 assert.deepEqual(first.observer.context, label);
 assert.deepEqual(JSON.parse(JSON.stringify(first)).observer.context, label);
 assert.throws(() => { first.observer.context.source.label = 'new'; }, TypeError);
 assert.throws(() => { first.tiers.refined.outsideSlot.on[0] = 0; }, TypeError);
 assert.throws(() => { first.method.searchRadiusPx = 3; }, TypeError);
 assert.throws(() => { first.method.weather.sky = 'changed'; }, TypeError);
 const second = await sampleScene({ ...publicScene(), utc: '2026-11-30T14:40:00Z' });
 assert.deepEqual([second.method.searchRadiusPx, second.method.weather.sky], [12, 'clear']);
 assert.throws(() => { second.observer.utc = 'changed'; }, TypeError);
});

const cycle = {};
cycle.self = cycle;
for (const [name, value] of [
 ['shared bytes', new Uint8Array(new SharedArrayBuffer(1))],
 ['shared bytes with a plain prototype', Object.setPrototypeOf(new Uint8Array(new SharedArrayBuffer(1)), Object.prototype)],
 ['a Set with a plain prototype', Object.setPrototypeOf(new Set(['discarded']), Object.prototype)],
 ['a cycle', cycle], ['a Set', new Set(['discarded'])], ['a Map', new Map([['lost', 1]])],
 ['a BigInt', 1n], ['NaN', NaN], ['negative zero', -0], ['undefined', undefined], ['a sparse array', Array(1)],
 ['a branded raw JSON number', JSON.rawJSON('19')],
 ['an array containing a branded raw JSON boolean', [JSON.rawJSON('true')]],
 ['a hidden property', Object.defineProperty({}, 'lost', { value: 1 })],
 ['an accessor', { get label() { throw new Error('accessor ran'); } }],
 ['a proxy', new Proxy({}, { ownKeys() { throw new Error('proxy ran'); } })],
]) {
 test(`observer context refuses ${name} before reporting a measurement`, async () => {
  await assert.rejects(sampleScene({ ...publicScene(), context: { source: value } }),
   { name: 'TypeError', message: /context.*plain JSON data/ });
 });
}

test('sample admission refuses an accessor on the scene without reading it', async () => {
 const scene = { ...publicScene(), get context() { throw new Error('accessor ran'); } };
 await assert.rejects(sampleScene(scene), { name: 'TypeError', message: /scene.*plain JSON data/i });
});

test('equivalent UTC spellings produce identical whole receipts and invalid instants are refused', async () => {
 const site = publicScene();
 const whole = await sampleScene(site);
 assert.equal(whole.status, 'measured');
 assert.equal(whole.observer.utc, '2026-11-30T02:40:00Z');
 for (const suffix of ['z', '+00:00', '-00:00', '.0Z', '.00Z', '.000Z', '.000000+00:00']) {
  const utc = `2026-11-30T02:40:00${suffix}`;
  assert.deepEqual(await sampleScene({ ...site, utc }), whole, utc);
 }
 const fractional = await sampleScene({ ...site, utc: '2026-11-30T14:40:00.100Z' });
 assert.equal(fractional.observer.utc, '2026-11-30T14:40:00.100Z');
 for (const suffix of ['.1Z', '.10z', '.100000-00:00']) {
  const utc = `2026-11-30T14:40:00${suffix}`;
  assert.deepEqual(await sampleScene({ ...site, utc }), fractional, utc);
 }

 const { censusPeriod } = await import(diagnostic);
 const day = '2026-11-29';
 const noonSample = Date.parse(day + 'T10:00:00Z');
 const period = { first: day, last: day,
  nights: [{ openingNoonDate: day, start: noonSample, end: noonSample + 600_000 }] };
 assert.deepEqual(censusPeriod({ ...site, utc: '2026-11-30T02:40:00.0000-00:00' }, period), censusPeriod(site, period));
 for (const [utc, message] of [
  ['2026-11-30T02:40:00+01:00', /UTC.*zero offset/i],
  ['2026-02-30T02:40:00Z', /valid UTC instant/i],
  ['2026-13-01T02:40:00Z', /valid UTC instant/i],
  ['2026-11-30T24:00:00Z', /valid UTC instant/i],
  ['2026-11-30T02:40:60Z', /valid UTC instant/i],
  ['2026-11-30T02:40:00.1234Z', /representable.*millisecond/i],
  ['2026-11-30t02:40:00Z', /valid UTC instant/i],
  ['2026-11-30T02:40:00', /valid UTC instant/i],
  ['2026-11-30T02:40Z', /valid UTC instant/i],
  ['2026-11-30', /valid UTC instant/i],
  ['02:40:00Z', /valid UTC instant/i],
  ['2026-11-30T02:40:00Z\n', /valid UTC instant/i],
 ]) {
  await assert.rejects(sampleScene({ ...site, utc }), { name: 'RangeError', message }, utc);
  assert.throws(() => censusPeriod({ ...site, utc }, period), { name: 'RangeError', message }, utc);
 }
});

test('ordinary cross-realm JSON and the host camera yield the same whole receipts as local copies', async () => {
 const site = { ...publicScene(), utc: '2026-11-30T14:40:00Z' };
 const realm = createContext({
  window: {}, document: { hidden: false }, $: () => null,
  q: new URLSearchParams('skyAlt=32&skyRoll=7'), simulationReady: () => true,
  skySceneIdentity: () => 'aureole-camera-fixture', selectedWeather: () => null,
  simNow: () => Date.parse(site.utc), lat: site.lat, lon: site.lon, tz: site.zone,
  _runtimeGeneration: 1, TIMESCALE: 0, units: 'f', LPOLL: 0,
  isMotionReduced: () => false, today: {}, _pbrFailed: false,
 });
 const hook = readFileSync(new URL('../../real-sky/native-host-hooks.js', import.meta.url), 'utf8');
 runInContext(hook, realm);
 const camera = runInContext('window.SalahNativeSkyHost.capture().camera', realm);
 assert.deepEqual(structuredClone(camera), { azDeg: 180, altDeg: 32, fovYDeg: 90, rollDeg: 7 });

 const foreignRecord = runInContext(`JSON.parse('{"source":{"kind":"fixture"},"flags":[true,null]}')`, realm);
 const foreignArray = runInContext(`JSON.parse('["fixture",{"valid":true}]')`, realm);
 const foreignScene = runInContext(`JSON.parse(${JSON.stringify(JSON.stringify(site))})`, realm);
 assert.notEqual(Object.getPrototypeOf(foreignRecord), Object.prototype);
 assert.notEqual(Object.getPrototypeOf(foreignArray), Array.prototype);
 assert.notEqual(Object.getPrototypeOf(camera), Object.prototype);
 for (const [name, request] of [
  ['scene record', foreignScene], ['context record', { ...site, context: foreignRecord }],
  ['context array', { ...site, context: foreignArray }], ['captured camera', { ...site, context: camera }],
 ]) {
  const report = await sampleScene(request);
  assert.deepEqual(report, await sampleScene(structuredClone(request)), name);
  if (request.context) {
   assert.notEqual(report.observer.context, request.context, name);
   assert.ok(Object.isFrozen(report.observer.context), name);
  }
 }

 for (const expression of [
  'new Map([["lost", 1]])', 'new Date(0)', 'new (class Context { value = 1 })()',
  'new (class ContextArray extends Array {})(1, 2)',
  '({ get label() { throw new Error("getter ran"); } })',
  '(() => { const value = {}; value.self = value; return value; })()',
  'new Proxy({}, { ownKeys() { throw new Error("proxy ran"); } })',
  '({ [Symbol("metadata")]: 1 })', 'JSON.rawJSON("19")',
  'Object.create(Object.assign(Object.create(null), { constructor: Object }))',
  'Object.create(new Proxy(Object.prototype, { getOwnPropertyDescriptor() { throw new Error("proxy ran"); } }))',
  'Object.create(Object.defineProperty(Object.create(null), "constructor", { get() { throw new Error("getter ran"); } }))',
 ]) {
  const context = runInContext(expression, realm);
  await assert.rejects(sampleScene({ ...site, context }), { name: 'TypeError', message: /context.*plain JSON data/i }, expression);
 }
 const customSerialization = runInContext('Object.prototype.toJSON = () => "replacement"; ({ value: 1 })', createContext({}));
 await assert.rejects(sampleScene({ ...site, context: customSerialization }), /context.*plain JSON data/i);
});

test('an authored photo-width change cannot leave a stale modeled limb in a sample', t => {
 const result = sampleWithInputDrift('/src/native/index.html', text =>
  text.replace(/(<image class="mphoto"[^>]* width=")96"/, (_match, prefix) => prefix + '108"'),
  expectedFailure(t, 'Initial Moon mask radius 46.08 disagrees with ordinary painter radius 51.84'));
 assert.equal(result.status, 1);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /Initial Moon mask radius 46\.08 disagrees with ordinary painter radius 51\.84/);
 result.consumeExpectedFailure();
});

test('the registered setup names both direct geometry imports', () => {
 const manifest = JSON.parse(readFileSync(new URL('../regression-population.json', import.meta.url), 'utf8'));
 const command = manifest.commands.find(entry => entry.name === 'real-sky-r0022-aureole-diagnostic');
 assert.deepEqual(['real-sky/core/src/projection.mjs', 'real-sky/core/src/sky-state.mjs']
  .filter(path => !command.inputs.includes(path)), []);
});

test('the census schedule includes the final local noon-to-noon interval of each period', async () => {
 const { censusSchedule } = await import('../../tools/qa/r0022_lunar_aureole.mjs');
 assert.equal(typeof censusSchedule, 'function', 'the census schedule must be testable without sky rendering');
 const schedule = censusSchedule(publicScene().zone);
 const iso = ms => new Date(ms).toISOString();
 assert.deepEqual(schedule.map(({ nights }) => {
  const first = nights[0], last = nights.at(-1);
  return [nights.length, first.openingNoonDate, iso(first.start), last.openingNoonDate, iso(last.start), iso(last.end)];
 }), [
  [60, '2026-10-01', '2026-10-01T09:00:00.000Z', '2026-11-29', '2026-11-29T09:00:00.000Z', '2026-11-30T09:00:00.000Z'],
  [30, '2026-12-01', '2026-12-01T09:00:00.000Z', '2026-12-30', '2026-12-30T09:00:00.000Z', '2026-12-31T09:00:00.000Z'],
 ]);
 for (const { nights } of schedule) {
  for (const [index, night] of nights.entries()) {
   assert.equal(night.end - night.start, 86_400_000);
   if (index > 0) assert.equal(night.start, nights[index - 1].end);
  }
 }
});

test('the census period consumer emits the opening date and counts each interval', async () => {
 const { censusPeriod, censusSchedule } = await import(diagnostic);
 const site = publicScene();
 const { nights } = censusSchedule(site.zone)[0];
 const intervals = nights.slice(0, 2).map(night => ({ ...night, end: night.start + 600_000 }));
 const period = censusPeriod(site, { first: '2026-10-01', last: '2026-10-02', nights: intervals });
 assert.deepEqual(period.nights.map(night => [night.openingNoonDate, night.counts.clockSamples]),
  [['2026-10-01', 1], ['2026-10-02', 1]]);
 assert.equal(period.totals.clockSamples, 2);
});

test('the census period counts an outside-limb sample exactly at 20 codes', async () => {
 const { censusPeriod } = await import(diagnostic);
 const day = '2026-10-17';
 const start = Date.parse(day + 'T16:10:00Z');
 const period = censusPeriod(publicScene(), { first: day, last: day,
  nights: [{ openingNoonDate: day, start, end: start + 600_000 }] });
 assert.deepEqual(period.nights[0].measured.map(row => row.outsideSlotCodes), [20]);
 assert.equal(period.totals.outside20, 1);
 assert.deepEqual(period.thresholds.find(row => row.codes === 20).all, { samples: 1, nights: 1 });
});

test('the census period includes the published threshold and counts an outside-limb sample exactly at 80 codes', async () => {
 const { censusPeriod } = await import(diagnostic);
 const day = '2026-11-01';
 const start = Date.parse('2026-11-02T02:20:00Z');
 const period = censusPeriod(publicScene(), { first: day, last: day,
  nights: [{ openingNoonDate: day, start, end: start + 600_000 }] });
 assert.deepEqual(period.nights[0].measured.map(row => row.outsideSlotCodes), [80]);
 assert.deepEqual(period.thresholds.map(row => row.codes), [20, 40, 80]);
 assert.deepEqual(period.thresholds.find(row => row.codes === 80).all, { samples: 1, nights: 1 });
});

test('the census period counts two qualifying samples in one opening-noon interval as one night', async () => {
 const { censusPeriod } = await import(diagnostic);
 const day = '2026-11-29';
 const start = Date.parse('2026-11-30T02:30:00Z');
 const period = censusPeriod(publicScene(), { first: day, last: day,
  nights: [{ openingNoonDate: day, start, end: start + 1_200_000 }] });
 assert.deepEqual(period.nights[0].measured.map(row => row.outsideSlotCodes), [40, 85]);
 assert.equal(period.totals.outside20, 2);
 assert.deepEqual(period.thresholds.find(row => row.codes === 20).all, { samples: 2, nights: 1 });
});

const openingDate = '2026-11-29';
const start = Date.parse('2026-11-30T02:30:00Z');
const step = 600_000;
const interval = { openingNoonDate: openingDate, start, end: start + 2 * step };
for (const [name, nights, first, last, message] of [
 ['split rows for the same night', [{ ...interval, end: start + step }, { ...interval, start: start + step }],
  openingDate, openingDate, /Duplicate opening-noon date/],
 ['a November sample labeled February 1971', [{ ...interval, openingNoonDate: '1971-02-04' }],
  '1971-02-04', '1971-02-04', /outside local noon-to-noon/],
 ['reversed bounds', [{ ...interval, end: start - step }], openingDate, openingDate, /increasing integer bounds/],
 ['nonfinite bounds', [{ ...interval, start: Infinity }], openingDate, openingDate, /plain JSON data/],
 ['a date outside the period', [interval], '2026-11-30', '2026-11-30', /outside declared period/],
 ['a normalized but invalid civil date', [{ ...interval, openingNoonDate: '2026-11-31' }],
  openingDate, '2026-12-01', /valid civil date/],
]) {
 test(`census admission rejects ${name}`, async () => {
  const { censusPeriod } = await import(diagnostic);
  assert.throws(() => censusPeriod(publicScene(), { first, last, nights }), message);
 });
}

test('census validates every interval before reading any sample or extraneous row data', async () => {
 const { censusPeriod } = await import(diagnostic);
 const first = openingDate, last = openingDate;
 const nights = [interval, { ...interval, get start() { throw new Error('accessor ran'); } }];
 assert.throws(() => censusPeriod(publicScene(), { first, last, nights }), /plain JSON data/);
 assert.throws(() => censusPeriod(publicScene(), { first, last, nights: [interval], totals: { clockSamples: 9 } }),
  /Unknown census period field: totals/);
 const receipt = censusPeriod(publicScene(), { first, last, nights: [{ ...interval }] });
 assert.throws(() => { receipt.nights[0].measured[0].outsideSlotCodes = 999; }, TypeError);
 assert.throws(() => { receipt.thresholds[0].all.nights++; }, TypeError);
 assert.deepEqual(receipt.thresholds[0].all, { samples: 2, nights: 1 });
});

test('census bounds follow the local noon across the fall DST change', async () => {
 const { censusPeriod } = await import(diagnostic);
 const site = { lat: 40, lon: -75, zone: 'America/New_York' };
 const day = '2026-10-31';
 const end = Date.parse('2026-11-01T17:00:00Z');
 const night = { openingNoonDate: day, start: end - step, end };
 const period = nights => ({ first: day, last: day, nights });
 assert.equal(censusPeriod(site, period([night])).totals.clockSamples, 1);
 assert.throws(() => censusPeriod(site, period([{ ...night, end: end + 1 }])), /outside local noon-to-noon/);
});

for (const [time, codes, hits] of [['02:40', 85, 0], ['03:00', 198, 1]]) {
 test(`the single ${time}Z census cell has ${hits} H1-zero hits at 20 codes`, async () => {
  const { censusPeriod } = await import(diagnostic);
  const start = Date.parse(`2026-11-30T${time}:00Z`);
  const result = censusPeriod(publicScene(), { first: openingDate, last: openingDate,
   nights: [{ openingNoonDate: openingDate, start, end: start + step }] });
  assert.equal(result.nights[0].measured[0].outsideSlotCodes, codes);
  assert.deepEqual(result.thresholds.find(row => row.codes === 20).h1Zero, { samples: hits, nights: hits });
 });
}

test('the illustrative November 30 morning keeps the filed local times, UTCs and outside-limb codes through sunrise', async () => {
 const { morningAlignment } = await import(diagnostic);
 const day = '2026-11-30';
 const { mornings, sunriseOffsetsMinutes } = morningAlignment(day, day);
 assert.deepEqual(mornings.map(row => row.day), [day]);
 assert.deepEqual(mornings[0].fixed.map(row => [row.local, row.utc, row.outsideSlotCodes]), [
  ['2026-11-30T06:00:00', '2026-11-30T11:00:00.000Z', 133],
  ['2026-11-30T06:08:00', '2026-11-30T11:08:00.000Z', 88],
  ['2026-11-30T06:10:00', '2026-11-30T11:10:00.000Z', 62],
 ]);
 const offsets = [60, 55, 50, 45, 40, 35, 30, 25, 20, 15, 10, 5, 0];
 const { beforeSunrise, sunrise } = mornings[0];
 assert.deepEqual(sunriseOffsetsMinutes, offsets);
 assert.deepEqual(beforeSunrise.map(row => row.minutes), offsets);
 assert.deepEqual(beforeSunrise.map(row => (Date.parse(sunrise.utc) - Date.parse(row.utc)) / 60_000), offsets);
 assert.equal(beforeSunrise.at(-1).utc, sunrise.utc);
});

test('the partial census documents the replay inputs absent from a standalone summary', async () => {
 const { censusPeriod } = await import(diagnostic);
 const site = publicScene();
 const day = '2026-11-29';
 const summary = (observer, start, end) => censusPeriod(observer, { first: day, last: day,
  nights: [{ openingNoonDate: day, start: Date.parse(day + start), end: Date.parse(day + end) }] });
 const receipt = summary(site, 'T10:00:00Z', 'T10:01:00Z');
 assert.equal(receipt.totals.clockSamples, 1);
 assert.equal(receipt.nights[0].measured.length, 0);
 assert.deepEqual(summary(site, 'T10:45:00Z', 'T10:55:00Z'), receipt);
 assert.deepEqual(summary({ ...site, lat: 24, lon: 38 }, 'T10:00:00Z', 'T10:01:00Z'), receipt);
 const finding = readFileSync(new URL('../../docs/real-sky/LUNAR_AUREOLE_FINDING.md', import.meta.url), 'utf8');
 const census = finding.split('The census reports ')[1]?.split('| Public-site')[0].replace(/\s+/g, ' ');
 assert.match(census, /retain the site coordinates, time zone and exact interval bounds alongside a standalone summary/i);
});

test('the provisional registry entry distinguishes the open G1 decision from diagnostic binding', () => {
 const registry = readFileSync(new URL('../../IMPLICIT_STATES.md', import.meta.url), 'utf8');
 const entry = registry.split('### ISM-MOON-022')[1]?.split('\n### ')[0];
 assert.match(entry, /Status D \/ I \/ V \*\*not counted\*\* · Disposition \*\*PROPOSED\*\*/);
 assert.match(entry, /G1[^\n]+retain or revisit[^\n]+H1\/A02[^\n]+calendar slot[^\n]+physical direction/);
 assert.match(entry, /ELIMINATED in this diagnostic[^\n]+deriving both tiers from the requested job alone/);
});
